from django.db import transaction
from drf_spectacular.utils import extend_schema
from rest_framework import generics, permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.core.permissions import IsCustomer

from .models import Address
from .serializers import AddressSerializer, ChangePasswordSerializer, RegisterSerializer, UserSerializer


class LoginView(TokenObtainPairView):
    """POST {email, password} → {access, refresh}. Limited to 10 tries a minute."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"


class MeView(generics.RetrieveUpdateAPIView):
    """The logged-in user's profile."""

    serializer_class = UserSerializer
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return self.request.user


class ChangePasswordView(APIView):
    @extend_schema(request=ChangePasswordSerializer, responses={204: None})
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class AddressViewSet(viewsets.ModelViewSet):
    """A customer's own delivery addresses. Exactly one is the default."""

    queryset = Address.objects.none()
    serializer_class = AddressSerializer
    permission_classes = [IsCustomer]
    pagination_class = None  # a customer has only a few addresses

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # Swagger builds docs without a user
            return self.queryset
        return Address.objects.filter(customer=self.request.user)

    @transaction.atomic
    def perform_create(self, serializer):
        first = not self.get_queryset().exists()
        address = serializer.save(
            customer=self.request.user, is_default=serializer.validated_data.get("is_default", False) or first
        )
        self._only_default(address)

    @transaction.atomic
    def perform_update(self, serializer):
        self._only_default(serializer.save())

    def _only_default(self, address):
        if address.is_default:
            self.get_queryset().exclude(pk=address.pk).update(is_default=False)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        address = self.get_object()
        if address.schedules.filter(is_active=True).exists():
            return Response({"detail": "An active schedule uses this address. Change the schedule first."}, status=400)
        if address.schedules.exists():
            return Response(
                {"detail": "A paused schedule uses this address. Delete or change that schedule first."}, status=400
            )
        was_default = address.is_default
        address.delete()
        if was_default:
            next_address = self.get_queryset().first()
            if next_address:
                next_address.is_default = True
                next_address.save(update_fields=["is_default"])
        return Response(status=status.HTTP_204_NO_CONTENT)
