// The shop's order queue, split into tabs, with search and quick actions.
import { Fragment, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import { PaymentBadge, StatusBadge } from '../../components/common/StatusBadge';
import OrderCard from '../../components/orders/OrderCard';
import ShopOrderActions from '../../components/shop/ShopOrderActions';
import useAsync from '../../hooks/useAsync';
import useInterval from '../../hooks/useInterval';
import { orderService } from '../../services/orderService';
import { formatDate, formatDateTime, formatKES, formatPhone } from '../../utils/formatters';

const TABS = [
  { key: 'incoming', label: 'Incoming', statuses: ['pending'] },
  { key: 'active', label: 'Active', statuses: ['accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered'] },
  { key: 'completed', label: 'Completed', statuses: ['paid'] },
  { key: 'closed', label: 'Rejected & cancelled', statuses: ['rejected', 'cancelled', 'failed_delivery'] },
];

export default function ShopOrdersPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.key === params.get('tab')) || TABS[0];
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState(null); // id of the order row showing its details
  const toggle = (id) => setExpanded((cur) => (cur === id ? null : id));
  const { data: orders, loading, error, reload } = useAsync(() => orderService.list(), [], { initialData: [] });
  useInterval(() => reload({ silent: true }), 5000);

  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.key, orders.filter((o) => t.statuses.includes(o.status)).length])), [orders]);
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((o) => tab.statuses.includes(o.status))
      .filter((o) => !q || o.reference.toLowerCase().includes(q) || o.customer.name.toLowerCase().includes(q) || o.address_snapshot.text.toLowerCase().includes(q));
  }, [orders, tab, search]);

  return (
    <>
      <PageHeader title="Orders" subtitle="Accept new orders, prepare them and send them out with a rider." />
      <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
        <ul className="nav nav-pills gap-1">
          {TABS.map((t) => (
            <li className="nav-item" key={t.key}>
              <button type="button" className={`nav-link ${tab.key === t.key ? 'active' : ''}`} onClick={() => setParams({ tab: t.key })}>
                {t.label} <span className={`badge ${tab.key === t.key ? 'bg-white text-primary' : 'bg-light text-dark'}`}>{counts[t.key]}</span>
              </button>
            </li>
          ))}
        </ul>
        <input className="form-control" style={{ maxWidth: 260 }} placeholder="Search reference, customer, estate" aria-label="Search orders" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <AsyncState loading={loading} error={error} onRetry={reload} />
      {!loading && !error && (visible.length === 0 ? (
        <EmptyState icon="inbox" title="No orders here" text={tab.key === 'incoming' ? 'New orders will appear here as customers place them.' : 'Nothing matches this filter.'} />
      ) : (
        <>
        {/* Phones: cards. Tablets and up: table. */}
        <div className="d-grid gap-3 d-md-none">
          {visible.map((o) => (
            <OrderCard key={o.id} order={o} to={`/shop/orders/${o.id}`} showCustomer expandable
              actions={['pending', 'accepted', 'preparing'].includes(o.status) && <ShopOrderActions order={o} onChange={() => reload({ silent: true })} size="sm" />} />
          ))}
        </div>
        <div className="card d-none d-md-block">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light small">
                <tr><th className="ps-3" style={{ width: 44 }}><span className="visually-hidden">Details</span></th><th>Order</th><th>Customer</th><th>Items</th><th className="text-end">Total</th><th>Status</th><th>Rider</th><th className="text-end">Action</th></tr>
              </thead>
              <tbody>
                {visible.map((o) => (
                  <Fragment key={o.id}>
                  <tr className={expanded === o.id ? 'table-active' : ''}>
                    <td className="ps-3">
                      <button type="button" className="btn btn-light btn-sm row-toggle" onClick={() => toggle(o.id)}
                        aria-expanded={expanded === o.id} aria-controls={`order-details-${o.id}`} aria-label={`${expanded === o.id ? 'Hide' : 'Show'} details for ${o.reference}`}>
                        <i className="bi bi-chevron-right" aria-hidden="true" />
                      </button>
                    </td>
                    <td><Link to={`/shop/orders/${o.id}`} className="fw-semibold">{o.reference}</Link><div className="small text-secondary">{formatDateTime(o.created_at)}</div></td>
                    <td className="small">{o.customer.name}<div className="text-secondary">{o.address_snapshot.text} · {o.distance_km} km</div></td>
                    <td className="small">{o.items.map((i) => `${i.quantity} × ${i.size_litres} L${i.with_bottle ? ' + bottle' : ''}`).join(', ')}</td>
                    <td className="text-end"><div className="fw-semibold">{formatKES(o.total)}</div><PaymentBadge status={o.payment_status} /></td>
                    <td><StatusBadge status={o.status} /></td>
                    <td className="small">{o.rider ? o.rider.name : <span className="text-secondary">—</span>}</td>
                    <td className="text-end">
                      <div className="d-flex gap-1 justify-content-end">
                        <ShopOrderActions order={o} onChange={() => reload({ silent: true })} size="sm" />
                        <Link to={`/shop/orders/${o.id}`} className="btn btn-sm btn-light" aria-label={`Open ${o.reference}`}><i className="bi bi-chevron-right" /></Link>
                      </div>
                    </td>
                  </tr>
                  {expanded === o.id && (
                    <tr className="row-details" id={`order-details-${o.id}`}>
                      <td colSpan="8" className="px-4 py-3">
                        <div className="row-details-body row g-3 small">
                          <div className="col-md-4">
                            <p className="small-caps mb-1">Deliver to</p>
                            <div className="fw-semibold">{o.customer.name} · <a href={`tel:+${o.customer.phone}`}>{formatPhone(o.customer.phone)}</a></div>
                            <div>{o.address_snapshot.text}</div>
                            {o.address_snapshot.landmark && <div className="text-secondary"><i className="bi bi-signpost me-1" aria-hidden="true" />{o.address_snapshot.landmark}</div>}
                          </div>
                          <div className="col-md-4">
                            <p className="small-caps mb-1">Items</p>
                            <ul className="list-unstyled mb-1">
                              {o.items.map((i) => <li key={i.product_id + String(i.with_bottle)}>{i.quantity} × {i.size_litres} L {i.with_bottle ? '(with new bottle)' : 'refill'}</li>)}
                            </ul>
                            <div className="text-secondary">Water {formatKES(o.water_total)}{o.bottle_total ? ` · Bottles ${formatKES(o.bottle_total)}` : ''} · Delivery {formatKES(o.delivery_fee)}</div>
                          </div>
                          <div className="col-md-4">
                            <p className="small-caps mb-1">When</p>
                            <div>{o.delivery_type === 'scheduled' && o.scheduled_date ? `${formatDate(o.scheduled_date)}${o.time_slot ? `, ${o.time_slot}` : ''}` : 'As soon as possible'}</div>
                            <div className="text-secondary">{o.payment_timing === 'pay_now' ? 'Paid before delivery' : 'Pay on delivery'} · M-Pesa {formatPhone(o.mpesa_phone)}</div>
                            {o.notes && <div className="mt-1"><i className="bi bi-chat-left-text me-1" aria-hidden="true" />“{o.notes}”</div>}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </>
      ))}
    </>
  );
}
