// Footer for the public website: brand, quick links, support contacts and an
// interactive map of shop locations (lazy-loaded when it scrolls into view).
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Logo from '../common/Logo';

const ShopMap = lazy(() => import('./ShopMap'));
const YEAR = new Date().getFullYear();

// Fill these in when the real support channels exist. Until then the footer
// shows "To be announced" rather than a made-up number or address.
const SUPPORT = {
  phone: null,   // e.g. '+254 7XX XXX XXX'
  email: null,   // e.g. 'support@your-domain'
  hours: 'Mon–Sat, 7:00 am – 8:00 pm',
};

function useNearViewport() {
  const ref = useRef(null);
  // Browsers without IntersectionObserver just load the map straight away.
  const [near, setNear] = useState(() => !('IntersectionObserver' in window));
  useEffect(() => {
    if (near) return undefined;
    const io = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: '300px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [near]);
  return [ref, near];
}

const LINKS = [
  {
    title: 'Customers',
    items: [['/shops', 'Find water'], ['/#how-it-works', 'How it works'], ['/register', 'Create an account'], ['/login', 'Log in']],
  },
  {
    title: 'Refill shops',
    items: [['/#for-shops', 'Why MajiKaribu'], ['/register?role=shop_owner', 'List your shop'], ['/login', 'Shop and rider login']],
  },
  {
    title: 'Company',
    items: [['/about', 'About MajiKaribu'], ['/about#our-impact', 'Our impact']],
  },
];

function FooterLink({ to, children }) {
  // Hash links on the landing page are plain anchors so the browser scrolls.
  return to.includes('#')
    ? <a href={to}>{children}</a>
    : <Link to={to}>{children}</Link>;
}

export default function SiteFooter() {
  const [mapRef, mapNear] = useNearViewport();
  return (
    <footer className="site-footer mt-5">
      <div className="container py-5">
        <div className="row g-4 g-lg-5">
          <div className="col-lg-5">
            <Logo light />
            <p className="footer-text mt-3" style={{ maxWidth: 380 }}>
              Clean drinking water from verified refill shops near you. Order or schedule a refill, the rider swaps your
              bottle, and you pay with M-Pesa after delivery.
            </p>
            <div className="row g-4 mt-1">
              {LINKS.map((group) => (
                <nav key={group.title} className="col-6 col-sm-4" aria-label={group.title}>
                  <p className="footer-heading">{group.title}</p>
                  <ul className="list-unstyled d-grid gap-2 mb-0">
                    {group.items.map(([to, label]) => <li key={label}><FooterLink to={to}>{label}</FooterLink></li>)}
                  </ul>
                </nav>
              ))}
            </div>
          </div>

          <div className="col-lg-7">
            <div className="row g-4">
              <div className="col-md-5">
                <p className="footer-heading">Customer support</p>
                <ul className="list-unstyled d-grid gap-3 mb-0 footer-contact">
                  <li><i className="bi bi-telephone" aria-hidden="true" /><span><span className="d-block footer-label">Phone</span>{SUPPORT.phone || <span className="footer-placeholder">To be announced</span>}</span></li>
                  <li><i className="bi bi-envelope" aria-hidden="true" /><span><span className="d-block footer-label">Email</span>{SUPPORT.email || <span className="footer-placeholder">To be announced</span>}</span></li>
                  <li><i className="bi bi-clock" aria-hidden="true" /><span><span className="d-block footer-label">Support hours</span>{SUPPORT.hours}</span></li>
                  <li><i className="bi bi-geo-alt" aria-hidden="true" /><span><span className="d-block footer-label">Service area</span>Nairobi, Kenya</span></li>
                </ul>
              </div>
              <div className="col-md-7" ref={mapRef}>
                <p className="footer-heading">Water shops near you</p>
                {mapNear ? (
                  <Suspense fallback={<div className="footer-map footer-map-loading" />}>
                    <ShopMap />
                  </Suspense>
                ) : <div className="footer-map footer-map-loading" />}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <div className="container d-flex flex-column flex-md-row justify-content-between gap-2 py-3">
          <span>© {YEAR} MajiKaribu. All rights reserved.</span>
          <span>Pay on delivery with M-Pesa · Nairobi, Kenya</span>
        </div>
      </div>
    </footer>
  );
}
