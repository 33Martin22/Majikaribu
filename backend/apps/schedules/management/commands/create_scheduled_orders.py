"""Turn schedules into orders.

Run once a day, in the evening (e.g. 18:00 Nairobi time). It creates orders
for TOMORROW, so the shop has time to plan. Running it twice is safe: a
schedule never gets two orders for the same day.

    python manage.py create_scheduled_orders            # orders for tomorrow
    python manage.py create_scheduled_orders --date 2026-12-24
"""

import datetime

from django.core.management.base import BaseCommand
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.notifications.models import Notification, notify
from apps.orders.models import Order
from apps.orders.services import create_order, customer_has_paid_order
from apps.schedules.models import Schedule


class Command(BaseCommand):
    help = "Create orders for schedules that deliver tomorrow (or on --date)."

    def add_arguments(self, parser):
        parser.add_argument("--date", help="YYYY-MM-DD (default: tomorrow)")

    def handle(self, *args, **options):
        day = (
            datetime.date.fromisoformat(options["date"])
            if options["date"]
            else timezone.localdate() + datetime.timedelta(days=1)
        )
        created = skipped = 0
        schedules = (
            Schedule.objects.filter(is_active=True)
            .select_related("customer", "shop", "address")
            .prefetch_related("items__product")
        )
        for schedule in schedules:
            if not schedule.runs_on(day):
                continue
            if Order.objects.filter(schedule=schedule, scheduled_date=day).exists():
                continue
            customer = schedule.customer
            when = f"{day:%a %d %b}"
            if not customer_has_paid_order(customer):
                notify(
                    customer,
                    "Scheduled delivery skipped",
                    f"Your {when} delivery from {schedule.shop.name} needs one paid order first. Place a normal order to unlock schedules.",
                    None,
                    Notification.Type.SCHEDULE,
                )
                skipped += 1
                continue
            try:
                order = create_order(
                    customer=customer,
                    shop=schedule.shop,
                    address=schedule.address,
                    items=[
                        {"product_id": i.product_id, "quantity": i.quantity, "with_bottle": i.with_bottle}
                        for i in schedule.items.all()
                    ],
                    payment_timing=Order.Timing.ON_DELIVERY,
                    mpesa_phone=customer.phone,
                    delivery_type=Order.DeliveryType.SCHEDULED,
                    scheduled_date=day,
                    time_slot=schedule.time_slot,
                    schedule=schedule,
                    actor="system",
                )
            except ValidationError as exc:
                reason = exc.detail.get("detail") if isinstance(exc.detail, dict) else str(exc.detail)
                notify(
                    customer,
                    "Scheduled delivery skipped",
                    f"We could not create your {when} delivery: {reason}",
                    None,
                    Notification.Type.SCHEDULE,
                )
                skipped += 1
                continue
            notify(
                customer,
                "Scheduled delivery created",
                f"Order {order.reference} will be delivered {when}, {schedule.time_slot}.",
                order,
                Notification.Type.SCHEDULE,
            )
            created += 1
        self.stdout.write(self.style.SUCCESS(f"{day}: {created} order(s) created, {skipped} skipped."))
