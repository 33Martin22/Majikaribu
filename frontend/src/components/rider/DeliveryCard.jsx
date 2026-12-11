// Big, thumb-friendly card for one delivery in the rider's list.
import { Link } from 'react-router-dom';
import { PaymentBadge, StatusBadge } from '../common/StatusBadge';
import { formatKES } from '../../utils/formatters';

// What the rider should do next, by status.
const NEXT = {
  accepted: ['hourglass-split', 'Shop is preparing'],
  preparing: ['hourglass-split', 'Shop is preparing'],
  ready: ['box-seam', 'Next: pick up at the shop'],
  out_for_delivery: ['house-check', 'Next: confirm delivery'],
  delivered: ['phone-vibrate', 'Waiting for M-Pesa'],
};

export default function DeliveryCard({ order, index }) {
  const empties = order.items.filter((i) => !i.with_bottle).reduce((n, i) => n + i.quantity, 0);
  return (
    <Link to={`/rider/deliveries/${order.id}`} className="card card-hover p-3 text-decoration-none text-body">
      <div className="d-flex gap-3">
        {index != null && <span className="step-number flex-shrink-0">{index + 1}</span>}
        <div className="flex-grow-1 min-w-0">
          <div className="d-flex justify-content-between align-items-start gap-2">
            <span className="fw-bold">{order.customer.name}</span>
            <StatusBadge status={order.status} />
          </div>
          <div className="small text-truncate"><i className="bi bi-geo-alt me-1" />{order.address_snapshot.text}</div>
          <div className="small text-secondary text-truncate">{order.address_snapshot.landmark}</div>
          <div className="d-flex justify-content-between align-items-end mt-2">
            <div className="small">
              <strong>{order.items.map((i) => `${i.quantity} × ${i.size_litres} L`).join(', ')}</strong>
              {empties > 0 && <span className="text-secondary"> · collect {empties} empt{empties === 1 ? 'y' : 'ies'}</span>}
            </div>
            <div className="text-end small">
              <div className="fw-bold">{formatKES(order.total)}</div>
              <PaymentBadge status={order.payment_status} />
            </div>
          </div>
          {NEXT[order.status] && order.payment_status !== 'paid' && (
            <div className={`rider-next small mt-2 ${order.status === 'delivered' ? 'is-alert' : ''}`}>
              <i className={`bi bi-${NEXT[order.status][0]} me-1`} aria-hidden="true" />{NEXT[order.status][1]}
            </div>
          )}
          {!order.acknowledged_by_rider && order.status === 'ready' && (
            <span className="badge bg-danger mt-2"><i className="bi bi-bell-fill me-1" />New: tap to open</span>
          )}
        </div>
      </div>
    </Link>
  );
}
