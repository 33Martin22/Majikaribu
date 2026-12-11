import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="container text-center py-5 min-vh-75 d-flex flex-column justify-content-center align-items-center">
      <i className="bi bi-droplet text-aqua" style={{ fontSize: '4rem' }} />
      <h1 className="h2 mt-3">This page has run dry</h1>
      <p className="text-secondary">We couldn’t find the page you were looking for.</p>
      <Link to="/" className="btn btn-primary">Back to home</Link>
    </div>
  );
}
