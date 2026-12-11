from django.test import override_settings

from apps.core.testing import TEST_MPESA, MajiTestCase
from apps.orders.models import Order
from apps.payments.models import Payment

CALLBACK = "/api/v1/payments/mpesa/callback/{}/"


def callback_body(checkout_id, code=0, amount=430, receipt="QKT7Y2M4PL"):
    body = {
        "Body": {
            "stkCallback": {
                "MerchantRequestID": "m-1",
                "CheckoutRequestID": checkout_id,
                "ResultCode": code,
                "ResultDesc": "ok" if code == 0 else "Request cancelled by user",
            }
        }
    }
    if code == 0:
        body["Body"]["stkCallback"]["CallbackMetadata"] = {
            "Item": [
                {"Name": "Amount", "Value": amount},
                {"Name": "MpesaReceiptNumber", "Value": receipt},
                {"Name": "TransactionDate", "Value": 20261209101500},
                {"Name": "PhoneNumber", "Value": 254712345678},
            ]
        }
    return body


# The prompt never resolves by itself here, so the tests play Safaricom's callback.
@override_settings(MPESA={**TEST_MPESA, "SIMULATE_SECONDS": 3600})
class StkPushTests(MajiTestCase):
    def setUp(self):
        super().setUp()
        self.unlock_pay_on_delivery()
        oid = self.place_order()["id"]
        for user, step, data in [
            (self.owner, "accept", None),
            (self.owner, "prepare", None),
            (self.owner, "assign-rider", {"rider_id": self.rider.id}),
            (self.owner, "ready", None),
            (self.rider_user, "pick-up", None),
            (self.rider_user, "confirm-delivery", None),
        ]:
            self.act(user, oid, step, data)
        self.order = Order.objects.get(pk=oid)
        self.payment = self.order.payments.get()

    def post_callback(self, body, secret="test-secret"):
        return self.client.post(CALLBACK.format(secret), body, format="json")

    def test_successful_callback_marks_paid_once(self):
        r = self.post_callback(callback_body(self.payment.checkout_request_id))
        self.assertEqual(r.data["ResultCode"], 0)
        self.order.refresh_from_db()
        self.assertEqual((self.order.status, self.order.payment_status), ("paid", "paid"))
        # Safaricom sometimes sends the same callback twice: nothing changes.
        self.post_callback(callback_body(self.payment.checkout_request_id, code=1032))
        self.payment.refresh_from_db()
        self.assertEqual((self.payment.status, self.payment.mpesa_receipt), ("success", "QKT7Y2M4PL"))
        self.assertEqual(self.order.events.filter(status="paid").count(), 1)

    def test_wrong_secret_refused(self):
        r = self.post_callback(callback_body(self.payment.checkout_request_id), secret="guess")
        self.assertEqual(r.status_code, 403)
        self.payment.refresh_from_db()
        self.assertEqual(self.payment.status, "pending")

    def test_amount_mismatch_is_not_accepted(self):
        self.post_callback(callback_body(self.payment.checkout_request_id, amount=1))
        self.order.refresh_from_db()
        self.assertNotEqual(self.order.payment_status, "paid")

    def test_unknown_checkout_id_ignored(self):
        self.assertEqual(self.post_callback(callback_body("ws_CO_unknown")).status_code, 200)

    def test_failed_prompt_then_retries_then_till(self):
        self.post_callback(callback_body(self.payment.checkout_request_id, code=1032))
        self.order.refresh_from_db()
        self.assertEqual((self.order.status, self.order.payment_status), ("delivered", "failed"))
        # Retry twice more (3 prompts in total), failing each time.
        for _ in range(2):
            self.act(self.customer, self.order.id, "payments/retry")
            self.act(self.customer, self.order.id, "payments/retry", expect=400)  # one already in progress
            latest = self.order.payments.filter(status="pending").get()
            self.post_callback(callback_body(latest.checkout_request_id, code=1037))
        r = self.act(self.rider_user, self.order.id, "payments/retry", expect=400)
        self.assertIn("till number", r["detail"])
        # Customer pays the till by hand and types the code; the shop confirms it.
        self.act(self.customer, self.order.id, "payments/manual", {"code": "bad"}, expect=400)
        data = self.act(self.customer, self.order.id, "payments/manual", {"code": "qkt7y2m4pl"})
        self.assertEqual(data["payment_status"], "pending_verification")
        manual = Payment.objects.get(method="manual_till")
        self.assertEqual(
            self.as_user(self.rider_user)
            .post(f"/api/v1/payments/{manual.id}/verify/", {"approve": True}, format="json")
            .status_code,
            403,
        )
        self.assertEqual(
            self.as_user(self.customer)
            .post(f"/api/v1/payments/{manual.id}/verify/", {"approve": True}, format="json")
            .status_code,
            403,
        )
        r = self.as_user(self.owner).post(f"/api/v1/payments/{manual.id}/verify/", {"approve": True}, format="json")
        self.assertEqual((r.data["status"], r.data["payment_status"]), ("paid", "paid"))
        # The same code cannot be used again.
        self.assertEqual(Payment.objects.filter(mpesa_receipt="QKT7Y2M4PL").count(), 1)

    def test_rejected_till_code(self):
        self.post_callback(callback_body(self.payment.checkout_request_id, code=1032))
        self.act(self.customer, self.order.id, "payments/manual", {"code": "QAB1234567"})
        manual = Payment.objects.get(method="manual_till")
        r = self.as_user(self.owner).post(f"/api/v1/payments/{manual.id}/verify/", {"approve": False}, format="json")
        self.assertEqual(r.data["payment_status"], "failed")
        again = self.as_user(self.owner).post(f"/api/v1/payments/{manual.id}/verify/", {"approve": True}, format="json")
        self.assertEqual(again.status_code, 400)

    def test_nobody_can_mark_paid_directly(self):
        # There is no endpoint that sets "paid"; PATCH on orders is not allowed.
        r = self.as_user(self.rider_user).patch(f"/api/v1/orders/{self.order.id}/", {"status": "paid"}, format="json")
        self.assertEqual(r.status_code, 405)

    def test_payment_history_scoping(self):
        self.assertEqual(self.as_user(self.customer).get("/api/v1/payments/").data["count"], 1)
        row = self.as_user(self.owner).get("/api/v1/payments/").data["results"][0]
        self.assertEqual((row["order_reference"], row["shop_name"]), (self.order.reference, "Kahawa Pure Water"))


@override_settings(MPESA={**TEST_MPESA, "SIMULATE_OUTCOME": "timeout"})
class SimulatedTimeoutTests(MajiTestCase):
    def test_simulated_timeout(self):
        order = self.place_order()
        data = self.as_user(self.customer).get(f"/api/v1/orders/{order['id']}/").data
        self.assertEqual(
            (data["status"], data["payment_status"], data["payments"][0]["status"]),
            ("awaiting_payment", "failed", "timeout"),
        )
        # A pay-now order can try again.
        again = self.act(self.customer, order["id"], "payments/retry")
        self.assertEqual(again["stk_attempts"], 2)


@override_settings(MPESA={**TEST_MPESA, "ENV": "sandbox", "CONSUMER_KEY": "", "CONSUMER_SECRET": ""})
class MissingKeysTests(MajiTestCase):
    def test_missing_keys_fail_safely(self):
        order = self.place_order()
        self.assertEqual(order["payment_status"], "failed")
        self.assertIn("not set up", order["payments"][0]["result_desc"])


SANDBOX = {
    **TEST_MPESA,
    "ENV": "sandbox",
    "CONSUMER_KEY": "key",
    "CONSUMER_SECRET": "secret",
    "SHORTCODE": "174379",
    "PASSKEY": "pass",
    "CALLBACK_BASE_URL": "https://api.example.org",
    "CALLBACK_SECRET": "cb-secret",
    "STK_TIMEOUT_SECONDS": 0,
}


class FakeResponse:
    def __init__(self, data, status=200):
        self._data, self.status_code = data, status

    def json(self):
        return self._data

    def raise_for_status(self):
        pass


@override_settings(MPESA=SANDBOX)
class DarajaClientTests(MajiTestCase):
    """Checks the exact requests sent to Safaricom, with the network replaced by fakes."""

    def setUp(self):
        super().setUp()
        from django.core.cache import cache

        cache.clear()

    def test_stk_push_request_and_status_query(self):
        import base64
        from unittest import mock

        calls = []

        def fake_post(url, json=None, headers=None, timeout=None):
            calls.append((url, json, headers))
            if url.endswith("/processrequest"):
                return FakeResponse({"MerchantRequestID": "m-9", "CheckoutRequestID": "ws_CO_9", "ResponseCode": "0"})
            return FakeResponse({"ResultCode": "0", "ResultDesc": "The service request is processed successfully."})

        with (
            mock.patch(
                "apps.payments.mpesa.requests.get",
                return_value=FakeResponse({"access_token": "tok", "expires_in": "3599"}),
            ) as get,
            mock.patch("apps.payments.mpesa.requests.post", side_effect=fake_post),
        ):
            order = self.place_order()  # new customer: STK at checkout
            self.assertEqual(get.call_args.kwargs["auth"], ("key", "secret"))
            url, body, headers = calls[0]
            self.assertEqual(url, "https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest")
            self.assertEqual(headers["Authorization"], "Bearer tok")
            self.assertEqual(
                (body["Amount"], body["PartyA"], body["PhoneNumber"], body["BusinessShortCode"]),
                (430, "254712345678", "254712345678", "174379"),
            )
            self.assertEqual(body["CallBackURL"], "https://api.example.org/api/v1/payments/mpesa/callback/cb-secret/")
            self.assertEqual(base64.b64decode(body["Password"]).decode(), "174379pass" + body["Timestamp"])
            self.assertLessEqual(len(body["AccountReference"]), 12)
            self.assertEqual(order["payments"][0]["checkout_request_id"], "ws_CO_9")
            # No callback came: reading the order asks Safaricom (timeout set to 0 s here).
            data = self.as_user(self.customer).get(f"/api/v1/orders/{order['id']}/").data
            self.assertTrue(calls[-1][0].endswith("/mpesa/stkpushquery/v1/query"))
            self.assertEqual((data["status"], data["payment_status"]), ("pending", "paid"))

    def test_refused_push_is_recorded(self):
        from unittest import mock

        with (
            mock.patch("apps.payments.mpesa.requests.get", return_value=FakeResponse({"access_token": "tok"})),
            mock.patch(
                "apps.payments.mpesa.requests.post",
                return_value=FakeResponse({"errorMessage": "Invalid PhoneNumber"}, 400),
            ),
        ):
            order = self.place_order()
        self.assertEqual(order["payment_status"], "failed")
        self.assertEqual(order["payments"][0]["result_desc"], "Invalid PhoneNumber")
