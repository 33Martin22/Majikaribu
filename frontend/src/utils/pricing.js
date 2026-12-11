// Pricing rules agreed with Martin (Phase 0, section 8a):
// - Water and bottle prices are separate. A refill pays only for water;
//   "I need a bottle" adds the bottle price.
// - Delivery fee depends on distance: base fee covers the first
//   `delivery_base_km`, then `delivery_fee_per_km` for each extra km,
//   rounded up to the next Ksh 10.
// The backend repeats this calculation; the frontend copy is only for display.

const EARTH_RADIUS_KM = 6371;
const toRad = (deg) => (deg * Math.PI) / 180;

/** Straight-line distance between two points in km (Haversine formula). */
export function distanceKm(from, to) {
  if (!from || !to || from.lat == null || to.lat == null) return null;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a)) * 10) / 10;
}

/** Delivery fee in Ksh for a distance, or null if outside the shop's radius. */
export function deliveryFee(shop, km) {
  if (km == null) return null;
  if (km > shop.delivery_radius_km) return null;
  const extraKm = Math.max(0, km - shop.delivery_base_km);
  const raw = shop.delivery_base_fee + Math.ceil(extraKm) * shop.delivery_fee_per_km;
  return Math.ceil(raw / 10) * 10;
}

/** Price one cart line: { product, quantity, with_bottle } */
export function priceLine({ product, quantity, with_bottle: withBottle }) {
  const water = product.water_price * quantity;
  const bottle = withBottle ? product.bottle_price * quantity : 0;
  return { water, bottle, total: water + bottle };
}

/**
 * Full price breakdown for an order.
 * Returns { water_total, bottle_total, delivery_fee, distance_km, in_range, total }.
 */
export function quoteOrder(shop, lines, address) {
  const totals = lines.reduce(
    (acc, line) => {
      const p = priceLine(line);
      return { water: acc.water + p.water, bottle: acc.bottle + p.bottle };
    },
    { water: 0, bottle: 0 },
  );
  const km = address ? distanceKm(address, shop) : null;
  const fee = deliveryFee(shop, km);
  return {
    water_total: totals.water,
    bottle_total: totals.bottle,
    distance_km: km,
    in_range: km == null ? null : fee != null,
    delivery_fee: fee ?? 0,
    total: totals.water + totals.bottle + (fee ?? 0),
  };
}

/** Is the shop open at this moment? Hours are "HH:MM" strings. */
export function isShopOpen(shop, date = new Date()) {
  const minutes = date.getHours() * 60 + date.getMinutes();
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return minutes >= toMin(shop.opening_time) && minutes < toMin(shop.closing_time);
}
