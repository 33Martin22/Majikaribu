from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models

from apps.core.validators import normalize_kenyan_phone, validate_kenyan_phone


class UserManager(BaseUserManager):
    """Users log in with their email address instead of a username."""

    use_in_migrations = True

    def _create_user(self, email, password, **extra):
        if not email:
            raise ValueError("Email is required.")
        email = self.normalize_email(email).lower()
        if extra.get("phone"):
            extra["phone"] = normalize_kenyan_phone(extra["phone"]) or extra["phone"]
        user = self.model(email=email, **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create_user(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.update(is_staff=True, is_superuser=True, role=User.Role.ADMIN)
        return self._create_user(email, password, **extra)


class User(AbstractUser):
    class Role(models.TextChoices):
        CUSTOMER = "customer", "Customer"
        SHOP_OWNER = "shop_owner", "Shop owner"
        RIDER = "rider", "Rider"
        ADMIN = "admin", "Administrator"

    username = None
    email = models.EmailField("email address", unique=True)
    phone = models.CharField(
        max_length=12,
        unique=True,
        null=True,
        blank=True,
        validators=[validate_kenyan_phone],
        help_text="M-Pesa format, e.g. 254712345678",
    )
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CUSTOMER)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["first_name", "last_name"]

    objects = UserManager()

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.get_full_name() or self.email} ({self.get_role_display()})"

    @property
    def name(self):
        return self.get_full_name() or self.email


class Address(models.Model):
    """A customer's delivery address. GPS points are used for the delivery fee."""

    customer = models.ForeignKey(User, on_delete=models.CASCADE, related_name="addresses")
    label = models.CharField(max_length=40, default="Home")
    estate = models.CharField(max_length=80)
    building = models.CharField(max_length=120)
    house_no = models.CharField(max_length=40, blank=True)
    landmark = models.CharField(max_length=160, blank=True)
    lat = models.FloatField(null=True, blank=True)
    lng = models.FloatField(null=True, blank=True)
    is_default = models.BooleanField(default=False)

    class Meta:
        ordering = ["-is_default", "id"]
        verbose_name_plural = "addresses"

    def __str__(self):
        return f"{self.label}: {self.text}"

    @property
    def text(self):
        parts = [self.building, f"House {self.house_no}" if self.house_no else "", self.estate]
        return ", ".join(p for p in parts if p)
