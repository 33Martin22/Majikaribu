// − 2 + control for quantities (min to max).
export default function QuantityStepper({ value, onChange, min = 1, max = 20, size = '', label = 'Quantity' }) {
  return (
    <div className={`input-group ${size ? `input-group-${size}` : ''}`} style={{ width: size === 'sm' ? 110 : 130 }} role="group" aria-label={label}>
      <button type="button" className="btn btn-outline-secondary" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Decrease ${label.toLowerCase()}`}>
        <i className="bi bi-dash" />
      </button>
      <input type="text" inputMode="numeric" className="form-control text-center px-1" value={value} aria-label={label}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, ''), 10);
          if (!Number.isNaN(n)) onChange(Math.min(max, Math.max(min, n)));
        }} />
      <button type="button" className="btn btn-outline-secondary" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`Increase ${label.toLowerCase()}`}>
        <i className="bi bi-plus" />
      </button>
    </div>
  );
}
