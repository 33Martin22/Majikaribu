// Guards a group of routes.
//   <ProtectedRoute allowedRoles={['customer']} />
// - Not logged in  -> /login (remembering where the user wanted to go)
// - Wrong role     -> /unauthorized
// Reminder: this only improves the user experience. Real protection is the
// Django API refusing requests from the wrong role (Phase 2).
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import FullPageLoader from '../components/common/FullPageLoader';

export default function ProtectedRoute({ allowedRoles }) {
  const { user, initializing } = useAuth();
  const location = useLocation();

  if (initializing) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to="/unauthorized" replace />;
  return <Outlet />;
}
