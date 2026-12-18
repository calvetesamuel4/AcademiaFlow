import { Pencil, Trash2 } from 'lucide-react';
import { EmptyState } from './ui.jsx';
import { performance } from '../utils/format.js';

/** Calificaciones agrupadas por periodo, con promedio. Acciones opcionales de edición. */
export default function GradeTable({ grades, onEdit, onDelete, showStudent = false }) {
  if (!grades.length) return <EmptyState title="Sin calificaciones registradas" />;
  const groups = new Map();
  for (const g of grades) {
    const key = `${g.year}-${g.period}`;
    if (!groups.has(key)) groups.set(key, { year: g.year, period: g.period, items: [] });
    groups.get(key).items.push(g);
  }
  return (
    <div className="stack">
      {[...groups.values()].map((group) => {
        const avg = group.items.reduce((s, g) => s + Number(g.score), 0) / group.items.length;
        const p = performance(avg);
        return (
          <div key={`${group.year}-${group.period}`} className="stack-sm">
            <div className="row-between">
              <h4>Periodo {group.period} · {group.year}</h4>
              <span className="row small">Promedio <span className={`score ${p.cls}`}>{avg.toFixed(2)}</span> <span className="muted">{p.label}</span></span>
            </div>
            <div className="table-wrap">
              <table className="table table-responsive">
                <thead>
                  <tr>
                    {showStudent && <th>Estudiante</th>}
                    <th>Asignatura</th>
                    <th>Docente</th>
                    <th>Nota</th>
                    <th>Desempeño</th>
                    <th>Observación</th>
                    {(onEdit || onDelete) && <th className="actions">Acciones</th>}
                  </tr>
                </thead>
                <tbody>
                  {group.items.map((g) => {
                    const perf = performance(g.score);
                    return (
                      <tr key={g.id}>
                        {showStudent && <td data-label="Estudiante">{g.studentName}</td>}
                        <td data-label="Asignatura" className="cell-title">{g.subjectName}</td>
                        <td data-label="Docente">{g.teacherName || '—'}</td>
                        <td data-label="Nota"><span className={`score ${perf.cls}`}>{Number(g.score).toFixed(1)}</span></td>
                        <td data-label="Desempeño">{perf.label}</td>
                        <td data-label="Observación" className="small">{g.comments || '—'}</td>
                        {(onEdit || onDelete) && (
                          <td className="actions">
                            {onEdit && <button className="icon-btn" onClick={() => onEdit(g)} aria-label="Editar nota"><Pencil /></button>}
                            {onDelete && <button className="icon-btn danger" onClick={() => onDelete(g)} aria-label="Eliminar nota"><Trash2 /></button>}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}
