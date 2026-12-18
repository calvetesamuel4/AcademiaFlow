import { LogoMark } from './Logo.jsx';
import { OBSERVATION_LABELS, formatDate, formatDateTime, performance } from '../utils/format.js';

/** Representación HTML del boletín a partir de la instantánea guardada en MySQL. */
export default function ReportCard({ content }) {
  if (!content) return null;
  const { institution, student, subjects, attendance, observations } = content;
  const avg = performance(content.average);
  return (
    <article className="card card-flat" style={{ borderTop: '6px solid var(--color-sj-accent)' }}>
      <header className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <LogoMark size={48} />
        <div className="grow">
          <h3>{institution.name}</h3>
          <div className="small muted">"{institution.slogan}"</div>
          <div className="xs muted">{institution.address}</div>
        </div>
      </header>
      <h4 style={{ textAlign: 'center', margin: '20px 0 14px', color: 'var(--color-purchase-blue)' }}>
        BOLETÍN ACADÉMICO — PERIODO {content.period} · {content.year}
      </h4>
      <div className="grid grid-2" style={{ background: 'var(--color-polar-white)', padding: 16, borderRadius: 16 }}>
        <dl className="kv"><dt>Estudiante</dt><dd>{student.fullName}</dd><dt>Identificación</dt><dd>{student.identification || '—'}</dd></dl>
        <dl className="kv"><dt>Curso</dt><dd>{student.courseCode || '—'}</dd><dt>Director(a) de grupo</dt><dd>{student.tutorName || '—'}</dd></dl>
      </div>

      <div className="table-wrap" style={{ marginTop: 16 }}>
        <table className="table">
          <thead><tr><th>Asignatura</th><th>Docente</th><th>Nota</th><th>Desempeño</th><th>Observación</th></tr></thead>
          <tbody>
            {subjects.length === 0 && <tr><td colSpan={5} className="muted">Sin calificaciones registradas para este periodo.</td></tr>}
            {subjects.map((s) => (
              <tr key={s.subjectName}>
                <td className="cell-title">{s.subjectName}</td>
                <td>{s.teacherName || '—'}</td>
                <td><span className={`score ${performance(s.score).cls}`}>{Number(s.score).toFixed(1)}</span></td>
                <td>{s.performance}</td>
                <td className="small">{s.comments || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-3" style={{ marginTop: 16 }}>
        <div className="card card-flat stat-card"><span className="stat-label">Promedio</span><span className="stat-value">{content.average != null ? content.average.toFixed(2) : '—'}</span><span className="xs muted">{avg.label}</span></div>
        <div className="card card-flat stat-card"><span className="stat-label">Asistencia del año</span><span className="stat-value">{attendance.percentage != null ? `${attendance.percentage}%` : '—'}</span><span className="xs muted">{attendance.total} registros</span></div>
        <div className="card card-flat stat-card"><span className="stat-label">Inasistencias / tardanzas</span><span className="stat-value">{attendance.ausente} / {attendance.tarde}</span><span className="xs muted">Excusas: {attendance.excusa}</span></div>
      </div>

      <h4 style={{ marginTop: 20 }}>Observaciones</h4>
      {observations.length === 0 ? <p className="small muted">Sin observaciones registradas.</p> : (
        <ul style={{ paddingLeft: 18, margin: '8px 0 0' }}>
          {observations.map((o, i) => (
            <li key={i} className="small" style={{ marginBottom: 6 }}>
              <span className="muted">{formatDate(o.date)} · {OBSERVATION_LABELS[o.type]}{o.authorName ? ` · ${o.authorName}` : ''}:</span> {o.text}
            </li>
          ))}
        </ul>
      )}
      <p className="xs muted" style={{ marginTop: 20 }}>Generado el {formatDateTime(content.generatedAt)} · Código del estudiante: {student.code} · Escala: Superior 4.6–5.0, Alto 4.0–4.5, Básico 3.0–3.9, Bajo 1.0–2.9</p>
    </article>
  );
}
