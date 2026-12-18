import { NavLink } from 'react-router-dom';
import { publicNav } from '../data/navigation.js';

/** Navegación principal pública. `mobile` la muestra como panel desplegable. */
export default function Navbar({ mobile = false, open = false, onNavigate }) {
  return (
    <nav className={mobile ? `mobile-nav ${open ? 'open' : ''}` : 'main-nav'} aria-label="Navegación principal">
      {publicNav.map((item) => (
        item.href ? (
          <a key={item.href} href={item.href} target="_blank" rel="noopener noreferrer" onClick={onNavigate}>
            {item.label}
          </a>
        ) : (
          <NavLink key={item.to} to={item.to} end={item.end} onClick={onNavigate}>
            {item.label}
          </NavLink>
        )
      ))}
    </nav>
  );
}
