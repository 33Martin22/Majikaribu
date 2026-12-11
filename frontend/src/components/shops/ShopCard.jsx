// A shop in the "Find water" list: picture banner, verified status, open
// now, sizes, prices and delivery fee, and a clear action to order.
import { Link } from 'react-router-dom';
import BottleArt from './BottleArt';
import VerifiedBadge from './VerifiedBadge';
import { formatKES } from '../../utils/formatters';

export default function ShopCard({ shop, highlightSize }) {
  const outOfRange = shop.in_range === false;
  const verified = shop.verification_status ? shop.verification_status === 'verified' : true; // the public list only returns verified shops
  return (
    <article className={`card card-hover h-100 shop-tile ${outOfRange ? 'opacity-75' : ''}`}>
      <div className="shop-tile-media">
        <div className="badges">
          {verified ? <VerifiedBadge className="bg-white" /> : <span />}
          <span className={`badge rounded-pill ${shop.is_open ? 'bg-white text-success' : 'bg-dark bg-opacity-50 text-white'}`}>
            <i className="bi bi-circle-fill me-1" style={{ fontSize: '0.5rem', verticalAlign: 'middle' }} aria-hidden="true" />
            {shop.is_open ? `Open until ${shop.closing_time}` : `Closed · opens ${shop.opening_time}`}
          </span>
        </div>
        <div className="art" aria-hidden="true"><BottleArt litres={10} size={30} /><BottleArt litres={20} size={40} /></div>
        <div className="small text-white position-relative"><i className="bi bi-geo-alt-fill me-1" aria-hidden="true" />{shop.estate}{shop.distance_km != null && ` · ${shop.distance_km} km`}</div>
      </div>
      <div className="p-3 d-flex flex-column flex-grow-1 gap-2">
        <div className="d-flex justify-content-between align-items-start gap-2">
          <h3 className="h6 fw-bold mb-0">
            <Link to={`/shops/${shop.id}`} className="text-body text-decoration-none stretched-link">{shop.name}</Link>
          </h3>
          <span className="small text-nowrap"><i className="bi bi-star-fill text-warning me-1" aria-hidden="true" />{shop.rating.toFixed(1)} <span className="text-secondary">({shop.reviews_count})</span></span>
        </div>
        <div className="d-flex flex-wrap gap-1" aria-label="Sizes available">
          {shop.sizes.length
            ? shop.sizes.map((s) => <span key={s} className={`size-chip ${Number(highlightSize) === s ? 'is-match' : ''}`}>{s} L</span>)
            : <span className="small text-secondary">No sizes available today</span>}
        </div>
        <dl className="small mb-0 d-grid gap-1 shop-tile-facts">
          <div className="d-flex justify-content-between"><dt className="fw-normal text-secondary">Refills from</dt><dd className="mb-0 fw-semibold">{shop.starting_price != null ? formatKES(shop.starting_price) : '—'}</dd></div>
          <div className="d-flex justify-content-between">
            <dt className="fw-normal text-secondary">Delivery</dt>
            <dd className="mb-0 fw-semibold">{shop.distance_km == null ? `from ${formatKES(shop.delivery_base_fee)}` : outOfRange ? <span className="text-danger">Out of range</span> : formatKES(shop.delivery_fee)}</dd>
          </div>
        </dl>
        <span className="btn btn-sm btn-outline-primary mt-auto shop-tile-cta" aria-hidden="true">View water and order <i className="bi bi-arrow-right ms-1" /></span>
      </div>
    </article>
  );
}
