"""Fill an EMPTY local database with the same sample data as the frontend sandbox.

    python manage.py seed_sample_data           # refuses if users already exist
    python manage.py seed_sample_data --reset   # deletes ALL data first (local only!)

All sample accounts use @example.com emails and the password "maji1234".
They are for your PC and the test server only. The command refuses to run
when DEBUG is False unless you add --allow-production (do not do that on the
real live site).
"""

import datetime
from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Address, User
from apps.core.pricing import quote
from apps.notifications.models import Notification
from apps.orders.models import Order, OrderEvent, OrderItem
from apps.payments.models import Payment
from apps.schedules.models import Schedule, ScheduleItem
from apps.shops.models import Product, RiderProfile, Shop

PASSWORD = "maji1234"

USERS = [  # key, role, first, last, phone
    (1, "customer", "Wanjiku", "Kamau", "254712345678"),
    (2, "shop_owner", "Otieno", "Ouma", "254722111222"),
    (3, "rider", "Brian", "Mwangi", "254733444555"),
    (4, "customer", "Achieng", "Odhiambo", "254711222333"),
    (5, "shop_owner", "Mercy", "Njeri", "254722000005"),
    (6, "shop_owner", "Hassan", "Ali", "254722000006"),
    (7, "shop_owner", "Joseph", "Kiprono", "254722000007"),
    (8, "shop_owner", "Lucy", "Wairimu", "254722000008"),
    (9, "shop_owner", "Peter", "Mutua", "254722000009"),
    (10, "shop_owner", "Esther", "Chebet", "254722000010"),
    (11, "shop_owner", "Daniel", "Kariuki", "254722000011"),
    (12, "rider", "Kevin", "Omondi", "254733000012"),
    (13, "rider", "Faith", "Akinyi", "254733000013"),
    (14, "customer", "Grace", "Wambui", "254711000014"),
    (15, "customer", "Samuel", "Kimani", "254711000015"),
    (16, "customer", "Bidii", "Office", "254711000016"),
]

SHOPS = [  # key, owner key, name, estate, lat, lng, extra
    (
        1,
        2,
        "Kahawa Pure Water",
        "Kahawa West",
        -1.1849,
        36.9192,
        {"rating": 4.8, "reviews_count": 126, "opening_time": "06:30", "closing_time": "21:00"},
    ),
    (
        2,
        5,
        "Zimmerman Springs",
        "Zimmerman",
        -1.2069,
        36.8960,
        {"rating": 4.6, "reviews_count": 88, "delivery_base_fee": 40},
    ),
    (
        3,
        6,
        "Roysambu AquaFresh",
        "Roysambu",
        -1.2179,
        36.8897,
        {"rating": 4.4, "reviews_count": 51, "delivery_radius_km": 4},
    ),
    (
        4,
        7,
        "Githurai Crystal Drops",
        "Githurai 44",
        -1.2016,
        36.9121,
        {"rating": 4.7, "reviews_count": 97, "delivery_fee_per_km": 15},
    ),
    (
        5,
        8,
        "Kasarani Blue Wave",
        "Kasarani",
        -1.2228,
        36.9031,
        {"rating": 4.3, "reviews_count": 33, "opening_time": "08:00", "closing_time": "19:00"},
    ),
    (
        6,
        9,
        "Wendani Fountain Refill",
        "Kahawa Wendani",
        -1.1796,
        36.9331,
        {"rating": 4.5, "reviews_count": 62, "delivery_base_km": 1.5},
    ),
    (
        7,
        10,
        "Thome Pure Refill",
        "Thome",
        -1.2101,
        36.8762,
        {"verification_status": "pending", "rating": 0, "reviews_count": 0},
    ),
    (
        8,
        11,
        "Mwiki Fresh Point",
        "Mwiki",
        -1.2099,
        36.9338,
        {
            "verification_status": "rejected",
            "rating": 0,
            "reviews_count": 0,
            "rejection_reason": "Health certificate expired in August 2026. Upload the renewed certificate.",
        },
    ),
]

PRICES = {  # shop key: [size, water, bottle, available]
    1: [(5, 50, 150, True), (10, 100, 250, True), (18.9, 180, 450, True), (20, 200, 500, True)],
    2: [(5, 60, 160, True), (10, 110, 260, True), (20, 220, 520, True)],
    3: [(5, 50, 150, True), (10, 90, 240, True), (18.9, 170, 430, False), (20, 190, 480, True)],
    4: [(5, 45, 140, True), (10, 90, 240, True), (20, 180, 480, True)],
    5: [(10, 100, 260, True), (18.9, 190, 460, True), (20, 210, 500, True)],
    6: [(5, 55, 150, True), (10, 100, 250, True), (20, 200, 500, False)],
    7: [(5, 50, 150, True), (20, 200, 500, True)],
    8: [(20, 170, 450, True)],
}

RIDERS = [(3, 1, "Motorbike KMEX 214B", True), (12, 1, "Bicycle", True), (13, 1, "Motorbike KMFA 091C", False)]

ADDRESSES = [  # key, customer key, label, estate, building, house, landmark, lat, lng, default
    (
        1,
        1,
        "Home",
        "Kahawa West",
        "Jamii Apartments, Block C",
        "C12",
        "Opposite Naivas Kahawa West",
        -1.1871,
        36.9221,
        True,
    ),
    (
        2,
        1,
        "Office",
        "Roysambu",
        "Lumumba Drive Plaza, 2nd floor",
        "Room 4",
        "Behind TRM mall",
        -1.2192,
        36.8899,
        False,
    ),
    (3, 4, "Home", "Githurai 44", "Mama Ngina Flats", "B7", "Near Githurai market", -1.2003, 36.9140, True),
    (4, 14, "Home", "Kahawa Wendani", "Wendani Court", "14", "Next to KU gate C", -1.1810, 36.9300, True),
    (5, 15, "Home", "Kahawa West", "Kamakis Flats", "A3", "Near the chief's camp", -1.1833, 36.9150, True),
    (6, 16, "Office", "Kahawa West", "Bidii House", "Ground floor", "Next to Equity agent", -1.1862, 36.9210, True),
]

# product keys follow the frontend seed: 1-4 = Kahawa 5/10/18.9/20 L, 14 = Githurai 20 L
ORDERS = [
    dict(
        customer=1,
        address=1,
        hours=0.6,
        status="out_for_delivery",
        rider=3,
        items=[(4, 2, False)],
        timing="on_delivery",
        notes="Call when at the gate.",
    ),
    dict(customer=4, address=3, hours=0.2, status="pending", items=[(4, 1, True), (1, 2, False)], timing="on_delivery"),
    dict(customer=14, address=4, hours=0.4, status="pending", items=[(3, 2, False)], timing="on_delivery"),
    dict(customer=15, address=5, hours=0.9, status="accepted", items=[(4, 1, False)], timing="pay_now"),
    dict(
        customer=16,
        address=6,
        hours=1.3,
        status="ready",
        rider=3,
        items=[(3, 4, False)],
        timing="on_delivery",
        notes="Deliver to reception.",
    ),
    dict(
        customer=4,
        address=3,
        hours=3,
        status="delivered",
        rider=3,
        items=[(4, 2, False)],
        timing="on_delivery",
        payment_failed=True,
    ),
    dict(customer=14, address=4, hours=5, status="paid", rider=12, items=[(4, 2, False)], timing="on_delivery"),
    dict(
        customer=1, address=1, hours=26, status="paid", rider=3, items=[(4, 2, False)], timing="on_delivery", schedule=1
    ),
    dict(
        customer=16,
        address=6,
        hours=30,
        status="paid",
        rider=12,
        items=[(3, 4, False), (1, 2, False)],
        timing="on_delivery",
    ),
    dict(
        customer=15,
        address=5,
        hours=50,
        status="rejected",
        items=[(2, 1, False)],
        timing="on_delivery",
        reason="Out of 10 L bottles today.",
    ),
    dict(customer=1, address=2, hours=75, status="paid", rider=3, items=[(3, 2, False)], timing="on_delivery"),
    dict(
        customer=1,
        address=1,
        hours=98,
        status="cancelled",
        items=[(4, 1, False)],
        timing="on_delivery",
        reason="Ordered by mistake.",
    ),
    dict(
        customer=14,
        address=4,
        hours=120,
        status="failed_delivery",
        rider=12,
        items=[(4, 1, False)],
        timing="on_delivery",
        reason="Customer not at home, phone off.",
    ),
    dict(
        customer=1,
        address=1,
        hours=170,
        status="paid",
        rider=3,
        items=[(4, 2, False)],
        timing="on_delivery",
        schedule=1,
    ),
    dict(customer=4, address=3, hours=200, status="paid", rider=12, items=[(4, 1, True)], timing="pay_now"),
    dict(customer=16, address=6, hours=240, status="paid", rider=3, items=[(3, 4, False)], timing="on_delivery"),
    dict(
        customer=1, address=1, hours=340, status="paid", rider=3, items=[(4, 1, True), (1, 1, True)], timing="pay_now"
    ),
    dict(customer=15, address=5, hours=400, status="paid", rider=12, items=[(4, 1, True)], timing="pay_now"),
    dict(shop=4, customer=1, address=1, hours=500, status="paid", items=[(14, 1, False)], timing="on_delivery"),
]
FLOW = ["pending", "accepted", "preparing", "ready", "out_for_delivery", "delivered", "paid"]


class Command(BaseCommand):
    help = "Load the sample shops, products, riders, customers and orders (local development only)."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete all existing data first.")
        parser.add_argument("--allow-production", action="store_true", help="Allow running with DEBUG=False.")

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG and not options["allow_production"]:
            raise CommandError(
                "Refusing to load sample data with DEBUG=False. Use --allow-production only on a test server."
            )
        if options["reset"]:
            for model in (
                Notification,
                Payment,
                OrderEvent,
                OrderItem,
                Order,
                ScheduleItem,
                Schedule,
                Address,
                RiderProfile,
                Product,
                Shop,
            ):
                model.objects.all().delete()
            User.objects.filter(email__endswith="@example.com").delete()
        elif User.objects.filter(email__endswith="@example.com").exists():
            raise CommandError("Sample data is already loaded. Add --reset to start again.")

        now = timezone.now()
        users = {}
        for key, role, first, last, phone in USERS:
            users[key] = User.objects.create_user(
                email=f"{first.lower()}@example.com",
                password=PASSWORD,
                role=role,
                first_name=first,
                last_name=last,
                phone=phone,
            )
        shops = {}
        for key, owner, name, estate, lat, lng, extra in SHOPS:
            fields = dict(
                description=f"Clean, UV-treated and reverse-osmosis purified drinking water in {estate}.",
                address=f"Shop {key + 3}, Main stage, {estate}",
                phone=f"2547220000{key:02d}",
                till_number=str(5100000 + key * 1371),
                verification_status="verified",
            )
            fields.update(extra)
            for t in ("opening_time", "closing_time"):
                if t in fields:
                    fields[t] = datetime.time.fromisoformat(fields[t])
            shops[key] = Shop.objects.create(owner=users[owner], name=name, estate=estate, lat=lat, lng=lng, **fields)
        products, n = {}, 0
        for shop_key, rows in PRICES.items():
            for size, water, bottle, available in rows:
                n += 1
                products[n] = Product.objects.create(
                    shop=shops[shop_key],
                    size_litres=size,
                    water_price=water,
                    bottle_price=bottle,
                    is_available=available,
                    bottles_in_stock=12 if available else 0,
                    description=(
                        "Dispenser-size bottle for homes and offices."
                        if size >= 18.9
                        else "Handy size for small households and travel."
                    )
                    + " Purified by reverse osmosis, UV treated and sealed.",
                )
        riders = {
            u: RiderProfile.objects.create(user=users[u], shop=shops[s], vehicle=v, is_active=a)
            for u, s, v, a in RIDERS
        }
        addresses = {}
        for key, cust, label, estate, building, house, landmark, lat, lng, default in ADDRESSES:
            addresses[key] = Address.objects.create(
                customer=users[cust],
                label=label,
                estate=estate,
                building=building,
                house_no=house,
                landmark=landmark,
                lat=lat,
                lng=lng,
                is_default=default,
            )
        weekly = Schedule.objects.create(
            customer=users[1],
            shop=shops[1],
            address=addresses[1],
            frequency="weekly",
            weekdays=["Mon", "Thu"],
            time_slot="07:00-09:00",
            start_date=datetime.date(2026, 11, 2),
        )
        ScheduleItem.objects.create(schedule=weekly, product=products[4], quantity=2)
        monthly = Schedule.objects.create(
            customer=users[1],
            shop=shops[1],
            address=addresses[2],
            frequency="monthly",
            day_of_month=1,
            time_slot="09:00-12:00",
            start_date=datetime.date(2026, 11, 1),
            is_active=False,
        )
        ScheduleItem.objects.create(schedule=monthly, product=products[3], quantity=4)
        schedules = {1: weekly, 2: monthly}

        receipt_no = 0
        for spec in sorted(ORDERS, key=lambda s: -s["hours"]):
            placed = now - timedelta(hours=spec["hours"])
            shop = shops[spec.get("shop", 1)]
            customer, address = users[spec["customer"]], addresses[spec["address"]]
            lines = [{"product": products[p], "quantity": q, "with_bottle": b} for p, q, b in spec["items"]]
            price = quote(shop, lines, address)
            rider = riders.get(spec.get("rider"))
            paid = spec["timing"] == "pay_now" or spec["status"] == "paid"
            payment_status = "failed" if spec.get("payment_failed") else ("paid" if paid else "unpaid")
            if spec["status"] == "rejected" and spec["timing"] == "pay_now":
                payment_status = "refund_due"
            order = Order.objects.create(
                customer=customer,
                shop=shop,
                address=address,
                address_snapshot={
                    "label": address.label,
                    "text": address.text,
                    "landmark": address.landmark,
                    "lat": address.lat,
                    "lng": address.lng,
                },
                rider=rider,
                schedule=schedules.get(spec.get("schedule")),
                water_total=price["water_total"],
                bottle_total=price["bottle_total"],
                distance_km=price["distance_km"],
                delivery_fee=price["delivery_fee"],
                total=price["total"],
                status=spec["status"],
                payment_status=payment_status,
                payment_timing=spec["timing"],
                mpesa_phone=customer.phone,
                notes=spec.get("notes", ""),
                cancel_reason=spec.get("reason", ""),
                acknowledged_by_rider=bool(rider),
                empties_collected=sum(q for _, q, b in spec["items"] if not b)
                if spec["status"] in ("delivered", "paid")
                else None,
            )
            for line in lines:
                p = line["product"]
                OrderItem.objects.create(
                    order=order,
                    product=p,
                    name=p.name,
                    size_litres=p.size_litres,
                    quantity=line["quantity"],
                    with_bottle=line["with_bottle"],
                    water_unit_price=p.water_price,
                    bottle_unit_price=p.bottle_price if line["with_bottle"] else 0,
                    line_total=p.water_price * line["quantity"]
                    + (p.bottle_price * line["quantity"] if line["with_bottle"] else 0),
                )
            # Timeline, six minutes apart.
            steps = []
            if spec["timing"] == "pay_now":
                steps.append(("awaiting_payment", "Waiting for M-Pesa payment"))
            if spec["status"] in ("rejected", "cancelled"):
                steps += [("pending", ""), (spec["status"], spec.get("reason", ""))]
            elif spec["status"] == "failed_delivery":
                steps += [(s, "") for s in FLOW[:5]] + [("failed_delivery", spec.get("reason", ""))]
            else:
                steps += [(s, "") for s in FLOW[: FLOW.index(spec["status"]) + 1]]
            at = placed
            for status, note in steps:
                event = OrderEvent.objects.create(order=order, status=status, note=note, actor="system")
                OrderEvent.objects.filter(pk=event.pk).update(at=at)
                at += timedelta(minutes=6)
            last = at - timedelta(minutes=6)
            Order.objects.filter(pk=order.pk).update(
                created_at=placed, updated_at=last, reference=f"MK-{placed:%y%m}-{order.pk:04d}"
            )
            if payment_status == "paid":
                receipt_no += 1
                paid_at = placed + timedelta(minutes=1) if spec["timing"] == "pay_now" else last
                pay = Payment.objects.create(
                    order=order,
                    phone=customer.phone,
                    amount=order.total,
                    status="success",
                    merchant_request_id=f"SEED-{order.pk}",
                    checkout_request_id=f"ws_CO_SEED_{order.pk}",
                    mpesa_receipt=f"SEED{receipt_no:06d}",
                    result_code=0,
                    result_desc="The service request is processed successfully.",
                    initiated_by=customer if spec["timing"] == "pay_now" else (rider.user if rider else None),
                    completed_at=paid_at,
                )
                Payment.objects.filter(pk=pay.pk).update(created_at=paid_at - timedelta(minutes=1))
            if spec.get("payment_failed"):
                pay = Payment.objects.create(
                    order=order,
                    phone=customer.phone,
                    amount=order.total,
                    status="failed",
                    merchant_request_id=f"SEED-{order.pk}",
                    checkout_request_id=f"ws_CO_SEED_{order.pk}",
                    result_code=1032,
                    result_desc="Request cancelled by user",
                    initiated_by=rider.user,
                    completed_at=last,
                )
                Payment.objects.filter(pk=pay.pk).update(created_at=last - timedelta(minutes=1))

        active = Order.objects.get(customer=users[1], status="out_for_delivery")
        for user, title, message, order, kind, read, mins in [
            (
                users[1],
                "Your water is on the way",
                f"Brian is delivering order {active.reference}.",
                active,
                "order",
                False,
                10,
            ),
            (
                users[1],
                "Order accepted",
                f"Kahawa Pure Water accepted order {active.reference}.",
                active,
                "order",
                False,
                30,
            ),
            (
                users[1],
                "Payment received",
                "We received your M-Pesa payment. Thank you!",
                None,
                "payment",
                True,
                60 * 26,
            ),
            (users[2], "New order", "You have new orders waiting for acceptance.", None, "order", False, 12),
            (
                users[3],
                "New delivery assigned",
                "Otieno assigned you a delivery to Bidii House.",
                None,
                "order",
                False,
                50,
            ),
        ]:
            n = Notification.objects.create(
                user=user, title=title, message=message, order=order, type=kind, is_read=read
            )
            Notification.objects.filter(pk=n.pk).update(created_at=now - timedelta(minutes=mins))

        self.stdout.write(
            self.style.SUCCESS(
                f"Loaded {User.objects.count()} users, {Shop.objects.count()} shops, {Product.objects.count()} products, "
                f"{Order.objects.count()} orders. Log in with wanjiku@example.com / otieno@example.com / brian@example.com, password {PASSWORD}."
            )
        )
