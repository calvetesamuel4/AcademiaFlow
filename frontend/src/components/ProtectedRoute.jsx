import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Loading from './Loading.jsx';

/** Exige sesión iniciada. La autorización real la hace el backend en cada petición. */
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading label="Verificando sesión..." full />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children || <Outlet />;
}
