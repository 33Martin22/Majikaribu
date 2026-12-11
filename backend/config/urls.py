"""All API routes live under /api/v1/. Swagger docs: /api/v1/docs/"""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from apps.accounts.views import AddressViewSet, ChangePasswordView, LoginView, MeView, RegisterView
from apps.notifications.views import NotificationViewSet
from apps.orders.views import OrderViewSet
from apps.payments.views import MpesaCallbackView, PaymentViewSet
from apps.schedules.views import ScheduleViewSet
from apps.shops.views import (
    MyProductViewSet,
    MyRiderViewSet,
    MyShopDocumentView,
    MyShopView,
    RiderMeView,
    SalesSummaryView,
    ShopProductDetailView,
    ShopProductListView,
    ShopViewSet,
)

router = DefaultRouter()
router.register("shops", ShopViewSet, basename="shop")
router.register("my-shop/products", MyProductViewSet, basename="my-product")
router.register("my-shop/riders", MyRiderViewSet, basename="my-rider")
router.register("addresses", AddressViewSet, basename="address")
router.register("orders", OrderViewSet, basename="order")
router.register("payments", PaymentViewSet, basename="payment")
router.register("schedules", ScheduleViewSet, basename="schedule")
router.register("notifications", NotificationViewSet, basename="notification")

api = [
    path("auth/register/", RegisterView.as_view(), name="register"),
    path("auth/token/", LoginView.as_view(), name="token"),
    path("auth/token/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("auth/me/", MeView.as_view(), name="me"),
    path("auth/change-password/", ChangePasswordView.as_view(), name="change-password"),
    path("shops/<int:shop_id>/products/", ShopProductListView.as_view(), name="shop-products"),
    path("shops/<int:shop_id>/products/<int:pk>/", ShopProductDetailView.as_view(), name="shop-product"),
    path("my-shop/", MyShopView.as_view(), name="my-shop"),
    path("my-shop/documents/", MyShopDocumentView.as_view(), name="my-shop-documents"),
    path("my-shop/sales/summary/", SalesSummaryView.as_view(), name="sales-summary"),
    path("rider/me/", RiderMeView.as_view(), name="rider-me"),
    path("payments/mpesa/callback/<str:secret>/", MpesaCallbackView.as_view(), name="mpesa-callback"),
    path("", include(router.urls)),
    path("schema/", SpectacularAPIView.as_view(), name="schema"),
    path("docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="docs"),
    path("redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
]


def health(_request):
    return JsonResponse({"status": "ok", "service": "MajiKaribu API"})


admin.site.site_header = "MajiKaribu admin"
admin.site.site_title = "MajiKaribu admin"
admin.site.index_title = "Verify shops, follow orders and payments"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include(api)),
    path("health/", health),
]
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
