import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import { AttemptBadge } from '../../components/common/StatusBadge';
import useAsync from '../../hooks/useAsync';
import { paymentService } from '../../services/paymentService';
import { PAYMENT_METHOD_LABELS } from '../../utils/constants';
import { formatDateTime, formatKES, formatPhone } from '../../utils/formatters';

export default function PaymentsPage() {
  const [filter, setFilter] = useState('');
  const { data: payments, loading, error, reload } = useAsync(() => paymentService.list(), [], { initialData: [] });
  const visible = useMemo(() => payments.filter((p) => !filter || p.status === filter), [payments, filter]);
  const totalPaid = payments.filter((p) => p.status === 'success').reduce((s, p) => s + p.amount, 0);

  return (
    <>
      <PageHeader title="Payments" subtitle="Every M-Pesa prompt and till payment for your orders." />
      <div className="row g-3 mb-4">
        <div className="col-sm-4"><StatCard icon="patch-check" tone="success" label="Total paid" value={formatKES(totalPaid)} /></div>
        <div className="col-sm-4"><StatCard icon="receipt" label="Successful payments" value={payments.filter((p) => p.status === 'success').length} /></div>
        <div className="col-sm-4"><StatCard icon="x-octagon" tone="danger" label="Failed attempts" value={payments.filter((p) => ['failed', 'timeout', 'rejected'].includes(p.status)).length} /></div>
      </div>
      <div className="d-flex justify-content-end mb-2">
        <select className="form-select" style={{ maxWidth: 220 }} aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All statuses</option>
          <option value="success">Successful</option>
          <option value="failed">Failed</option>
          <option value="timeout">Timed out</option>
          <option value="pending_verification">Awaiting shop check</option>
        </select>
      </div>
      <AsyncState loading={loading} error={error} onRetry={reload} />
      {!loading && !error && (visible.length === 0 ? <EmptyState icon="phone" title="No payments" text="Payments appear here after your first order." /> : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light small">
                <tr><th>Date</th><th>Order</th><th>Method</th><th>Phone</th><th className="text-end">Amount</th><th>Status</th><th>M-Pesa code</th></tr>
              </thead>
              <tbody>
                {visible.map((p) => (
                  <tr key={p.id}>
                    <td className="small">{formatDateTime(p.created_at)}</td>
                    <td><Link to={`/app/orders/${p.order_id}`}>{p.order_reference}</Link><div className="small text-secondary">{p.shop_name}</div></td>
                    <td className="small">{PAYMENT_METHOD_LABELS[p.method]}</td>
                    <td className="small">{formatPhone(p.phone)}</td>
                    <td className="text-end fw-semibold">{formatKES(p.amount)}</td>
                    <td><AttemptBadge status={p.status} />{p.result_desc && p.status !== 'success' && <div className="small text-secondary">{p.result_desc}</div>}</td>
                    <td className="font-monospace small">{p.mpesa_receipt || p.submitted_code || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </>
  );
}
