// Shown right after placing an order. For Pay-now orders it waits for the
// M-Pesa result before saying the order went to the shop.
import { Link, useParams } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import PaymentPanel from '../../components/orders/PaymentPanel';
import useAsync from '../../hooks/useAsync';
import useInterval from '../../hooks/useInterval';
import { orderService } from '../../services/orderService';
import { formatKES } from '../../utils/formatters';

export default function OrderConfirmationPage() {
  const { orderId } = useParams();
  const { data: order, setData, loading, error, reload } = useAsync(() => orderService.get(orderId), [orderId]);
  const waiting = order?.payment_status === 'pending';
  useInterval(() => reload({ silent: true }), 2500, waiting);

  if (loading || error) return <AsyncState loading={loading} error={error} onRetry={reload} />;
  const awaitingPayment = order.status === 'awaiting_payment';

  return (
    <div className="row justify-content-center">
      <div className="col-lg-7">
        <div className="card p-4 p-md-5 text-center mb-3">
          {awaitingPayment ? (
            <>
              <i className="bi bi-phone-vibrate text-warning" style={{ fontSize: '3.5rem' }} />
              <h1 className="h3 mt-2">Complete payment on your phone</h1>
              <p className="text-secondary">Order {order.reference} goes to {order.shop.name} as soon as M-Pesa confirms your payment of {formatKES(order.total)}.</p>
            </>
          ) : (
            <>
              <i className="bi bi-check-circle-fill text-success" style={{ fontSize: '3.5rem' }} />
              <h1 className="h3 mt-2">Order placed!</h1>
              <p className="text-secondary mb-1">{order.shop.name} has your order <strong>{order.reference}</strong> and will accept it shortly.</p>
              <p className="text-secondary">{order.payment_status === 'paid' ? 'Your payment is confirmed.' : 'You’ll pay with M-Pesa when the rider hands over your water.'}</p>
            </>
          )}
          <div className="d-flex justify-content-center gap-2 flex-wrap mt-2">
            <Link to={`/app/orders/${order.id}`} className="btn btn-primary"><i className="bi bi-geo me-1" />Track order</Link>
            <Link to="/app/schedules/new" state={{ fromOrder: order.id }} className="btn btn-outline-primary"><i className="bi bi-arrow-repeat me-1" />Make this a regular delivery</Link>
          </div>
        </div>
        {(awaitingPayment || order.payment_timing === 'pay_now') && <PaymentPanel order={order} onChange={setData} />}
      </div>
    </div>
  );
}
