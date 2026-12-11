// Interactive column chart of revenue per day (no chart library).
// Hover, tap or use the arrow keys on a column to see that day's figures.
import { useState } from 'react';
import { formatKES } from '../../utils/formatters';

const dayLabel = (iso, opts) => new Date(`${iso}T00:00`).toLocaleDateString('en-KE', opts);

export default function RevenueChart({ days }) {
  const best = days.reduce((a, d) => (d.revenue > a.revenue ? d : a), days[0]);
  const [active, setActive] = useState(best.date);
  const max = Math.max(1, ...days.map((d) => d.revenue));
  const current = days.find((d) => d.date === active) || best;
  const showEvery = days.length > 14 ? 5 : 1; // fewer axis labels for 30 days

  const onKeyDown = (e, i) => {
    const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
    if (next === null || next < 0 || next >= days.length) return;
    e.preventDefault();
    setActive(days[next].date);
    e.currentTarget.parentElement.children[next].focus();
  };

  return (
    <div>
      <div className="chart-readout d-flex flex-wrap align-items-baseline gap-2 mb-3" aria-live="polite">
        <span className="fs-4 fw-bold">{formatKES(current.revenue)}</span>
        <span className="text-secondary small">
          {dayLabel(current.date, { weekday: 'long', day: 'numeric', month: 'short' })} · {current.orders} paid order{current.orders === 1 ? '' : 's'}
          {current.date === best.date && current.revenue > 0 && <span className="badge bg-green-soft text-success ms-2">Best day</span>}
        </span>
      </div>
      <div className="chart-bars" role="group" aria-label="Revenue by day. Use the left and right arrow keys to move between days.">
        {days.map((d, i) => (
          <button key={d.date} type="button" className={`chart-bar ${d.date === current.date ? 'is-active' : ''}`}
            onMouseEnter={() => setActive(d.date)} onFocus={() => setActive(d.date)} onClick={() => setActive(d.date)} onKeyDown={(e) => onKeyDown(e, i)}
            aria-label={`${dayLabel(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}: ${formatKES(d.revenue)}, ${d.orders} orders`}
            aria-pressed={d.date === current.date}>
            <span className="chart-bar-fill" style={{ height: `${Math.max(2, (d.revenue / max) * 100)}%` }} />
          </button>
        ))}
      </div>
      <div className="chart-axis" aria-hidden="true">
        {days.map((d, i) => <span key={d.date}>{i % showEvery === 0 ? dayLabel(d.date, days.length > 7 ? { day: 'numeric', month: 'short' } : { weekday: 'short' }) : ''}</span>)}
      </div>
    </div>
  );
}
