// Choosing water on a shop's page: set quantities for refills and new
// bottles. If the customer already started an order at another shop, we ask
// before replacing it, because one order can only come from one shop.
import { useCallback, useState } from 'react';
import { useOrderDraft } from '../context/OrderDraftContext';

export default function useOrderBuilder(shop) {
  const { draft, setQuantity, quantityOf } = useOrderDraft();
  const [pending, setPending] = useState(null); // change waiting for "start new order?"

  const change = useCallback((product, withBottle, quantity) => {
    if (shop && draft.shop && draft.shop.id !== shop.id && draft.items.length && quantity > 0) {
      setPending({ product, withBottle, quantity });
      return;
    }
    setQuantity(shop, product, withBottle, quantity);
  }, [draft, setQuantity, shop]);

  const confirmSwitch = useCallback(() => {
    if (pending) setQuantity(shop, pending.product, pending.withBottle, pending.quantity);
    setPending(null);
  }, [pending, setQuantity, shop]);

  return {
    quantity: (product, withBottle) => (shop ? quantityOf(shop.id, product.id, withBottle) : 0),
    change,
    switchPrompt: {
      show: Boolean(pending),
      title: 'Start a new order?',
      message: `You started an order at ${draft.shop?.name}. An order comes from one shop, so choosing water here will clear it.`,
      confirmLabel: `Order from ${shop?.name || 'this shop'}`,
      onConfirm: confirmSwitch,
      onClose: () => setPending(null),
    },
  };
}
