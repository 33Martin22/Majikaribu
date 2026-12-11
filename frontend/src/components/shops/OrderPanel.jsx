// "Your order" panel on a shop's page: live list of what the customer chose,
// estimated total and the button to go to delivery details.
// Desktop: sticky side panel. Phone: a bar at the bottom that opens the list.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOrderDraft } from '../../context/OrderDraftContext';
import { formatKES } from '../../utils/formatters';
import { priceLine } from '../../utils/pricing';

function Lines({ draft, onChange }) {
  return (
    <ul className="list-unstyled d-grid gap-2 mb-0">
      {draft.items.map((i) => (
        <li key={i.key} className="d-flex align-items-center gap-2 small order-panel-line">
          <span className="flex-grow-1">
            <span className="fw-semibold">{i.quantity} × {i.product.size_litres} L</span>{' '}
            <span className="text-secondary">{i.with_bottle ? 'new bottle + water' : 'refill'}</span>
          </span>
          <span className="fw-semibold">{formatKES(priceLine(i).total)}</span>
          <button type="button" className="btn btn-link btn-sm text-danger p-0" aria-label={`Remove ${i.product.size_litres} L ${i.with_bottle ? 'with new bottle' : 'refill'}`} onClick={() => onChange(i.product, i.with_bottle, 0)}>
            <i className="bi bi-x-circle" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function OrderPanel({ shop, deliveryFee, onChange }) {
  const { draft, count, subtotal } = useOrderDraft();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const mine = draft.shop?.id === shop.id && count > 0;
  const proceed = () => navigate('/app/checkout');

  const total = deliveryFee != null ? subtotal + deliveryFee : null;

  return (
    <>
      {/* Desktop / tablet side panel */}
      <aside className="card order-panel p-3 d-none d-lg-block" aria-label="Your order">
        <h2 className="h6 fw-bold d-flex align-items-center gap-2"><i className="bi bi-receipt text-primary" aria-hidden="true" />Your order</h2>
        {!mine ? (
          <div className="text-center text-secondary small py-3">
            <i className="bi bi-droplet fs-2 d-block mb-2 text-aqua-dark" aria-hidden="true" />
            Choose a size and tap <strong>Choose</strong> for a refill or a new bottle.
          </div>
        ) : (
          <>
            <Lines draft={draft} onChange={onChange} />
            <dl className="order-panel-totals small mt-3 mb-0">
              <div><dt>Water and bottles</dt><dd>{formatKES(subtotal)}</dd></div>
              <div><dt>Delivery</dt><dd>{deliveryFee != null ? formatKES(deliveryFee) : 'Set next'}</dd></div>
              <div className="fw-bold fs-6"><dt>{total != null ? 'Total' : 'So far'}</dt><dd>{formatKES(total ?? subtotal)}</dd></div>
            </dl>
            <button type="button" className="btn btn-primary w-100 mt-3" onClick={proceed}>
              Continue to delivery <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
            </button>
            <p className="small text-secondary text-center mt-2 mb-0"><i className="bi bi-phone me-1" aria-hidden="true" />Pay with M-Pesa after delivery</p>
          </>
        )}
      </aside>

      {/* Phone bottom bar */}
      {mine && (
        <div className="order-bar d-lg-none">
          {open && (
            <div className="order-bar-sheet card p-3 mb-2" id="order-bar-sheet">
              <Lines draft={draft} onChange={onChange} />
            </div>
          )}
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-light flex-shrink-0" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="order-bar-sheet">
              <i className={`bi bi-chevron-${open ? 'down' : 'up'} me-1`} aria-hidden="true" />{count} item{count === 1 ? '' : 's'}
            </button>
            <button type="button" className="btn btn-primary flex-grow-1 d-flex justify-content-between align-items-center" onClick={proceed}>
              <span>Continue <span className="visually-hidden">to delivery</span></span><span>{formatKES(total ?? subtotal)} <i className="bi bi-arrow-right ms-1" aria-hidden="true" /></span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
