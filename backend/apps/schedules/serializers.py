from django.db import transaction
from rest_framework import serializers

from apps.accounts.models import Address
from apps.shops.models import Product, Shop

from .models import Schedule, ScheduleItem


class ScheduleItemSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, max_value=20)
    name = serializers.CharField(source="product.name", read_only=True)
    size_litres = serializers.DecimalField(source="product.size_litres", max_digits=4, decimal_places=1, read_only=True)
    water_price = serializers.IntegerField(source="product.water_price", read_only=True)
    bottle_price = serializers.IntegerField(source="product.bottle_price", read_only=True)

    class Meta:
        model = ScheduleItem
        fields = ["product_id", "quantity", "with_bottle", "name", "size_litres", "water_price", "bottle_price"]


class ScheduleSerializer(serializers.ModelSerializer):
    customer_id = serializers.IntegerField(read_only=True)
    shop_id = serializers.IntegerField()
    address_id = serializers.IntegerField()
    items = ScheduleItemSerializer(many=True)
    weekdays = serializers.ListField(child=serializers.ChoiceField(choices=Schedule.WEEKDAYS), required=False)
    time_slot = serializers.ChoiceField(choices=Schedule.TIME_SLOTS)
    shop = serializers.SerializerMethodField()
    address = serializers.SerializerMethodField()
    next_run_date = serializers.SerializerMethodField()

    class Meta:
        model = Schedule
        fields = [
            "id",
            "customer_id",
            "shop_id",
            "address_id",
            "frequency",
            "weekdays",
            "day_of_month",
            "time_slot",
            "items",
            "start_date",
            "end_date",
            "is_active",
            "created_at",
            "shop",
            "address",
            "next_run_date",
        ]
        read_only_fields = ["is_active", "created_at"]

    def get_shop(self, obj) -> dict:
        return {"id": obj.shop.id, "name": obj.shop.name}

    def get_address(self, obj) -> dict:
        return {"id": obj.address.id, "label": obj.address.label, "estate": obj.address.estate}

    def get_next_run_date(self, obj) -> str | None:
        dates = obj.upcoming_dates(1)
        return dates[0].isoformat() if dates else None

    def validate(self, attrs):
        user = self.context["request"].user
        errors = {}
        shop = Shop.objects.filter(pk=attrs.get("shop_id"), verification_status=Shop.Verification.VERIFIED).first()
        if shop is None:
            errors["shop_id"] = ["Choose a shop."]
        if not Address.objects.filter(pk=attrs.get("address_id"), customer=user).exists():
            errors["address_id"] = ["Choose an address."]
        items = attrs.get("items") or []
        if not items:
            errors["items"] = ["Add at least one product."]
        elif shop is not None:
            ids = {p.id for p in Product.objects.filter(shop=shop)}
            if any(i["product_id"] not in ids for i in items):
                errors["items"] = ["Every product must come from the chosen shop."]
        frequency = attrs.get("frequency")
        if frequency == Schedule.Frequency.WEEKLY:
            if not attrs.get("weekdays"):
                errors["weekdays"] = ["Pick at least one day."]
            attrs["day_of_month"] = None
        elif frequency == Schedule.Frequency.MONTHLY:
            day = attrs.get("day_of_month")
            if not (day and 1 <= day <= 28):
                errors["day_of_month"] = ["Pick a day from 1 to 28."]
            attrs["weekdays"] = []
        if attrs.get("end_date") and attrs.get("start_date") and attrs["end_date"] < attrs["start_date"]:
            errors["end_date"] = ["The end date must be after the start date."]
        if errors:
            raise serializers.ValidationError(errors)
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        items = validated_data.pop("items")
        schedule = Schedule.objects.create(customer=self.context["request"].user, **validated_data)
        ScheduleItem.objects.bulk_create([ScheduleItem(schedule=schedule, **i) for i in items])
        return schedule

    @transaction.atomic
    def update(self, instance, validated_data):
        items = validated_data.pop("items", None)
        for key, value in validated_data.items():
            setattr(instance, key, value)
        instance.save()
        if items is not None:
            instance.items.all().delete()
            ScheduleItem.objects.bulk_create([ScheduleItem(schedule=instance, **i) for i in items])
        return instance
