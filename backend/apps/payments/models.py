from django.conf import settings
from django.db import models


class Payment(models.Model):
    """One payment attempt for an order. An order can have several; at most one succeeds.

    Only two things can make a payment "success":
    1. Safaricom (STK callback or transaction status query), or
    2. the shop owner confirming a manual till code.
    Riders and customers never can.
    """

    class Method(models.TextChoices):
        STK_PUSH = "stk_push", "M-Pesa prompt"
        MANUAL_TILL = "manual_till", "Till number (manual)"

    class Status(models.TextChoices):
        PENDING = "pending", "Waiting for PIN"
        SUCCESS = "success", "Successful"
        FAILED = "failed", "Failed"
        TIMEOUT = "timeout", "Timed out"
        PENDING_VERIFICATION = "pending_verification", "Awaiting shop check"
        REJECTED = "rejected", "Code rejected"

    order = models.ForeignKey("orders.Order", on_delete=models.CASCADE, related_name="payments")
    method = models.CharField(max_length=12, choices=Method.choices, default=Method.STK_PUSH)
    phone = models.CharField(max_length=12)
    amount = models.PositiveIntegerField()
    status = models.CharField(max_length=24, choices=Status.choices, default=Status.PENDING, db_index=True)
    merchant_request_id = models.CharField(max_length=64, blank=True)
    checkout_request_id = models.CharField(max_length=64, unique=True, null=True, blank=True)
    mpesa_receipt = models.CharField(max_length=20, unique=True, null=True, blank=True)
    result_code = models.IntegerField(null=True, blank=True)
    result_desc = models.CharField(max_length=255, blank=True)
    raw_callback = models.JSONField(null=True, blank=True)
    submitted_code = models.CharField(max_length=20, unique=True, null=True, blank=True)
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    initiated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    # Simulate mode only (no real Safaricom): when and how the fake prompt resolves.
    simulate_resolve_at = models.DateTimeField(null=True, blank=True)
    simulate_outcome = models.CharField(max_length=10, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self):
        return f"{self.order} · {self.get_method_display()} · {self.status}"
