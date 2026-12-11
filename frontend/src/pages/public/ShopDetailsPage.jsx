// A shop's page: details, then choose water (refill or new bottle) and
// continue straight to delivery details. No cart.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import ConfirmModal from '../../components/common/ConfirmModal';
import BottleArt from '../../components/shops/BottleArt';
import OrderPanel from '../../components/shops/OrderPanel';
import OrderSteps from '../../components/orders/OrderSteps';
import ProductCard from '../../components/shops/ProductCard';
import VerifiedBadge from '../../components/shops/VerifiedBadge';
import useAsync from '../../hooks/useAsync';
import useOrderBuilder from '../../hooks/useOrderBuilder';
import useDeliveryLocation from '../../hooks/useDeliveryLocation';
import { shopService } from '../../services/shopService';
import { formatKES, formatPhone } from '../../utils/formatters';
import { deliveryFee, distanceKm, isShopOpen } from '../../utils/pricing';

export default function ShopDetailsPage() {
  const { shopId } = useParams();
  const { data, loading, error, reload } = useAsync(
    async () => {
      const [shop, products] = await Promise.all([shopService.get(shopId), shopService.products(shopId)]);
      return { shop, products };
    },
    [shopId],
  );
  const { location } = useDeliveryLocation();
  const builder = useOrderBuilder(data?.shop);
  const [showHelp, setShowHelp] = useState(false);

  if (loading || error) return <div className="container py-4"><AsyncState loading={loading} error={error} onRetry={reload} /></div>;
  const { shop, products } = data;
  const km = location ? distanceKm(location, shop) : null;
  const fee = deliveryFee(shop, km);
  const open = isShopOpen(shop);

  return (
    <div className="container py-4 has-order-bar">
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb small">
          <li className="breadcrumb-item"><Link to="/shops">Shops</Link></li>
          <li className="breadcrumb-item active" aria-current="page">{shop.name}</li>
        </ol>
      </nav>

      <OrderSteps current={1} />

      <div className="card overflow-hidden mb-4">
        <div className="shop-banner text-white p-4">
          <div className="shop-banner-art d-none d-sm-flex" aria-hidden="true">
            <BottleArt litres={5} size={34} /><BottleArt litres={10} size={42} /><BottleArt litres={20} size={52} />
          </div>
          <div className="d-flex flex-wrap justify-content-between gap-3 align-items-start position-relative">
            <div>
              <h1 className="h3 mb-1">{shop.name}</h1>
              <p className="mb-2 text-white-50"><i className="bi bi-geo-alt me-1" />{shop.address}</p>
              <VerifiedBadge className="bg-white" />
            </div>
            <div className="text-end shop-banner-rating">
              <div className="fs-4 fw-bold"><i className="bi bi-star-fill text-warning me-1" />{shop.rating.toFixed(1)}</div>
              <small className="text-white-50">{shop.reviews_count} reviews</small>
            </div>
          </div>
        </div>
        <div className="row g-0 text-center small">
          <div className="col-6 col-md-3 p-3 border-end border-bottom border-md-bottom-0">
            <div className="text-secondary">Hours</div>
            <div className={`fw-semibold ${open ? 'text-success' : 'text-danger'}`}>{shop.opening_time}–{shop.closing_time} · {open ? 'Open' : 'Closed'}</div>
          </div>
          <div className="col-6 col-md-3 p-3 border-end-md border-bottom border-md-bottom-0">
            <div className="text-secondary">Delivery to {location ? location.label : 'you'}</div>
            <div className="fw-semibold">
              {km == null ? `from ${formatKES(shop.delivery_base_fee)}` : fee == null ? <span className="text-danger">Too far ({km} km)</span> : `${formatKES(fee)} · ${km} km`}
            </div>
          </div>
          <div className="col-6 col-md-3 p-3 border-end">
            <div className="text-secondary">Delivery pricing</div>
            <div className="fw-semibold">{formatKES(shop.delivery_base_fee)} first {shop.delivery_base_km} km, +{formatKES(shop.delivery_fee_per_km)}/km</div>
          </div>
          <div className="col-6 col-md-3 p-3">
            <div className="text-secondary">Call the shop</div>
            <a href={`tel:+${shop.phone}`} className="fw-semibold text-decoration-none">{formatPhone(shop.phone)}</a>
          </div>
        </div>
      </div>

      {fee == null && km != null && (
        <div className="alert alert-warning"><i className="bi bi-exclamation-triangle me-2" />This shop delivers up to {shop.delivery_radius_km} km. Choose a closer shop or another address.</div>
      )}

      <div className="row g-4">
        <div className="col-lg-8">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <h2 className="h5 mb-0">Choose your water</h2>
            <button type="button" className="btn btn-link btn-sm px-0" onClick={() => setShowHelp((v) => !v)} aria-expanded={showHelp} aria-controls="refill-help">
              <i className="bi bi-question-circle me-1" aria-hidden="true" />Refill or new bottle?
            </button>
          </div>
          {showHelp && (
            <div id="refill-help" className="row g-2 mb-3 small">
              <div className="col-sm-6"><div className="help-tile"><i className="bi bi-arrow-repeat" aria-hidden="true" /><div><strong>Refill</strong><br />You have an empty bottle. The rider brings a full one and takes your empty. You pay for the water only.</div></div></div>
              <div className="col-sm-6"><div className="help-tile"><i className="bi bi-plus-circle-fill" aria-hidden="true" /><div><strong>New bottle + water</strong><br />No empty bottle? You get a new, sealed bottle full of water and keep it for future refills.</div></div></div>
            </div>
          )}
          <div className="row g-3 mb-4">
            {products.map((p) => (
              <div className="col-md-6" key={p.id}>
                <ProductCard product={p} shopId={shop.id} quantity={builder.quantity} onChange={builder.change} disabled={fee == null && km != null} />
              </div>
            ))}
          </div>
          <p className="small text-secondary"><i className="bi bi-info-circle me-1" />{shop.description}</p>
        </div>
        <div className="col-lg-4">
          <OrderPanel shop={shop} deliveryFee={fee} onChange={builder.change} />
        </div>
      </div>

      <ConfirmModal {...builder.switchPrompt} />
    </div>
  );
}
