// Avatar dropdown with profile link and logout, used in the navbars.
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS } from '../../utils/constants';
import { initials } from '../../utils/formatters';

export default function UserMenu({ profilePath, dark = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;
  const fullName = `${user.first_name} ${user.last_name}`;

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="dropdown">
      <button
        type="button"
        className={`btn btn-sm d-flex align-items-center gap-2 border-0 ${dark ? 'text-white' : ''}`}
        data-bs-toggle="dropdown"
        aria-expanded="false"
        aria-label="Account menu"
      >
        <span className="rounded-circle bg-aqua-soft text-primary fw-bold d-inline-flex align-items-center justify-content-center" style={{ width: 34, height: 34 }}>
          {initials(fullName)}
        </span>
        <span className="d-none d-md-inline text-start lh-sm">
          <span className="d-block fw-semibold">{user.first_name}</span>
          <small className={dark ? 'text-white-50' : 'text-secondary'}>{ROLE_LABELS[user.role]}</small>
        </span>
        <i className="bi bi-chevron-down small" />
      </button>
      <ul className="dropdown-menu dropdown-menu-end shadow-sm">
        <li className="px-3 py-2 small text-secondary">{user.email}</li>
        <li><hr className="dropdown-divider" /></li>
        <li><Link className="dropdown-item" to={profilePath}><i className="bi bi-person me-2" />Profile</Link></li>
        <li><button type="button" className="dropdown-item text-danger" onClick={handleLogout}><i className="bi bi-box-arrow-right me-2" />Log out</button></li>
      </ul>
    </div>
  );
}
