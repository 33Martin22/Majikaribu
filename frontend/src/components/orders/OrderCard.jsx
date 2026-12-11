// Compact order summary used in lists (customer, shop and rider), with a
// progress tracker and, optionally, expandable details.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PaymentBadge, StatusBadge } from '../common/StatusBadge';
import { formatDate, formatDateTime, formatKES } from '../../utils/formatters';

// The journey of an order, in the order the customer sees it.
const STAGES = [
  { label: 'Placed', statuses: ['awaiting_payment', 'pending'] },
  { label: 'Accepted', statuses: ['accepted'] },
  { label: 'Preparing', statuses: ['preparing'] },
  { label: 'On the way', statuses: ['ready', 'out_for_delivery'] },
  { label: 'Delivered', statuses: ['delivered'] },
  { label: 'Paid', statuses: ['paid'] },
];
const STOPPED = { rejected: 'Rejected by the shop', cancelled: 'Cancelled', failed_delivery: 'Delivery failed' };

export function OrderProgress({ order }) {
  const stopped = STOPPED[order.status];
  // For stopped orders, show how far it got before stopping (last event that was a stage).
  const reached = stopped
    ? Math.max(0, ...(order.events || []).map((e) => STAGES.findIndex((s) => s.statuses.includes(e.status))))
    : STAGES.findIndex((s) => s.statuses.includes(order.status));
  const now = Math.max(0, reached);
  return (
    <div>
      <div className={`mini-track ${stopped ? 'is-stopped' : ''}`} role="img"
        aria-label={stopped ? `${stopped} after ${STAGES[now].label}` : `Step ${now + 1} of ${STAGES.length}: ${STAGES[now].label}`}>
        {STAGES.map((s, i) => <span key={s.label} className={i < now ? 'is-done' : i === now ? (order.status === 'paid' ? 'is-done' : 'is-now') : ''} />)}
      </div>
      <div className="d-flex justify-content-between small text-secondary">
        <span>{stopped ? <span className="text-danger">{stopped}</span> : STAGES[now].label}</span>
        {!stopped && now < STAGES.length - 1 && <span>Next: {STAGES[now + 1].label}</span>}
      </div>
    </div>
  );
}

export default function OrderCard({ order, to, showCustomer = false, actions, expandable = false }) {
  const [open, setOpen] = useState(false);
  const summary = order.items.map((i) => `${i.quantity} × ${i.size_litres} L`).join(', ');
  const detailsId = `order-${order.id}-details`;
  return (
    <div className="card card-hover p-3">
      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
        <div>
          <Link to={to} className="fw-bold text-decoration-none stretched-link-sm">{order.reference}</Link>
          <div className="small text-secondary">{formatDateTime(order.created_at)}</div>
        </div>
        <StatusBadge status={order.status} />
      </div>
      <div className="d-flex justify-content-between align-items-end gap-2">
        <div className="small">
          <div className="fw-semibold">{summary}</div>
          <div className="text-secondary">{showCustomer ? `${order.customer.name} · ${order.address_snapshot.text}` : order.shop.name}</div>
        </div>
        <div className="text-end">
          <div className="fw-bold">{formatKES(order.total)}</div>
          <PaymentBadge status={order.payment_status} />
        </div>
      </div>
      <OrderProgress order={order} />

      {expandable && open && (
        <div className="card-details small" id={detailsId}>
          <div className="row g-3">
            <div className="col-sm-6">
              <p className="small-caps mb-1">Items</p>
              <ul className="list-unstyled mb-0">
                {order.items.map((i) => (
                  <li key={`${i.product_id}-${i.with_bottle}`}>{i.quantity} × {i.size_litres} L {i.with_bottle ? 'new bottle + water' : 'refill'}</li>
                ))}
              </ul>
              <div className="text-secondary mt-1">Water {formatKES(order.water_total)}{order.bottle_total ? ` · Bottles ${formatKES(order.bottle_total)}` : ''} · Delivery {formatKES(order.delivery_fee)}</div>
            </div>
            <div className="col-sm-6">
              <p className="small-caps mb-1">Delivery</p>
              <div>{order.address_snapshot.label}: {order.address_snapshot.text}</div>
              <div className="text-secondary">
                {order.delivery_type === 'scheduled' && order.scheduled_date ? `${formatDate(order.scheduled_date)}${order.time_slot ? `, ${order.time_slot}` : ''}` : 'As soon as possible'}
                {' · '}{order.payment_timing === 'pay_now' ? 'Paid before delivery' : 'Pay on delivery'}
              </div>
              {order.rider && <div className="text-secondary"><i className="bi bi-bicycle me-1" aria-hidden="true" />Rider: {order.rider.name}</div>}
            </div>
          </div>
        </div>
      )}

      {(actions || expandable) && (
        <div className="d-flex gap-2 mt-3 flex-wrap align-items-center position-relative" style={{ zIndex: 2 }}>
          {actions}
          {expandable && (
            <button type="button" className="btn btn-sm btn-link details-toggle ms-auto px-0" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={detailsId}>
              {open ? 'Hide details' : 'Details'} <i className="bi bi-chevron-down" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
