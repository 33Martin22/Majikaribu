// Shown at the customer's door after "Confirm delivery". It polls the order
// until Safaricom's result arrives. Big colours so the rider can glance at it:
// amber = waiting, green = paid, red = failed (resend or use the till).
// The rider can never mark the order paid.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import { AttemptBadge } from '../../components/common/StatusBadge';
import useAsync from '../../hooks/useAsync';
import useInterval from '../../hooks/useInterval';
import useOrderAction from '../../hooks/useOrderAction';
import { orderService } from '../../services/orderService';
import { paymentService } from '../../services/paymentService';
import { MAX_STK_ATTEMPTS } from '../../utils/constants';
import { formatDateTime, formatKES, formatPhone } from '../../utils/formatters';

const PROMPT_TIMEOUT_SECONDS = 60; // Safaricom's STK prompt stays on screen about a minute

export default function RiderPaymentPage() {
  const { orderId } = useParams();
  const { data: order, setData, loading, error, reload } = useAsync(() => orderService.get(orderId), [orderId]);
  const { run, busy } = useOrderAction(setData);
  const [now, setNow] = useState(() => Date.now());
  const waiting = order?.payment_status === 'pending' || order?.payment_status === 'pending_verification';
  useInterval(() => { reload({ silent: true }); setNow(Date.now()); }, 2000, Boolean(waiting));
  useEffect(() => { if (!waiting) return undefined; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [waiting]);

  if (loading || error) return <AsyncState loading={loading} error={error} onRetry={reload} />;
  const last = order.payments[0];
  const elapsed = last ? Math.floor((now - new Date(last.created_at).getTime()) / 1000) : 0;
  const remaining = Math.max(0, PROMPT_TIMEOUT_SECONDS - elapsed);
  const canResend = order.payment_status === 'failed' && order.stk_attempts < MAX_STK_ATTEMPTS && order.status === 'delivered';

  let panel;
  if (order.payment_status === 'paid') {
    const receipt = order.payments.find((p) => p.status === 'success');
    panel = (
      <div className="card bg-success text-white text-center p-4 border-0">
        <i className="bi bi-patch-check-fill" style={{ fontSize: '4rem' }} />
        <div className="fs-3 fw-bold">Paid {formatKES(order.total)}</div>
        <div>M-Pesa receipt <strong className="font-monospace">{receipt?.mpesa_receipt}</strong></div>
        <Link to="/rider" className="btn btn-light btn-xl mt-4">Next delivery <i className="bi bi-arrow-right ms-1" /></Link>
      </div>
    );
  } else if (order.payment_status === 'pending') {
    panel = (
      <div className="card bg-warning-subtle border-warning text-center p-4">
        <div className="spinner-border text-warning mx-auto mb-3" style={{ width: '3.5rem', height: '3.5rem' }} aria-hidden="true" />
        <div className="fs-4 fw-bold">Waiting for PIN…</div>
        <div className="mb-2">Prompt sent to {formatPhone(order.mpesa_phone)} for <strong>{formatKES(order.total)}</strong></div>
        <div className="small text-secondary">Ask {order.customer.name.split(' ')[0]} to check their phone and enter their M-Pesa PIN.{remaining > 0 && ` About ${remaining} s left.`}</div>
      </div>
    );
  } else if (order.payment_status === 'pending_verification') {
    panel = (
      <div className="card bg-info-subtle border-info text-center p-4">
        <i className="bi bi-search fs-1 text-info" />
        <div className="fs-5 fw-bold">Till payment sent</div>
        <div className="small">The customer paid to the shop’s till (code {last?.submitted_code}). The shop owner will confirm it. You can go to your next delivery.</div>
        <Link to="/rider" className="btn btn-outline-primary mt-3">Next delivery</Link>
      </div>
    );
  } else {
    panel = (
      <div className="card bg-danger-subtle border-danger p-4">
        <div className="text-center">
          <i className="bi bi-x-octagon-fill fs-1 text-danger" />
          <div className="fs-4 fw-bold">Payment not completed</div>
          <div className="small mb-3">{last?.result_desc || 'The customer has not paid yet.'}</div>
        </div>
        {canResend ? (
          <button type="button" className="btn btn-success btn-xl w-100 mb-3" disabled={Boolean(busy)} onClick={() => run('resend', () => paymentService.retryStk(order.id), 'New M-Pesa prompt sent.')}>
            {busy ? <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" /> : <i className="bi bi-arrow-repeat me-2" />}
            Resend prompt ({order.stk_attempts}/{MAX_STK_ATTEMPTS} used)
          </button>
        ) : (
          <p className="small text-center">The prompt was tried {MAX_STK_ATTEMPTS} times.</p>
        )}
        <div className="border rounded-3 p-3 bg-white">
          <div className="fw-semibold mb-1"><i className="bi bi-shop me-1" />Or the customer pays to the till</div>
          <div className="small">Lipa na M-Pesa → Buy Goods → Till <strong className="fs-5">{order.shop.till_number}</strong> → {formatKES(order.total)}</div>
          <div className="small text-secondary mt-1">They then enter the M-Pesa code in their MajiKaribu app, and the shop confirms it. You can’t mark it paid.</div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="d-flex align-items-center gap-2 mb-3">
        <Link to={`/rider/deliveries/${order.id}`} className="btn btn-light btn-sm" aria-label="Back to delivery"><i className="bi bi-arrow-left" /></Link>
        <div className="flex-grow-1"><h1 className="h6 fw-bold mb-0">{order.reference}</h1><small className="text-secondary">{order.customer.name}</small></div>
      </div>
      {panel}
      {order.payments.length > 0 && (
        <div className="card p-3 mt-3">
          <div className="small-caps mb-2">Attempts</div>
          <ul className="list-unstyled small mb-0 d-grid gap-2">
            {order.payments.map((p) => (
              <li key={p.id} className="d-flex justify-content-between">
                <span>{p.method === 'manual_till' ? 'Till payment' : 'M-Pesa prompt'} · {formatDateTime(p.created_at)}</span>
                <AttemptBadge status={p.status} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
