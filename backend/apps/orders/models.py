from django.conf import settings
from django.db import models


class Order(models.Model):
    class Status(models.TextChoices):
        AWAITING_PAYMENT = "awaiting_payment", "Awaiting payment"  # pay-now orders, before M-Pesa confirms
        PENDING = "pending", "Pending"
        ACCEPTED = "accepted", "Accepted"
        PREPARING = "preparing", "Preparing"
        READY = "ready", "Ready for pickup"
        OUT_FOR_DELIVERY = "out_for_delivery", "Out for delivery"
        DELIVERED = "delivered", "Delivered"
        PAID = "paid", "Paid"
        REJECTED = "rejected", "Rejected"
        CANCELLED = "cancelled", "Cancelled"
        FAILED_DELIVERY = "failed_delivery", "Delivery failed"

    class PaymentStatus(models.TextChoices):
        UNPAID = "unpaid", "Unpaid"
        PENDING = "pending", "Awaiting PIN"
        PENDING_VERIFICATION = "pending_verification", "Checking till payment"
        PAID = "paid", "Paid"
        FAILED = "failed", "Payment failed"
        REFUND_DUE = "refund_due", "Refund due"

    class Timing(models.TextChoices):
        PAY_NOW = "pay_now", "Paid before delivery"
        ON_DELIVERY = "on_delivery", "Pay on delivery"

    class DeliveryType(models.TextChoices):
        ASAP = "asap", "As soon as possible"
        SCHEDULED = "scheduled", "Scheduled"

    reference = models.CharField(max_length=20, unique=True, blank=True)
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders")
    shop = models.ForeignKey("shops.Shop", on_delete=models.PROTECT, related_name="orders")
    address = models.ForeignKey(
        "accounts.Address", on_delete=models.SET_NULL, null=True, blank=True, related_name="orders"
    )
    # A copy of the address at order time, so history never changes.
    address_snapshot = models.JSONField(default=dict)
    rider = models.ForeignKey(
        "shops.RiderProfile", on_delete=models.SET_NULL, null=True, blank=True, related_name="orders"
    )
    schedule = models.ForeignKey(
        "schedules.Schedule", on_delete=models.SET_NULL, null=True, blank=True, related_name="orders"
    )

    water_total = models.PositiveIntegerField(default=0)
    bottle_total = models.PositiveIntegerField(default=0)
    distance_km = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    delivery_fee = models.PositiveIntegerField(default=0)
    total = models.PositiveIntegerField(default=0)

    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True)
    payment_status = models.CharField(max_length=24, choices=PaymentStatus.choices, default=PaymentStatus.UNPAID)
    payment_timing = models.CharField(max_length=12, choices=Timing.choices, default=Timing.ON_DELIVERY)
    mpesa_phone = models.CharField(max_length=12)

    delivery_type = models.CharField(max_length=10, choices=DeliveryType.choices, default=DeliveryType.ASAP)
    scheduled_date = models.DateField(null=True, blank=True)
    time_slot = models.CharField(max_length=20, blank=True, null=True)
    notes = models.CharField(max_length=300, blank=True)
    cancel_reason = models.CharField(max_length=300, blank=True)
    empties_collected = models.PositiveSmallIntegerField(null=True, blank=True)
    acknowledged_by_rider = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["shop", "status"]),
            models.Index(fields=["rider", "status"]),
            models.Index(fields=["customer", "created_at"]),
        ]

    def __str__(self):
        return self.reference or f"Order {self.pk}"

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.reference:
            # MK-YYMM-0001: year and month the order was placed, then its number.
            self.reference = f"MK-{self.created_at:%y%m}-{self.pk:04d}"
            super().save(update_fields=["reference"])


class OrderItem(models.Model):
    """One line of an order. Prices are copied so later price changes never alter history."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey("shops.Product", on_delete=models.SET_NULL, null=True, related_name="+")
    name = models.CharField(max_length=80)
    size_litres = models.DecimalField(max_digits=4, decimal_places=1)
    quantity = models.PositiveSmallIntegerField()
    with_bottle = models.BooleanField(default=False)
    water_unit_price = models.PositiveIntegerField()
    bottle_unit_price = models.PositiveIntegerField(default=0)
    line_total = models.PositiveIntegerField()

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.quantity} × {self.name}"


class OrderEvent(models.Model):
    """Status history: powers the tracking timeline and is an audit trail."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="events")
    status = models.CharField(max_length=20, choices=Order.Status.choices)
    note = models.CharField(max_length=300, blank=True)
    actor = models.CharField(max_length=20, blank=True)  # customer / shop / rider / system
    at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["at", "id"]
