// Sales summary for a period: revenue, orders, litres, best sizes, daily
// trend (interactive chart) and unpaid orders. No chart library is needed.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import RevenueChart from '../../components/shop/RevenueChart';
import { PaymentBadge } from '../../components/common/StatusBadge';
import useAsync from '../../hooks/useAsync';
import { shopService } from '../../services/shopService';
import { formatKES } from '../../utils/formatters';

const PERIODS = [{ days: 1, label: 'Today' }, { days: 7, label: 'Last 7 days' }, { days: 30, label: 'Last 30 days' }];

export default function ShopSalesPage() {
  const [days, setDays] = useState(7);
  const { data: s, loading, error, reload } = useAsync(() => shopService.salesSummary({ days }), [days]);

  const periodPicker = (
    <div className="btn-group" role="group" aria-label="Period">
      {PERIODS.map((p) => <button key={p.days} type="button" className={`btn btn-sm ${days === p.days ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setDays(p.days)}>{p.label}</button>)}
    </div>
  );
  if (loading || error) return <><PageHeader title="Sales" actions={periodPicker} /><AsyncState loading={loading} error={error} onRetry={reload} /></>;

  const avg = s.paid_count ? Math.round(s.revenue / s.paid_count) : 0;

  return (
    <>
      <PageHeader title="Sales" subtitle="Counted from orders paid through M-Pesa (prompt or confirmed till payment)." actions={periodPicker} />
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3"><StatCard icon="cash-coin" tone="success" label="Revenue (paid)" value={formatKES(s.revenue)} hint={`incl. ${formatKES(s.delivery_fees)} delivery`} /></div>
        <div className="col-6 col-xl-3"><StatCard icon="receipt" label="Paid orders" value={s.paid_count} hint={`of ${s.orders_count} received · avg ${formatKES(avg)}`} /></div>
        <div className="col-6 col-xl-3"><StatCard icon="droplet-half" tone="info" label="Litres delivered" value={s.litres_delivered.toLocaleString()} /></div>
        <div className="col-6 col-xl-3"><StatCard icon="exclamation-circle" tone="danger" label="Unpaid" value={formatKES(s.unpaid_amount)} hint={`${s.cancelled_count} rejected/cancelled`} /></div>
      </div>

      <div className="row g-4">
        <div className="col-lg-7">
          <div className="card p-3 h-100">
            <h2 className="h6 fw-bold mb-3">Revenue by day</h2>
            {s.by_day.every((d) => d.revenue === 0) ? <p className="text-secondary small">No paid orders in this period.</p> : (
              <RevenueChart days={s.by_day} />
            )}
          </div>
        </div>
        <div className="col-lg-5 d-grid gap-4 align-content-start">
          <div className="card">
            <div className="card-body pb-0"><h2 className="h6 fw-bold">By size</h2></div>
            <table className="table table-sm mb-0 small">
              <thead><tr><th className="ps-3">Size</th><th className="text-end">Sold</th><th className="text-end">Water</th><th className="text-end pe-3">Bottles</th></tr></thead>
              <tbody>
                {s.by_product.length === 0 ? <tr><td colSpan="4" className="text-secondary ps-3">No sales yet.</td></tr> : s.by_product.map((p) => (
                  <tr key={p.size_litres}>
                    <td className="ps-3">{p.size_litres} L</td>
                    <td className="text-end">{p.quantity}</td>
                    <td className="text-end">{formatKES(p.water_revenue)}</td>
                    <td className="text-end pe-3">{p.bottles_sold ? `${p.bottles_sold} · ${formatKES(p.bottle_revenue)}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card p-3">
            <h2 className="h6 fw-bold">Delivered but unpaid</h2>
            {s.unpaid_orders.length === 0 ? <p className="small text-secondary mb-0">None. Every delivery was paid.</p> : (
              <ul className="list-unstyled mb-0 small d-grid gap-1">
                {s.unpaid_orders.map((o) => <li key={o.id} className="d-flex justify-content-between"><Link to={`/shop/orders/${o.id}`}>{o.reference}</Link><span>{formatKES(o.total)} <PaymentBadge status={o.payment_status} /></span></li>)}
              </ul>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
