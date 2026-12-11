from django.contrib.auth import password_validation
from rest_framework import serializers
from rest_framework.validators import UniqueValidator

from apps.core.validators import normalize_kenyan_phone

from .models import Address, User


class PhoneField(serializers.CharField):
    """Accepts 0712 345 678 / +254712345678 and stores 254712345678."""

    def to_internal_value(self, data):
        phone = normalize_kenyan_phone(super().to_internal_value(data))
        if not phone:
            raise serializers.ValidationError("Enter a valid Kenyan phone number, e.g. 0712 345 678.")
        return phone


class UserSerializer(serializers.ModelSerializer):
    phone = PhoneField(validators=[UniqueValidator(User.objects.all(), message="That phone number is already used.")])
    email = serializers.EmailField(
        validators=[UniqueValidator(User.objects.all(), message="That email is already used.", lookup="iexact")]
    )

    class Meta:
        model = User
        fields = ["id", "role", "first_name", "last_name", "email", "phone", "date_joined"]
        read_only_fields = ["id", "role", "date_joined"]

    def validate_email(self, value):
        return value.lower()


class RegisterSerializer(serializers.ModelSerializer):
    """Sign up as a customer or a shop owner. Riders are added by their shop; admins with createsuperuser."""

    role = serializers.ChoiceField(choices=[User.Role.CUSTOMER, User.Role.SHOP_OWNER], default=User.Role.CUSTOMER)
    phone = PhoneField(
        validators=[UniqueValidator(User.objects.all(), message="A user with that phone number already exists.")]
    )
    email = serializers.EmailField(
        validators=[
            UniqueValidator(User.objects.all(), message="A user with that email already exists.", lookup="iexact")
        ]
    )
    password = serializers.CharField(write_only=True, style={"input_type": "password"})

    class Meta:
        model = User
        fields = ["id", "role", "first_name", "last_name", "email", "phone", "password"]
        extra_kwargs = {
            "first_name": {"required": True, "allow_blank": False},
            "last_name": {"required": True, "allow_blank": False},
        }

    def validate(self, attrs):
        user = User(**{k: v for k, v in attrs.items() if k != "password"})
        password_validation.validate_password(attrs["password"], user)
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)

    def validate_current_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Your current password is wrong.")
        return value

    def validate_new_password(self, value):
        password_validation.validate_password(value, self.context["request"].user)
        return value


class AddressSerializer(serializers.ModelSerializer):
    customer_id = serializers.IntegerField(read_only=True)

    class Meta:
        model = Address
        fields = [
            "id",
            "customer_id",
            "label",
            "estate",
            "building",
            "house_no",
            "landmark",
            "lat",
            "lng",
            "is_default",
        ]
