"""Pricing rules agreed with Martin (Phase 0, section 8a).

- Water and bottle prices are separate. A refill pays only for the water;
  "with bottle" adds the bottle price.
- Delivery fee depends on distance: the base fee covers the first
  `delivery_base_km`, then `delivery_fee_per_km` for each extra (started) km,
  rounded up to the next Ksh 10. Shops do not deliver beyond their radius.

The React app has the same maths in src/utils/pricing.js, but only for
display. The numbers saved on an order always come from here.
"""

import math

EARTH_RADIUS_KM = 6371


def distance_km(a_lat, a_lng, b_lat, b_lng):
    """Straight-line distance in km (Haversine formula), rounded to 0.1 km."""
    if None in (a_lat, a_lng, b_lat, b_lng):
        return None
    a_lat, a_lng, b_lat, b_lng = map(float, (a_lat, a_lng, b_lat, b_lng))
    d_lat = math.radians(b_lat - a_lat)
    d_lng = math.radians(b_lng - a_lng)
    h = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(a_lat)) * math.cos(math.radians(b_lat)) * math.sin(d_lng / 2) ** 2
    )
    km = 2 * EARTH_RADIUS_KM * math.asin(math.sqrt(h))
    return math.floor(km * 10 + 0.5) / 10  # round half up, like JavaScript's Math.round


def delivery_fee(shop, km):
    """Delivery fee in Ksh, or None when the address is outside the shop's radius."""
    if km is None or km > float(shop.delivery_radius_km):
        return None
    extra_km = max(0.0, km - float(shop.delivery_base_km))
    raw = shop.delivery_base_fee + math.ceil(round(extra_km, 6)) * shop.delivery_fee_per_km
    return int(math.ceil(raw / 10) * 10)


def quote(shop, lines, address):
    """Price breakdown for an order.

    lines: [{"product": Product, "quantity": int, "with_bottle": bool}]
    Returns the same keys as the frontend's quoteOrder().
    """
    water = sum(line["product"].water_price * line["quantity"] for line in lines)
    bottle = sum(line["product"].bottle_price * line["quantity"] for line in lines if line["with_bottle"])
    km = distance_km(address.lat, address.lng, shop.lat, shop.lng) if address else None
    fee = delivery_fee(shop, km)
    return {
        "water_total": water,
        "bottle_total": bottle,
        "distance_km": km,
        "in_range": None if km is None else fee is not None,
        "delivery_fee": fee or 0,
        "total": water + bottle + (fee or 0),
    }
