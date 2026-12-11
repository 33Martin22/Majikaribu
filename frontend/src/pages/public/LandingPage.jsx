import { Link } from 'react-router-dom';
import HeroVideo from '../../components/landing/HeroVideo';
import StepExplorer from '../../components/common/StepExplorer';
import '../../styles/landing.css';

// "How it works": the five stages from finding a shop to paying with M-Pesa.
const STEPS = [
  {
    icon: 'geo-alt', short: 'Find a shop', sub: 'Verified shops near you',
    title: 'Find a nearby water shop',
    text: 'Choose your estate and see the licensed refill shops that deliver there, with their prices, opening hours and delivery fee.',
    points: ['Only shops whose licences we have checked', 'Filter by size, and see who is open now', 'Delivery fee worked out from the distance'],
  },
  {
    icon: 'droplet-half', short: 'Refill or new bottle', sub: '5, 10, 18.9 or 20 L',
    title: 'Choose a refill or a new bottle',
    text: 'Pick the size and how many. A refill pays for the water only because the rider swaps your empty bottle. No empty? Choose a new bottle with water.',
    points: ['Water and bottle prices shown separately', 'Mix refills and new bottles in one order', 'Make it a weekly or monthly schedule'],
  },
  {
    icon: 'bag-check', short: 'Place your order', sub: 'Address, time, review',
    title: 'Place your order',
    text: 'Add your delivery address and choose as soon as possible or a time slot. Review everything on one screen, then confirm.',
    points: ['Save home and office addresses', 'Notes for the rider, like “call at the gate”', 'The shop accepts and prepares your water'],
  },
  {
    icon: 'bicycle', short: 'Receive delivery', sub: 'Track the rider',
    title: 'Receive your delivery',
    text: 'Follow your order from Accepted to Out for delivery. The rider brings full bottles to your door and collects your empties.',
    points: ['Live order status on your phone', 'Bottle swap at the door', 'Call the shop or rider if needed'],
  },
  {
    icon: 'phone-vibrate', short: 'Pay with M-Pesa', sub: 'Only after delivery',
    title: 'Pay through M-Pesa after delivery',
    text: 'When the rider taps Delivered, an M-Pesa prompt appears on your phone. Enter your PIN and the order is marked Paid with your M-Pesa receipt.',
    points: ['No paying upfront once you are a regular customer', 'Prompt failed? Retry, or pay to the shop’s till', 'Receipt saved in your payment history'],
  },
];

const FEATURES = [
  { icon: 'patch-check', title: 'Verified shops only', text: 'Every shop shows its licences to our team before it appears in search.' },
  { icon: 'cash-coin', title: 'Pay only after delivery', text: 'No paying upfront. M-Pesa confirms your payment, not a screenshot.' },
  { icon: 'calendar2-week', title: 'Never run out', text: 'Schedule “two 20 L every Monday” for home or office and forget about it.' },
  { icon: 'geo-alt', title: 'Track every drop', text: 'Follow your order from Accepted to Out for delivery to Paid.' },
];

function HeroCard() {
  // A still preview of an order in the app, built from Bootstrap pieces.
  return (
    <div className="position-relative mx-auto" style={{ maxWidth: 360 }}>
      <div className="card text-start p-3 shadow-lg">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <span className="fw-bold">Order MK-2412-0042</span>
          <span className="badge text-bg-primary">Out for delivery</span>
        </div>
        <div className="d-flex align-items-center gap-3 mb-3">
          <span className="icon-bubble"><i className="bi bi-droplet-fill" /></span>
          <div className="flex-grow-1">
            <div className="fw-semibold">2 × 20 L refill</div>
            <small className="text-secondary">Kahawa Pure Water · 0.8 km</small>
          </div>
          <span className="fw-bold">Ksh 450</span>
        </div>
        <div className="progress mb-2" style={{ height: 6 }} role="presentation">
          <div className="progress-bar bg-info" style={{ width: '75%' }} />
        </div>
        <small className="text-secondary"><i className="bi bi-bicycle me-1" />Brian is 4 minutes away</small>
      </div>
      <div className="card p-3 shadow-lg position-absolute bg-green-soft border-success-subtle d-none d-sm-block" style={{ right: -30, bottom: -78, width: 230 }}>
        <div className="d-flex align-items-center gap-2">
          <i className="bi bi-patch-check-fill text-success fs-4" />
          <div className="lh-sm">
            <div className="fw-bold text-success">Paid via M-Pesa</div>
            <small className="text-secondary">After delivery · QKT7Y2M4PL</small>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <>
      <section className="hero hero-video bg-brand-gradient pt-5 pb-5">
        <HeroVideo />
        <div className="container pt-lg-4 pb-5 position-relative" style={{ zIndex: 1 }}>
          <div className="row align-items-center g-4 g-lg-5 pb-5">
            <div className="col-lg-6">
              <span className="hero-badge d-inline-block mb-3"><i className="bi bi-droplet-half me-1" /> Water refills in Nairobi estates</span>
              <h1 className="display-4 fw-display mb-3">Clean water at your door. Pay when it arrives.</h1>
              <p className="lead text-white-50 mb-4" style={{ maxWidth: 520 }}>
                Order 5 to 20 litre refills from verified shops nearby. The rider swaps your bottle and you pay with M-Pesa only after delivery.
              </p>
              <div className="d-flex flex-wrap gap-2">
                <Link to="/shops" className="btn btn-aqua btn-lg"><i className="bi bi-search me-2" />Find water near me</Link>
                <Link to="/register" className="btn btn-outline-light btn-lg">Create free account</Link>
              </div>
              <div className="d-flex flex-wrap gap-4 mt-4 small text-white-50">
                <span><i className="bi bi-shield-check me-1" />Licensed shops</span>
                <span><i className="bi bi-phone me-1" />M-Pesa on delivery</span>
                <span><i className="bi bi-arrow-repeat me-1" />Bottle swap</span>
              </div>
            </div>
            <div className="col-lg-6 text-dark"><HeroCard /></div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="section">
        <div className="container">
          <div className="text-center mb-5">
            <p className="small-caps mb-2">How it works</p>
            <h2 className="mb-2">From your phone to your door in five steps</h2>
            <p className="text-secondary mb-0">Tap a step to see what happens.</p>
          </div>
          <StepExplorer steps={STEPS} label="How MajiKaribu works" idPrefix="how" />
        </div>
      </section>

      <section className="section bg-white border-top border-bottom">
        <div className="container">
          <div className="row g-4 g-lg-5 align-items-center">
            <div className="col-lg-5">
              <p className="small-caps mb-2">Why MajiKaribu</p>
              <h2 className="mb-3">Water you can trust, payment you control</h2>
              <p className="text-secondary">
                The refill shop down the road is cheap and close, but ordering still means phone calls, cash and carrying a 20 kg bottle. MajiKaribu puts that shop online, checks its licences, and lets you pay only when the water is in your hands.
              </p>
              <Link to="/shops" className="btn btn-primary mt-2">Browse shops</Link>
            </div>
            <div className="col-lg-7">
              <div className="row g-3">
                {FEATURES.map((f) => (
                  <div className="col-sm-6" key={f.title}>
                    <div className="d-flex gap-3 p-3 rounded-4 bg-aqua-soft h-100">
                      <i className={`bi bi-${f.icon} fs-3 text-primary`} />
                      <div>
                        <h3 className="h6 fw-bold mb-1">{f.title}</h3>
                        <p className="small text-secondary mb-0">{f.text}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="for-shops" className="section">
        <div className="container">
          <div className="card overflow-hidden border-0">
            <div className="row g-0">
              <div className="col-lg-7 p-4 p-lg-5">
                <p className="small-caps mb-2">For refill shops</p>
                <h2 className="mb-3">Turn phone orders into a tidy queue with guaranteed M-Pesa</h2>
                <ul className="list-unstyled d-grid gap-2 mb-4">
                  <li><i className="bi bi-check-circle-fill text-success me-2" />Accept orders and assign your riders in one place</li>
                  <li><i className="bi bi-check-circle-fill text-success me-2" />Know tomorrow’s scheduled orders today and fill bottles in advance</li>
                  <li><i className="bi bi-check-circle-fill text-success me-2" />Payments go straight to your till, with a record for every sale</li>
                  <li><i className="bi bi-check-circle-fill text-success me-2" />A Verified badge that tells customers you are licensed</li>
                </ul>
                <Link to="/register?role=shop_owner" className="btn btn-primary btn-lg">List your shop</Link>
              </div>
              <div className="col-lg-5 bg-brand-gradient text-white p-4 p-lg-5 d-flex flex-column justify-content-center">
                <p className="small-caps text-white-50 mb-3">Your shop at a glance</p>
                <div className="d-grid gap-3">
                  {[['inbox', '24', 'orders received'], ['bicycle', '3', 'riders on the road'], ['phone', 'Ksh 7,950', 'paid by M-Pesa']].map(([icon, value, label]) => (
                    <div className="d-flex align-items-center gap-3" key={label}>
                      <i className={`bi bi-${icon} fs-3 text-aqua`} />
                      <div><div className="fs-4 fw-bold lh-1">{value}</div><small className="text-white-50">{label}</small></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
