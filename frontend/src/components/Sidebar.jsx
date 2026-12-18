import { NavLink, useNavigate } from 'react-router-dom';
import { Globe, LogOut } from 'lucide-react';
import Logo from './Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { initials } from '../utils/format.js';

export default function Sidebar({ items, open, onNavigate }) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    toast.success('Sesión cerrada correctamente.');
    navigate('/login');
  }

  return (
    <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Menú del panel">
      <Logo to="/" slogan={false} />
      <nav>
        {items.map((item, i) =>
          item.section ? (
            <div key={`s-${i}`} className="sidebar-section">{item.section}</div>
          ) : (
            <NavLink key={item.to} to={item.to} end={item.end} onClick={onNavigate}>
              <item.icon /> {item.label}
            </NavLink>
          ),
        )}
      </nav>
      <div className="sidebar-foot">
        <div className="sidebar-user">
          <span className="avatar avatar-sm">{initials(user?.fullName)}</span>
          <div style={{ minWidth: 0 }}>
            <div className="su-name">{user?.fullName}</div>
            <div className="su-role">{user?.role}</div>
          </div>
        </div>
        <NavLink to="/" className="side-btn" onClick={onNavigate}><Globe /> Sitio público</NavLink>
        <button type="button" className="side-btn" onClick={handleLogout}><LogOut /> Cerrar sesión</button>
      </div>
    </aside>
  );
}
