// One delivery from the rider's side. One big main button at the bottom
// changes with the status: Got it → Start delivery → Confirm delivery.
// Confirming delivery triggers the M-Pesa prompt to the customer.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import Modal from '../../components/common/Modal';
import QuantityStepper from '../../components/common/QuantityStepper';
import { PaymentBadge, StatusBadge } from '../../components/common/StatusBadge';
import OrderItemsList from '../../components/orders/OrderItemsList';
import useAsync from '../../hooks/useAsync';
import useInterval from '../../hooks/useInterval';
import useOrderAction from '../../hooks/useOrderAction';
import { orderService } from '../../services/orderService';
import { formatDate, formatKES, formatPhone } from '../../utils/formatters';

const FAIL_REASONS = ['Customer not at home', 'Phone off / not answering', 'Wrong or unclear address', 'Customer refused the order', 'Other'];

export default function RiderDeliveryPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { data: order, setData, loading, error, reload } = useAsync(() => orderService.get(orderId), [orderId]);
  const { run, busy } = useOrderAction(setData);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [failOpen, setFailOpen] = useState(false);
  const [empties, setEmpties] = useState(null);
  const [failReason, setFailReason] = useState(FAIL_REASONS[0]);
  const [failNote, setFailNote] = useState('');
  const [failError, setFailError] = useState('');
  useInterval(() => reload({ silent: true }), 6000, Boolean(order && ['accepted', 'preparing'].includes(order.status)));

  if (loading || error) return <AsyncState loading={loading} error={error} onRetry={reload} />;

  const expectedEmpties = order.items.filter((i) => !i.with_bottle).reduce((n, i) => n + i.quantity, 0);
  const emptiesValue = empties ?? expectedEmpties;
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${order.address_snapshot.lat},${order.address_snapshot.lng}`;

  const confirmDelivery = async () => {
    const updated = await run('deliver', () => orderService.confirmDelivery(order.id, { empties_collected: emptiesValue }),
      order.payment_status === 'paid' ? 'Delivered. This order was already paid.' : 'Delivered. M-Pesa prompt sent to the customer.');
    setConfirmOpen(false);
    if (updated && updated.status === 'delivered') navigate(`/rider/deliveries/${order.id}/payment`);
  };

  const reportFailed = async () => {
    const reason = failReason === 'Other' ? failNote.trim() : `${failReason}${failNote.trim() ? `: ${failNote.trim()}` : ''}`;
    if (!reason) { setFailError('Please describe what happened.'); return; }
    await run('fail', () => orderService.failDelivery(order.id, reason), 'Failed delivery reported to the shop.');
    setFailOpen(false);
  };

  let mainAction = null;
  if (order.status === 'ready' && !order.acknowledged_by_rider) {
    mainAction = <button type="button" className="btn btn-primary btn-xl w-100" disabled={Boolean(busy)} onClick={() => run('ack', () => orderService.acknowledge(order.id), 'Got it. The shop knows you have seen it.')}><i className="bi bi-hand-thumbs-up me-2" />Got it</button>;
  } else if (order.status === 'ready') {
    mainAction = <button type="button" className="btn btn-primary btn-xl w-100" disabled={Boolean(busy)} onClick={() => run('pickup', () => orderService.pickUp(order.id), 'On your way! The customer has been told.')}><i className="bi bi-box-arrow-right me-2" />Picked up · Start delivery</button>;
  } else if (order.status === 'out_for_delivery') {
    mainAction = <button type="button" className="btn btn-success btn-xl w-100" disabled={Boolean(busy)} onClick={() => setConfirmOpen(true)}><i className="bi bi-house-check me-2" />Confirm delivery</button>;
  } else if (order.status === 'delivered') {
    mainAction = <Link to={`/rider/deliveries/${order.id}/payment`} className="btn btn-warning btn-xl w-100"><i className="bi bi-phone-vibrate me-2" />Payment status</Link>;
  }

  return (
    <div style={{ paddingBottom: 96 }}>
      <div className="d-flex align-items-center gap-2 mb-3">
        <Link to="/rider" className="btn btn-light btn-sm" aria-label="Back to today"><i className="bi bi-arrow-left" /></Link>
        <div className="flex-grow-1">
          <h1 className="h6 fw-bold mb-0">{order.reference}</h1>
          <small className="text-secondary">{order.shop.name}</small>
        </div>
        <StatusBadge status={order.status} />
      </div>

      {['accepted', 'preparing'].includes(order.status) && <div className="alert alert-info small"><i className="bi bi-hourglass-split me-1" />The shop is still preparing this order. You can pick it up once it’s marked ready.</div>}
      {order.status === 'failed_delivery' && <div className="alert alert-danger small"><strong>Delivery failed:</strong> {order.cancel_reason}</div>}
      {order.status === 'paid' && <div className="alert alert-success small"><i className="bi bi-patch-check-fill me-1" />Delivered and paid. Well done!</div>}

      <div className="card p-3 mb-3">
        <div className="small-caps mb-1">Customer</div>
        <div className="fs-5 fw-bold">{order.customer.name}</div>
        <div className="small mb-2"><i className="bi bi-geo-alt me-1" />{order.address_snapshot.text}</div>
        <div className="small text-secondary mb-3"><i className="bi bi-signpost me-1" />{order.address_snapshot.landmark}</div>
        {order.notes && <div className="alert alert-warning small py-2"><i className="bi bi-chat-left-text me-1" />“{order.notes}”</div>}
        <div className="row g-2">
          <div className="col-6"><a href={`tel:+${order.customer.phone}`} className="btn btn-outline-primary w-100"><i className="bi bi-telephone me-1" />Call</a></div>
          <div className="col-6"><a href={directions} target="_blank" rel="noreferrer" className="btn btn-outline-primary w-100"><i className="bi bi-sign-turn-right me-1" />Directions</a></div>
        </div>
        <div className="small text-secondary mt-2 text-center">{formatPhone(order.customer.phone)} · {order.distance_km} km from the shop</div>
      </div>

      <div className="card p-3 mb-3">
        <div className="small-caps mb-2">Deliver</div>
        <OrderItemsList items={order.items} />
        <div className="alert alert-light border small mt-3 mb-0">
          <i className="bi bi-arrow-repeat me-1" />Collect <strong>{expectedEmpties}</strong> empty bottle{expectedEmpties === 1 ? '' : 's'} from the customer.
          {order.items.some((i) => i.with_bottle) && ' New bottles stay with the customer.'}
        </div>
      </div>

      <div className="card p-3 mb-3">
        <div className="d-flex justify-content-between align-items-center">
          <div>
            <div className="small-caps">To collect by M-Pesa</div>
            <div className="fs-4 fw-bold">{formatKES(order.total)}</div>
          </div>
          <PaymentBadge status={order.payment_status} />
        </div>
        <small className="text-secondary">
          {order.payment_status === 'paid' ? 'Already paid. Nothing to collect.' : 'Don’t take cash. The M-Pesa prompt goes to the customer when you confirm delivery.'}
        </small>
        {order.delivery_type === 'scheduled' && <small className="d-block mt-1"><i className="bi bi-clock me-1" />Deliver {formatDate(order.scheduled_date)}, {order.time_slot}</small>}
      </div>

      {['ready', 'out_for_delivery'].includes(order.status) && (
        <button type="button" className="btn btn-link text-danger w-100 mb-3" onClick={() => setFailOpen(true)}><i className="bi bi-exclamation-triangle me-1" />Can’t deliver?</button>
      )}

      {mainAction && (
        <div className="position-fixed start-0 end-0 px-3" style={{ bottom: 'calc(var(--mk-bottom-nav-height) + 8px)', zIndex: 1025 }}>
          <div className="rider-shell">{mainAction}</div>
        </div>
      )}

      <Modal show={confirmOpen} title="Confirm delivery" onClose={() => setConfirmOpen(false)}
        footer={(
          <>
            <button type="button" className="btn btn-light" onClick={() => setConfirmOpen(false)}>Back</button>
            <button type="button" className="btn btn-success" disabled={busy === 'deliver'} onClick={confirmDelivery}>
              {busy === 'deliver' && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
              {order.payment_status === 'paid' ? 'Confirm' : 'Confirm & send M-Pesa prompt'}
            </button>
          </>
        )}>
        <p>Has <strong>{order.customer.name}</strong> received the water?</p>
        <label className="form-label" htmlFor="empties">Empty bottles collected</label>
        <QuantityStepper value={emptiesValue} min={0} max={40} onChange={setEmpties} label="Empty bottles collected" />
        {emptiesValue !== expectedEmpties && <div className="small text-warning-emphasis mt-1">Expected {expectedEmpties}. The shop will see the difference.</div>}
        {order.payment_status !== 'paid' && <p className="small text-secondary mt-3 mb-0">The customer will get a prompt for {formatKES(order.total)} on {formatPhone(order.mpesa_phone)}. Wait with them while they enter their PIN.</p>}
      </Modal>

      <Modal show={failOpen} title="Can’t deliver" onClose={() => setFailOpen(false)}
        footer={(
          <>
            <button type="button" className="btn btn-light" onClick={() => setFailOpen(false)}>Back</button>
            <button type="button" className="btn btn-danger" disabled={busy === 'fail'} onClick={reportFailed}>Report failed delivery</button>
          </>
        )}>
        <p className="small">Try calling the customer first. Reporting a failed delivery ends this order and tells the shop and customer.</p>
        <div className="d-grid gap-2 mb-3">
          {FAIL_REASONS.map((r) => (
            <label key={r} className={`border rounded-3 p-2 d-flex gap-2 ${failReason === r ? 'border-danger bg-danger-subtle' : ''}`}>
              <input type="radio" className="form-check-input" name="fail-reason" checked={failReason === r} onChange={() => { setFailReason(r); setFailError(''); }} />{r}
            </label>
          ))}
        </div>
        <label htmlFor="fail-note" className="form-label small">Details {failReason === 'Other' ? '(required)' : '(optional)'}</label>
        <textarea id="fail-note" rows="2" className={`form-control ${failError ? 'is-invalid' : ''}`} value={failNote} onChange={(e) => { setFailNote(e.target.value); setFailError(''); }} />
        <div className="invalid-feedback">{failError}</div>
      </Modal>
    </div>
  );
}
