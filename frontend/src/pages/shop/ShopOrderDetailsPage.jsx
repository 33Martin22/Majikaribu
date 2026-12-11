// One order from the shop's side: what to prepare, who it goes to, the
// rider, the next action, and payment (including confirming till payments).
import { Link, useParams } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import PageHeader from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import OrderItemsList from '../../components/orders/OrderItemsList';
import OrderTimeline from '../../components/orders/OrderTimeline';
import PaymentPanel from '../../components/orders/PaymentPanel';
import PriceBreakdown from '../../components/orders/PriceBreakdown';
import RiderAssign from '../../components/shop/RiderAssign';
import ShopOrderActions from '../../components/shop/ShopOrderActions';
import useAsync from '../../hooks/useAsync';
import useInterval from '../../hooks/useInterval';
import { orderService } from '../../services/orderService';
import { shopService } from '../../services/shopService';
import { ACTIVE_STATUSES } from '../../utils/constants';
import { formatDate, formatDateTime, formatPhone } from '../../utils/formatters';

const NEXT_STEP = {
  pending: 'Accept or reject this order.',
  accepted: 'Start preparing the water, then assign a rider.',
  preparing: 'Assign a rider, then mark the order ready for pickup.',
  ready: 'Waiting for the rider to pick it up.',
  out_for_delivery: 'The rider is on the way to the customer.',
  delivered: 'Delivered. Waiting for the customer’s M-Pesa payment.',
};

export default function ShopOrderDetailsPage() {
  const { orderId } = useParams();
  const { data, setData, loading, error, reload } = useAsync(async () => {
    const [order, riders] = await Promise.all([orderService.get(orderId), shopService.riders()]);
    return { order, riders };
  }, [orderId]);
  const live = data && (ACTIVE_STATUSES.includes(data.order.status) || data.order.payment_status === 'pending');
  useInterval(() => reload({ silent: true }), 4000, Boolean(live));

  if (loading || error) return <AsyncState loading={loading} error={error} onRetry={reload} />;
  const { order, riders } = data;
  const setOrder = (o) => setData((d) => ({ ...d, order: o }));
  const mapUrl = `https://www.google.com/maps/dir/?api=1&destination=${order.address_snapshot.lat},${order.address_snapshot.lng}`;

  return (
    <>
      <nav aria-label="breadcrumb"><ol className="breadcrumb small"><li className="breadcrumb-item"><Link to="/shop/orders">Orders</Link></li><li className="breadcrumb-item active">{order.reference}</li></ol></nav>
      <PageHeader title={<>{order.reference} <StatusBadge status={order.status} className="fs-6 align-middle ms-1" /></>} subtitle={`Placed ${formatDateTime(order.created_at)}`}
        actions={<ShopOrderActions order={order} onChange={setOrder} />} />

      {NEXT_STEP[order.status] && <div className="alert alert-light border mb-4"><i className="bi bi-signpost-2 me-2 text-primary" /><strong>Next:</strong> {NEXT_STEP[order.status]}</div>}
      {order.cancel_reason && ['rejected', 'cancelled', 'failed_delivery'].includes(order.status) && (
        <div className="alert alert-danger"><strong>Reason:</strong> {order.cancel_reason}{order.payment_status === 'refund_due' && ' The customer had paid, so a refund is due.'}</div>
      )}

      <div className="row g-4">
        <div className="col-lg-7 d-grid gap-3 align-content-start">
          <div className="card p-3">
            <h2 className="h6 fw-bold mb-3">To prepare</h2>
            <OrderItemsList items={order.items} />
            {order.items.some((i) => i.with_bottle) && <p className="small text-primary mt-2 mb-0"><i className="bi bi-info-circle me-1" />Includes new bottles. Don’t expect empties for those.</p>}
            <hr />
            <PriceBreakdown water={order.water_total} bottles={order.bottle_total} delivery={order.delivery_fee} distanceKm={order.distance_km} total={order.total} />
          </div>
          <div className="card p-3">
            <h2 className="h6 fw-bold mb-3">Rider</h2>
            <RiderAssign key={order.rider?.id || 'none'} order={order} riders={riders} onChange={setOrder} />
            {order.rider && (
              <p className="small text-secondary mt-2 mb-0">
                {order.acknowledged_by_rider ? <><i className="bi bi-check2-circle text-success me-1" />{order.rider.first_name} has seen this delivery.</> : <><i className="bi bi-hourglass me-1" />{order.rider.first_name} hasn’t opened it yet.</>}
                {' '}<a href={`tel:+${order.rider.phone}`}>Call {formatPhone(order.rider.phone)}</a>
              </p>
            )}
          </div>
          <div className="card p-3">
            <h2 className="h6 fw-bold mb-3">Progress</h2>
            <OrderTimeline order={order} />
          </div>
        </div>
        <div className="col-lg-5 d-grid gap-3 align-content-start">
          <div className="card p-3 small">
            <h2 className="h6 fw-bold mb-2">Customer</h2>
            <p className="mb-1 fw-semibold">{order.customer.name}</p>
            <p className="mb-2"><a href={`tel:+${order.customer.phone}`}><i className="bi bi-telephone me-1" />{formatPhone(order.customer.phone)}</a></p>
            <p className="mb-1"><i className="bi bi-geo-alt me-1" />{order.address_snapshot.text}</p>
            <p className="mb-1 text-secondary">{order.address_snapshot.landmark} · {order.distance_km} km away</p>
            <p className="mb-1"><i className="bi bi-clock me-1" />{order.delivery_type === 'asap' ? 'As soon as possible' : `${formatDate(order.scheduled_date)}, ${order.time_slot}`}</p>
            {order.schedule_id && <p className="mb-1"><i className="bi bi-arrow-repeat me-1" />From a recurring schedule</p>}
            {order.notes && <p className="mb-1"><i className="bi bi-chat-left-text me-1" />“{order.notes}”</p>}
            <a href={mapUrl} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline-primary mt-2"><i className="bi bi-map me-1" />Open in Google Maps</a>
          </div>
          <PaymentPanel order={order} viewer="shop" onChange={setOrder} />
        </div>
      </div>
    </>
  );
}
