import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLE_HOME, ROLE_LABELS, ROLES } from '../../utils/constants';

export default function UnauthorizedPage() {
  const { user, logout } = useAuth();
  const isAdmin = user?.role === ROLES.ADMIN;
  return (
    <div className="container text-center py-5 min-vh-75 d-flex flex-column justify-content-center align-items-center">
      <i className="bi bi-shield-lock text-primary" style={{ fontSize: '4rem' }} />
      <h1 className="h2 mt-3">You don’t have access to this page</h1>
      <p className="text-secondary" style={{ maxWidth: 480 }}>
        {isAdmin
          ? 'Administrators manage MajiKaribu through Django Admin on the backend.'
          : `You are logged in as a ${ROLE_LABELS[user?.role]?.toLowerCase() || 'guest'}, and this page belongs to a different role.`}
      </p>
      <div className="d-flex gap-2">
        {user && !isAdmin && <Link to={ROLE_HOME[user.role]} className="btn btn-primary">Go to my dashboard</Link>}
        <button type="button" className="btn btn-outline-primary" onClick={logout}>Log out</button>
      </div>
    </div>
  );
}
