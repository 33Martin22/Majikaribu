// The order the customer is putting together on a shop's page, before they
// confirm it. There is no shopping cart: the customer picks water at one shop,
// goes straight to delivery details, reviews and confirms.
//
// One draft = one shop (an order goes to one shop). Saved in localStorage so a
// refresh, or logging in half-way, doesn't lose the customer's choices.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { priceLine } from '../utils/pricing';

const OrderDraftContext = createContext(null);
const STORAGE_KEY = 'mk_order_draft';
const EMPTY = { shop: null, items: [] };
export const MAX_QUANTITY = 20;

// Keep only what the order needs to show prices and the delivery fee.
const shopSummary = (shop) => ({
  id: shop.id, name: shop.name, estate: shop.estate, lat: shop.lat, lng: shop.lng,
  delivery_base_fee: shop.delivery_base_fee, delivery_base_km: shop.delivery_base_km,
  delivery_fee_per_km: shop.delivery_fee_per_km, delivery_radius_km: shop.delivery_radius_km,
  opening_time: shop.opening_time, closing_time: shop.closing_time,
});

const lineKey = (productId, withBottle) => `${productId}-${withBottle}`;

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || EMPTY;
  } catch {
    return EMPTY;
  }
}

export function OrderDraftProvider({ children }) {
  const [draft, setDraft] = useState(load);

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(draft)); }, [draft]);

  /**
   * Set how many of one product the customer wants, as a refill
   * (withBottle=false) or with a new bottle (withBottle=true). 0 removes it.
   * Choosing from a different shop starts a new draft, so pages ask first
   * (see useOrderBuilder).
   */
  const setQuantity = useCallback((shop, product, withBottle, quantity) => {
    setDraft((prev) => {
      const sameShop = prev.shop && prev.shop.id === shop.id;
      const items = sameShop ? prev.items : [];
      const key = lineKey(product.id, withBottle);
      const qty = Math.max(0, Math.min(MAX_QUANTITY, quantity));
      const exists = items.some((i) => i.key === key);
      let next;
      if (qty === 0) next = items.filter((i) => i.key !== key);
      else if (exists) next = items.map((i) => (i.key === key ? { ...i, quantity: qty } : i)); // keep line order
      else next = [...items, { key, product, quantity: qty, with_bottle: withBottle }];
      return next.length ? { shop: shopSummary(shop), items: next } : EMPTY;
    });
  }, []);

  const clearDraft = useCallback(() => setDraft(EMPTY), []);

  /** Replace the draft (used by "Order again"). lines: [{ product, quantity, with_bottle }] */
  const replaceDraft = useCallback((shop, lines) => {
    setDraft({
      shop: shopSummary(shop),
      items: lines.map((l) => ({ key: lineKey(l.product.id, l.with_bottle), product: l.product, quantity: l.quantity, with_bottle: l.with_bottle })),
    });
  }, []);

  const value = useMemo(() => {
    const count = draft.items.reduce((n, i) => n + i.quantity, 0);
    const subtotal = draft.items.reduce((sum, i) => sum + priceLine(i).total, 0);
    const quantityOf = (shopId, productId, withBottle) => (draft.shop?.id === shopId
      ? draft.items.find((i) => i.key === lineKey(productId, withBottle))?.quantity || 0
      : 0);
    return { draft, count, subtotal, quantityOf, setQuantity, clearDraft, replaceDraft };
  }, [draft, setQuantity, clearDraft, replaceDraft]);

  return <OrderDraftContext.Provider value={value}>{children}</OrderDraftContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useOrderDraft() {
  const ctx = useContext(OrderDraftContext);
  if (!ctx) throw new Error('useOrderDraft must be used inside <OrderDraftProvider>');
  return ctx;
}
