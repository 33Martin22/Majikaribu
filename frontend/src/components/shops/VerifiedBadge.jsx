export default function VerifiedBadge({ className = '' }) {
  return (
    <span className={`badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle ${className}`} title="Licences checked by MajiKaribu">
      <i className="bi bi-patch-check-fill me-1" />Verified
    </span>
  );
}
