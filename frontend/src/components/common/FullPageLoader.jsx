export default function FullPageLoader({ label = 'Loading…' }) {
  return (
    <div className="d-flex flex-column align-items-center justify-content-center min-vh-75 text-secondary" role="status">
      <div className="spinner-border text-primary mb-3" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
