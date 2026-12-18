import { Trash2 } from 'lucide-react';
import { EmptyState } from './ui.jsx';
import { ATTENDANCE_BADGE, ATTENDANCE_LABELS, formatDate } from '../utils/format.js';

/** Historial de asistencia con resumen. `onChangeStatus` permite modificar un registro. */
export default function AttendanceTable({ records, onChangeStatus, onDelete, showStudent = false }) {
  if (!records.length) return <EmptyState title="Sin registros de asistencia" />;
  const counts = records.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] || 0) + 1 }), {});
  const attended = (counts.presente || 0) + (counts.tarde || 0) + (counts.excusa || 0);
  return (
    <div className="stack">
      <div className="chip-group">
        <span className="badge badge-dark">Asistencia {Math.round((attended / records.length) * 100)}%</span>
        {Object.entries(ATTENDANCE_LABELS).map(([k, label]) => (
          <span key={k} className={`badge ${ATTENDANCE_BADGE[k]}`}>{label}: {counts[k] || 0}</span>
        ))}
      </div>
      <div className="table-wrap">
        <table className="table table-responsive">
          <thead>
            <tr>
              {showStudent && <th>Estudiante</th>}
              <th>Fecha</th>
              <th>Asignatura</th>
              <th>Estado</th>
              <th>Nota</th>
              {(onChangeStatus || onDelete) && <th className="actions">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.id}>
                {showStudent && <td data-label="Estudiante">{r.studentName}</td>}
                <td data-label="Fecha">{formatDate(r.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</td>
                <td data-label="Asignatura">{r.subjectName || 'Jornada'}</td>
                <td data-label="Estado">
                  {onChangeStatus ? (
                    <select className="select input-sm" style={{ width: 140 }} value={r.status} onChange={(e) => onChangeStatus(r, e.target.value)} aria-label="Estado de asistencia">
                      {Object.entries(ATTENDANCE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                  ) : (
                    <span className={`badge ${ATTENDANCE_BADGE[r.status]}`}>{ATTENDANCE_LABELS[r.status]}</span>
                  )}
                </td>
                <td data-label="Nota" className="small">{r.notes || '—'}</td>
                {(onChangeStatus || onDelete) && (
                  <td className="actions">
                    {onDelete && <button className="icon-btn danger" onClick={() => onDelete(r)} aria-label="Eliminar registro"><Trash2 /></button>}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
