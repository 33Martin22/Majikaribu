from django.db import transaction
from django.db.models import Prefetch, Q
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import Address, User
from apps.core.permissions import IsCustomer, IsRider, IsShopOwner
from apps.core.pricing import quote as price_quote
from apps.notifications.models import Notification, notify
from apps.payments.models import Payment
from apps.payments.services import refresh_order_payments, retry_stk, start_stk_push
from apps.shops.models import RiderProfile, Shop

from . import services
from .models import Order
from .serializers import (
    AssignRiderSerializer,
    ConfirmDeliverySerializer,
    ManualCodeSerializer,
    OrderCreateSerializer,
    OrderSerializer,
    QuoteInputSerializer,
    ReasonSerializer,
)

S = Order.Status


def scoped_orders(user):
    """Orders this user may see (customers: their own; shops: their shop's; riders: assigned to them)."""
    qs = Order.objects.select_related("shop", "customer", "rider__user").prefetch_related(
        "items",
        "events",
        Prefetch("payments", queryset=Payment.objects.order_by("-id")),
    )
    if user.role == User.Role.CUSTOMER:
        return qs.filter(customer=user)
    if user.role == User.Role.SHOP_OWNER:
        # Pay-now orders reach the shop only after the payment succeeds.
        return qs.filter(shop__owner=user).exclude(status=S.AWAITING_PAYMENT)
    if user.role == User.Role.RIDER:
        return qs.filter(rider__user=user)
    if user.is_staff or user.role == User.Role.ADMIN:
        return qs
    return qs.none()


@extend_schema(
    parameters=[
        OpenApiParameter("status", str, description="One status or several separated by commas, e.g. pending,accepted"),
    ]
)
class OrderViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    queryset = Order.objects.none()
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]
    search_fields = ["reference", "customer__first_name", "customer__last_name", "address_snapshot__text"]
    ordering_fields = ["created_at", "updated_at", "total", "status"]
    ordering = ["-created_at"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # Swagger builds docs without a user
            return self.queryset
        qs = scoped_orders(self.request.user)
        wanted = self.request.query_params.get("status")
        if wanted:
            qs = qs.filter(status__in=[s.strip() for s in wanted.split(",") if s.strip()])
        return qs

    def get_permissions(self):
        if self.action in ("create", "quote", "payment_options", "cancel", "manual_payment"):
            return [IsCustomer()]
        if self.action in ("accept", "reject", "prepare", "ready", "assign_rider"):
            return [IsShopOwner()]
        if self.action in ("acknowledge", "pick_up", "confirm_delivery", "fail_delivery"):
            return [IsRider()]
        if self.action == "retry_payment":
            return [(IsCustomer | IsRider)()]
        return super().get_permissions()

    def _order(self):
        """The order from the URL, refreshed with any M-Pesa results that came in."""
        order = self.get_object()
        refresh_order_payments(order)
        return order

    def _respond(self, order, code=status.HTTP_200_OK):
        fresh = scoped_orders(self.request.user).filter(pk=order.pk).first() or order
        return Response(OrderSerializer(fresh, context={"request": self.request}).data, status=code)

    def list(self, request, *args, **kwargs):
        from apps.payments.services import refresh_all_pending

        refresh_all_pending(Payment.objects.filter(order__in=self.get_queryset()))
        return super().list(request, *args, **kwargs)

    def retrieve(self, request, *args, **kwargs):
        return self._respond(self._order())

    # ---- Customer ----------------------------------------------------------
    @extend_schema(request=OrderCreateSerializer, responses={201: OrderSerializer})
    def create(self, request, *args, **kwargs):
        data = OrderCreateSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        v = data.validated_data
        shop = Shop.objects.filter(pk=v["shop_id"]).first()
        if shop is None or not shop.is_verified:
            raise ValidationError({"detail": "This shop is not available."})
        address = Address.objects.filter(pk=v["address_id"], customer=request.user).first()
        if address is None:
            raise ValidationError(
                {"detail": "Choose a delivery address.", "address_id": ["Choose a delivery address."]}
            )
        with transaction.atomic():
            order = services.create_order(
                customer=request.user,
                shop=shop,
                address=address,
                items=v["items"],
                payment_timing=v["payment_timing"],
                mpesa_phone=v["mpesa_phone"],
                delivery_type=v["delivery_type"],
                scheduled_date=v.get("scheduled_date"),
                time_slot=v.get("time_slot"),
                notes=v.get("notes", ""),
            )
        if order.status == S.AWAITING_PAYMENT:
            start_stk_push(order, request.user)
        return self._respond(order, status.HTTP_201_CREATED)

    @extend_schema(request=QuoteInputSerializer, responses=OpenApiTypes.OBJECT)
    @action(detail=False, methods=["post"])
    def quote(self, request):
        """Price check before placing an order: water, bottles, delivery fee, total."""
        data = QuoteInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        shop = get_object_or_404(
            Shop, pk=data.validated_data["shop_id"], verification_status=Shop.Verification.VERIFIED
        )
        address = None
        if data.validated_data.get("address_id"):
            address = get_object_or_404(Address, pk=data.validated_data["address_id"], customer=request.user)
        lines = services.build_lines(shop, data.validated_data["items"]) if data.validated_data["items"] else []
        return Response(price_quote(shop, lines, address))

    @extend_schema(responses=OpenApiTypes.OBJECT)
    @action(detail=False, methods=["get"], url_path="payment-options")
    def payment_options(self, request):
        """Can this customer choose Pay on delivery yet? Is an earlier order still unpaid?"""
        unpaid = services.unpaid_order_for(request.user)
        return Response(
            {
                "pay_on_delivery_allowed": services.customer_has_paid_order(request.user),
                "unpaid_order": {"id": unpaid.id, "reference": unpaid.reference} if unpaid else None,
            }
        )

    @extend_schema(request=ReasonSerializer, responses=OrderSerializer)
    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        order = self._order()
        if order.status not in services.CANCELLABLE:
            raise ValidationError({"detail": "This order can no longer be cancelled. Please call the shop."})
        reason = request.data.get("reason") or "Cancelled by customer"
        with transaction.atomic():
            services.mark_refund_if_paid(order)
            order.cancel_reason = reason
            order.save(update_fields=["cancel_reason", "updated_at"])
            services.transition(order, S.CANCELLED, reason, "customer")
            services.release_bottles(order)
        return self._respond(order)

    @extend_schema(request=ManualCodeSerializer, responses=OrderSerializer)
    @action(detail=True, methods=["post"], url_path="payments/manual")
    def manual_payment(self, request, pk=None):
        """Customer paid to the shop's till by hand and types the M-Pesa code. The shop must confirm it."""
        order = self._order()
        data = ManualCodeSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        code = data.validated_data["code"].upper()
        if order.status != S.DELIVERED or order.payment_status != Order.PaymentStatus.FAILED:
            raise ValidationError({"detail": "Manual payment is only for delivered orders whose M-Pesa prompt failed."})
        if Payment.objects.filter(Q(submitted_code=code) | Q(mpesa_receipt=code)).exists():
            raise ValidationError({"detail": "This M-Pesa code has already been used.", "code": ["Already used."]})
        Payment.objects.create(
            order=order,
            method=Payment.Method.MANUAL_TILL,
            phone=order.mpesa_phone,
            amount=order.total,
            status=Payment.Status.PENDING_VERIFICATION,
            submitted_code=code,
            initiated_by=request.user,
        )
        order.payment_status = Order.PaymentStatus.PENDING_VERIFICATION
        order.save(update_fields=["payment_status", "updated_at"])
        notify(
            order.shop.owner,
            "Check a till payment",
            f"Customer says they paid {order.reference} with code {code}. Confirm it on your till statement.",
            order,
            Notification.Type.PAYMENT,
        )
        return self._respond(order)

    @extend_schema(request=None, responses=OrderSerializer)
    @action(detail=True, methods=["post"], url_path="payments/retry")
    def retry_payment(self, request, pk=None):
        """Send a new M-Pesa prompt after a failed or timed-out one (max 3 after delivery)."""
        order = self._order()
        retry_stk(order, request.user)
        return self._respond(order)

    # ---- Shop owner --------------------------------------------------------
    @extend_schema(request=None, responses=OrderSerializer)
    @action(detail=True, methods=["post"])
    def accept(self, request, pk=None):
        order = self._order()
        services.transition(order, S.ACCEPTED, "", "shop")
        notify(
            order.customer, "Order accepted", f"The shop accepted order {order.reference} and is preparing it.", order
        )
        return self._respond(order)

    @extend_schema(request=ReasonSerializer, responses=OrderSerializer)
    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        reason = (request.data.get("reason") or "").strip()
        if not reason:
            raise ValidationError({"detail": "Give the customer a reason.", "reason": ["Required."]})
        order = self._order()
        with transaction.atomic():
            services.transition(order, S.REJECTED, reason, "shop")
            order.cancel_reason = reason
            order.save(update_fields=["cancel_reason", "updated_at"])
            services.mark_refund_if_paid(order)
            services.release_bottles(order)
        notify(order.customer, "Order rejected", f"Order {order.reference} was rejected: {reason}", order)
        return self._respond(order)

    @extend_schema(request=None, responses=OrderSerializer)
    @action(detail=True, methods=["post"])
    def prepare(self, request, pk=None):
        order = self._order()
        services.transition(order, S.PREPARING, "", "shop")
        return self._respond(order)

    @extend_schema(request=None, responses=OrderSerializer)
    @action(detail=True, methods=["post"])
    def ready(self, request, pk=None):
        order = self._order()
        if not order.rider_id:
            raise ValidationError({"detail": "Assign a rider before marking the order ready."})
        services.transition(order, S.READY, "", "shop")
        return self._respond(order)

    @extend_schema(request=AssignRiderSerializer, responses=OrderSerializer)
    @action(detail=True, methods=["post"], url_path="assign-rider")
    def assign_rider(self, request, pk=None):
        data = AssignRiderSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        order = self._order()
        rider = (
            RiderProfile.objects.filter(pk=data.validated_data["rider_id"], shop=order.shop, is_active=True)
            .select_related("user")
            .first()
        )
        if rider is None:
            raise ValidationError({"detail": "Choose an active rider from your shop."})
        if order.status not in services.ASSIGNABLE:
            raise ValidationError({"detail": "Riders can only be assigned before pickup."})
        order.rider = rider
        order.acknowledged_by_rider = False
        order.save(update_fields=["rider", "acknowledged_by_rider", "updated_at"])
        services.add_event(order, f"Rider assigned: {rider.user.first_name}", "shop")
        notify(
            rider.user,
            "New delivery assigned",
            f"Order {order.reference} to {order.address_snapshot.get('text', '')}.",
            order,
        )
        return self._respond(order)

    # ---- Rider -------------------------------------------------------------
    @extend_schema(request=None, responses=OrderSerializer)
    @action(detail=True, methods=["post"])
    def acknowledge(self, request, pk=None):
        order = self._order()
        order.acknowledged_by_rider = True
        order.save(update_fields=["acknowledged_by_rider", "updated_at"])
        return self._respond(order)

    @extend_schema(request=None, responses=OrderSerializer)
    @action(detail=True, methods=["post"], url_path="pick-up")
    def pick_up(self, request, pk=None):
        order = self._order()
        order.acknowledged_by_rider = True
        order.save(update_fields=["acknowledged_by_rider", "updated_at"])
        services.transition(order, S.OUT_FOR_DELIVERY, "", "rider")
        notify(order.customer, "Your water is on the way", f"Your rider is bringing order {order.reference}.", order)
        return self._respond(order)

    @extend_schema(request=ConfirmDeliverySerializer, responses=OrderSerializer)
    @action(detail=True, methods=["post"], url_path="confirm-delivery")
    def confirm_delivery(self, request, pk=None):
        """Rider taps Delivered. Pay-on-delivery orders get the M-Pesa prompt right away."""
        data = ConfirmDeliverySerializer(data=request.data)
        data.is_valid(raise_exception=True)
        order = self._order()
        empties = data.validated_data["empties_collected"]
        with transaction.atomic():
            services.transition(order, S.DELIVERED, f"Delivered. Empties collected: {empties}", "rider")
            order.empties_collected = empties
            order.save(update_fields=["empties_collected", "updated_at"])
            if order.payment_status == Order.PaymentStatus.PAID:
                services.transition(order, S.PAID, "Already paid before delivery.", "system")
        if order.status == S.DELIVERED:
            start_stk_push(order, request.user)
        return self._respond(order)

    @extend_schema(request=ReasonSerializer, responses=OrderSerializer)
    @action(detail=True, methods=["post"], url_path="fail-delivery")
    def fail_delivery(self, request, pk=None):
        reason = (request.data.get("reason") or "").strip()
        if not reason:
            raise ValidationError({"detail": "Say why the delivery failed.", "reason": ["Required."]})
        order = self._order()
        with transaction.atomic():
            services.transition(order, S.FAILED_DELIVERY, reason, "rider")
            order.cancel_reason = reason
            order.save(update_fields=["cancel_reason", "updated_at"])
            services.mark_refund_if_paid(order)
            services.release_bottles(order)
        notify(order.customer, "Delivery failed", f"We couldn't deliver {order.reference}: {reason}", order)
        return self._respond(order)
