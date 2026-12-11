// Standard loading spinner / error box while a page fetches data.
//   if (loading || error) return <AsyncState loading={loading} error={error} onRetry={reload} />;
export default function AsyncState({ loading, error, onRetry }) {
  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center py-5 text-secondary" role="status">
        <span className="spinner-border text-primary me-2" aria-hidden="true" /> Loading…
      </div>
    );
  }
  if (error) {
    return (
      <div className="alert alert-danger d-flex align-items-center justify-content-between gap-3" role="alert">
        <span><i className="bi bi-exclamation-triangle me-2" />{error}</span>
        {onRetry && <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => onRetry()}>Try again</button>}
      </div>
    );
  }
  return null;
}
