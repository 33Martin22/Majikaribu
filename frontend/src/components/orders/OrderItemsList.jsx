import { formatKES } from '../../utils/formatters';

export default function OrderItemsList({ items }) {
  return (
    <ul className="list-unstyled mb-0 d-grid gap-2">
      {items.map((item) => (
        <li key={`${item.product_id}-${item.with_bottle}`} className="d-flex align-items-center gap-3">
          <span className="icon-bubble"><i className="bi bi-droplet-fill" /></span>
          <div className="flex-grow-1">
            <div className="fw-semibold">{item.quantity} × {item.size_litres} L</div>
            <small className="text-secondary">
              {item.with_bottle ? `Water + new bottle (${formatKES(item.water_unit_price)} + ${formatKES(item.bottle_unit_price)})` : `Refill only, ${formatKES(item.water_unit_price)} each`}
            </small>
          </div>
          <span className="fw-semibold">{formatKES(item.line_total)}</span>
        </li>
      ))}
    </ul>
  );
}
