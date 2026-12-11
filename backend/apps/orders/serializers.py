from rest_framework import serializers

from apps.accounts.serializers import PhoneField
from apps.payments.models import Payment
from apps.schedules.models import Schedule
from apps.shops.serializers import RiderSerializer

from .models import Order, OrderEvent, OrderItem


class OrderItemSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(read_only=True)

    class Meta:
        model = OrderItem
        fields = [
            "product_id",
            "name",
            "size_litres",
            "quantity",
            "with_bottle",
            "water_unit_price",
            "bottle_unit_price",
            "line_total",
        ]


class OrderEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderEvent
        fields = ["status", "at", "note", "actor"]


class PaymentSerializer(serializers.ModelSerializer):
    order_id = serializers.IntegerField(read_only=True)
    verified_by = serializers.IntegerField(source="verified_by_id", read_only=True)
    initiated_by = serializers.IntegerField(source="initiated_by_id", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id",
            "order_id",
            "method",
            "phone",
            "amount",
            "status",
            "merchant_request_id",
            "checkout_request_id",
            "mpesa_receipt",
            "result_code",
            "result_desc",
            "submitted_code",
            "verified_by",
            "verified_at",
            "initiated_by",
            "created_at",
            "completed_at",
        ]


class PaymentListSerializer(PaymentSerializer):
    order_reference = serializers.CharField(source="order.reference", read_only=True)
    shop_name = serializers.CharField(source="order.shop.name", read_only=True)

    class Meta(PaymentSerializer.Meta):
        fields = PaymentSerializer.Meta.fields + ["order_reference", "shop_name"]


class OrderSerializer(serializers.ModelSerializer):
    """The full order as every role sees it (each role only gets its own orders)."""

    customer_id = serializers.IntegerField(read_only=True)
    shop_id = serializers.IntegerField(read_only=True)
    address_id = serializers.IntegerField(read_only=True)
    rider_id = serializers.IntegerField(read_only=True)
    schedule_id = serializers.IntegerField(read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)
    events = OrderEventSerializer(many=True, read_only=True)
    payments = PaymentSerializer(many=True, read_only=True)
    shop = serializers.SerializerMethodField()
    customer = serializers.SerializerMethodField()
    rider = RiderSerializer(read_only=True)
    stk_attempts = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "reference",
            "customer_id",
            "shop_id",
            "address_id",
            "rider_id",
            "schedule_id",
            "address_snapshot",
            "items",
            "water_total",
            "bottle_total",
            "distance_km",
            "delivery_fee",
            "total",
            "status",
            "payment_status",
            "payment_timing",
            "mpesa_phone",
            "delivery_type",
            "scheduled_date",
            "time_slot",
            "notes",
            "cancel_reason",
            "empties_collected",
            "acknowledged_by_rider",
            "events",
            "created_at",
            "updated_at",
            "shop",
            "customer",
            "rider",
            "payments",
            "stk_attempts",
        ]

    def get_shop(self, obj) -> dict:
        s = obj.shop
        return {
            "id": s.id,
            "name": s.name,
            "phone": s.phone,
            "till_number": s.till_number,
            "estate": s.estate,
            "lat": s.lat,
            "lng": s.lng,
            "address": s.address,
        }

    def get_customer(self, obj) -> dict:
        return {"id": obj.customer.id, "name": obj.customer.name, "phone": obj.customer.phone}

    def get_stk_attempts(self, obj) -> int:
        return sum(1 for p in obj.payments.all() if p.method == Payment.Method.STK_PUSH)


class OrderLineInput(serializers.Serializer):
    product_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, max_value=20)
    with_bottle = serializers.BooleanField(default=False)


class QuoteInputSerializer(serializers.Serializer):
    shop_id = serializers.IntegerField()
    address_id = serializers.IntegerField(required=False, allow_null=True)
    items = OrderLineInput(many=True)


class OrderCreateSerializer(serializers.Serializer):
    shop_id = serializers.IntegerField()
    address_id = serializers.IntegerField()
    items = OrderLineInput(many=True, allow_empty=False)
    payment_timing = serializers.ChoiceField(choices=Order.Timing.choices, default=Order.Timing.ON_DELIVERY)
    mpesa_phone = PhoneField()
    delivery_type = serializers.ChoiceField(choices=Order.DeliveryType.choices, default=Order.DeliveryType.ASAP)
    scheduled_date = serializers.DateField(required=False, allow_null=True)
    time_slot = serializers.ChoiceField(choices=Schedule.TIME_SLOTS, required=False, allow_null=True, allow_blank=True)
    notes = serializers.CharField(required=False, allow_blank=True, max_length=300)

    def validate(self, attrs):
        if attrs.get("delivery_type") == Order.DeliveryType.SCHEDULED:
            from django.utils import timezone

            if not attrs.get("scheduled_date"):
                raise serializers.ValidationError({"scheduled_date": ["Pick a delivery date."]})
            if attrs["scheduled_date"] < timezone.localdate():
                raise serializers.ValidationError({"scheduled_date": ["The delivery date cannot be in the past."]})
            if not attrs.get("time_slot"):
                raise serializers.ValidationError({"time_slot": ["Pick a time slot."]})
        return attrs


class ReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True, max_length=300)


class AssignRiderSerializer(serializers.Serializer):
    rider_id = serializers.IntegerField()


class ConfirmDeliverySerializer(serializers.Serializer):
    empties_collected = serializers.IntegerField(min_value=0, max_value=100, default=0)


class ManualCodeSerializer(serializers.Serializer):
    code = serializers.RegexField(
        r"^[A-Za-z0-9]{10}$", error_messages={"invalid": "An M-Pesa code has 10 letters and numbers, e.g. QKT7Y2M4PL."}
    )
