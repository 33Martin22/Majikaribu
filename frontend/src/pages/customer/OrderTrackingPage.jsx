// Live view of one order: timeline, rider, items, price and payment.
// Refreshes every few seconds while the order is still moving.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import ConfirmModal from '../../components/common/ConfirmModal';
import PageHeader from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import OrderItemsList from '../../components/orders/OrderItemsList';
import OrderTimeline from '../../components/orders/OrderTimeline';
import PaymentPanel from '../../components/orders/PaymentPanel';
import PriceBreakdown from '../../components/orders/PriceBreakdown';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import useInterval from '../../hooks/useInterval';
import useReorder from '../../hooks/useReorder';
import { getErrorMessage } from '../../services/apiClient';
import { orderService } from '../../services/orderService';
import { ACTIVE_STATUSES, CANCELLABLE_STATUSES } from '../../utils/constants';
import { formatDate, formatDateTime, formatPhone } from '../../utils/formatters';

export default function OrderTrackingPage() {
  const { orderId } = useParams();
  const { showToast } = useToast();
  const reorder = useReorder();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const { data: order, setData, loading, error, reload } = useAsync(() => orderService.get(orderId), [orderId]);
  const live = order && (ACTIVE_STATUSES.includes(order.status) || order.payment_status === 'pending');
  useInterval(() => reload({ silent: true }), 3000, Boolean(live));

  if (loading || error) return <AsyncState loading={loading} error={error} onRetry={reload} />;

  const cancel = async (reason) => {
    setCancelling(true);
    try {
      setData(await orderService.cancel(order.id, reason || 'Cancelled by customer'));
      showToast('Order cancelled');
      setCancelOpen(false);
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <PageHeader
        title={<>Order {order.reference} <StatusBadge status={order.status} className="fs-6 align-middle ms-1" /></>}
        subtitle={`Placed ${formatDateTime(order.created_at)} · ${order.shop.name}`}
        actions={(
          <>
            {CANCELLABLE_STATUSES.includes(order.status) && <button type="button" className="btn btn-outline-danger" onClick={() => setCancelOpen(true)}><i className="bi bi-x-circle me-1" />Cancel order</button>}
            {!ACTIVE_STATUSES.includes(order.status) && <button type="button" className="btn btn-primary" onClick={() => reorder(order)}><i className="bi bi-arrow-repeat me-1" />Order again</button>}
          </>
        )}
      />
      {live && <p className="small text-secondary mt-n3"><span className="spinner-grow spinner-grow-sm text-success me-1" aria-hidden="true" />Live updates on</p>}

      <div className="row g-4">
        <div className="col-lg-7 d-grid gap-3 align-content-start">
          {order.rider && ['ready', 'out_for_delivery', 'delivered'].includes(order.status) && (
            <div className="card p-3 d-flex flex-row align-items-center gap-3">
              <span className="icon-bubble"><i className="bi bi-bicycle" /></span>
              <div className="flex-grow-1">
                <div className="fw-semibold">{order.rider.name}</div>
                <small className="text-secondary">{order.status === 'out_for_delivery' ? 'is on the way with your water' : order.status === 'ready' ? 'will pick up your order shortly' : 'delivered your order'}</small>
              </div>
              <a href={`tel:+${order.rider.phone}`} className="btn btn-outline-primary"><i className="bi bi-telephone me-1" />Call</a>
            </div>
          )}
          {['rejected', 'cancelled', 'failed_delivery'].includes(order.status) && order.cancel_reason && (
            <div className="alert alert-danger mb-0"><strong>Reason:</strong> {order.cancel_reason}{order.payment_status === 'refund_due' && ' Your payment will be refunded to M-Pesa.'}</div>
          )}
          <div className="card p-3">
            <h2 className="h6 fw-bold mb-3">Progress</h2>
            <OrderTimeline order={order} />
          </div>
        </div>
        <div className="col-lg-5 d-grid gap-3 align-content-start">
          <PaymentPanel order={order} onChange={setData} />
          <div className="card p-3">
            <h2 className="h6 fw-bold mb-3">Items</h2>
            <OrderItemsList items={order.items} />
            <hr />
            <PriceBreakdown water={order.water_total} bottles={order.bottle_total} delivery={order.delivery_fee} distanceKm={order.distance_km} total={order.total} />
          </div>
          <div className="card p-3 small">
            <h2 className="h6 fw-bold mb-2">Delivery</h2>
            <p className="mb-1"><i className="bi bi-geo-alt me-1" /><strong>{order.address_snapshot.label}:</strong> {order.address_snapshot.text}</p>
            <p className="mb-1 text-secondary">{order.address_snapshot.landmark}</p>
            <p className="mb-1"><i className="bi bi-clock me-1" />{order.delivery_type === 'asap' ? 'As soon as possible' : `${formatDate(order.scheduled_date)}, ${order.time_slot}`}</p>
            {order.notes && <p className="mb-1"><i className="bi bi-chat-left-text me-1" />{order.notes}</p>}
            <p className="mb-0"><i className="bi bi-shop me-1" /><Link to={`/shops/${order.shop.id}`}>{order.shop.name}</Link> · <a href={`tel:+${order.shop.phone}`}>{formatPhone(order.shop.phone)}</a></p>
          </div>
        </div>
      </div>

      <ConfirmModal show={cancelOpen} title="Cancel this order?" message={order.payment_status === 'paid' ? 'You have paid for this order, so it will be marked for a refund.' : 'The shop hasn’t accepted it yet, so there is no charge.'}
        reasonLabel="Reason (optional)" confirmLabel="Cancel order" variant="danger" busy={cancelling} onConfirm={cancel} onClose={() => setCancelOpen(false)} />
    </>
  );
}
