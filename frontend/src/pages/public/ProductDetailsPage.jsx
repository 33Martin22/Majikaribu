// One water size in detail: prices for a refill and for a new bottle, stock,
// and the same quick choice as on the shop page. No cart: the order panel
// leads straight to delivery details.
import { Link, useParams } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import ConfirmModal from '../../components/common/ConfirmModal';
import BottleArt from '../../components/shops/BottleArt';
import OrderPanel from '../../components/shops/OrderPanel';
import ProductCard from '../../components/shops/ProductCard';
import VerifiedBadge from '../../components/shops/VerifiedBadge';
import useAsync from '../../hooks/useAsync';
import useDeliveryLocation from '../../hooks/useDeliveryLocation';
import useOrderBuilder from '../../hooks/useOrderBuilder';
import { shopService } from '../../services/shopService';
import { formatKES } from '../../utils/formatters';
import { deliveryFee, distanceKm } from '../../utils/pricing';

export default function ProductDetailsPage() {
  const { shopId, productId } = useParams();
  const { data, loading, error, reload } = useAsync(async () => {
    const [shop, product] = await Promise.all([shopService.get(shopId), shopService.product(shopId, productId)]);
    return { shop, product };
  }, [shopId, productId]);
  const { location } = useDeliveryLocation();
  const builder = useOrderBuilder(data?.shop);

  if (loading || error) return <div className="container py-4"><AsyncState loading={loading} error={error} onRetry={reload} /></div>;
  const { shop, product } = data;
  const km = location ? distanceKm(location, shop) : null;
  const fee = deliveryFee(shop, km);

  return (
    <div className="container py-4 has-order-bar">
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb small">
          <li className="breadcrumb-item"><Link to="/shops">Shops</Link></li>
          <li className="breadcrumb-item"><Link to={`/shops/${shop.id}`}>{shop.name}</Link></li>
          <li className="breadcrumb-item active" aria-current="page">{product.size_litres} L</li>
        </ol>
      </nav>
      <div className="row g-4">
        <div className="col-lg-8">
          <div className="card overflow-hidden mb-3">
            <div className="row g-0">
              <div className="col-sm-5 product-hero d-flex align-items-center justify-content-center gap-3 py-4">
                <BottleArt litres={product.size_litres} size={92} />
                <BottleArt litres={product.size_litres} variant="new" size={92} />
              </div>
              <div className="col-sm-7 p-4">
                <h1 className="h3">{product.name}</h1>
                <p className="mb-2"><Link to={`/shops/${shop.id}`}>{shop.name}</Link> · {shop.estate} <VerifiedBadge className="ms-1" /></p>
                <p className="text-secondary">{product.description}</p>
                <dl className="product-facts mb-0">
                  <div><dt>Refill (water only)</dt><dd>{formatKES(product.water_price)}</dd></div>
                  <div><dt>New bottle + water</dt><dd>{formatKES(product.water_price + product.bottle_price)}</dd></div>
                  <div><dt>New bottles in stock</dt><dd>{product.bottles_in_stock}</dd></div>
                </dl>
              </div>
            </div>
          </div>
          <ProductCard product={product} shopId={shop.id} quantity={builder.quantity} onChange={builder.change} disabled={fee == null && km != null} />
          <p className="small text-secondary mt-3 mb-0"><i className="bi bi-phone me-1" aria-hidden="true" />The delivery fee is added in the next step. You pay with M-Pesa.</p>
        </div>
        <div className="col-lg-4">
          <OrderPanel shop={shop} deliveryFee={fee} onChange={builder.change} />
        </div>
      </div>
      <ConfirmModal {...builder.switchPrompt} />
    </div>
  );
}
