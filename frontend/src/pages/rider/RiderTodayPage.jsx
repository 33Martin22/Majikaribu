// The rider's home: deliveries to do now, in a simple numbered list.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import DeliveryCard from '../../components/rider/DeliveryCard';
import { useAuth } from '../../context/AuthContext';
import useAsync from '../../hooks/useAsync';
import useInterval from '../../hooks/useInterval';
import { orderService } from '../../services/orderService';

// Order matters: what the rider should do first is at the top.
const todayString = () => new Date().toDateString();

const PRIORITY = { delivered: 0, out_for_delivery: 1, ready: 2, preparing: 3, accepted: 4 };

export default function RiderTodayPage() {
  const { user } = useAuth();
  const [view, setView] = useState(null); // null = pick automatically
  const { data: orders, loading, error, reload } = useAsync(() => orderService.list(), [], { initialData: [] });
  useInterval(() => reload({ silent: true }), 5000);

  if (loading || error) return <AsyncState loading={loading} error={error} onRetry={reload} />;
  const today = todayString();
  const todo = orders
    .filter((o) => o.status in PRIORITY && !(o.status === 'delivered' && o.payment_status === 'paid'))
    .sort((a, b) => PRIORITY[a.status] - PRIORITY[b.status] || a.created_at.localeCompare(b.created_at));
  const unpaid = todo.filter((o) => o.status === 'delivered');
  const onTheWay = todo.filter((o) => o.status !== 'delivered');
  const doneToday = orders.filter((o) => ['paid', 'failed_delivery'].includes(o.status) && new Date(o.updated_at).toDateString() === today);
  const current = view || 'todo';

  return (
    <>
      <h1 className="h4 mb-1">Hi {user.first_name}</h1>
      <p className="text-secondary small mb-3">This list refreshes by itself every few seconds.</p>

      {/* The three counters are also filters for the list below */}
      <div className="rider-tiles mb-3" role="group" aria-label="Show deliveries">
        {[
          ['todo', 'To deliver', onTheWay.length, ''],
          ['unpaid', 'Awaiting pay', unpaid.length, unpaid.length ? 'is-alert' : ''],
          ['done', 'Done today', doneToday.length, 'is-good'],
        ].map(([key, label, n, tone]) => (
          <button key={key} type="button" className={`rider-tile ${tone}`} aria-pressed={current === key} onClick={() => setView(key)}>
            <span className="rider-tile-count">{n}</span>
            <span className="rider-tile-label">{label}</span>
          </button>
        ))}
      </div>

      {current === 'unpaid' && (
        <>
          <h2 className="h6 fw-bold text-danger"><i className="bi bi-phone-vibrate me-1" aria-hidden="true" />Waiting for payment</h2>
          {unpaid.length === 0
            ? <div className="card p-4 text-center text-secondary"><i className="bi bi-check2-circle fs-2" aria-hidden="true" /><p className="mb-0">Every delivery is paid.</p></div>
            : <div className="d-grid gap-2">{unpaid.map((o) => <DeliveryCard key={o.id} order={o} />)}</div>}
        </>
      )}

      {current === 'todo' && (
        <>
          {unpaid.length > 0 && (
            <button type="button" className="alert alert-danger w-100 text-start d-flex align-items-center gap-2 py-2" onClick={() => setView('unpaid')}>
              <i className="bi bi-phone-vibrate" aria-hidden="true" />
              <span className="flex-grow-1 small">Waiting for payment: {unpaid.length} deliver{unpaid.length === 1 ? 'y' : 'ies'}</span>
              <span className="small fw-semibold">View <i className="bi bi-chevron-right" aria-hidden="true" /></span>
            </button>
          )}
          <h2 className="h6 fw-bold">Deliveries</h2>
          {onTheWay.length === 0 ? (
            <div className="card p-4 text-center text-secondary">
              <i className="bi bi-cup-hot fs-2" aria-hidden="true" />
              <p className="mb-0">No deliveries right now. New ones from your shop appear here.</p>
            </div>
          ) : (
            <div className="d-grid gap-2">
              {onTheWay.map((o, i) => <DeliveryCard key={o.id} order={o} index={i} />)}
            </div>
          )}
        </>
      )}

      {current === 'done' && (
        <>
          <h2 className="h6 fw-bold">Finished today</h2>
          {doneToday.length === 0
            ? <div className="card p-4 text-center text-secondary"><i className="bi bi-hourglass fs-2" aria-hidden="true" /><p className="mb-0">Nothing finished yet today.</p></div>
            : <div className="d-grid gap-2">{doneToday.map((o) => <DeliveryCard key={o.id} order={o} />)}</div>}
        </>
      )}
      <p className="text-center mt-4"><Link to="/rider/history" className="small">See delivery history</Link></p>
    </>
  );
}
