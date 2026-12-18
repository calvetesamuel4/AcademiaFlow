import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronRight, Link2 } from 'lucide-react';

/**
 * Enlace institucional reutilizable.
 * @param {object}  props
 * @param {Function} props.icon        componente de icono (lucide-react)
 * @param {string}  props.title
 * @param {string}  props.description
 * @param {string}  props.url          ruta interna o URL externa
 * @param {'internal'|'external'} props.type  tipo de enlace
 * @param {string}  props.target       destino para externos (por defecto _blank)
 * @param {'activo'|'inactivo'} props.status  un enlace inactivo se muestra deshabilitado
 */
export default function InstitutionLink({ icon: Icon = Link2, title, description, url, type = 'external', target = '_blank', status = 'activo' }) {
  const disabled = status !== 'activo';
  const body = (
    <>
      <span className="il-icon"><Icon /></span>
      <span>
        <strong>{title} {type === 'external' ? <ArrowUpRight aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}</strong>
        {description && <p>{description}</p>}
        {disabled && <span className="badge" style={{ marginTop: 6 }}>No disponible</span>}
      </span>
    </>
  );
  const className = `card card-link inst-link ${disabled ? 'disabled' : ''}`;

  if (type === 'internal') {
    return <Link to={url} className={className} aria-disabled={disabled}>{body}</Link>;
  }
  return (
    <a href={url} target={target} rel={target === '_blank' ? 'noopener noreferrer' : undefined} className={className} aria-disabled={disabled}>
      {body}
    </a>
  );
}
