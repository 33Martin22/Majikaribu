// The next step(s) a shop owner can take on an order, shown as buttons.
// pending   → Accept / Reject
// accepted  → Start preparing
// preparing → (assign rider) → Mark ready for pickup
// Rider assignment is a separate control (RiderAssign).
import { useState } from 'react';
import ConfirmModal from '../common/ConfirmModal';
import useOrderAction from '../../hooks/useOrderAction';
import { orderService } from '../../services/orderService';

export default function ShopOrderActions({ order, onChange, size = '' }) {
  const { run, busy } = useOrderAction(onChange);
  const [rejectOpen, setRejectOpen] = useState(false);
  const btn = `btn ${size ? `btn-${size}` : ''}`;
  const spinner = (name) => busy === name && <span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />;

  return (
    <>
      {order.status === 'pending' && (
        <>
          <button type="button" className={`${btn} btn-success`} disabled={Boolean(busy)} onClick={() => run('accept', () => orderService.accept(order.id), `Order ${order.reference} accepted`)}>
            {spinner('accept')}<i className="bi bi-check2 me-1" />Accept
          </button>
          <button type="button" className={`${btn} btn-outline-danger`} disabled={Boolean(busy)} onClick={() => setRejectOpen(true)}>Reject</button>
        </>
      )}
      {order.status === 'accepted' && (
        <button type="button" className={`${btn} btn-primary`} disabled={Boolean(busy)} onClick={() => run('prepare', () => orderService.prepare(order.id), 'Marked as preparing')}>
          {spinner('prepare')}<i className="bi bi-droplet-half me-1" />Start preparing
        </button>
      )}
      {order.status === 'preparing' && (
        <button type="button" className={`${btn} btn-primary`} disabled={Boolean(busy) || !order.rider} title={order.rider ? '' : 'Assign a rider first'}
          onClick={() => run('ready', () => orderService.markReady(order.id), `Ready. ${order.rider?.first_name} can pick it up.`)}>
          {spinner('ready')}<i className="bi bi-box-seam me-1" />Ready for pickup
        </button>
      )}
      <ConfirmModal
        show={rejectOpen}
        title={`Reject order ${order.reference}?`}
        message="The customer will see your reason. If they already paid, the order is marked for a refund."
        reasonLabel="Reason for the customer"
        reasonRequired
        confirmLabel="Reject order"
        variant="danger"
        busy={busy === 'reject'}
        onConfirm={async (reason) => { await run('reject', () => orderService.reject(order.id, reason), 'Order rejected'); setRejectOpen(false); }}
        onClose={() => setRejectOpen(false)}
      />
    </>
  );
}
