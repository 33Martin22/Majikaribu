import datetime
from io import StringIO

from django.core.management import call_command

from apps.core.testing import MajiTestCase
from apps.notifications.models import Notification
from apps.orders.models import Order


class ScheduleTests(MajiTestCase):
    def payload(self, **extra):
        data = {
            "shop_id": self.shop.id,
            "address_id": self.address.id,
            "frequency": "weekly",
            "weekdays": ["Mon", "Thu"],
            "time_slot": "07:00-09:00",
            "start_date": "2026-01-01",
            "items": [{"product_id": self.p20.id, "quantity": 2, "with_bottle": False}],
        }
        data.update(extra)
        return data

    def test_create_validate_pause_resume(self):
        c = self.as_user(self.customer)
        self.assertEqual(c.post("/api/v1/schedules/", self.payload(weekdays=[]), format="json").status_code, 400)
        self.assertEqual(
            c.post("/api/v1/schedules/", self.payload(frequency="monthly", day_of_month=31), format="json").status_code,
            400,
        )
        r = c.post("/api/v1/schedules/", self.payload(), format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["items"][0]["size_litres"], 20.0)
        self.assertIsNotNone(r.data["next_run_date"])
        paused = c.post(f"/api/v1/schedules/{r.data['id']}/pause/").data
        self.assertEqual((paused["is_active"], paused["next_run_date"]), (False, None))
        self.assertTrue(c.post(f"/api/v1/schedules/{r.data['id']}/resume/").data["is_active"])
        updated = c.put(
            f"/api/v1/schedules/{r.data['id']}/", self.payload(frequency="monthly", day_of_month=1), format="json"
        ).data
        self.assertEqual((updated["weekdays"], updated["day_of_month"]), ([], 1))

    def test_daily_command_creates_orders_once(self):
        self.unlock_pay_on_delivery()
        sid = self.as_user(self.customer).post("/api/v1/schedules/", self.payload(), format="json").data["id"]
        monday = datetime.date(2026, 12, 14)
        call_command("create_scheduled_orders", date=str(monday), stdout=StringIO())
        call_command("create_scheduled_orders", date=str(monday), stdout=StringIO())  # safe to run twice
        orders = Order.objects.filter(schedule_id=sid)
        self.assertEqual(orders.count(), 1)
        order = orders.get()
        self.assertEqual(
            (order.status, order.delivery_type, order.scheduled_date, order.time_slot),
            ("pending", "scheduled", monday, "07:00-09:00"),
        )
        call_command("create_scheduled_orders", date="2026-12-15", stdout=StringIO())  # Tuesday: nothing
        self.assertEqual(Order.objects.filter(schedule_id=sid).count(), 1)

    def test_new_customer_schedule_is_skipped_with_notice(self):
        self.as_user(self.customer).post("/api/v1/schedules/", self.payload(), format="json")
        call_command("create_scheduled_orders", date="2026-12-14", stdout=StringIO())
        self.assertFalse(Order.objects.filter(schedule__isnull=False).exists())
        self.assertTrue(Notification.objects.filter(user=self.customer, title="Scheduled delivery skipped").exists())

    def test_address_in_use_cannot_be_deleted(self):
        self.as_user(self.customer).post("/api/v1/schedules/", self.payload(), format="json")
        r = self.as_user(self.customer).delete(f"/api/v1/addresses/{self.address.id}/")
        self.assertEqual(r.status_code, 400)


class NotificationTests(MajiTestCase):
    def test_read_and_read_all(self):
        from apps.notifications.models import notify

        a = notify(self.customer, "A", "a")
        notify(self.customer, "B", "b")
        notify(self.owner, "C", "c")
        c = self.as_user(self.customer)
        self.assertEqual(c.get("/api/v1/notifications/").data["count"], 2)
        c.post(f"/api/v1/notifications/{a.id}/read/")
        self.assertEqual(c.get("/api/v1/notifications/?is_read=false").data["count"], 1)
        c.post("/api/v1/notifications/read-all/")
        self.assertEqual(c.get("/api/v1/notifications/?is_read=false").data["count"], 0)


class DocsTests(MajiTestCase):
    def test_swagger_and_health(self):
        self.assertEqual(self.client.get("/api/v1/schema/").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/docs/").status_code, 200)
        self.assertEqual(self.client.get("/health/").json()["status"], "ok")
