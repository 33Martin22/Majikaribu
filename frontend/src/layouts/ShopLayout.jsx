// Shop owner dashboard: fixed sidebar on desktop, slide-out menu on phones.
import { useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import PageTransition from '../components/common/PageTransition';
import Logo from '../components/common/Logo';
import UserMenu from '../components/common/UserMenu';
import { ShopProvider, useMyShop } from '../context/ShopContext';
import useUnreadCount from '../hooks/useUnreadCount';

const NAV = [
  { to: '/shop', label: 'Dashboard', icon: 'speedometer2', end: true },
  { to: '/shop/orders', label: 'Orders', icon: 'inbox' },
  { to: '/shop/deliveries', label: 'Deliveries', icon: 'truck' },
  { to: '/shop/products', label: 'Products', icon: 'droplet' },
  { to: '/shop/riders', label: 'Riders', icon: 'bicycle' },
  { to: '/shop/sales', label: 'Sales', icon: 'graph-up-arrow' },
  { to: '/shop/profile', label: 'Shop profile', icon: 'shop-window' },
  { to: '/shop/notifications', label: 'Notifications', icon: 'bell' },
];

function SidebarLinks() {
  return (
    <nav className="nav flex-column gap-1">
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className="nav-link"
        >
          <i className={`bi bi-${item.icon}`} />{item.label}
        </NavLink>
      ))}
    </nav>
  );
}

function ShopShell() {
  const { pathname } = useLocation();
  const { shop } = useMyShop();
  const unread = useUnreadCount();

  // Close the mobile menu after navigating. (Bootstrap's data-bs-dismiss on a
  // link would cancel React Router's navigation, so we close it this way.)
  useEffect(() => {
    const menu = document.getElementById('shopMenu');
    if (menu?.classList.contains('show')) menu.querySelector('.btn-close')?.click();
  }, [pathname]);

  return (
    <div className="d-flex">
      <aside className="shop-sidebar d-none d-lg-flex flex-column p-3">
        <Link to="/shop" className="mb-4 px-2 text-decoration-none"><Logo light /></Link>
        <p className="small-caps text-white-50 px-2 mb-2">Shop dashboard</p>
        <SidebarLinks />
      </aside>

      <div className="offcanvas offcanvas-start shop-offcanvas" tabIndex="-1" id="shopMenu" aria-labelledby="shopMenuLabel">
        <div className="offcanvas-header">
          <span id="shopMenuLabel"><Logo light /></span>
          <button type="button" className="btn-close btn-close-white" data-bs-dismiss="offcanvas" aria-label="Close" />
        </div>
        <div className="offcanvas-body"><SidebarLinks /></div>
      </div>

      <div className="flex-grow-1 min-vh-100 d-flex flex-column" style={{ minWidth: 0 }}>
        <header className="app-navbar navbar sticky-top px-3 flex-nowrap gap-2">
          <button className="btn btn-light d-lg-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#shopMenu" aria-controls="shopMenu" aria-label="Open menu">
            <i className="bi bi-list fs-5" />
          </button>
          <span className="fw-semibold text-secondary text-truncate flex-grow-1" style={{ minWidth: 0 }}>
            {shop ? shop.name : 'Set up your shop'}
            {shop && shop.verification_status === 'verified' && <i className="bi bi-patch-check-fill text-success ms-1" title="Verified" />}
          </span>
          <div className="d-flex align-items-center gap-1 flex-shrink-0">
            <Link to="/shop/notifications" className="btn btn-light rounded-circle position-relative" aria-label={`Notifications, ${unread} unread`}>
              <i className="bi bi-bell" />
              {unread > 0 && <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" style={{ fontSize: '0.65rem' }}>{unread}</span>}
            </Link>
            <UserMenu profilePath="/shop/account" />
          </div>
        </header>
        <main className="p-3 p-lg-4 flex-grow-1">
          <PageTransition />
        </main>
      </div>
    </div>
  );
}

export default function ShopLayout() {
  return (
    <ShopProvider>
      <ShopShell />
    </ShopProvider>
  );
}
