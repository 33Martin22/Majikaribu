// Vertical progress tracker for an order.
// Shows the normal path with completed steps ticked, plus any notes.
import { ORDER_STATUS_META } from '../../utils/constants';
import { formatDateTime } from '../../utils/formatters';

const PATH = ['pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'paid'];
const END_STATES = ['rejected', 'cancelled', 'failed_delivery'];

export default function OrderTimeline({ order }) {
  const reached = Object.fromEntries(order.events.map((e) => [e.status, e]));
  const ended = END_STATES.includes(order.status);
  const steps = order.payment_timing === 'pay_now' ? ['awaiting_payment', ...PATH] : PATH;
  const currentIndex = steps.indexOf(order.status);
  const shown = ended ? steps.filter((s) => reached[s]).concat(order.status) : steps;

  return (
    <ol className="list-unstyled mb-0 position-relative">
      {shown.map((status, index) => {
        const meta = ORDER_STATUS_META[status];
        const event = order.events.filter((e) => e.status === status).at(-1);
        const done = Boolean(event) && (ended || steps.indexOf(status) <= currentIndex);
        const isCurrent = status === order.status;
        const notes = order.events.filter((e) => e.status === status && e.note).map((e) => e.note);
        const color = ended && isCurrent ? 'danger' : done ? 'success' : 'secondary';
        return (
          <li key={status} className="d-flex gap-3 pb-3 position-relative">
            {index < shown.length - 1 && (
              <span className={`position-absolute border-start border-2 ${done ? 'border-success' : ''}`} style={{ left: 13, top: 28, bottom: 0 }} aria-hidden="true" />
            )}
            <span className={`rounded-circle d-inline-flex align-items-center justify-content-center flex-shrink-0 ${done ? `bg-${color} text-white` : 'bg-white border text-secondary'}`} style={{ width: 28, height: 28 }}>
              <i className={`bi bi-${done ? (ended && isCurrent ? 'x' : 'check') : meta.icon} small`} />
            </span>
            <div className={done || isCurrent ? '' : 'text-secondary'}>
              <div className={`fw-semibold ${isCurrent ? 'text-primary' : ''}`}>{meta.label}{isCurrent && !ended && order.status !== 'paid' && <span className="badge bg-aqua-soft text-primary ms-2">Now</span>}</div>
              {event && <small className="text-secondary d-block">{formatDateTime(event.at)}</small>}
              {notes.map((n) => <small key={n} className="d-block">{n}</small>)}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
