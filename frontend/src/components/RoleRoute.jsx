import { Navigate, Outlet } from 'react-router-dom';
import { ROLE_HOME, useAuth } from '../context/AuthContext.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';

/**
 * Restringe una sección del frontend a un rol. Es solo una comodidad de
 * navegación: el backend vuelve a validar el rol en cada endpoint.
 */
export default function RoleRoute({ role, children }) {
  const { user } = useAuth();
  return (
    <ProtectedRoute>
      {user && user.role !== role ? <Navigate to={ROLE_HOME[user.role]} replace /> : children || <Outlet />}
    </ProtectedRoute>
  );
}
