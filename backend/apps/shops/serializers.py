import os
import secrets

from django.db import transaction
from rest_framework import serializers
from rest_framework.validators import UniqueValidator

from apps.accounts.models import User
from apps.accounts.serializers import PhoneField
from apps.orders.models import Order

from .models import Product, RiderProfile, Shop, VerificationDocument

HHMM = "%H:%M"


class DocumentSerializer(serializers.ModelSerializer):
    file = serializers.SerializerMethodField()
    url = serializers.FileField(source="file", read_only=True)

    class Meta:
        model = VerificationDocument
        fields = ["type", "file", "url", "uploaded_at"]

    def get_file(self, obj) -> str:
        return os.path.basename(obj.file.name)


class PublicShopSerializer(serializers.ModelSerializer):
    """What customers see. `sizes` and `starting_price` help the shop cards."""

    owner_id = serializers.IntegerField(read_only=True)
    opening_time = serializers.TimeField(format=HHMM)
    closing_time = serializers.TimeField(format=HHMM)
    sizes = serializers.SerializerMethodField()
    starting_price = serializers.SerializerMethodField()
    is_open = serializers.SerializerMethodField()

    class Meta:
        model = Shop
        fields = [
            "id",
            "owner_id",
            "name",
            "description",
            "estate",
            "address",
            "phone",
            "lat",
            "lng",
            "opening_time",
            "closing_time",
            "delivery_base_fee",
            "delivery_base_km",
            "delivery_fee_per_km",
            "delivery_radius_km",
            "till_number",
            "verification_status",
            "rating",
            "reviews_count",
            "created_at",
            "sizes",
            "starting_price",
            "is_open",
        ]

    def _products(self, obj):
        # Uses prefetch_related("products") from the view when available.
        return list(obj.products.all())

    def get_sizes(self, obj) -> list[float]:
        return [float(p.size_litres) for p in self._products(obj) if p.is_available]

    def get_starting_price(self, obj) -> int | None:
        prices = [p.water_price for p in self._products(obj)]
        return min(prices) if prices else None

    def get_is_open(self, obj) -> bool:
        return obj.is_open()


class OwnerShopSerializer(PublicShopSerializer):
    """The shop owner's own view, with documents and the rejection reason."""

    phone = PhoneField()
    documents = DocumentSerializer(many=True, read_only=True)

    class Meta(PublicShopSerializer.Meta):
        fields = PublicShopSerializer.Meta.fields + ["documents", "rejection_reason"]
        read_only_fields = ["verification_status", "rating", "reviews_count", "rejection_reason", "created_at"]

    def validate(self, attrs):
        opening = attrs.get("opening_time", getattr(self.instance, "opening_time", None))
        closing = attrs.get("closing_time", getattr(self.instance, "closing_time", None))
        if opening and closing and opening >= closing:
            raise serializers.ValidationError({"closing_time": ["Closing time must be after opening time."]})
        return attrs


class DocumentUploadSerializer(serializers.Serializer):
    type = serializers.CharField(max_length=80)
    file = serializers.FileField()

    ALLOWED = {".pdf", ".jpg", ".jpeg", ".png"}
    MAX_BYTES = 5 * 1024 * 1024

    def validate_file(self, value):
        ext = os.path.splitext(value.name)[1].lower()
        if ext not in self.ALLOWED:
            raise serializers.ValidationError("Upload a PDF, JPG or PNG file.")
        if value.size > self.MAX_BYTES:
            raise serializers.ValidationError("The file is larger than 5 MB.")
        return value


class ProductSerializer(serializers.ModelSerializer):
    shop_id = serializers.IntegerField(read_only=True)

    class Meta:
        model = Product
        fields = [
            "id",
            "shop_id",
            "name",
            "size_litres",
            "water_price",
            "bottle_price",
            "is_available",
            "bottles_in_stock",
            "description",
        ]
        read_only_fields = ["name"]

    def validate_size_litres(self, value):
        shop = self.context["shop"]
        duplicate = Product.objects.filter(shop=shop, size_litres=value)
        if self.instance:
            duplicate = duplicate.exclude(pk=self.instance.pk)
        if duplicate.exists():
            raise serializers.ValidationError(f"You already sell {float(value):g} L. Edit that product instead.")
        return value


class RiderSerializer(serializers.ModelSerializer):
    """A rider as the shop owner sees them. Creating one also creates their login."""

    user_id = serializers.IntegerField(read_only=True)
    shop_id = serializers.IntegerField(read_only=True)
    name = serializers.CharField(source="user.name", read_only=True)
    first_name = serializers.CharField(source="user.first_name")
    last_name = serializers.CharField(source="user.last_name", write_only=True)
    phone = PhoneField(
        source="user.phone",
        validators=[UniqueValidator(User.objects.all(), message="A user with that phone already exists.")],
    )
    email = serializers.EmailField(
        source="user.email",
        validators=[
            UniqueValidator(User.objects.all(), message="A user with that email already exists.", lookup="iexact")
        ],
    )
    active_deliveries = serializers.SerializerMethodField()

    class Meta:
        model = RiderProfile
        fields = [
            "id",
            "user_id",
            "shop_id",
            "vehicle",
            "is_active",
            "name",
            "first_name",
            "last_name",
            "phone",
            "email",
            "active_deliveries",
        ]

    def get_active_deliveries(self, obj) -> int:
        return obj.orders.filter(status__in=[Order.Status.READY, Order.Status.OUT_FOR_DELIVERY]).count()

    @transaction.atomic
    def create(self, validated_data):
        user_data = validated_data.pop("user")
        # The rider gets a one-time password to log in with; the shop owner passes it on.
        temporary_password = f"maji-{secrets.token_urlsafe(6)}"
        user = User.objects.create_user(
            email=user_data["email"].lower(),
            password=temporary_password,
            role=User.Role.RIDER,
            first_name=user_data["first_name"],
            last_name=user_data["last_name"],
            phone=user_data["phone"],
        )
        rider = RiderProfile.objects.create(user=user, shop=self.context["shop"], **validated_data)
        rider.temporary_password = temporary_password
        return rider

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if getattr(instance, "temporary_password", None):
            data["temporary_password"] = instance.temporary_password
        return data


class RiderUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = RiderProfile
        fields = ["vehicle", "is_active"]


class RiderMeSerializer(serializers.ModelSerializer):
    """GET /rider/me/: the rider's own profile and the shop they deliver for."""

    user_id = serializers.IntegerField(read_only=True)
    shop_id = serializers.IntegerField(read_only=True)
    shop = serializers.SerializerMethodField()

    class Meta:
        model = RiderProfile
        fields = ["id", "user_id", "shop_id", "vehicle", "is_active", "shop"]

    def get_shop(self, obj) -> dict:
        s = obj.shop
        return {
            "id": s.id,
            "name": s.name,
            "phone": s.phone,
            "address": s.address,
            "estate": s.estate,
            "lat": s.lat,
            "lng": s.lng,
        }
