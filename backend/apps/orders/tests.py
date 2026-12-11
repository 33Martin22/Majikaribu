from apps.accounts.models import Address, User
from apps.core.testing import MajiTestCase
from apps.notifications.models import Notification
from apps.orders.models import Order

# Keys the React app reads (same as the sandbox's serializeOrder); the API must keep them.
FRONTEND_ORDER_KEYS = {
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
}


class NewCustomerTests(MajiTestCase):
    def test_first_order_is_pay_now_and_hidden_from_shop_until_paid(self):
        order = self.place_order(payment_timing="on_delivery")
        self.assertEqual(set(order), FRONTEND_ORDER_KEYS)
        self.assertEqual(
            (order["status"], order["payment_timing"], order["payment_status"]),
            ("awaiting_payment", "pay_now", "pending"),
        )
        self.assertEqual(order["total"], 430)  # 2 × 200 + 30 delivery
        self.assertEqual(self.as_user(self.owner).get("/api/v1/orders/").data["count"], 0)
        # Fake Safaricom answers; the next read applies it.
        paid = self.as_user(self.customer).get(f"/api/v1/orders/{order['id']}/").data
        self.assertEqual((paid["status"], paid["payment_status"]), ("pending", "paid"))
        self.assertTrue(paid["payments"][0]["mpesa_receipt"])
        self.assertEqual(self.as_user(self.owner).get("/api/v1/orders/").data["count"], 1)

    def test_payment_options(self):
        c = self.as_user(self.customer)
        self.assertFalse(c.get("/api/v1/orders/payment-options/").data["pay_on_delivery_allowed"])
        self.unlock_pay_on_delivery()
        self.assertTrue(c.get("/api/v1/orders/payment-options/").data["pay_on_delivery_allowed"])


class OrderRulesTests(MajiTestCase):
    def setUp(self):
        super().setUp()
        self.unlock_pay_on_delivery()

    def test_quote(self):
        r = self.as_user(self.customer).post(
            "/api/v1/orders/quote/",
            {
                "shop_id": self.shop.id,
                "address_id": self.address.id,
                "items": [{"product_id": self.p20.id, "quantity": 1, "with_bottle": True}],
            },
            format="json",
        )
        self.assertEqual(
            r.data,
            {
                "water_total": 200,
                "bottle_total": 500,
                "distance_km": 0.4,
                "in_range": True,
                "delivery_fee": 30,
                "total": 730,
            },
        )

    def test_out_of_range_refused(self):
        far = Address.objects.create(
            customer=self.customer, label="Far", estate="Karen", building="X", lat=-1.32, lng=36.70
        )
        r = self.as_user(self.customer).post("/api/v1/orders/", self.order_payload(address_id=far.id), format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("does not deliver that far", r.data["detail"])

    def test_unavailable_product_and_quantity_limits(self):
        self.p5.is_available = False
        self.p5.save()
        r = self.as_user(self.customer).post(
            "/api/v1/orders/", self.order_payload(items=[{"product_id": self.p5.id, "quantity": 1}]), format="json"
        )
        self.assertEqual(r.status_code, 400)
        r = self.as_user(self.customer).post(
            "/api/v1/orders/", self.order_payload(items=[{"product_id": self.p20.id, "quantity": 21}]), format="json"
        )
        self.assertEqual(r.status_code, 400)

    def test_new_bottles_are_reserved_and_released(self):
        order = self.place_order(items=[{"product_id": self.p20.id, "quantity": 2, "with_bottle": True}])
        self.p20.refresh_from_db()
        self.assertEqual(self.p20.bottles_in_stock, 3)
        self.act(self.customer, order["id"], "cancel")
        self.p20.refresh_from_db()
        self.assertEqual(self.p20.bottles_in_stock, 5)

    def test_cannot_use_someone_elses_address(self):
        other = self.make_user("o@test.ke", User.Role.CUSTOMER, "254711999777")
        theirs = Address.objects.create(
            customer=other, label="Home", estate="Kahawa West", building="Y", lat=-1.187, lng=36.922
        )
        r = self.as_user(self.customer).post("/api/v1/orders/", self.order_payload(address_id=theirs.id), format="json")
        self.assertEqual(r.status_code, 400)

    def test_full_pay_on_delivery_journey(self):
        order = self.place_order()
        oid = order["id"]
        self.assertEqual(order["status"], "pending")
        self.assertTrue(Notification.objects.filter(user=self.owner, title="New order").exists())
        self.act(self.owner, oid, "accept")
        self.act(self.owner, oid, "prepare")
        self.act(self.owner, oid, "ready", expect=400)  # needs a rider first
        self.act(self.owner, oid, "assign-rider", {"rider_id": self.rider.id})
        self.act(self.owner, oid, "ready")
        self.act(self.rider_user, oid, "acknowledge")
        self.act(self.rider_user, oid, "pick-up")
        delivered = self.act(self.rider_user, oid, "confirm-delivery", {"empties_collected": 2})
        self.assertEqual(
            (delivered["status"], delivered["payment_status"], delivered["stk_attempts"]), ("delivered", "pending", 1)
        )
        final = self.as_user(self.customer).get(f"/api/v1/orders/{oid}/").data
        self.assertEqual((final["status"], final["payment_status"]), ("paid", "paid"))
        self.assertEqual([e["status"] for e in final["events"]][-2:], ["delivered", "paid"])

    def test_wrong_order_of_steps_is_refused(self):
        oid = self.place_order()["id"]
        r = self.act(self.owner, oid, "prepare", expect=400)
        self.assertIn('cannot become "preparing"', r["detail"])

    def test_roles_are_enforced(self):
        oid = self.place_order()["id"]
        self.act(self.customer, oid, "accept", expect=403)
        self.act(self.rider_user, oid, "accept", expect=403)
        # The rider only sees orders assigned to them.
        self.assertEqual(self.as_user(self.rider_user).get(f"/api/v1/orders/{oid}/").status_code, 404)
        # Another shop owner cannot see or act on it.
        other_owner = self.make_user("x@test.ke", User.Role.SHOP_OWNER, "254722000077")
        self.act(other_owner, oid, "accept", expect=404)
        # Another customer cannot see it.
        other = self.make_user("c2@test.ke", User.Role.CUSTOMER, "254711999666")
        self.assertEqual(self.as_user(other).get(f"/api/v1/orders/{oid}/").status_code, 404)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/orders/").status_code, 401)

    def test_cancel_only_while_pending(self):
        oid = self.place_order()["id"]
        self.act(self.owner, oid, "accept")
        r = self.act(self.customer, oid, "cancel", expect=400)
        self.assertIn("can no longer be cancelled", r["detail"])

    def test_reject_and_fail_need_reasons(self):
        oid = self.place_order()["id"]
        self.act(self.owner, oid, "reject", {"reason": ""}, expect=400)
        rejected = self.act(self.owner, oid, "reject", {"reason": "Out of 20 L today"})
        self.assertEqual((rejected["status"], rejected["cancel_reason"]), ("rejected", "Out of 20 L today"))

    def test_unpaid_order_blocks_new_orders(self):
        Order.objects.create(
            customer=self.customer,
            shop=self.shop,
            status="delivered",
            payment_status="failed",
            total=100,
            mpesa_phone=self.customer.phone,
            reference="MK-2612-9999",
        )
        r = self.as_user(self.customer).post("/api/v1/orders/", self.order_payload(), format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("MK-2612-9999", r.data["detail"])

    def test_search_and_status_filter(self):
        order = self.place_order()
        c = self.as_user(self.owner)
        self.assertEqual(c.get("/api/v1/orders/?status=pending,accepted").data["count"], 1)
        self.assertEqual(c.get("/api/v1/orders/?status=paid").data["count"], 1)  # the earlier paid order
        self.assertEqual(c.get(f"/api/v1/orders/?search={order['reference']}").data["count"], 1)
        self.assertEqual(c.get("/api/v1/orders/?search=Jamii").data["count"], 1)

    def test_sales_summary(self):
        data = self.as_user(self.owner).get("/api/v1/my-shop/sales/summary/?days=7").data
        self.assertEqual(len(data["by_day"]), 7)
        for key in [
            "revenue",
            "delivery_fees",
            "orders_count",
            "paid_count",
            "cancelled_count",
            "litres_delivered",
            "by_product",
            "unpaid_amount",
            "unpaid_orders",
        ]:
            self.assertIn(key, data)
