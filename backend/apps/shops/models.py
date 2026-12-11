import datetime

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone

from apps.core.validators import validate_kenyan_phone


class Shop(models.Model):
    class Verification(models.TextChoices):
        PENDING = "pending", "Pending review"
        VERIFIED = "verified", "Verified"
        REJECTED = "rejected", "Rejected"
        SUSPENDED = "suspended", "Suspended"

    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="shop")
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    estate = models.CharField(max_length=80, db_index=True)
    address = models.CharField(max_length=200)
    phone = models.CharField(max_length=12, validators=[validate_kenyan_phone])
    lat = models.FloatField(validators=[MinValueValidator(-5), MaxValueValidator(5)])
    lng = models.FloatField(validators=[MinValueValidator(33), MaxValueValidator(42)])
    opening_time = models.TimeField(default=datetime.time(7, 0))
    closing_time = models.TimeField(default=datetime.time(20, 0))
    # Delivery fee = base fee for the first `delivery_base_km`, then a rate per extra km.
    delivery_base_fee = models.PositiveIntegerField(default=30)
    delivery_base_km = models.DecimalField(max_digits=4, decimal_places=1, default=1)
    delivery_fee_per_km = models.PositiveIntegerField(default=20)
    delivery_radius_km = models.DecimalField(max_digits=4, decimal_places=1, default=5)
    till_number = models.CharField(max_length=10, blank=True, help_text="Shown to customers if the M-Pesa prompt fails")
    verification_status = models.CharField(
        max_length=20, choices=Verification.choices, default=Verification.PENDING, db_index=True
    )
    rejection_reason = models.TextField(blank=True)
    rating = models.DecimalField(max_digits=2, decimal_places=1, default=0)
    reviews_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name

    @property
    def is_verified(self):
        return self.verification_status == self.Verification.VERIFIED

    def is_open(self, at=None):
        now = timezone.localtime(at).time()  # Nairobi time
        return self.opening_time <= now < self.closing_time


def document_upload_path(instance, filename):
    return f"shop-documents/{instance.shop_id}/{filename}"


class VerificationDocument(models.Model):
    """Licences a shop uploads; an admin checks them in Django Admin."""

    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name="documents")
    type = models.CharField(max_length=80)
    file = models.FileField(upload_to=document_upload_path)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["uploaded_at"]

    def __str__(self):
        return f"{self.shop}: {self.type}"


class Product(models.Model):
    """One water size sold by a shop, with separate water and bottle prices."""

    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name="products")
    name = models.CharField(max_length=80, blank=True)
    size_litres = models.DecimalField(
        max_digits=4, decimal_places=1, validators=[MinValueValidator(1), MaxValueValidator(30)]
    )
    water_price = models.PositiveIntegerField(help_text="Ksh for the water only (refill)")
    bottle_price = models.PositiveIntegerField(default=0, help_text="Ksh extra for a new bottle")
    is_available = models.BooleanField(default=True)
    bottles_in_stock = models.PositiveIntegerField(default=0)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["size_litres"]
        constraints = [models.UniqueConstraint(fields=["shop", "size_litres"], name="unique_size_per_shop")]

    def save(self, *args, **kwargs):
        self.name = f"{self.size_display} L drinking water"
        super().save(*args, **kwargs)

    @property
    def size_display(self):
        size = float(self.size_litres)
        return f"{size:g}"

    def __str__(self):
        return f"{self.shop.name}: {self.name}"


class RiderProfile(models.Model):
    """A rider delivers for one shop. The shop owner adds and assigns riders."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="rider_profile")
    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name="riders")
    vehicle = models.CharField(max_length=80, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.user.name} ({self.shop.name})"
