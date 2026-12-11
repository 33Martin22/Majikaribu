// Live view of deliveries grouped by rider, with payment status.
import { Link } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import { PaymentBadge, StatusBadge } from '../../components/common/StatusBadge';
import useAsync from '../../hooks/useAsync';
import useInterval from '../../hooks/useInterval';
import { orderService } from '../../services/orderService';
import { shopService } from '../../services/shopService';
import { formatKES, formatPhone } from '../../utils/formatters';

const ON_ROAD = ['ready', 'out_for_delivery', 'delivered'];

export default function ShopDeliveriesPage() {
  const { data, loading, error, reload } = useAsync(async () => {
    const [orders, riders] = await Promise.all([orderService.list({ status: [...ON_ROAD, 'accepted', 'preparing'].join(',') }), shopService.riders()]);
    return { orders, riders };
  }, []);
  useInterval(() => reload({ silent: true }), 4000);

  if (loading || error) return <AsyncState loading={loading} error={error} onRetry={reload} />;
  const { orders, riders } = data;
  const deliveries = orders.filter((o) => ON_ROAD.includes(o.status) && !(o.status === 'delivered' && o.payment_status === 'paid'));
  const waitingForRider = orders.filter((o) => ['accepted', 'preparing'].includes(o.status) && !o.rider);

  return (
    <>
      <PageHeader title="Deliveries" subtitle="Who is carrying what right now. Updates every few seconds." />
      {waitingForRider.length > 0 && (
        <div className="alert alert-warning">
          <i className="bi bi-person-exclamation me-2" />{waitingForRider.length} accepted order{waitingForRider.length > 1 ? 's have' : ' has'} no rider yet:{' '}
          {waitingForRider.map((o, i) => <span key={o.id}>{i > 0 && ', '}<Link to={`/shop/orders/${o.id}`}>{o.reference}</Link></span>)}
        </div>
      )}
      {riders.length === 0 ? (
        <EmptyState icon="bicycle" title="No riders yet" text="Add a rider so you can send out deliveries." action={<Link to="/shop/riders" className="btn btn-primary">Add rider</Link>} />
      ) : (
        <div className="row g-3">
          {riders.filter((r) => r.is_active || deliveries.some((o) => o.rider?.id === r.id)).map((rider) => {
            const mine = deliveries.filter((o) => o.rider?.id === rider.id);
            return (
              <div className="col-lg-6" key={rider.id}>
                <div className="card h-100">
                  <div className="card-header bg-white d-flex justify-content-between align-items-center py-3">
                    <div>
                      <span className="fw-bold"><i className="bi bi-bicycle me-2 text-primary" />{rider.name}</span>
                      <div className="small text-secondary">{rider.vehicle} · <a href={`tel:+${rider.phone}`}>{formatPhone(rider.phone)}</a></div>
                    </div>
                    <span className={`badge ${mine.length ? 'bg-primary' : 'bg-light text-dark'}`}>{mine.length ? `${mine.length} active` : 'Free'}</span>
                  </div>
                  {mine.length === 0 ? <p className="small text-secondary p-3 mb-0">No deliveries right now.</p> : (
                    <ul className="list-group list-group-flush">
                      {mine.map((o) => (
                        <li key={o.id} className="list-group-item">
                          <div className="d-flex justify-content-between gap-2">
                            <div className="small">
                              <Link to={`/shop/orders/${o.id}`} className="fw-semibold">{o.reference}</Link>
                              <div>{o.items.map((i) => `${i.quantity} × ${i.size_litres} L`).join(', ')} → {o.address_snapshot.text}</div>
                            </div>
                            <div className="text-end small">
                              <StatusBadge status={o.status} />
                              <div className="mt-1">{formatKES(o.total)} <PaymentBadge status={o.payment_status} /></div>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
