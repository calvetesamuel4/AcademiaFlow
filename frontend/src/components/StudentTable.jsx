import { Link } from 'react-router-dom';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import { EmptyState } from './ui.jsx';

const STATUS_BADGE = { activo: 'badge-green', inactivo: 'badge', retirado: 'badge-red', graduado: 'badge-blue' };

/**
 * Tabla de estudiantes reutilizada por operador y profesor.
 * `detailBase` define la ruta de detalle (/operador/estudiantes o /profesor/estudiantes).
 */
export default function StudentTable({ students, detailBase, onEdit, onDelete }) {
  if (!students.length) return <EmptyState title="No hay estudiantes">Ajuste la búsqueda o registre un estudiante.</EmptyState>;
  return (
    <div className="table-wrap">
      <table className="table table-responsive">
        <thead>
          <tr>
            <th>Estudiante</th>
            <th>Código</th>
            <th>Identificación</th>
            <th>Curso</th>
            <th>Estado</th>
            <th className="actions">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.id}>
              <td data-label="Estudiante">
                <div className="cell-title">{s.fullName}</div>
                <div className="cell-sub">{s.email}</div>
              </td>
              <td data-label="Código">{s.code}</td>
              <td data-label="Identificación">{s.identification || <span className="muted">Sin registrar</span>}</td>
              <td data-label="Curso">{s.courseCode || '—'}</td>
              <td data-label="Estado"><span className={`badge ${STATUS_BADGE[s.status] || ''}`}>{s.status}</span></td>
              <td className="actions">
                <Link className="icon-btn" to={`${detailBase}/${s.id}`} aria-label={`Ver ${s.fullName}`} title="Ver información académica"><Eye /></Link>
                {onEdit && <button className="icon-btn" onClick={() => onEdit(s)} aria-label={`Editar ${s.fullName}`} title="Editar"><Pencil /></button>}
                {onDelete && <button className="icon-btn danger" onClick={() => onDelete(s)} aria-label={`Eliminar ${s.fullName}`} title="Eliminar"><Trash2 /></button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
