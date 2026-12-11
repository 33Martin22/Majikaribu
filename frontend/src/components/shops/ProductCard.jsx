// One water size from a shop, with the two ways to buy it side by side:
//   Refill             - the rider swaps your empty bottle (water price only)
//   New bottle + water - no empty? the rider brings a new bottle
// Changing a quantity updates the order straight away (no "add to cart").
import { Link } from 'react-router-dom';
import BottleArt from './BottleArt';
import QuantityStepper from '../common/QuantityStepper';
import { formatKES } from '../../utils/formatters';

function OptionRow({ title, hint, price, quantity, onChange, disabled, disabledText, variant, label }) {
  const active = quantity > 0;
  return (
    <div className={`order-option ${active ? 'is-active' : ''} ${disabled ? 'is-disabled' : ''}`}>
      <div className="d-flex align-items-center gap-2 min-w-0">
        <span className={`order-option-icon ${variant}`} aria-hidden="true"><i className={`bi bi-${variant === 'new' ? 'plus-circle-fill' : 'arrow-repeat'}`} /></span>
        <div className="min-w-0">
          <div className="fw-semibold small">{title}</div>
          <div className="text-secondary order-option-hint">{disabled ? disabledText : hint}</div>
        </div>
      </div>
      <div className="d-flex align-items-center gap-2 flex-shrink-0">
        <span className="fw-bold small text-nowrap">{formatKES(price)}</span>
        {disabled ? (
          <span className="badge bg-light text-secondary border">Unavailable</span>
        ) : active ? (
          <QuantityStepper size="sm" min={0} value={quantity} onChange={onChange} label={label} />
        ) : (
          <button type="button" className="btn btn-sm btn-outline-primary order-option-add" onClick={() => onChange(1)} aria-label={`Choose ${label.replace(' quantity', '')}`}>
            <i className="bi bi-plus-lg" aria-hidden="true" /> Choose
          </button>
        )}
      </div>
    </div>
  );
}

export default function ProductCard({ product, shopId, quantity, onChange, disabled }) {
  const unavailable = !product.is_available || disabled;
  const noBottles = product.bottles_in_stock === 0;
  const refillQty = quantity(product, false);
  const newQty = quantity(product, true);
  const chosen = refillQty + newQty;

  return (
    <div className={`card product-card h-100 ${unavailable ? 'is-unavailable' : ''} ${chosen ? 'is-chosen' : ''}`}>
      <div className="product-card-top">
        <BottleArt litres={product.size_litres} size={56} />
        <div className="flex-grow-1 min-w-0">
          <h3 className="h6 fw-bold mb-1">
            <Link to={`/shops/${shopId}/products/${product.id}`} className="text-decoration-none">{product.name}</Link>
          </h3>
          <p className="small text-secondary mb-1 product-desc">{product.description}</p>
          {!product.is_available && <span className="badge bg-secondary">Not available today</span>}
          {chosen > 0 && <span className="badge bg-aqua-soft text-primary"><i className="bi bi-check2-circle me-1" aria-hidden="true" />{chosen} in your order</span>}
        </div>
      </div>
      <div className="d-grid gap-2 p-3 pt-0">
        <OptionRow variant="refill" title="Refill" hint="Swap your empty bottle" price={product.water_price}
          quantity={refillQty} onChange={(q) => onChange(product, false, q)} disabled={unavailable} disabledText="Not available today"
          label={`${product.size_litres} L refill quantity`} />
        <OptionRow variant="new" title="New bottle + water" hint={`Bottle ${formatKES(product.bottle_price)} + water ${formatKES(product.water_price)}`}
          price={product.water_price + product.bottle_price}
          quantity={newQty} onChange={(q) => onChange(product, true, q)} disabled={unavailable || noBottles}
          disabledText={noBottles && product.is_available ? 'No new bottles in stock' : 'Not available today'}
          label={`${product.size_litres} L with new bottle quantity`} />
      </div>
    </div>
  );
}
