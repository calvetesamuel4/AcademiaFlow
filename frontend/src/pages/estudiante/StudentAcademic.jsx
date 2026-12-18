import { PageHeader, EmptyState } from '../../components/ui.jsx';
import GradeTable from '../../components/GradeTable.jsx';
import AttendanceTable from '../../components/AttendanceTable.jsx';
import Loading from '../../components/Loading.jsx';
import { useStudentData } from './StudentData.jsx';
import { OBSERVATION_LABELS, formatDate } from '../../utils/format.js';

/** Vistas de solo lectura: el estudiante no puede modificar su información académica. */
function useData() {
  const ctx = useStudentData();
  if (ctx.loading) return { node: <Loading /> };
  if (ctx.error) return { node: <div className="alert alert-danger">{ctx.error}</div> };
  return { data: ctx.data };
}

export function StudentGrades() {
  const { node, data } = useData();
  return (
    <>
      <PageHeader title="Calificaciones" description="Notas por periodo y asignatura (escala 1.0 – 5.0)." />
      {node || <GradeTable grades={data.grades} />}
    </>
  );
}

export function StudentAttendance() {
  const { node, data } = useData();
  return (
    <>
      <PageHeader title="Asistencia" description="Historial de asistencia registrado por sus docentes." />
      {node || <AttendanceTable records={data.attendance} />}
    </>
  );
}

export function StudentObservations() {
  const { node, data } = useData();
  return (
    <>
      <PageHeader title="Observaciones" description="Seguimiento académico y de convivencia." />
      {node || (!data.observations.length ? <EmptyState title="Sin observaciones" /> : (
        <div className="stack-sm">
          {data.observations.map((o) => (
            <div key={o.id} className="card">
              <div className="row"><span className="badge badge-blue">{OBSERVATION_LABELS[o.type]}</span><span className="xs muted">{formatDate(o.date)} · {o.authorName || '—'}</span></div>
              <p style={{ marginTop: 8 }}>{o.text}</p>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
