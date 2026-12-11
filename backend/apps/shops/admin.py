from django.contrib import admin, messages

from .models import Product, RiderProfile, Shop, VerificationDocument


class DocumentInline(admin.TabularInline):
    model = VerificationDocument
    extra = 0
    readonly_fields = ["uploaded_at"]


class ProductInline(admin.TabularInline):
    model = Product
    extra = 0
    fields = ["size_litres", "water_price", "bottle_price", "is_available", "bottles_in_stock"]


@admin.register(Shop)
class ShopAdmin(admin.ModelAdmin):
    """Admins review licences here and verify or reject shops."""

    list_display = ["name", "owner", "estate", "verification_status", "rating", "created_at"]
    list_filter = ["verification_status", "estate"]
    search_fields = ["name", "estate", "owner__email"]
    inlines = [DocumentInline, ProductInline]
    actions = ["verify_shops", "suspend_shops"]
    readonly_fields = ["created_at"]

    @admin.action(description="Verify selected shops (they become visible to customers)")
    def verify_shops(self, request, queryset):
        count = queryset.update(verification_status=Shop.Verification.VERIFIED, rejection_reason="")
        self.message_user(request, f"{count} shop(s) verified.", messages.SUCCESS)

    @admin.action(description="Suspend selected shops (hidden from customers)")
    def suspend_shops(self, request, queryset):
        count = queryset.update(verification_status=Shop.Verification.SUSPENDED)
        self.message_user(request, f"{count} shop(s) suspended.", messages.WARNING)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["name", "shop", "water_price", "bottle_price", "is_available", "bottles_in_stock"]
    list_filter = ["is_available", "shop"]


@admin.register(RiderProfile)
class RiderAdmin(admin.ModelAdmin):
    list_display = ["user", "shop", "vehicle", "is_active"]
    list_filter = ["is_active", "shop"]
