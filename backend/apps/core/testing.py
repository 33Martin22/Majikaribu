"""Helpers shared by the test files: quick ways to create users, shops and orders."""

import datetime

from django.conf import settings
from django.test import override_settings
from rest_framework.test import APITestCase

from apps.accounts.models import Address, User
from apps.shops.models import Product, RiderProfile, Shop

PASSWORD = "Str0ng-pass-123"

# Fake Safaricom answers at once, and a known callback secret.
TEST_MPESA = {
    **settings.MPESA,
    "ENV": "simulate",
    "SIMULATE_SECONDS": 0,
    "SIMULATE_OUTCOME": "success",
    "CALLBACK_SECRET": "test-secret",
}


@override_settings(MPESA=TEST_MPESA)
class MajiTestCase(APITestCase):
    """Creates one verified shop with two sizes, an owner, a rider and a customer."""

    def setUp(self):
        self.owner = self.make_user("otieno@test.ke", User.Role.SHOP_OWNER, "254722111222")
        self.shop = Shop.objects.create(
            owner=self.owner,
            name="Kahawa Pure Water",
            estate="Kahawa West",
            address="Main stage",
            phone="254722000001",
            lat=-1.1849,
            lng=36.9192,
            opening_time=datetime.time(0, 0),
            closing_time=datetime.time(23, 59),
            till_number="5101371",
            verification_status=Shop.Verification.VERIFIED,
        )
        self.p20 = Product.objects.create(
            shop=self.shop, size_litres=20, water_price=200, bottle_price=500, bottles_in_stock=5
        )
        self.p5 = Product.objects.create(
            shop=self.shop, size_litres=5, water_price=50, bottle_price=150, bottles_in_stock=5
        )
        self.rider_user = self.make_user("brian@test.ke", User.Role.RIDER, "254733444555")
        self.rider = RiderProfile.objects.create(user=self.rider_user, shop=self.shop, vehicle="Motorbike")
        self.customer = self.make_user("wanjiku@test.ke", User.Role.CUSTOMER, "254712345678")
        self.address = Address.objects.create(
            customer=self.customer,
            label="Home",
            estate="Kahawa West",
            building="Jamii Apartments",
            house_no="C12",
            lat=-1.1871,
            lng=36.9221,
            is_default=True,
        )

    # ---- helpers -----------------------------------------------------------
    @staticmethod
    def make_user(email, role, phone, first="Test"):
        return User.objects.create_user(
            email=email, password=PASSWORD, role=role, first_name=first, last_name="User", phone=phone
        )

    def as_user(self, user):
        self.client.force_authenticate(user)
        return self.client

    def order_payload(self, **extra):
        data = {
            "shop_id": self.shop.id,
            "address_id": self.address.id,
            "items": [{"product_id": self.p20.id, "quantity": 2, "with_bottle": False}],
            "payment_timing": "on_delivery",
            "mpesa_phone": "0712 345 678",
        }
        data.update(extra)
        return data

    def place_order(self, **extra):
        response = self.as_user(self.customer).post("/api/v1/orders/", self.order_payload(**extra), format="json")
        self.assertEqual(response.status_code, 201, response.data)
        return response.data

    def unlock_pay_on_delivery(self):
        """Give the customer one paid order so they are no longer "new"."""
        from apps.orders.models import Order

        Order.objects.create(
            customer=self.customer,
            shop=self.shop,
            address=self.address,
            status=Order.Status.PAID,
            payment_status=Order.PaymentStatus.PAID,
            total=430,
            mpesa_phone=self.customer.phone,
        )

    def act(self, user, order_id, action, data=None, expect=200):
        response = self.as_user(user).post(f"/api/v1/orders/{order_id}/{action}/", data or {}, format="json")
        self.assertEqual(response.status_code, expect, getattr(response, "data", response))
        return response.data
