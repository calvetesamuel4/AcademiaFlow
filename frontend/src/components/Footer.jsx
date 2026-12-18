import { Link } from 'react-router-dom';
import { LogoMark, SLOGAN } from './Logo.jsx';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="stack-sm">
            <div className="row">
              <LogoMark size={44} />
              <strong style={{ color: 'var(--color-graphite)', fontSize: 15 }}>Institución Educativa Distrital Nuevo Horizonte</strong>
            </div>
            <p>"{SLOGAN}"</p>
            <p>Av. del Aprendizaje 240, Ciudad Aurora — Colombia</p>
            <p>Atención: 8:00 a.m. a 12:30 p.m.</p>
          </div>
          <div>
            <h4>Comunidad</h4>
            <ul>
              <li><Link to="/noticias">Noticias</Link></li>
              <li><Link to="/eventos">Eventos</Link></li>
              <li><Link to="/docentes">Docentes</Link></li>
            </ul>
          </div>
          <div>
            <h4>Académico</h4>
            <ul>
              <li><Link to="/horarios">Horarios</Link></li>
              <li><Link to="/boletines">Consulta de boletines</Link></li>
              <li><Link to="/login">Ingreso a la plataforma</Link></li>
            </ul>
          </div>
          <div>
            <h4>Institución</h4>
            <ul>
              <li><Link to="/institucion">Sobre nosotros</Link></li>
              <li><Link to="/contacto">Contacto</Link></li>
              <li><a href="https://www.facebook.com/distrital.nuevohorizonte.54/" target="_blank" rel="noopener noreferrer">Facebook</a></li>
              <li><a href="https://www.youtube.com/channel/UCbirRs-V_nAX-8SuP3mVPVg?view_as=subscriber" target="_blank" rel="noopener noreferrer">YouTube</a></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Instituto Educativo Nuevo Horizonte. Plataforma desarrollada por el equipo AcademiaFlow.</span>
          <span>Equipo: Equipo de producto AcademiaFlow</span>
        </div>
      </div>
    </footer>
  );
}
