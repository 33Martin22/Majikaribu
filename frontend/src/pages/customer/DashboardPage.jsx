import { Link } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import { StatusBadge } from '../../components/common/StatusBadge';
import OrderCard from '../../components/orders/OrderCard';
import { useAuth } from '../../context/AuthContext';
import { useOrderDraft } from '../../context/OrderDraftContext';
import useAsync from '../../hooks/useAsync';
import useInterval from '../../hooks/useInterval';
import useReorder from '../../hooks/useReorder';
import { orderService } from '../../services/orderService';
import { scheduleService } from '../../services/scheduleService';
import { ACTIVE_STATUSES } from '../../utils/constants';
import { formatDate, formatKES } from '../../utils/formatters';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function DashboardPage() {
  const { user } = useAuth();
  const reorder = useReorder();
  const { draft, count: draftCount, subtotal: draftSubtotal } = useOrderDraft();
  const { data, loading, error, reload } = useAsync(async () => {
    const [orders, schedules] = await Promise.all([orderService.list(), scheduleService.list()]);
    return { orders, schedules };
  }, []);
  const hasActive = data?.orders.some((o) => ACTIVE_STATUSES.includes(o.status));
  useInterval(() => reload({ silent: true }), 5000, Boolean(hasActive));

  if (loading || error) return <AsyncState loading={loading} error={error} onRetry={reload} />;
  const { orders, schedules } = data;
  const active = orders.filter((o) => ACTIVE_STATUSES.includes(o.status));
  const unpaid = orders.find((o) => o.status === 'delivered' && o.payment_status !== 'paid');
  const lastDone = orders.find((o) => o.status === 'paid');
  const nextSchedule = schedules.filter((s) => s.next_run_date).sort((a, b) => a.next_run_date.localeCompare(b.next_run_date))[0];
  const spentThisMonth = orders.filter((o) => o.status === 'paid' && new Date(o.created_at).getMonth() === new Date().getMonth()).reduce((s, o) => s + o.total, 0);

  return (
    <>
      <div className="card bg-brand-gradient text-white p-4 mb-4 border-0">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <h1 className="h3 mb-1">{greeting()}, {user.first_name}</h1>
            <p className="mb-0 text-white-50">Need water? Order from a verified shop near you.</p>
          </div>
          <Link to="/shops" className="btn btn-aqua btn-lg"><i className="bi bi-droplet-fill me-2" />Order water</Link>
        </div>
      </div>

      {draftCount > 0 && (
        <div className="card p-3 mb-4 border-info d-flex flex-row flex-wrap align-items-center gap-3">
          <span className="icon-bubble" aria-hidden="true"><i className="bi bi-hourglass-split" /></span>
          <div className="flex-grow-1">
            <div className="fw-semibold">You have an unfinished order from {draft.shop.name}</div>
            <div className="small text-secondary">{draftCount} item{draftCount === 1 ? '' : 's'} · {formatKES(draftSubtotal)} before delivery</div>
          </div>
          <div className="d-flex gap-2">
            <Link to={`/shops/${draft.shop.id}`} className="btn btn-light btn-sm">Change water</Link>
            <Link to="/app/checkout" className="btn btn-primary btn-sm">Continue order <i className="bi bi-arrow-right ms-1" aria-hidden="true" /></Link>
          </div>
        </div>
      )}

      {unpaid && (
        <div className="alert alert-danger d-flex flex-wrap align-items-center justify-content-between gap-2">
          <span><i className="bi bi-exclamation-octagon me-2" />Order {unpaid.reference} ({formatKES(unpaid.total)}) was delivered but isn’t paid.</span>
          <Link to={`/app/orders/${unpaid.id}`} className="btn btn-sm btn-danger">Pay now</Link>
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-8">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h2 className="h5 mb-0">On the way</h2>
            <Link to="/app/orders" className="small">All orders</Link>
          </div>
          {active.length === 0 ? (
            <div className="card p-4 text-center text-secondary">
              <i className="bi bi-droplet fs-2 text-aqua" />
              <p className="mb-2">No active orders.</p>
              {lastDone && <button type="button" className="btn btn-outline-primary mx-auto" onClick={() => reorder(lastDone)}><i className="bi bi-arrow-repeat me-1" />Repeat last order ({lastDone.items.map((i) => `${i.quantity} × ${i.size_litres} L`).join(', ')})</button>}
            </div>
          ) : (
            <div className="d-grid gap-3">
              {active.map((o) => <OrderCard key={o.id} order={o} to={`/app/orders/${o.id}`} />)}
            </div>
          )}
        </div>
        <div className="col-lg-4 d-grid gap-3 align-content-start">
          <div className="card p-3">
            <div className="small-caps mb-2">Next scheduled delivery</div>
            {nextSchedule ? (
              <>
                <div className="fw-bold fs-5">{formatDate(nextSchedule.next_run_date)}</div>
                <div className="small text-secondary mb-2">{nextSchedule.items.map((i) => `${i.quantity} × ${i.size_litres} L`).join(', ')} · {nextSchedule.shop.name} · {nextSchedule.time_slot}</div>
                <Link to="/app/schedules" className="small">Manage schedules</Link>
              </>
            ) : (
              <>
                <p className="small text-secondary mb-2">Get water automatically every week or month.</p>
                <Link to="/app/schedules/new" className="btn btn-sm btn-outline-primary">Create a schedule</Link>
              </>
            )}
          </div>
          <div className="card p-3">
            <div className="small-caps mb-2">This month</div>
            <div className="fw-bold fs-5">{formatKES(spentThisMonth)}</div>
            <div className="small text-secondary">spent on {orders.filter((o) => o.status === 'paid' && new Date(o.created_at).getMonth() === new Date().getMonth()).length} paid orders</div>
            <Link to="/app/payments" className="small mt-2">Payment history</Link>
          </div>
          {lastDone && (
            <div className="card p-3 small">
              <div className="small-caps mb-2">Last delivery</div>
              <div className="d-flex justify-content-between"><Link to={`/app/orders/${lastDone.id}`}>{lastDone.reference}</Link><StatusBadge status={lastDone.status} /></div>
              <div className="text-secondary">{lastDone.shop.name} · {formatDate(lastDone.created_at)}</div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
