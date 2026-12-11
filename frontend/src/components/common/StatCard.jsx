// A number with an icon and label. Pass `to` to make the whole card a link
// (e.g. "Waiting for you" opens the incoming orders).
import { Link } from 'react-router-dom';

export default function StatCard({ icon, label, value, hint, tone = 'primary', to }) {
  const body = (
    <div className="d-flex align-items-center gap-3">
      <span className={`icon-bubble bg-${tone}-subtle text-${tone}`} aria-hidden="true"><i className={`bi bi-${icon}`} /></span>
      <div className="min-w-0 flex-grow-1">
        <div className="small text-secondary">{label}</div>
        <div className="fs-4 fw-bold lh-sm">{value}</div>
        {hint && <div className="small text-secondary">{hint}</div>}
      </div>
      {to && <i className="bi bi-chevron-right text-secondary" aria-hidden="true" />}
    </div>
  );
  return to
    ? <Link to={to} className="card card-hover p-3 h-100 text-body text-decoration-none">{body}</Link>
    : <div className="card p-3 h-100">{body}</div>;
}
