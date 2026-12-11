from drf_spectacular.utils import extend_schema
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.permissions import IsCustomer

from .models import Schedule
from .serializers import ScheduleSerializer


class ScheduleViewSet(viewsets.ModelViewSet):
    """A customer's recurring deliveries. Orders are created the evening before by
    `python manage.py create_scheduled_orders` (run daily)."""

    queryset = Schedule.objects.none()
    serializer_class = ScheduleSerializer
    permission_classes = [IsCustomer]
    pagination_class = None
    http_method_names = ["get", "post", "put", "patch", "delete", "head", "options"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # Swagger builds docs without a user
            return self.queryset
        return (
            Schedule.objects.filter(customer=self.request.user)
            .select_related("shop", "address")
            .prefetch_related("items__product")
        )

    def _set_active(self, active):
        schedule = self.get_object()
        schedule.is_active = active
        schedule.save(update_fields=["is_active"])
        return Response(self.get_serializer(schedule).data)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def pause(self, request, pk=None):
        return self._set_active(False)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def resume(self, request, pk=None):
        return self._set_active(True)
