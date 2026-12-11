import datetime

from django.db.models import Count, F, Q, Sum
from django.db.models.functions import TruncDate
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, mixins, permissions, status, viewsets
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsRider, IsShopOwner
from apps.core.pricing import distance_km
from apps.orders.models import Order, OrderItem

from .models import Product, RiderProfile, Shop, VerificationDocument
from .serializers import (
    DocumentUploadSerializer,
    OwnerShopSerializer,
    ProductSerializer,
    PublicShopSerializer,
    RiderMeSerializer,
    RiderSerializer,
    RiderUpdateSerializer,
)


def verified_shops():
    return Shop.objects.filter(verification_status=Shop.Verification.VERIFIED).prefetch_related("products")


@extend_schema(
    parameters=[
        OpenApiParameter("estate", str, description="Exact estate name, e.g. Kahawa West"),
        OpenApiParameter("size", float, description="Only shops selling this size (litres) right now"),
        OpenApiParameter("open_now", bool, description="Only shops open at this moment"),
        OpenApiParameter("lat", float, description="With lng: adds distance_km and allows ordering=distance"),
        OpenApiParameter("lng", float),
    ]
)
class ShopViewSet(viewsets.ReadOnlyModelViewSet):
    """Public shop discovery. Customers only ever see verified shops."""

    queryset = Shop.objects.none()
    serializer_class = PublicShopSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []  # public: works with or without a token
    search_fields = ["name", "estate"]
    ordering_fields = ["name", "rating", "created_at"]
    ordering = ["-rating", "name"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # Swagger builds docs without a user
            return self.queryset
        qs = verified_shops()
        params = self.request.query_params
        if params.get("estate"):
            qs = qs.filter(estate__iexact=params["estate"])
        if params.get("size"):
            try:
                qs = qs.filter(products__size_litres=float(params["size"]), products__is_available=True).distinct()
            except ValueError as exc:
                raise ValidationError({"detail": "size must be a number, e.g. 20"}) from exc
        if params.get("open_now") in ("1", "true", "True"):
            now = timezone.localtime().time()
            qs = qs.filter(opening_time__lte=now, closing_time__gt=now)
        return qs

    def list(self, request, *args, **kwargs):
        lat, lng = request.query_params.get("lat"), request.query_params.get("lng")
        if not (lat and lng):
            return super().list(request, *args, **kwargs)
        # Distance sorting happens in Python: fine for hundreds of shops.
        shops = list(self.filter_queryset(self.get_queryset()))
        rows = []
        for shop in shops:
            data = self.get_serializer(shop).data
            data["distance_km"] = distance_km(float(lat), float(lng), shop.lat, shop.lng)
            rows.append(data)
        if request.query_params.get("ordering") == "distance":
            rows.sort(key=lambda r: r["distance_km"])
        page = self.paginate_queryset(rows)
        return self.get_paginated_response(page) if page is not None else Response(rows)


class ShopProductListView(generics.ListAPIView):
    queryset = Product.objects.none()
    serializer_class = ProductSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    pagination_class = None
    filter_backends = []

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # Swagger builds docs without a user
            return self.queryset
        shop = get_object_or_404(verified_shops(), pk=self.kwargs["shop_id"])
        return shop.products.all()


class ShopProductDetailView(generics.RetrieveAPIView):
    serializer_class = ProductSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get_object(self):
        shop = get_object_or_404(verified_shops(), pk=self.kwargs["shop_id"])
        return get_object_or_404(shop.products, pk=self.kwargs["pk"])


# ---------------------------------------------------------------------------
# Shop owner: "my shop"
# ---------------------------------------------------------------------------
def owner_shop(request):
    shop = Shop.objects.filter(owner=request.user).prefetch_related("products", "documents").first()
    if shop is None:
        raise NotFound("You have not created a shop yet.")
    return shop


class MyShopView(APIView):
    """GET your shop, POST to create it (starts as "pending"), PATCH to edit it."""

    permission_classes = [IsShopOwner]
    serializer_class = OwnerShopSerializer

    def get(self, request):
        return Response(OwnerShopSerializer(owner_shop(request), context={"request": request}).data)

    def post(self, request):
        if Shop.objects.filter(owner=request.user).exists():
            raise ValidationError({"detail": "You already have a shop."})
        serializer = OwnerShopSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        shop = serializer.save(owner=request.user, verification_status=Shop.Verification.PENDING)
        return Response(OwnerShopSerializer(shop, context={"request": request}).data, status=status.HTTP_201_CREATED)

    def patch(self, request):
        serializer = OwnerShopSerializer(
            owner_shop(request), data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class MyShopDocumentView(APIView):
    """Upload a licence (multipart form: type + file). Replaces the old file of that type."""

    permission_classes = [IsShopOwner]
    parser_classes = [MultiPartParser, FormParser]

    @extend_schema(request=DocumentUploadSerializer, responses=OwnerShopSerializer)
    def post(self, request):
        shop = owner_shop(request)
        serializer = DocumentUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        doc_type = serializer.validated_data["type"]
        for old in shop.documents.filter(type=doc_type):
            old.file.delete(save=False)
            old.delete()
        VerificationDocument.objects.create(shop=shop, type=doc_type, file=serializer.validated_data["file"])
        if shop.verification_status == Shop.Verification.REJECTED:
            # New documents send the shop back for review.
            shop.verification_status = Shop.Verification.PENDING
            shop.rejection_reason = ""
            shop.save(update_fields=["verification_status", "rejection_reason"])
        return Response(
            OwnerShopSerializer(owner_shop(request), context={"request": request}).data, status=status.HTTP_201_CREATED
        )


class MyProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.none()  # real list comes from get_queryset (helps Swagger)
    serializer_class = ProductSerializer
    permission_classes = [IsShopOwner]
    pagination_class = None

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # Swagger builds docs without a user
            return self.queryset
        return Product.objects.filter(shop__owner=self.request.user)

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.request.user.is_authenticated and getattr(self.request.user, "role", None) == "shop_owner":
            context["shop"] = Shop.objects.filter(owner=self.request.user).first()
        return context

    def perform_create(self, serializer):
        serializer.save(shop=owner_shop(self.request))

    def destroy(self, request, *args, **kwargs):
        product = self.get_object()
        if product.shop.schedules.filter(items__product=product, is_active=True).exists():
            # Keep history safe: hide the product instead of deleting it.
            product.is_available = False
            product.save(update_fields=["is_available"])
            return Response(status=status.HTTP_204_NO_CONTENT)
        product.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MyRiderViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """The shop's riders. Adding a rider creates their login and returns a one-time password."""

    queryset = RiderProfile.objects.none()
    permission_classes = [IsShopOwner]
    pagination_class = None
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # Swagger builds docs without a user
            return self.queryset
        return RiderProfile.objects.filter(shop__owner=self.request.user).select_related("user")

    def get_serializer_class(self):
        return RiderUpdateSerializer if self.action == "partial_update" else RiderSerializer

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.action == "create":
            context["shop"] = owner_shop(self.request)
        return context

    def partial_update(self, request, *args, **kwargs):
        super().partial_update(request, *args, **kwargs)
        return Response(RiderSerializer(self.get_object()).data)


class SalesSummaryView(APIView):
    """Totals for the last N days (default 7). Only paid orders count as revenue."""

    permission_classes = [IsShopOwner]

    @extend_schema(parameters=[OpenApiParameter("days", int, description="7, 30 or 90")], responses=OpenApiTypes.OBJECT)
    def get(self, request):
        shop = owner_shop(request)
        try:
            days = max(1, min(int(request.query_params.get("days", 7)), 366))
        except ValueError:
            days = 7
        today = timezone.localdate()
        since_date = today - datetime.timedelta(days=days - 1)
        since = timezone.make_aware(datetime.datetime.combine(since_date, datetime.time.min))
        orders = Order.objects.filter(shop=shop, created_at__gte=since).exclude(status=Order.Status.AWAITING_PAYMENT)
        paid = orders.filter(status=Order.Status.PAID)
        totals = paid.aggregate(revenue=Sum("total"), fees=Sum("delivery_fee"))
        items = OrderItem.objects.filter(order__in=paid)
        by_product = (
            items.values("size_litres")
            .order_by("size_litres")
            .annotate(
                qty=Sum("quantity"),
                water_revenue=Sum(F("water_unit_price") * F("quantity")),
                bottles_sold=Sum("quantity", filter=Q(with_bottle=True)),
                bottle_revenue=Sum(F("bottle_unit_price") * F("quantity"), filter=Q(with_bottle=True)),
            )
        )
        litres = sum(float(r["size_litres"]) * r["qty"] for r in by_product)
        per_day = {
            r["day"]: r
            for r in paid.annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(orders=Count("id"), revenue=Sum("total"))
        }
        by_day = []
        for n in range(days):
            day = since_date + datetime.timedelta(days=n)
            row = per_day.get(day, {})
            by_day.append({"date": day.isoformat(), "orders": row.get("orders", 0), "revenue": row.get("revenue") or 0})
        unpaid = orders.filter(status=Order.Status.DELIVERED).exclude(payment_status=Order.PaymentStatus.PAID)
        return Response(
            {
                "days": days,
                "revenue": totals["revenue"] or 0,
                "delivery_fees": totals["fees"] or 0,
                "orders_count": orders.count(),
                "paid_count": paid.count(),
                "cancelled_count": orders.filter(
                    status__in=[Order.Status.REJECTED, Order.Status.CANCELLED, Order.Status.FAILED_DELIVERY]
                ).count(),
                "litres_delivered": round(litres, 1),
                "by_product": [
                    {
                        "size_litres": float(r["size_litres"]),
                        "quantity": r["qty"],
                        "water_revenue": r["water_revenue"] or 0,
                        "bottles_sold": r["bottles_sold"] or 0,
                        "bottle_revenue": r["bottle_revenue"] or 0,
                    }
                    for r in by_product
                ],
                "by_day": by_day,
                "unpaid_amount": unpaid.aggregate(s=Sum("total"))["s"] or 0,
                "unpaid_orders": list(unpaid.values("id", "reference", "total", "payment_status")),
            }
        )


class RiderMeView(generics.RetrieveAPIView):
    serializer_class = RiderMeSerializer
    permission_classes = [IsRider]

    def get_object(self):
        rider = RiderProfile.objects.filter(user=self.request.user).select_related("shop").first()
        if rider is None:
            raise NotFound("You are not linked to a shop yet.")
        return rider
