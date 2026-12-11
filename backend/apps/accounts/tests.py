from apps.accounts.models import User
from apps.core.testing import PASSWORD, MajiTestCase
from apps.core.validators import normalize_kenyan_phone


class PhoneTests(MajiTestCase):
    def test_kenyan_formats_are_normalised(self):
        for raw in ["0712 345 678", "+254712345678", "254712345678", "712345678", "0112-345-678"]:
            self.assertIsNotNone(normalize_kenyan_phone(raw), raw)
        self.assertEqual(normalize_kenyan_phone("0712 345 678"), "254712345678")
        self.assertIsNone(normalize_kenyan_phone("12345"))


class AuthTests(MajiTestCase):
    def test_register_login_and_me(self):
        r = self.client.post(
            "/api/v1/auth/register/",
            {
                "first_name": "Amina",
                "last_name": "Hassan",
                "email": "Amina@Test.ke",
                "phone": "0799 000 111",
                "password": "Maji-refill-2026",
                "role": "customer",
            },
            format="json",
        )
        self.assertEqual(r.status_code, 201, r.data)
        self.assertNotIn("password", r.data)
        r = self.client.post(
            "/api/v1/auth/token/", {"email": "amina@test.ke", "password": "Maji-refill-2026"}, format="json"
        )
        self.assertEqual(r.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")
        me = self.client.get("/api/v1/auth/me/").data
        self.assertEqual((me["email"], me["phone"], me["role"]), ("amina@test.ke", "254799000111", "customer"))

    def test_cannot_register_as_rider_or_admin(self):
        for role in ["rider", "admin"]:
            r = self.client.post(
                "/api/v1/auth/register/",
                {
                    "first_name": "X",
                    "last_name": "Y",
                    "email": f"{role}@t.ke",
                    "phone": "0799000222",
                    "password": "Maji-refill-2026",
                    "role": role,
                },
                format="json",
            )
            self.assertEqual(r.status_code, 400)

    def test_duplicate_phone_in_another_format_is_refused(self):
        r = self.client.post(
            "/api/v1/auth/register/",
            {
                "first_name": "X",
                "last_name": "Y",
                "email": "new@t.ke",
                "phone": "+254712345678",
                "password": "Maji-refill-2026",
            },
            format="json",
        )
        self.assertEqual(r.status_code, 400)
        self.assertIn("phone", r.data)
        self.assertTrue(r.data["detail"])  # every error has a readable message

    def test_weak_password_refused(self):
        r = self.client.post(
            "/api/v1/auth/register/",
            {"first_name": "X", "last_name": "Y", "email": "w@t.ke", "phone": "0799000333", "password": "12345678"},
            format="json",
        )
        self.assertEqual(r.status_code, 400)

    def test_wrong_password_message(self):
        r = self.client.post("/api/v1/auth/token/", {"email": "wanjiku@test.ke", "password": "nope"}, format="json")
        self.assertEqual(r.status_code, 401)
        self.assertIn("No active account", r.data["detail"])

    def test_change_password(self):
        c = self.as_user(self.customer)
        self.assertEqual(
            c.post(
                "/api/v1/auth/change-password/",
                {"current_password": "bad", "new_password": "Another-pass-55"},
                format="json",
            ).status_code,
            400,
        )
        self.assertEqual(
            c.post(
                "/api/v1/auth/change-password/",
                {"current_password": PASSWORD, "new_password": "Another-pass-55"},
                format="json",
            ).status_code,
            204,
        )
        self.customer.refresh_from_db()
        self.assertTrue(self.customer.check_password("Another-pass-55"))

    def test_profile_update_normalises_phone(self):
        r = self.as_user(self.customer).patch(
            "/api/v1/auth/me/", {"phone": "0700 111 222", "first_name": "Wanjiku"}, format="json"
        )
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data["phone"], "254700111222")

    def test_role_cannot_be_changed_through_profile(self):
        self.as_user(self.customer).patch("/api/v1/auth/me/", {"role": "admin"}, format="json")
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.role, User.Role.CUSTOMER)


class AddressTests(MajiTestCase):
    def test_only_one_default_and_scoping(self):
        c = self.as_user(self.customer)
        r = c.post(
            "/api/v1/addresses/",
            {"label": "Office", "estate": "Roysambu", "building": "Plaza", "is_default": True},
            format="json",
        )
        self.assertEqual(r.status_code, 201, r.data)
        rows = c.get("/api/v1/addresses/").data
        self.assertEqual([a["is_default"] for a in rows].count(True), 1)
        self.assertEqual(rows[0]["label"], "Office")
        other = self.make_user("other@test.ke", User.Role.CUSTOMER, "254711999888")
        self.assertEqual(self.as_user(other).get("/api/v1/addresses/").data, [])
        self.assertEqual(self.as_user(other).delete(f"/api/v1/addresses/{r.data['id']}/").status_code, 404)

    def test_shop_owner_cannot_use_addresses(self):
        self.assertEqual(self.as_user(self.owner).get("/api/v1/addresses/").status_code, 403)
