// Rider app: designed for one-handed use on a phone. On a laptop it stays a
// phone-width column like a rider's phone.
import { Link, NavLink } from 'react-router-dom';
import PageTransition from '../components/common/PageTransition';
import Logo from '../components/common/Logo';
import UserMenu from '../components/common/UserMenu';
import useUnreadCount from '../hooks/useUnreadCount';

const NAV = [
  { to: '/rider', label: 'Today', icon: 'list-check', end: true },
  { to: '/rider/history', label: 'History', icon: 'clock-history' },
  { to: '/rider/profile', label: 'Profile', icon: 'person' },
];

export default function RiderLayout() {
  const unread = useUnreadCount();
  return (
    <div className="min-vh-100 has-bottom-nav">
      <header className="rider-topbar sticky-top">
        <div className="rider-shell d-flex align-items-center justify-content-between px-3 py-2">
          <Logo light size={28} />
          <div className="d-flex align-items-center gap-1">
            <Link to="/rider/notifications" className="btn btn-link text-white position-relative" aria-label={`Notifications, ${unread} unread`}>
              <i className="bi bi-bell fs-5" />
              {unread > 0 && <span className="position-absolute top-0 start-75 translate-middle badge rounded-pill bg-danger" style={{ fontSize: '0.65rem' }}>{unread}</span>}
            </Link>
            <UserMenu profilePath="/rider/profile" dark />
          </div>
        </div>
      </header>
      <main className="rider-shell px-3 py-3">
        <PageTransition />
      </main>
      <nav className="bottom-nav" aria-label="Rider">
        <div className="rider-shell d-flex w-100">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}>
              <i className={`bi bi-${item.icon}`} />
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
