// About MajiKaribu: who we are, why the platform exists, vision, mission,
// values and the impact we work towards. Static content, so no API call.
import { Link } from 'react-router-dom';
import StepExplorer from '../../components/common/StepExplorer';
import '../../styles/about.css';

const STORY = [
  {
    icon: 'hourglass-split', short: 'An everyday chore', sub: 'Every home, every week',
    title: 'An everyday chore',
    text: 'Drinking water is something every home and office needs, every week. Yet getting it often means carrying heavy bottles to the shop, or waiting in for a delivery that may or may not come.',
    points: ['Heavy 20 L bottles carried by hand', 'Deliveries that are hard to plan around'],
  },
  {
    icon: 'question-circle', short: 'Who to trust?', sub: 'Licensed or not?',
    title: 'Hard to know who to trust',
    text: 'There are many refill shops around, but it is hard to tell which ones are licensed, what they charge and whether they deliver to your estate.',
    points: ['Licences are not visible to customers', 'Prices and delivery areas vary from shop to shop'],
  },
  {
    icon: 'telephone-forward', short: 'Time lost', sub: 'Calls and texts',
    title: 'Time lost arranging it',
    text: 'Each refill is a new round of calls and texts: confirming the price, the address and the time, then sorting out payment. Shops juggle the same calls from many customers.',
    points: ['Repeating the same details on every order', 'Shops tracking orders on paper or in chats'],
  },
  {
    icon: 'lightbulb', short: 'The idea', sub: 'One simple platform',
    title: 'The idea behind MajiKaribu',
    text: 'Bring customers, verified water shops and delivery riders together in one place, so that an essential everyday service becomes simpler, more convenient and more reliable.',
    points: ['Order in a few taps, or schedule regular refills', 'Track the rider and pay with M-Pesa after delivery', 'Shops manage orders, riders and payments in one place'],
  },
];

const VALUES = [
  { icon: 'hand-index-thumb', title: 'Convenience', text: 'Making water ordering simple and accessible.' },
  { icon: 'patch-check', title: 'Trust', text: 'Connecting customers with verified water suppliers.' },
  { icon: 'arrow-repeat', title: 'Reliability', text: 'Improving the consistency of ordering and delivery services.' },
  { icon: 'cpu', title: 'Innovation', text: 'Using technology to improve everyday essential services.' },
  { icon: 'people', title: 'Customer First', text: 'Designing services around customer needs.' },
];

const IMPACT = [
  { icon: 'droplet-half', title: 'Better access to drinking water', text: 'Clean water from licensed shops, delivered to the door, including regular refills on a schedule.' },
  { icon: 'shop', title: 'Supporting local refill businesses', text: 'Neighbourhood shops reach more customers and manage orders, riders and payments in one place.' },
  { icon: 'bicycle', title: 'Opportunities for delivery riders', text: 'Riders get a clear list of deliveries, directions and payment confirmation at every door.' },
  { icon: 'signpost-split', title: 'Efficient urban water distribution', text: 'Orders go to the nearest verified shop, with fair, distance-based delivery fees.' },
];

function SectionTitle({ eyebrow, title, children }) {
  return (
    <div className="text-center mx-auto mb-5" style={{ maxWidth: 680 }}>
      <p className="small-caps text-eyebrow mb-2">{eyebrow}</p>
      <h2 className="fw-display mb-3">{title}</h2>
      {children && <p className="text-secondary mb-0">{children}</p>}
    </div>
  );
}

export default function AboutPage() {
  return (
    <>
      {/* Intro banner */}
      <section className="about-hero text-white">
        <div className="container position-relative py-5">
          <div className="row py-lg-4">
            <div className="col-lg-8">
              <p className="small-caps text-white-50 mb-2">About MajiKaribu</p>
              <h1 className="display-5 fw-display mb-3">Making clean drinking water easy to get, for every home and office.</h1>
              <p className="lead text-white-50 mb-0">
                <span lang="sw">Maji</span> means water and <span lang="sw">Karibu</span> means both “welcome” and “near”.
                Our name is our promise: clean water, close to you.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Jump-to navigation for the page's sections */}
      <nav className="about-jump" aria-label="On this page">
        <div className="container d-flex gap-2 overflow-auto py-2">
          {[['who-we-are', 'Who we are', 'people'], ['our-story', 'Our story', 'book'], ['vision-mission', 'Vision & mission', 'eye'], ['our-values', 'Values', 'heart'], ['our-impact', 'Impact', 'globe2']].map(([id, text, icon]) => (
            <a key={id} href={`#${id}`} className="filter-chip text-decoration-none text-nowrap"><i className={`bi bi-${icon} me-1`} aria-hidden="true" />{text}</a>
          ))}
        </div>
      </nav>

      {/* A. Who we are */}
      <section className="section" aria-labelledby="who-we-are">
        <div className="container">
          <div className="row align-items-center g-4 g-lg-5">
            <div className="col-lg-6">
              <p className="small-caps text-eyebrow mb-2">Who we are</p>
              <h2 id="who-we-are" className="fw-display mb-3">One platform for water shops, customers and riders</h2>
              <p className="text-secondary">
                MajiKaribu is a technology-driven platform that connects households and offices with verified drinking water
                suppliers near them. Instead of calling around, customers see the licensed shops that deliver to their estate,
                compare prices, and order or schedule refills in a few taps.
              </p>
              <p className="text-secondary mb-0">
                We bring water shops, customers and delivery services together in one convenient digital platform, so that
                getting an essential like drinking water feels as simple as it should be.
              </p>
            </div>
            <div className="col-lg-6">
              <div className="about-connect" aria-hidden="true">
                <div className="about-node"><span className="icon-bubble"><i className="bi bi-house-door" /></span><span>Homes &amp; offices</span></div>
                <div className="about-node about-node-center"><span className="about-logo-drop"><i className="bi bi-droplet-fill" /></span><span className="fw-bold">MajiKaribu</span></div>
                <div className="about-node"><span className="icon-bubble"><i className="bi bi-shop" /></span><span>Verified shops</span></div>
                <div className="about-node about-node-bottom"><span className="icon-bubble"><i className="bi bi-bicycle" /></span><span>Delivery riders</span></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* B. Story */}
      <section className="section bg-white border-top border-bottom" aria-labelledby="our-story">
        <div className="container">
          <SectionTitle eyebrow="Our story and inspiration" title="Why MajiKaribu exists">
            MajiKaribu was inspired by a simple wish: to make an essential everyday service simpler, more convenient and more reliable.
          </SectionTitle>
          <h2 id="our-story" className="visually-hidden">Our story</h2>
          <StepExplorer steps={STORY} label="Our story" idPrefix="story" />
        </div>
      </section>

      {/* C + D. Vision and mission */}
      <section className="section" aria-label="Vision and mission" id="vision-mission">
        <div className="container">
          <div className="row g-4">
            <div className="col-lg-6">
              <figure className="about-statement about-vision h-100 mb-0">
                <span className="about-statement-icon"><i className="bi bi-eye" /></span>
                <p className="small-caps mb-2">Our vision</p>
                <blockquote className="mb-0">
                  “To become a trusted digital platform transforming how households and businesses access drinking water through
                  convenient, reliable and technology-driven delivery services.”
                </blockquote>
              </figure>
            </div>
            <div className="col-lg-6">
              <figure className="about-statement about-mission h-100 mb-0">
                <span className="about-statement-icon"><i className="bi bi-compass" /></span>
                <p className="small-caps mb-2">Our mission</p>
                <blockquote className="mb-0">
                  “To connect customers with verified local water suppliers through an accessible digital platform that simplifies
                  ordering, delivery scheduling and secure pay-on-delivery transactions.”
                </blockquote>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* E. Values */}
      <section className="section bg-white border-top border-bottom" aria-labelledby="our-values">
        <div className="container">
          <SectionTitle eyebrow="Our core values" title="What guides every decision we make" />
          <h2 id="our-values" className="visually-hidden">Our core values</h2>
          <div className="row g-3 justify-content-center">
            {VALUES.map((v) => (
              <div key={v.title} className="col-sm-6 col-lg">
                <div className="about-value card h-100 p-4 text-center">
                  <span className="about-value-icon mx-auto mb-3"><i className={`bi bi-${v.icon}`} /></span>
                  <h3 className="h6 fw-bold mb-2">{v.title}</h3>
                  <p className="small text-secondary mb-0">{v.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* F. Impact */}
      <section className="section" aria-labelledby="our-impact">
        <div className="container">
          <SectionTitle eyebrow="Our impact" title="Better water distribution, stronger local businesses">
            The difference we are building towards in the communities we serve.
          </SectionTitle>
          <h2 id="our-impact" className="visually-hidden">Our impact</h2>
          <div className="row g-4 align-items-stretch">
            <div className="col-lg-8">
              <div className="row g-3">
                {IMPACT.map((item) => (
                  <div key={item.title} className="col-sm-6">
                    <div className="card h-100 p-3 card-hover d-flex flex-row gap-3">
                      <span className="icon-bubble"><i className={`bi bi-${item.icon}`} /></span>
                      <div>
                        <h3 className="h6 fw-bold mb-1">{item.title}</h3>
                        <p className="small text-secondary mb-0">{item.text}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="col-lg-4">
              <div className="about-sdg h-100">
                <div className="d-flex align-items-center gap-3 mb-3">
                  <span className="about-sdg-badge" aria-hidden="true"><span>6</span></span>
                  <div className="lh-sm">
                    <p className="small-caps text-white-50 mb-1">Sustainable Development Goal</p>
                    <h3 className="h5 fw-bold mb-0">Clean water and sanitation</h3>
                  </div>
                </div>
                <p className="mb-3 text-white-50">
                  SDG 6 aims to ensure access to safe, affordable drinking water for all. MajiKaribu supports this goal by making it
                  easier to get water from licensed, verified suppliers, and by helping local water businesses serve more people.
                </p>
                <a className="link-light small" href="https://sdgs.un.org/goals/goal6" target="_blank" rel="noreferrer">
                  Read about SDG 6 on the UN website<i className="bi bi-box-arrow-up-right ms-1" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className="pb-5">
        <div className="container">
          <div className="card about-cta p-4 p-lg-5 d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
            <div>
              <h2 className="h3 fw-display mb-1">Ready for your next refill?</h2>
              <p className="text-secondary mb-0">Find verified water shops that deliver to your estate, or list your shop on MajiKaribu.</p>
            </div>
            <div className="d-flex flex-wrap flex-shrink-0 gap-2">
              <Link to="/shops" className="btn btn-primary btn-lg"><i className="bi bi-search me-2" />Find water near me</Link>
              <Link to="/register?role=shop_owner" className="btn btn-outline-primary btn-lg">List your shop</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
