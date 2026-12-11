"""Business rules for orders, in one place so every view uses the same ones.

Order lifecycle:
  awaiting_payment ─paid─▶ pending                     (pay-now orders only)
  pending ─▶ accepted ─▶ preparing ─▶ ready ─▶ out_for_delivery ─▶ delivered ─▶ paid
  pending ─▶ rejected | cancelled;  out_for_delivery ─▶ failed_delivery
"""

from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.core.pricing import quote as price_quote
from apps.notifications.models import notify

from .models import Order, OrderEvent, OrderItem

S = Order.Status
TRANSITIONS = {
    S.AWAITING_PAYMENT: [S.PENDING, S.CANCELLED],
    S.PENDING: [S.ACCEPTED, S.REJECTED, S.CANCELLED],
    S.ACCEPTED: [S.PREPARING],
    S.PREPARING: [S.READY],
    S.READY: [S.OUT_FOR_DELIVERY],
    S.OUT_FOR_DELIVERY: [S.DELIVERED, S.FAILED_DELIVERY],
    S.DELIVERED: [S.PAID],
}
CANCELLABLE = [S.AWAITING_PAYMENT, S.PENDING]
ASSIGNABLE = [S.ACCEPTED, S.PREPARING, S.READY]
MAX_QUANTITY = 20


def _label(status):
    return str(status).replace("_", " ")


def transition(order, to, note="", actor=""):
    """Move an order to a new status, or refuse with a clear message."""
    if to not in TRANSITIONS.get(order.status, []):
        raise ValidationError({"detail": f'An order that is "{_label(order.status)}" cannot become "{_label(to)}".'})
    order.status = to
    order.save(update_fields=["status", "updated_at"])
    OrderEvent.objects.create(order=order, status=to, note=note, actor=actor)


def add_event(order, note, actor=""):
    """A timeline note that does not change the status (e.g. rider assigned)."""
    OrderEvent.objects.create(order=order, status=order.status, note=note, actor=actor)
    order.save(update_fields=["updated_at"])


def customer_has_paid_order(customer):
    """A customer is "new" until they have at least one completed, paid order."""
    return Order.objects.filter(customer=customer, status=S.PAID).exists()


def unpaid_order_for(customer):
    return (
        Order.objects.filter(customer=customer, status=S.DELIVERED)
        .exclude(payment_status=Order.PaymentStatus.PAID)
        .first()
    )


def build_lines(shop, items):
    """Check the requested items and attach their Product rows."""
    if not items:
        raise ValidationError({"detail": "Choose at least one item.", "items": ["Choose at least one item."]})
    products = {p.id: p for p in shop.products.all()}
    lines = []
    for item in items:
        product = products.get(item["product_id"])
        if product is None:
            raise ValidationError({"detail": "A product is not sold by this shop.", "items": ["Unknown product."]})
        if not product.is_available:
            raise ValidationError({"detail": f"{product.name} is no longer available."})
        quantity = int(item["quantity"])
        if not 1 <= quantity <= MAX_QUANTITY:
            raise ValidationError({"detail": f"Quantity must be between 1 and {MAX_QUANTITY}."})
        with_bottle = bool(item.get("with_bottle"))
        if with_bottle and product.bottles_in_stock < quantity:
            raise ValidationError(
                {"detail": f"Only {product.bottles_in_stock} new {product.size_display} L bottles are left."}
            )
        lines.append({"product": product, "quantity": quantity, "with_bottle": with_bottle})
    return lines


@transaction.atomic
def create_order(
    *,
    customer,
    shop,
    address,
    items,
    payment_timing,
    mpesa_phone,
    delivery_type="asap",
    scheduled_date=None,
    time_slot=None,
    notes="",
    schedule=None,
    actor="customer",
):
    """Create an order with snapshotted prices. Payment (if pay-now) is started by the caller."""
    if not shop.is_verified:
        raise ValidationError({"detail": "This shop is not available."})
    unpaid = unpaid_order_for(customer)
    if unpaid:
        raise ValidationError({"detail": f"Please pay for order {unpaid.reference} before placing a new one."})
    lines = build_lines(shop, items)
    price = price_quote(shop, lines, address)
    if price["in_range"] is False:
        raise ValidationError({"detail": f"{shop.name} does not deliver that far ({price['distance_km']} km)."})
    # New customers pay first (Phase 0, 8a #9). After one paid order they can choose.
    timing = payment_timing if customer_has_paid_order(customer) else Order.Timing.PAY_NOW
    status = S.AWAITING_PAYMENT if timing == Order.Timing.PAY_NOW else S.PENDING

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
        water_total=price["water_total"],
        bottle_total=price["bottle_total"],
        distance_km=price["distance_km"],
        delivery_fee=price["delivery_fee"],
        total=price["total"],
        status=status,
        payment_timing=timing,
        mpesa_phone=mpesa_phone,
        delivery_type=delivery_type,
        scheduled_date=scheduled_date,
        time_slot=time_slot or None,
        notes=notes or "",
        schedule=schedule,
    )
    OrderItem.objects.bulk_create(
        [
            OrderItem(
                order=order,
                product=line["product"],
                name=line["product"].name,
                size_litres=line["product"].size_litres,
                quantity=line["quantity"],
                with_bottle=line["with_bottle"],
                water_unit_price=line["product"].water_price,
                bottle_unit_price=line["product"].bottle_price if line["with_bottle"] else 0,
                line_total=line["product"].water_price * line["quantity"]
                + (line["product"].bottle_price * line["quantity"] if line["with_bottle"] else 0),
            )
            for line in lines
        ]
    )
    # Reserve the new bottles.
    for line in lines:
        if line["with_bottle"]:
            line["product"].bottles_in_stock -= line["quantity"]
            line["product"].save(update_fields=["bottles_in_stock"])
    OrderEvent.objects.create(
        order=order,
        status=status,
        actor=actor,
        note="Waiting for M-Pesa payment"
        if status == S.AWAITING_PAYMENT
        else ("Scheduled order created" if schedule else "Order placed"),
    )
    if status == S.PENDING:
        notify_shop_new_order(order)
    return order


def items_summary(order):
    return ", ".join(f"{i.quantity} × {float(i.size_litres):g} L" for i in order.items.all())


def notify_shop_new_order(order):
    notify(
        order.shop.owner,
        "New order",
        f"{order.customer.first_name} ordered {items_summary(order)} ({order.reference}).",
        order,
    )


def release_bottles(order):
    """Put reserved new bottles back in stock when an order will not be delivered."""
    for item in order.items.select_related("product"):
        if item.with_bottle and item.product:
            item.product.bottles_in_stock += item.quantity
            item.product.save(update_fields=["bottles_in_stock"])


def mark_refund_if_paid(order):
    if order.payment_status == Order.PaymentStatus.PAID:
        order.payment_status = Order.PaymentStatus.REFUND_DUE
        order.save(update_fields=["payment_status", "updated_at"])


def mark_order_paid(order, note=""):
    """Apply a successful payment (from Safaricom or a shop-confirmed till code)."""
    order.payment_status = Order.PaymentStatus.PAID
    order.save(update_fields=["payment_status", "updated_at"])
    if order.status == S.AWAITING_PAYMENT:
        transition(order, S.PENDING, note or "Payment received. Order sent to the shop.", "system")
        notify(
            order.shop.owner, "New order", f"Order {order.reference} is paid and waiting for you to accept it.", order
        )
    elif order.status == S.DELIVERED:
        transition(order, S.PAID, note or "Payment confirmed by M-Pesa.", "system")
