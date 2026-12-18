import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, LogIn, Menu, X } from 'lucide-react';
import Logo from './Logo.jsx';
import Navbar from './Navbar.jsx';
import { ROLE_HOME, useAuth } from '../context/AuthContext.jsx';

export default function Header() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  return (
    <header className="site-header">
      <div className="container">
        <Logo />
        <Navbar />
        <div className="header-actions">
          {user ? (
            <Link to={ROLE_HOME[user.role]} className="btn btn-primary btn-sm">
              <LayoutDashboard /> <span>Mi panel</span>
            </Link>
          ) : (
            <Link to="/login" className="btn btn-primary btn-sm">
              <LogIn /> <span>Ingresar</span>
            </Link>
          )}
          <button className="icon-btn menu-toggle" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={open}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      <Navbar mobile open={open} onNavigate={() => setOpen(false)} />
    </header>
  );
}
