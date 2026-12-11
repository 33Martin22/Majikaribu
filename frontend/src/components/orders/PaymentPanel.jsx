// Payment status for one order, shared by the customer and rider screens.
// Shows what to do next: wait for PIN, resend the prompt, or pay to the
// shop's till and submit the M-Pesa code (customer only).
import { useState } from 'react';
import { AttemptBadge, PaymentBadge } from '../common/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../services/apiClient';
import { MPESA_CODE_PATTERN, paymentService } from '../../services/paymentService';
import { MAX_STK_ATTEMPTS, PAYMENT_METHOD_LABELS, PAYMENT_TIMING_LABELS } from '../../utils/constants';
import { formatDateTime, formatKES, formatPhone } from '../../utils/formatters';

export default function PaymentPanel({ order, viewer = 'customer', onChange }) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const lastAttempt = order.payments[0];
  const canRetry = viewer !== 'shop' && order.payment_status === 'failed' && (order.status === 'awaiting_payment' || (order.status === 'delivered' && order.stk_attempts < MAX_STK_ATTEMPTS));
  const showTill = order.status === 'delivered' && order.payment_status === 'failed';

  const run = async (fn, success) => {
    setBusy(true);
    try {
      const updated = await fn();
      onChange?.(updated);
      if (success) showToast(success);
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
    } finally {
      setBusy(false);
    }
  };

  const submitCode = (e) => {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (!MPESA_CODE_PATTERN.test(clean)) {
      setCodeError('An M-Pesa code has 10 letters and numbers, e.g. QKT7Y2M4PL.');
      return;
    }
    run(() => paymentService.submitManualCode(order.id, clean), 'Code sent. The shop will confirm it shortly.');
    setCode('');
  };

  return (
    <div className="card p-3">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <h2 className="h6 fw-bold mb-0"><i className="bi bi-phone me-2 text-success" />M-Pesa payment</h2>
        <PaymentBadge status={order.payment_status} />
      </div>
      <p className="small text-secondary mb-3">{PAYMENT_TIMING_LABELS[order.payment_timing]} · {formatKES(order.total)} from {formatPhone(order.mpesa_phone)}</p>

      {order.payment_status === 'pending' && (
        <div className="alert alert-warning d-flex gap-2 align-items-center mb-3" role="status">
          <span className="spinner-border spinner-border-sm" aria-hidden="true" />
          <div>
            <strong>{viewer === 'customer' ? 'Check your phone.' : 'Prompt sent to the customer.'}</strong>{' '}
            {viewer === 'customer' ? `Enter your M-Pesa PIN to pay ${formatKES(order.total)}.` : 'Waiting for them to enter their PIN…'}
          </div>
        </div>
      )}

      {order.payment_status === 'unpaid' && order.payment_timing === 'on_delivery' && viewer !== 'customer' && (
        <p className="small mb-3"><i className="bi bi-info-circle me-1" />Unpaid. The M-Pesa prompt goes to the customer when the rider confirms delivery.</p>
      )}
      {order.payment_status === 'unpaid' && order.payment_timing === 'on_delivery' && viewer === 'customer' && (
        <p className="small mb-3"><i className="bi bi-info-circle me-1" />Nothing to pay yet. When the rider hands over your water and taps Delivered, an M-Pesa prompt will pop up on {formatPhone(order.mpesa_phone)}.</p>
      )}

      {order.payment_status === 'failed' && lastAttempt && (
        <div className="alert alert-danger small mb-3">
          <i className="bi bi-x-octagon me-1" />The last attempt didn’t go through: {lastAttempt.result_desc || 'payment not completed.'}
        </div>
      )}

      {canRetry && (
        <button type="button" className="btn btn-success w-100 mb-3" disabled={busy} onClick={() => run(() => paymentService.retryStk(order.id), 'New M-Pesa prompt sent.')}>
          {busy ? <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" /> : <i className="bi bi-arrow-repeat me-2" />}
          Resend M-Pesa prompt {order.status === 'delivered' && <small>({order.stk_attempts}/{MAX_STK_ATTEMPTS} used)</small>}
        </button>
      )}

      {showTill && (
        <div className="border rounded-3 p-3 bg-aqua-soft mb-3">
          <div className="fw-semibold mb-1"><i className="bi bi-shop me-1" />Or pay to the shop’s till</div>
          <ol className="small mb-2 ps-3">
            <li>M-Pesa → Lipa na M-Pesa → Buy Goods and Services</li>
            <li>Till number <strong className="fs-6">{order.shop.till_number}</strong> ({order.shop.name})</li>
            <li>Amount <strong>{formatKES(order.total)}</strong></li>
          </ol>
          {viewer === 'customer' ? (
            <form onSubmit={submitCode} noValidate className="d-flex gap-2 align-items-start">
              <div className="flex-grow-1">
                <label htmlFor="mpesa-code" className="visually-hidden">M-Pesa code</label>
                <input id="mpesa-code" className={`form-control text-uppercase ${codeError ? 'is-invalid' : ''}`} placeholder="M-Pesa code, e.g. QKT7Y2M4PL" maxLength={10}
                  value={code} onChange={(e) => { setCode(e.target.value); setCodeError(''); }} />
                <div className="invalid-feedback">{codeError}</div>
              </div>
              <button type="submit" className="btn btn-primary" disabled={busy}>Submit</button>
            </form>
          ) : viewer === 'shop' ? (
            <p className="small mb-0 text-secondary">The customer can pay to your till and send you the M-Pesa code through the app. You’ll confirm it here.</p>
          ) : (
            <p className="small mb-0 text-secondary">Ask the customer to pay to this till and enter the M-Pesa code in their app. The shop owner confirms it. You cannot mark the order paid.</p>
          )}
        </div>
      )}

      {order.payment_status === 'pending_verification' && viewer !== 'shop' && (
        <div className="alert alert-info small mb-3"><i className="bi bi-search me-1" />Till payment code <strong>{lastAttempt?.submitted_code}</strong> sent. Waiting for {order.shop.name} to confirm it on their statement.</div>
      )}

      {order.payment_status === 'pending_verification' && viewer === 'shop' && (
        <div className="border border-info rounded-3 p-3 mb-3 bg-info-subtle">
          <div className="fw-semibold mb-1"><i className="bi bi-search me-1" />Check this till payment</div>
          <p className="small mb-2">
            The customer says they paid <strong>{formatKES(order.total)}</strong> to till {order.shop.till_number} with M-Pesa code{' '}
            <strong className="font-monospace">{lastAttempt?.submitted_code}</strong>. Find it on your M-Pesa statement before confirming.
          </p>
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-success btn-sm" disabled={busy} onClick={() => run(() => paymentService.verifyManual(lastAttempt.id, true), 'Payment confirmed. Order marked paid.')}>
              <i className="bi bi-check2 me-1" />I received it
            </button>
            <button type="button" className="btn btn-outline-danger btn-sm" disabled={busy} onClick={() => run(() => paymentService.verifyManual(lastAttempt.id, false), 'Customer told the code was not found.')}>
              Not on my statement
            </button>
          </div>
        </div>
      )}

      {order.payment_status === 'paid' && (
        <div className="alert alert-success small mb-3"><i className="bi bi-patch-check-fill me-1" />Paid. M-Pesa receipt <strong>{order.payments.find((p) => p.status === 'success')?.mpesa_receipt}</strong>.</div>
      )}

      {order.payments.length > 0 && (
        <details className="small">
          <summary className="text-secondary">Payment attempts ({order.payments.length})</summary>
          <ul className="list-unstyled mt-2 mb-0 d-grid gap-2">
            {order.payments.map((p) => (
              <li key={p.id} className="d-flex justify-content-between gap-2 border-bottom pb-2">
                <span>{PAYMENT_METHOD_LABELS[p.method]}<br /><span className="text-secondary">{formatDateTime(p.created_at)}</span></span>
                <span className="text-end"><AttemptBadge status={p.status} /><br /><span className="text-secondary">{p.mpesa_receipt || p.submitted_code || ''}</span></span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
