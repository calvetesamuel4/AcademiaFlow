import { CalendarDays } from 'lucide-react';
import { EmptyState, PageHeader } from '../../components/ui.jsx';
import ScheduleGrid from '../../components/ScheduleGrid.jsx';
import Loading from '../../components/Loading.jsx';
import { useApi } from '../../hooks/useApi.js';

export default function TeacherSchedule() {
  const teacher = useApi('/me/teacher');
  // Se usa la jornada del curso con más bloques para dibujar la semana completa.
  const reference = teacher.data?.courses.slice().sort((a, b) => b.grade - a.grade)[0];
  const timeline = useApi(reference ? `/schedules/timeline/${reference.id}` : null);
  const entries = (teacher.data?.schedule || []).map((e) => ({ ...e, subjectName: `${e.courseCode} · ${e.subjectName}`, teacherName: null }));

  return (
    <>
      <PageHeader title="Mi horario" description="Clases asignadas en todos sus cursos." />
      {(teacher.loading || timeline.loading) && <Loading />}
      {teacher.data && !entries.length && <div className="card"><EmptyState icon={CalendarDays} title="Aún no tiene clases asignadas" /></div>}
      {timeline.data && entries.length > 0 && <ScheduleGrid timeline={timeline.data} entries={entries} />}
      {timeline.data && entries.length > 0 && <p className="xs muted" style={{ marginTop: 10 }}>Las horas mostradas corresponden a la jornada de {reference.code}; si un curso tiene otra jornada, sus horas pueden variar.</p>}
    </>
  );
}
