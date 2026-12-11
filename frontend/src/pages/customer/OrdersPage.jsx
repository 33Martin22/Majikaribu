import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import OrderCard from '../../components/orders/OrderCard';
import useAsync from '../../hooks/useAsync';
import useReorder from '../../hooks/useReorder';
import { orderService } from '../../services/orderService';
import { ACTIVE_STATUSES } from '../../utils/constants';

const TABS = [
  { key: 'active', label: 'Active', match: (o) => ACTIVE_STATUSES.includes(o.status) },
  { key: 'completed', label: 'Completed', match: (o) => o.status === 'paid' },
  { key: 'closed', label: 'Cancelled & failed', match: (o) => ['cancelled', 'rejected', 'failed_delivery'].includes(o.status) },
  { key: 'all', label: 'All', match: () => true },
];

export default function OrdersPage() {
  const [tab, setTab] = useState('active');
  const [search, setSearch] = useState('');
  const reorder = useReorder();
  const { data: orders, loading, error, reload } = useAsync(() => orderService.list(), [], { initialData: [] });

  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.key, orders.filter(t.match).length])), [orders]);
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter(TABS.find((t) => t.key === tab).match).filter((o) => !q || o.reference.toLowerCase().includes(q) || o.shop.name.toLowerCase().includes(q));
  }, [orders, tab, search]);

  return (
    <>
      <PageHeader title="My orders" actions={<Link to="/shops" className="btn btn-primary"><i className="bi bi-plus-lg me-1" />New order</Link>} />
      <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
        <div className="seg" role="group" aria-label="Show orders">
          {TABS.map((t) => (
            <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>
              {t.label}<span className="count">{counts[t.key]}</span>
            </button>
          ))}
        </div>
        <div className="input-group" style={{ maxWidth: 280 }}>
          <span className="input-group-text bg-white"><i className="bi bi-search" aria-hidden="true" /></span>
          <input className="form-control" placeholder="Search reference or shop" aria-label="Search orders" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>
      <AsyncState loading={loading} error={error} onRetry={reload} />
      {!loading && !error && (visible.length === 0 ? (
        <EmptyState icon="receipt" title="No orders here" text={tab === 'active' ? 'You have no orders on the way.' : 'Nothing matches this filter.'} action={<Link to="/shops" className="btn btn-primary">Order water</Link>} />
      ) : (
        <div className="row g-3">
          {visible.map((o) => (
            <div className="col-md-6" key={o.id}>
              <OrderCard order={o} to={`/app/orders/${o.id}`} expandable actions={ACTIVE_STATUSES.includes(o.status) ? (
                <Link to={`/app/orders/${o.id}`} className="btn btn-sm btn-primary"><i className="bi bi-geo me-1" aria-hidden="true" />Track order</Link>
              ) : (
                <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => reorder(o)}><i className="bi bi-arrow-repeat me-1" aria-hidden="true" />Order again</button>
              )} />
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
