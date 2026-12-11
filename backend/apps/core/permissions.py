"""Role checks used by the views ("who may do what")."""

from rest_framework.permissions import BasePermission

from apps.accounts.models import User


class HasRole(BasePermission):
    roles: tuple = ()
    message = "You do not have permission to perform this action."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role in self.roles)


class IsCustomer(HasRole):
    roles = (User.Role.CUSTOMER,)


class IsShopOwner(HasRole):
    roles = (User.Role.SHOP_OWNER,)


class IsRider(HasRole):
    roles = (User.Role.RIDER,)


class IsPlatformAdmin(HasRole):
    roles = (User.Role.ADMIN,)

    def has_permission(self, request, view):
        return super().has_permission(request, view) or bool(request.user and request.user.is_staff)
