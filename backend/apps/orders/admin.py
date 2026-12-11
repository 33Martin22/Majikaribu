from django.contrib import admin

from apps.payments.models import Payment

from .models import Order, OrderEvent, OrderItem


class ItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    can_delete = False
    readonly_fields = [f.name for f in OrderItem._meta.fields]


class EventInline(admin.TabularInline):
    model = OrderEvent
    extra = 0
    can_delete = False
    readonly_fields = ["status", "note", "actor", "at"]


class PaymentInline(admin.TabularInline):
    model = Payment
    extra = 0
    can_delete = False
    fields = ["method", "status", "amount", "phone", "mpesa_receipt", "submitted_code", "result_desc", "created_at"]
    readonly_fields = fields


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    """Read-mostly: status changes go through the app so the rules are always applied."""

    list_display = ["reference", "customer", "shop", "status", "payment_status", "total", "created_at"]
    list_filter = ["status", "payment_status", "payment_timing", "shop"]
    search_fields = ["reference", "customer__email", "customer__phone"]
    date_hierarchy = "created_at"
    inlines = [ItemInline, EventInline, PaymentInline]
    readonly_fields = [f.name for f in Order._meta.fields]

    def has_add_permission(self, request):
        return False
