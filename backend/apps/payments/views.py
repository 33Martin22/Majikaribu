import hmac
import logging

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, permissions, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.core.permissions import IsShopOwner
from apps.notifications.models import Notification, notify
from apps.orders.models import Order
from apps.orders.serializers import OrderSerializer, PaymentListSerializer
from apps.orders.services import mark_order_paid
from apps.orders.views import scoped_orders

from . import mpesa
from .models import Payment
from .services import apply_stk_result, refresh_payment

logger = logging.getLogger(__name__)


class VerifySerializer(serializers.Serializer):
    approve = serializers.BooleanField()


class PaymentViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Payment history. Customers see their own; shop owners see their shop's."""

    queryset = Payment.objects.none()
    serializer_class = PaymentListSerializer
    ordering_fields = ["created_at", "amount"]
    ordering = ["-created_at"]
    filterset_fields = ["status", "method"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # Swagger builds docs without a user
            return self.queryset
        user = self.request.user
        qs = Payment.objects.select_related("order", "order__shop")
        if user.role == User.Role.CUSTOMER:
            return qs.filter(order__customer=user)
        if user.role == User.Role.SHOP_OWNER:
            return qs.filter(order__shop__owner=user)
        if user.role == User.Role.RIDER:
            return qs.filter(order__rider__user=user)
        if user.is_staff:
            return qs
        return qs.none()

    @extend_schema(request=VerifySerializer, responses=OrderSerializer)
    @action(detail=True, methods=["post"], permission_classes=[IsShopOwner])
    def verify(self, request, pk=None):
        """Shop owner confirms (approve=true) or rejects a till code after checking their M-Pesa statement."""
        data = VerifySerializer(data=request.data)
        data.is_valid(raise_exception=True)
        with transaction.atomic():
            payment = (
                Payment.objects.select_for_update()
                .select_related("order", "order__shop")
                .filter(pk=pk, order__shop__owner=request.user)
                .first()
            )
            if payment is None:
                raise NotFound("Payment not found.")
            if payment.status != Payment.Status.PENDING_VERIFICATION:
                raise ValidationError({"detail": "This payment was already checked."})
            order = payment.order
            payment.verified_by = request.user
            payment.verified_at = payment.completed_at = timezone.now()
            if data.validated_data["approve"]:
                payment.status = Payment.Status.SUCCESS
                payment.mpesa_receipt = payment.submitted_code
                payment.result_desc = "Confirmed by shop on till statement."
                payment.save()
                mark_order_paid(order, f"Till payment {payment.submitted_code} confirmed by the shop.")
                notify(
                    order.customer,
                    "Payment confirmed",
                    f"{order.shop.name} confirmed your till payment for {order.reference}.",
                    order,
                    Notification.Type.PAYMENT,
                )
            else:
                payment.status = Payment.Status.REJECTED
                payment.result_desc = "Shop could not find this code on its till statement."
                payment.save()
                order.payment_status = Order.PaymentStatus.FAILED
                order.save(update_fields=["payment_status", "updated_at"])
                notify(
                    order.customer,
                    "Till payment not found",
                    f"{order.shop.name} could not find code {payment.submitted_code}. Check the code or pay again.",
                    order,
                    Notification.Type.PAYMENT,
                )
        order = scoped_orders(request.user).get(pk=order.pk)
        return Response(OrderSerializer(order, context={"request": request}).data)

    @extend_schema(request=None, responses=PaymentListSerializer)
    @action(detail=True, methods=["post"])
    def query(self, request, pk=None):
        """Ask Safaricom for the result of a prompt that has had no callback (transaction status query)."""
        payment = self.get_object()
        refresh_payment(payment)
        payment.refresh_from_db()
        return Response(PaymentListSerializer(payment).data)


class MpesaCallbackView(APIView):
    """Safaricom POSTs the STK Push result here.

    Security:
    - The URL contains MPESA_CALLBACK_SECRET, so only Safaricom (who we gave the URL) knows it.
    - We only trust callbacks for CheckoutRequestIDs we created.
    - Duplicate callbacks are ignored (idempotent).
    - We always answer 200 with ResultCode 0 so Safaricom stops retrying.
    """

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = []

    @extend_schema(request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT)
    def post(self, request, secret):
        expected = settings.MPESA["CALLBACK_SECRET"]
        if not expected or not hmac.compare_digest(str(secret), str(expected)):
            logger.warning("M-Pesa callback with a wrong secret was refused.")
            return Response({"ResultCode": 1, "ResultDesc": "Rejected"}, status=status.HTTP_403_FORBIDDEN)
        try:
            data = mpesa.parse_callback(request.data)
        except (KeyError, TypeError, ValueError):
            logger.warning("Malformed M-Pesa callback: %s", request.data)
            return Response({"ResultCode": 0, "ResultDesc": "Accepted"})
        payment = Payment.objects.filter(checkout_request_id=data["checkout_request_id"]).first()
        if payment is None:
            logger.warning("Callback for unknown CheckoutRequestID %s", data["checkout_request_id"])
            return Response({"ResultCode": 0, "ResultDesc": "Accepted"})
        if data["result_code"] == 0 and data["amount"] is not None and int(float(data["amount"])) != payment.amount:
            logger.error("Amount mismatch on %s: paid %s, expected %s", payment.pk, data["amount"], payment.amount)
            apply_stk_result(payment, 1, f"Amount mismatch: paid {data['amount']}", data["receipt"], request.data)
            return Response({"ResultCode": 0, "ResultDesc": "Accepted"})
        apply_stk_result(payment, data["result_code"], data["result_desc"], data["receipt"], request.data)
        return Response({"ResultCode": 0, "ResultDesc": "Accepted"})
