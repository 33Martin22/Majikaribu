"""Resolve M-Pesa prompts that never got a callback (runs a status query).

Run every few minutes on the server (e.g. a Render cron job):
    python manage.py check_pending_payments
"""

from django.core.management.base import BaseCommand

from apps.payments.models import Payment
from apps.payments.services import refresh_all_pending


class Command(BaseCommand):
    help = "Ask Safaricom about STK pushes that have waited too long for a callback."

    def handle(self, *args, **options):
        before = Payment.objects.filter(status=Payment.Status.PENDING).count()
        refresh_all_pending()
        after = Payment.objects.filter(status=Payment.Status.PENDING).count()
        self.stdout.write(self.style.SUCCESS(f"Pending prompts: {before} before, {after} after."))
