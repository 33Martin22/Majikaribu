from django.core.files.uploadedfile import SimpleUploadedFile

from apps.accounts.models import User
from apps.core.pricing import delivery_fee, distance_km
from apps.core.testing import MajiTestCase
from apps.shops.models import Shop


class PricingTests(MajiTestCase):
    def test_distance_and_fee(self):
        self.assertEqual(distance_km(-1.1871, 36.9221, -1.1849, 36.9192), 0.4)
        self.assertEqual(delivery_fee(self.shop, 0.4), 30)  # inside the base km
        self.assertEqual(delivery_fee(self.shop, 1.2), 50)  # 30 + 1 extra km × 20
        self.assertEqual(delivery_fee(self.shop, 3.0), 70)  # 30 + 2 × 20
        self.assertIsNone(delivery_fee(self.shop, 5.1))  # outside 5 km radius
        self.shop.delivery_fee_per_km = 15
        self.assertEqual(delivery_fee(self.shop, 1.5), 50)  # 45 rounds up to the next Ksh 10


class PublicShopTests(MajiTestCase):
    def test_only_verified_shops_are_listed(self):
        owner2 = self.make_user("t@test.ke", User.Role.SHOP_OWNER, "254722000010")
        pending = Shop.objects.create(
            owner=owner2, name="Thome Pure", estate="Thome", address="x", phone="254722000010", lat=-1.21, lng=36.87
        )
        data = self.client.get("/api/v1/shops/").data
        self.assertEqual([s["name"] for s in data["results"]], ["Kahawa Pure Water"])
        self.assertEqual(self.client.get(f"/api/v1/shops/{pending.id}/").status_code, 404)
        self.assertEqual(self.client.get(f"/api/v1/shops/{pending.id}/products/").status_code, 404)

    def test_shop_card_fields_and_filters(self):
        shop = self.client.get("/api/v1/shops/").data["results"][0]
        self.assertEqual(shop["sizes"], [5.0, 20.0])
        self.assertEqual(shop["starting_price"], 50)
        self.assertEqual(shop["opening_time"], "00:00")
        self.assertEqual(self.client.get("/api/v1/shops/?size=10").data["count"], 0)
        self.assertEqual(self.client.get("/api/v1/shops/?size=20&search=kahawa").data["count"], 1)
        self.assertEqual(self.client.get("/api/v1/shops/?estate=Roysambu").data["count"], 0)
        near = self.client.get("/api/v1/shops/?lat=-1.1871&lng=36.9221&ordering=distance").data["results"][0]
        self.assertEqual(near["distance_km"], 0.4)

    def test_products_public(self):
        rows = self.client.get(f"/api/v1/shops/{self.shop.id}/products/").data
        self.assertEqual([r["size_litres"] for r in rows], [5.0, 20.0])
        self.assertEqual(rows[1]["name"], "20 L drinking water")


class MyShopTests(MajiTestCase):
    def test_new_owner_creates_pending_shop(self):
        owner = self.make_user("new@test.ke", User.Role.SHOP_OWNER, "254722000099")
        c = self.as_user(owner)
        self.assertEqual(c.get("/api/v1/my-shop/").status_code, 404)
        r = c.post(
            "/api/v1/my-shop/",
            {
                "name": "New Water",
                "estate": "Thome",
                "address": "Stage",
                "phone": "0722000099",
                "lat": -1.21,
                "lng": 36.87,
                "opening_time": "07:00",
                "closing_time": "20:00",
                "verification_status": "verified",
            },
            format="json",
        )
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["verification_status"], "pending")  # owners cannot verify themselves
        self.assertEqual(c.post("/api/v1/my-shop/", {"name": "Again"}, format="json").status_code, 400)

    def test_upload_document_resubmits_rejected_shop(self):
        self.shop.verification_status = "rejected"
        self.shop.rejection_reason = "Expired"
        self.shop.save()
        f = SimpleUploadedFile("cert.pdf", b"%PDF-1.4 test", content_type="application/pdf")
        r = self.as_user(self.owner).post(
            "/api/v1/my-shop/documents/", {"type": "Public health certificate", "file": f}, format="multipart"
        )
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["verification_status"], "pending")
        self.assertTrue(r.data["documents"][0]["file"].startswith("cert"))
        bad = SimpleUploadedFile("virus.exe", b"MZ", content_type="application/octet-stream")
        self.assertEqual(
            self.as_user(self.owner)
            .post("/api/v1/my-shop/documents/", {"type": "x", "file": bad}, format="multipart")
            .status_code,
            400,
        )

    def test_products_crud_and_duplicate_size(self):
        c = self.as_user(self.owner)
        r = c.post(
            "/api/v1/my-shop/products/",
            {"size_litres": 10, "water_price": 100, "bottle_price": 250, "is_available": True},
            format="json",
        )
        self.assertEqual(r.status_code, 201, r.data)
        dup = c.post(
            "/api/v1/my-shop/products/", {"size_litres": 20, "water_price": 1, "bottle_price": 1}, format="json"
        )
        self.assertEqual(dup.status_code, 400)
        self.assertIn("already sell 20 L", dup.data["detail"])
        self.assertEqual(
            c.put(f"/api/v1/my-shop/products/{r.data['id']}/", {**r.data, "water_price": 120}, format="json").data[
                "water_price"
            ],
            120,
        )
        self.assertEqual(c.delete(f"/api/v1/my-shop/products/{r.data['id']}/").status_code, 204)

    def test_customer_cannot_manage_products(self):
        self.assertEqual(self.as_user(self.customer).get("/api/v1/my-shop/products/").status_code, 403)

    def test_add_rider_gives_temporary_login(self):
        c = self.as_user(self.owner)
        r = c.post(
            "/api/v1/my-shop/riders/",
            {
                "first_name": "Kevin",
                "last_name": "Omondi",
                "phone": "0733000012",
                "email": "kevin@test.ke",
                "vehicle": "Bicycle",
            },
            format="json",
        )
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["name"], "Kevin Omondi")
        login = self.client.post(
            "/api/v1/auth/token/", {"email": "kevin@test.ke", "password": r.data["temporary_password"]}, format="json"
        )
        self.assertEqual(login.status_code, 200)
        r2 = c.patch(f"/api/v1/my-shop/riders/{r.data['id']}/", {"is_active": False}, format="json")
        self.assertFalse(r2.data["is_active"])
        self.assertNotIn("temporary_password", c.get("/api/v1/my-shop/riders/").data[0])

    def test_rider_me(self):
        r = self.as_user(self.rider_user).get("/api/v1/rider/me/")
        self.assertEqual(r.data["shop"]["name"], "Kahawa Pure Water")
