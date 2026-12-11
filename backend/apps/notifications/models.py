from django.conf import settings
from django.db import models


class Notification(models.Model):
    class Type(models.TextChoices):
        ORDER = "order", "Order"
        PAYMENT = "payment", "Payment"
        SCHEDULE = "schedule", "Schedule"
        SYSTEM = "system", "System"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    type = models.CharField(max_length=12, choices=Type.choices, default=Type.ORDER)
    title = models.CharField(max_length=120)
    message = models.CharField(max_length=400)
    order = models.ForeignKey("orders.Order", on_delete=models.CASCADE, null=True, blank=True, related_name="+")
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.user}: {self.title}"


def notify(user, title, message, order=None, type=Notification.Type.ORDER):
    """Create an in-app notification. (SMS can be added here later.)"""
    if user is None:
        return None
    user_id = user if isinstance(user, int) else user.pk
    return Notification.objects.create(user_id=user_id, title=title, message=message, order=order, type=type)
