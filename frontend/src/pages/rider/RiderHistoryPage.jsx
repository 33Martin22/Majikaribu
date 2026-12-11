// Finished deliveries (paid, delivered-unpaid, failed) with simple totals.
import { useMemo, useState } from 'react';
import AsyncState from '../../components/common/AsyncState';
import EmptyState from '../../components/common/EmptyState';
import DeliveryCard from '../../components/rider/DeliveryCard';
import useAsync from '../../hooks/useAsync';
import { orderService } from '../../services/orderService';

/** Midnight at the start of the period, e.g. 7 days = today and the 6 days before. */
function startOfRange(days) {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (days - 1));
  return since;
}

const RANGES = [{ key: 1, label: 'Today' }, { key: 7, label: '7 days' }, { key: 30, label: '30 days' }];

export default function RiderHistoryPage() {
  const [days, setDays] = useState(7);
  const [outcome, setOutcome] = useState('all');
  const { data: orders, loading, error, reload } = useAsync(() => orderService.list({ status: 'paid,delivered,failed_delivery' }), [], { initialData: [] });

  const visible = useMemo(() => {
    const since = startOfRange(days);
    return orders.filter((o) => new Date(o.updated_at) >= since).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }, [orders, days]);

  const OUTCOMES = [
    ['all', 'All', () => true],
    ['paid', 'Paid', (o) => o.status === 'paid'],
    ['unpaid', 'Unpaid', (o) => o.status === 'delivered'],
    ['failed', 'Failed', (o) => o.status === 'failed_delivery'],
  ];
  const shown = visible.filter(OUTCOMES.find(([k]) => k === outcome)[2]);
  const delivered = visible.filter((o) => o.status !== 'failed_delivery');
  const litres = delivered.reduce((sum, o) => sum + o.items.reduce((n, i) => n + i.size_litres * i.quantity, 0), 0);
  const empties = delivered.reduce((sum, o) => sum + (o.empties_collected || 0), 0);

  return (
    <>
      <h1 className="h4 mb-3">Delivery history</h1>
      <div className="seg w-100 mb-3 justify-content-between" role="group" aria-label="Period">
        {RANGES.map((r) => <button key={r.key} type="button" className="flex-fill" aria-pressed={days === r.key} onClick={() => setDays(r.key)}>{r.label}</button>)}
      </div>
      <div className="row g-2 mb-3 text-center">
        <div className="col-4"><div className="card p-2"><div className="fs-5 fw-bold">{delivered.length}</div><small className="text-secondary">Delivered</small></div></div>
        <div className="col-4"><div className="card p-2"><div className="fs-5 fw-bold">{litres.toLocaleString()}</div><small className="text-secondary">Litres</small></div></div>
        <div className="col-4"><div className="card p-2"><div className="fs-5 fw-bold">{empties}</div><small className="text-secondary">Empties</small></div></div>
      </div>
      <AsyncState loading={loading} error={error} onRetry={reload} />
      <div className="seg mb-3" role="group" aria-label="Filter by outcome">
        {OUTCOMES.map(([k, label, match]) => <button key={k} type="button" aria-pressed={outcome === k} onClick={() => setOutcome(k)}>{label}<span className="count">{visible.filter(match).length}</span></button>)}
      </div>
      {!loading && !error && (shown.length === 0 ? <EmptyState icon="clock-history" title="Nothing here" text={outcome === 'all' ? 'Finished deliveries appear here.' : 'No deliveries with this outcome in this period.'} /> : (
        <div className="d-grid gap-2">{shown.map((o) => <DeliveryCard key={o.id} order={o} />)}</div>
      ))}
    </>
  );
}
