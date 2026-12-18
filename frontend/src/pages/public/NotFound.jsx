import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <section className="section">
      <div className="container" style={{ textAlign: 'center', maxWidth: 560 }}>
        <Compass size={48} style={{ color: 'var(--color-steel)', margin: '0 auto 16px' }} />
        <h1>Página no encontrada</h1>
        <p className="muted" style={{ margin: '12px 0 24px' }}>La dirección que buscas no existe o fue movida.</p>
        <Link to="/" className="btn btn-primary">Volver al inicio</Link>
      </div>
    </section>
  );
}
