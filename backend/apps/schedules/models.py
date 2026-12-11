from django.conf import settings
from django.db import models


class Schedule(models.Model):
    """A recurring delivery: weekly on chosen days, or monthly on a day (1–28)."""

    class Frequency(models.TextChoices):
        WEEKLY = "weekly", "Weekly"
        MONTHLY = "monthly", "Monthly"

    WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    TIME_SLOTS = ["07:00-09:00", "09:00-12:00", "12:00-15:00", "15:00-18:00", "18:00-20:00"]

    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="schedules")
    shop = models.ForeignKey("shops.Shop", on_delete=models.CASCADE, related_name="schedules")
    address = models.ForeignKey("accounts.Address", on_delete=models.PROTECT, related_name="schedules")
    frequency = models.CharField(max_length=10, choices=Frequency.choices)
    weekdays = models.JSONField(default=list, blank=True)  # e.g. ["Mon", "Thu"]
    day_of_month = models.PositiveSmallIntegerField(null=True, blank=True)
    time_slot = models.CharField(max_length=20)
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-is_active", "id"]

    def __str__(self):
        return f"{self.customer.name} · {self.shop.name} · {self.frequency}"

    def runs_on(self, day):
        """Does this schedule deliver on `day` (a date)?"""
        if not self.is_active or day < self.start_date or (self.end_date and day > self.end_date):
            return False
        if self.frequency == self.Frequency.WEEKLY:
            return self.WEEKDAYS[day.weekday()] in (self.weekdays or [])
        return day.day == self.day_of_month

    def upcoming_dates(self, count=1, today=None):
        import datetime

        from django.utils import timezone

        day = max(self.start_date, today or timezone.localdate())
        dates = []
        for _ in range(400):
            if len(dates) >= count:
                break
            if self.runs_on(day):
                dates.append(day)
            day += datetime.timedelta(days=1)
        return dates


class ScheduleItem(models.Model):
    schedule = models.ForeignKey(Schedule, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey("shops.Product", on_delete=models.CASCADE, related_name="+")
    quantity = models.PositiveSmallIntegerField()
    with_bottle = models.BooleanField(default=False)

    class Meta:
        ordering = ["id"]
