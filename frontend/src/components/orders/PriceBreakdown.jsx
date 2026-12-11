// Water, bottles and delivery shown as separate lines (Martin's pricing rule).
import { formatKES } from '../../utils/formatters';

export default function PriceBreakdown({ water, bottles, delivery, distanceKm, total, deliveryNote }) {
  return (
    <dl className="mb-0">
      <div className="d-flex justify-content-between py-1">
        <dt className="fw-normal text-secondary">Water</dt><dd className="mb-0">{formatKES(water)}</dd>
      </div>
      <div className="d-flex justify-content-between py-1">
        <dt className="fw-normal text-secondary">Bottles</dt><dd className="mb-0">{bottles ? formatKES(bottles) : <span className="text-secondary">None (refill)</span>}</dd>
      </div>
      <div className="d-flex justify-content-between py-1">
        <dt className="fw-normal text-secondary">
          Delivery{distanceKm != null && <span className="small"> · {distanceKm} km</span>}
        </dt>
        <dd className="mb-0">{deliveryNote || formatKES(delivery)}</dd>
      </div>
      <div className="d-flex justify-content-between pt-2 mt-1 border-top fs-5 fw-bold">
        <dt>Total</dt><dd className="mb-0">{formatKES(total)}</dd>
      </div>
    </dl>
  );
}
