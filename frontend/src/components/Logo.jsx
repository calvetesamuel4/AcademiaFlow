import { Link } from 'react-router-dom';
import logo from '../../public/instituto-logo.jpg';

export const SLOGAN = 'Aprender, crear y avanzar.';

/** Logo institucional (escudo sobre el libro abierto). `size` es la altura en píxeles. */
export function LogoMark({ size }) {
  return (
    <img
      className="logo-mark"
      src={logo}
      alt=""
      width={64}
      height={64}
      style={size ? { '--logo-h': `${size}px` } : undefined}
    />
  );
}

export default function Logo({ to = '/', slogan = true }) {
  return (
    <Link to={to} className="brand" aria-label="Instituto Educativo Nuevo Horizonte — inicio">
      <LogoMark />
      <span className="brand-text">
        <span className="brand-name">Instituto Educativo Nuevo Horizonte</span>
        {slogan && <span className="brand-slogan">{SLOGAN}</span>}
      </span>
    </Link>
  );
}
