// "Order again": load a past order's items into a new order and open the
// delivery details step, so the customer only reviews and confirms.
import { useNavigate } from 'react-router-dom';
import { useOrderDraft } from '../context/OrderDraftContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/apiClient';
import { shopService } from '../services/shopService';

export default function useReorder() {
  const { replaceDraft } = useOrderDraft();
  const { showToast } = useToast();
  const navigate = useNavigate();

  return async (order) => {
    try {
      const [shop, products] = await Promise.all([shopService.get(order.shop.id), shopService.products(order.shop.id)]);
      const lines = order.items
        .map((i) => ({ product: products.find((p) => p.id === i.product_id), quantity: i.quantity, with_bottle: i.with_bottle }))
        .filter((l) => l.product?.is_available);
      if (!lines.length) {
        showToast('Those products are not available right now.', 'warning');
        return;
      }
      replaceDraft(shop, lines);
      if (lines.length < order.items.length) showToast('Some items are unavailable and were left out.', 'warning');
      navigate('/app/checkout');
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
    }
  };
}
