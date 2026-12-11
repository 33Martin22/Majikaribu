// Customer area: top navbar on desktop, bottom tab bar on phones.
import { Link, NavLink } from 'react-router-dom';
import PageTransition from '../components/common/PageTransition';
import Logo from '../components/common/Logo';
import UserMenu from '../components/common/UserMenu';
import useUnreadCount from '../hooks/useUnreadCount';

const NAV = [
  { to: '/app', label: 'Home', icon: 'house', end: true },
  { to: '/shops', label: 'Shops', icon: 'shop' },
  { to: '/app/orders', label: 'Orders', icon: 'receipt' },
  { to: '/app/schedules', label: 'Schedules', icon: 'calendar2-week' },
  { to: '/app/payments', label: 'Payments', icon: 'phone', desktopOnly: true },
  { to: '/app/addresses', label: 'Addresses', icon: 'geo-alt', desktopOnly: true },
  { to: '/app/profile', label: 'Profile', icon: 'person', mobileOnly: true },
];

function CountBadge({ value }) {
  if (!value) return null;
  // key={value}: the badge re-mounts when the number changes, replaying the "bump" animation.
  return <span key={value} className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger badge-bump" style={{ fontSize: '0.65rem' }}>{value > 9 ? '9+' : value}</span>;
}

export default function CustomerLayout() {
  const unread = useUnreadCount();
  return (
    <div className="min-vh-100 has-bottom-nav bottom-nav-mobile-only">
      <nav className="navbar app-navbar sticky-top">
        <div className="container">
          <Link to="/app" className="navbar-brand"><Logo /></Link>
          <ul className="navbar-nav flex-row gap-1 d-none d-lg-flex">
            {NAV.filter((n) => !n.mobileOnly).map((item) => (
              <li className="nav-item" key={item.to}>
                <NavLink to={item.to} end={item.end} className="nav-link">
                  <i className={`bi bi-${item.icon} me-1`} />{item.label}
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="d-flex align-items-center gap-1">
            <NavLink to="/app/notifications" className="btn btn-light rounded-circle position-relative" aria-label={`Notifications, ${unread} unread`}>
              <i className="bi bi-bell" /><CountBadge value={unread} />
            </NavLink>
            <UserMenu profilePath="/app/profile" />
          </div>
        </div>
      </nav>

      <main className="container py-4">
        <PageTransition />
      </main>

      <nav className="bottom-nav d-lg-none" aria-label="Main">
        {NAV.filter((n) => !n.desktopOnly).map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end}>
            <i className={`bi bi-${item.icon}`} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
