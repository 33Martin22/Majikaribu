// Wraps a layout's <Outlet /> so each new page fades in gently.
// Keyed by pathname: a new page mounts fresh and plays the CSS animation once.
// The animation is switched off for users who prefer reduced motion (theme.css).
import { Outlet, useLocation } from 'react-router-dom';

export default function PageTransition() {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className="page-enter">
      <Outlet />
    </div>
  );
}
