// Layout for pages anyone can see: landing, login, register, shop browsing.
import { Link, NavLink } from 'react-router-dom';
import PageTransition from '../components/common/PageTransition';
import Logo from '../components/common/Logo';
import SiteFooter from '../components/footer/SiteFooter';
import { useAuth } from '../context/AuthContext';
import { ROLE_HOME } from '../utils/constants';

export default function PublicLayout() {
  const { user } = useAuth();
  return (
    <div className="d-flex flex-column min-vh-100">
      <nav className="navbar navbar-expand-lg app-navbar sticky-top">
        <div className="container">
          <Link to="/" className="navbar-brand"><Logo /></Link>
          <button className="navbar-toggler border-0" type="button" data-bs-toggle="collapse" data-bs-target="#publicNav" aria-controls="publicNav" aria-expanded="false" aria-label="Toggle navigation">
            <span className="navbar-toggler-icon" />
          </button>
          <div className="collapse navbar-collapse" id="publicNav">
            <ul className="navbar-nav mx-auto gap-lg-1">
              <li className="nav-item"><NavLink className="nav-link" to="/shops">Find water</NavLink></li>
              <li className="nav-item"><a className="nav-link" href="/#how-it-works">How it works</a></li>
              <li className="nav-item"><a className="nav-link" href="/#for-shops">For shops</a></li>
              <li className="nav-item"><NavLink className="nav-link" to="/about">About MajiKaribu</NavLink></li>
            </ul>
            <div className="d-flex gap-2 py-2 py-lg-0">
              {user ? (
                <Link to={ROLE_HOME[user.role]} className="btn btn-primary">
                  <i className="bi bi-speedometer2 me-1" /> My dashboard
                </Link>
              ) : (
                <>
                  <Link to="/login" className="btn btn-outline-primary">Log in</Link>
                  <Link to="/register" className="btn btn-primary">Sign up</Link>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-grow-1">
        <PageTransition />
      </main>

      <SiteFooter />
    </div>
  );
}
