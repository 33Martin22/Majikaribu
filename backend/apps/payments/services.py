"""Starting M-Pesa prompts and applying their results."""

import logging
import random
import string
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.notifications.models import Notification, notify
from apps.orders.models import Order
from apps.orders.services import mark_order_paid

from . import mpesa
from .models import Payment

logger = logging.getLogger(__name__)
SUCCESS = 0
TIMEOUT_CODES = {1037, 1019}  # no answer from the phone / prompt expired


def start_stk_push(order, initiated_by):
    """Create a Payment and send the PIN prompt to order.mpesa_phone."""
    payment = Payment.objects.create(
        order=order,
        method=Payment.Method.STK_PUSH,
        phone=order.mpesa_phone,
        amount=order.total,
        status=Payment.Status.PENDING,
        initiated_by=initiated_by,
    )
    try:
        if mpesa.is_simulated():
            ids = mpesa.simulated_ids()
            payment.simulate_resolve_at = timezone.now() + timedelta(seconds=settings.MPESA["SIMULATE_SECONDS"])
            payment.simulate_outcome = settings.MPESA["SIMULATE_OUTCOME"]
        else:
            ids = mpesa.stk_push(order.mpesa_phone, order.total, order.reference, "Water order")
    except mpesa.MpesaError as exc:
        payment.status = Payment.Status.FAILED
        payment.result_desc = str(exc)[:255]
        payment.completed_at = timezone.now()
        payment.save()
        order.payment_status = Order.PaymentStatus.FAILED
        order.save(update_fields=["payment_status", "updated_at"])
        return payment
    payment.merchant_request_id = ids.get("MerchantRequestID", "")
    payment.checkout_request_id = ids["CheckoutRequestID"]
    payment.save()
    order.payment_status = Order.PaymentStatus.PENDING
    order.save(update_fields=["payment_status", "updated_at"])
    return payment


@transaction.atomic
def apply_stk_result(payment, result_code, result_desc="", receipt=None, raw=None):
    """Record Safaricom's answer. Safe to call twice: a finished payment is left alone."""
    payment = Payment.objects.select_for_update().select_related("order").get(pk=payment.pk)
    if payment.status != Payment.Status.PENDING:
        return payment  # duplicate callback: ignore
    order = payment.order
    payment.result_code = result_code
    payment.result_desc = (result_desc or "")[:255]
    payment.completed_at = timezone.now()
    if raw is not None:
        payment.raw_callback = raw
    if result_code == SUCCESS:
        payment.status = Payment.Status.SUCCESS
        payment.mpesa_receipt = receipt or None
        payment.save()
        mark_order_paid(order)
        notify(
            order.customer,
            "Payment received",
            f"Ksh {payment.amount} paid for order {order.reference}." + (f" Receipt {receipt}." if receipt else ""),
            order,
            Notification.Type.PAYMENT,
        )
    else:
        payment.status = Payment.Status.TIMEOUT if result_code in TIMEOUT_CODES else Payment.Status.FAILED
        payment.save()
        if order.payment_status != Order.PaymentStatus.PAID:
            order.payment_status = Order.PaymentStatus.FAILED
            order.save(update_fields=["payment_status", "updated_at"])
        notify(
            order.customer,
            "Payment not completed",
            f"The M-Pesa request for {order.reference} was not completed. You can try again or pay to the shop's till.",
            order,
            Notification.Type.PAYMENT,
        )
    return payment


def _simulated_receipt():
    return "S" + "".join(random.choices(string.ascii_uppercase + string.digits, k=9))


def refresh_payment(payment):
    """Resolve a pending prompt that has waited too long.

    simulate mode: plays Safaricom's part once the fake prompt time has passed.
    sandbox/production: after STK_TIMEOUT_SECONDS without a callback, asks
    Safaricom with a status query.
    """
    if payment.status != Payment.Status.PENDING or payment.method != Payment.Method.STK_PUSH:
        return payment
    now = timezone.now()
    if payment.simulate_resolve_at:
        if payment.simulate_resolve_at > now:
            return payment
        outcome = payment.simulate_outcome or "success"
        if outcome == "success":
            return apply_stk_result(payment, 0, "The service request is processed successfully.", _simulated_receipt())
        if outcome == "timeout":
            return apply_stk_result(payment, 1037, "No response from the user (timed out).")
        return apply_stk_result(payment, 1032, "Request cancelled by user.")
    if now - payment.created_at < timedelta(seconds=settings.MPESA["STK_TIMEOUT_SECONDS"]):
        return payment
    try:
        answer = mpesa.stk_query(payment.checkout_request_id)
    except mpesa.MpesaError:
        return payment
    if answer["done"]:
        return apply_stk_result(payment, answer["result_code"], answer["result_desc"])
    if now - payment.created_at > timedelta(minutes=5):
        return apply_stk_result(payment, 1037, "No answer from M-Pesa after 5 minutes.")
    return payment


def refresh_order_payments(order):
    for payment in order.payments.filter(status=Payment.Status.PENDING, method=Payment.Method.STK_PUSH):
        refresh_payment(payment)
    order.refresh_from_db()
    return order


def refresh_all_pending(queryset=None):
    qs = queryset if queryset is not None else Payment.objects.all()
    for payment in qs.filter(status=Payment.Status.PENDING, method=Payment.Method.STK_PUSH):
        refresh_payment(payment)


def stk_attempts(order):
    return order.payments.filter(method=Payment.Method.STK_PUSH).count()


def retry_stk(order, user):
    refresh_order_payments(order)
    if order.payment_status == Order.PaymentStatus.PAID:
        raise ValidationError({"detail": "This order is already paid."})
    if order.payment_status in (Order.PaymentStatus.PENDING, Order.PaymentStatus.PENDING_VERIFICATION):
        raise ValidationError({"detail": "A payment is already in progress."})
    if order.status not in (Order.Status.DELIVERED, Order.Status.AWAITING_PAYMENT):
        raise ValidationError({"detail": "Payment can only be requested after delivery."})
    max_attempts = settings.MPESA["MAX_STK_ATTEMPTS"]
    if order.status == Order.Status.DELIVERED and stk_attempts(order) >= max_attempts:
        raise ValidationError(
            {"detail": f"The M-Pesa prompt was tried {max_attempts} times. Please pay to the shop's till number."}
        )
    return start_stk_push(order, user)
