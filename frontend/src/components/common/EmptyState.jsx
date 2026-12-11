// Friendly message when a list has nothing to show, with an optional action.
export default function EmptyState({ icon = 'droplet', title, text, action }) {
  return (
    <div className="card text-center p-5">
      <span className="icon-bubble mx-auto mb-3" style={{ width: 64, height: 64, fontSize: '1.75rem' }}><i className={`bi bi-${icon}`} /></span>
      <h2 className="h5">{title}</h2>
      {text && <p className="text-secondary mx-auto" style={{ maxWidth: 420 }}>{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
