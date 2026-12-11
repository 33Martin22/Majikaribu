import { useState } from 'react';
import { Link } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import ShopOrderActions from '../../components/shop/ShopOrderActions';
import VerificationBanner from '../../components/shop/VerificationBanner';
import { useMyShop } from '../../context/ShopContext';
import useAsync from '../../hooks/useAsync';
import useInterval from '../../hooks/useInterval';
import { orderService } from '../../services/orderService';
import { shopService } from '../../services/shopService';
import { formatDateTime, formatKES } from '../../utils/formatters';

// The order pipeline: each stage is a button showing how many orders are in it.
const PIPELINE = [
  { key: 'pending', label: 'New', icon: 'inbox', match: (o) => o.status === 'pending' },
  { key: 'accepted', label: 'Accepted', icon: 'check2-circle', match: (o) => o.status === 'accepted' },
  { key: 'preparing', label: 'Preparing', icon: 'droplet-half', match: (o) => o.status === 'preparing' },
  { key: 'ready', label: 'Ready', icon: 'box-seam', match: (o) => o.status === 'ready' },
  { key: 'out', label: 'On the road', icon: 'bicycle', match: (o) => o.status === 'out_for_delivery' },
  { key: 'unpaid', label: 'Delivered, unpaid', icon: 'exclamation-circle', match: (o) => o.status === 'delivered' && o.payment_status !== 'paid' },
];

export default function ShopDashboardPage() {
  const { shop } = useMyShop();
  const [stage, setStage] = useState('accepted');
  const { data, loading, error, reload } = useAsync(async () => {
    const [orders, today, products] = await Promise.all([orderService.list(), shopService.salesSummary({ days: 1 }), shopService.myProducts()]);
    return { orders, today, products };
  }, []);
  useInterval(() => reload({ silent: true }), 5000);

  if (loading || error) return <AsyncState loading={loading} error={error} onRetry={reload} />;
  const { orders, today, products } = data;
  const incoming = orders.filter((o) => o.status === 'pending');
  const inProgress = orders.filter((o) => ['accepted', 'preparing', 'ready', 'out_for_delivery'].includes(o.status));
  const tillChecks = orders.filter((o) => o.payment_status === 'pending_verification');
  const unpaid = orders.filter((o) => o.status === 'delivered' && o.payment_status !== 'paid');
  const unpaidTotal = unpaid.reduce((sum, o) => sum + o.total, 0);
  const lowStock = products.filter((p) => !p.is_available || p.bottles_in_stock < 5);

  return (
    <>
      <PageHeader title="Dashboard" subtitle={`Today at ${shop.name}`} actions={<Link to="/shop/orders" className="btn btn-primary"><i className="bi bi-inbox me-1" />All orders</Link>} />
      <VerificationBanner shop={shop} />

      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3"><StatCard to="/shop/orders?tab=incoming" icon="inbox" tone="warning" label="Waiting for you" value={incoming.length} hint="new orders" /></div>
        <div className="col-6 col-xl-3"><StatCard to="/shop/orders?tab=active" icon="truck" label="In progress" value={inProgress.length} hint="accepted to on the road" /></div>
        <div className="col-6 col-xl-3"><StatCard to="/shop/sales" icon="cash-coin" tone="success" label="Paid today" value={formatKES(today.revenue)} hint={`${today.paid_count} order${today.paid_count === 1 ? '' : 's'}`} /></div>
        <div className="col-6 col-xl-3"><StatCard to="/shop/sales" icon="exclamation-circle" tone="danger" label="Delivered, unpaid" value={formatKES(unpaidTotal)} hint={`${unpaid.length} order${unpaid.length === 1 ? '' : 's'}`} /></div>
      </div>

      {/* Order pipeline: tap a stage to see its orders */}
      <section className="card p-3 mb-4" aria-labelledby="pipeline-title">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 id="pipeline-title" className="h6 fw-bold mb-0">Order pipeline</h2>
          <span className="small text-secondary">Tap a stage to see its orders</span>
        </div>
        <div className="pipeline" role="group" aria-label="Order stages">
          {PIPELINE.map((st) => {
            const n = orders.filter(st.match).length;
            return (
              <button key={st.key} type="button" className={`pipeline-stage ${st.key === 'unpaid' && n ? 'is-alert' : ''}`} aria-pressed={stage === st.key} onClick={() => setStage(st.key)}>
                <i className={`bi bi-${st.icon}`} aria-hidden="true" />
                <span className="pipeline-count">{n}</span>
                <span className="pipeline-label">{st.label}</span>
              </button>
            );
          })}
        </div>
        {(() => {
          const current = PIPELINE.find((st) => st.key === stage);
          const list = orders.filter(current.match);
          return list.length === 0 ? (
            <p className="small text-secondary mb-0 mt-3">No orders in “{current.label}” right now.</p>
          ) : (
            <ul className="list-unstyled mb-0 mt-3 d-grid gap-2" aria-live="polite">
              {list.map((o) => (
                <li key={o.id} className="pipeline-row">
                  <div className="min-w-0">
                    <Link to={`/shop/orders/${o.id}`} className="fw-semibold">{o.reference}</Link>
                    <span className="small text-secondary"> · {o.customer.name} · {o.items.map((i) => `${i.quantity}×${i.size_litres}L`).join(', ')}</span>
                    <div className="small text-secondary">{o.rider ? <><i className="bi bi-bicycle me-1" aria-hidden="true" />{o.rider.name}</> : ['accepted', 'preparing', 'ready'].includes(o.status) ? <span className="text-danger">No rider assigned</span> : null}</div>
                  </div>
                  <div className="d-flex align-items-center gap-2 flex-shrink-0">
                    <span className="fw-semibold small">{formatKES(o.total)}</span>
                    {['pending', 'accepted', 'preparing'].includes(o.status) ? <ShopOrderActions order={o} onChange={() => reload({ silent: true })} size="sm" /> : <StatusBadge status={o.status} />}
                  </div>
                </li>
              ))}
            </ul>
          );
        })()}
      </section>

      {tillChecks.length > 0 && (
        <div className="card border-info mb-4">
          <div className="card-body">
            <h2 className="h6 fw-bold"><i className="bi bi-search me-2 text-info" />Till payments to check ({tillChecks.length})</h2>
            <p className="small text-secondary">Customers paid to your till after the M-Pesa prompt failed. Find each code on your statement, then confirm it.</p>
            <ul className="list-unstyled mb-0 d-grid gap-2">
              {tillChecks.map((o) => (
                <li key={o.id} className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
                  <span><strong>{o.reference}</strong> · {o.customer.name} · {formatKES(o.total)} · code <span className="font-monospace">{o.payments[0]?.submitted_code}</span></span>
                  <Link to={`/shop/orders/${o.id}`} className="btn btn-sm btn-info">Check</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="row g-4">
        <div className="col-xl-8">
          <div className="card">
            <div className="card-header bg-white d-flex justify-content-between align-items-center py-3">
              <h2 className="h6 fw-bold mb-0">New orders</h2>
              <span className="small text-secondary"><span className="spinner-grow spinner-grow-sm text-success me-1" aria-hidden="true" />Live</span>
            </div>
            {incoming.length === 0 ? (
              <p className="text-secondary text-center py-4 mb-0"><i className="bi bi-check2-circle me-1" />No new orders. They appear here as they arrive.</p>
            ) : (
              <ul className="list-group list-group-flush">
                {incoming.map((o) => (
                  <li key={o.id} className="list-group-item py-3">
                    <div className="d-flex flex-wrap justify-content-between gap-2">
                      <div>
                        <Link to={`/shop/orders/${o.id}`} className="fw-bold">{o.reference}</Link>
                        <span className="small text-secondary ms-2">{formatDateTime(o.created_at)}</span>
                        <div className="small">{o.items.map((i) => `${i.quantity} × ${i.size_litres} L${i.with_bottle ? ' + bottle' : ''}`).join(', ')}</div>
                        <div className="small text-secondary">{o.customer.name} · {o.address_snapshot.text} · {o.distance_km} km</div>
                      </div>
                      <div className="text-end">
                        <div className="fw-bold">{formatKES(o.total)}</div>
                        <div className="small text-secondary">{o.payment_status === 'paid' ? 'Prepaid' : 'Pay on delivery'}</div>
                        <div className="d-flex gap-2 mt-2 justify-content-end"><ShopOrderActions order={o} onChange={() => reload({ silent: true })} size="sm" /></div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="col-xl-4 d-grid gap-3 align-content-start">
          <div className="card p-3">
            <h2 className="h6 fw-bold">Stock alerts</h2>
            {lowStock.length === 0 ? <p className="small text-secondary mb-0">All sizes available.</p> : (
              <ul className="list-unstyled mb-2 small">
                {lowStock.map((p) => <li key={p.id}><i className="bi bi-exclamation-triangle text-warning me-1" />{p.size_litres} L: {p.is_available ? `${p.bottles_in_stock} new bottles left` : 'marked unavailable'}</li>)}
              </ul>
            )}
            <Link to="/shop/products" className="small">Manage products</Link>
          </div>
        </div>
      </div>
    </>
  );
}
