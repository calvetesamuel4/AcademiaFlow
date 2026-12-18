import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar.jsx';
import Logo from './Logo.jsx';

export default function DashboardLayout({ items }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="dash">
      <Sidebar items={items} open={open} onNavigate={() => setOpen(false)} />
      <div className={`sidebar-overlay ${open ? 'open' : ''}`} onClick={() => setOpen(false)} aria-hidden="true" />
      <div className="dash-main">
        <div className="dash-topbar">
          <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Abrir menú"><Menu /></button>
          <Logo slogan={false} />
        </div>
        <main className="dash-content fade-up" key={pathname}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
