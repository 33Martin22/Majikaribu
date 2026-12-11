import { ORDER_STATUS_META, PAYMENT_ATTEMPT_META, PAYMENT_STATUS_META } from '../../utils/constants';

/** Coloured pill for an order status, e.g. "Out for delivery". */
export function StatusBadge({ status, className = '' }) {
  const meta = ORDER_STATUS_META[status] || { label: status, color: 'secondary', icon: 'circle' };
  const text = ['warning', 'info', 'light'].includes(meta.color) ? 'text-dark' : '';
  return (
    <span className={`badge rounded-pill bg-${meta.color} ${text} ${className}`}>
      <i className={`bi bi-${meta.icon} me-1`} />{meta.label}
    </span>
  );
}

/** Pill for an order's payment status. */
export function PaymentBadge({ status, className = '' }) {
  const meta = PAYMENT_STATUS_META[status] || { label: status, color: 'secondary', icon: 'circle' };
  return (
    <span className={`badge rounded-pill bg-${meta.color}-subtle text-${meta.color}-emphasis border border-${meta.color}-subtle ${className}`}>
      <i className={`bi bi-${meta.icon} me-1`} />{meta.label}
    </span>
  );
}

/** Pill for one payment attempt (success, failed, timeout...). */
export function AttemptBadge({ status }) {
  const meta = PAYMENT_ATTEMPT_META[status] || { label: status, color: 'secondary' };
  return <span className={`badge bg-${meta.color}-subtle text-${meta.color}-emphasis`}>{meta.label}</span>;
}
