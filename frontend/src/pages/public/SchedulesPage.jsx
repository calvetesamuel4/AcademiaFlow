import { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import PageHero from './PageHero.jsx';
import ScheduleGrid from '../../components/ScheduleGrid.jsx';
import Loading from '../../components/Loading.jsx';
import { EmptyState } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';

export default function SchedulesPage() {
  const courses = useApi('/courses', { initial: [] });
  const [courseId, setCourseId] = useState('');
  const active = courses.data.filter((c) => c.active);

  // Selecciona por defecto el primer curso con horario cargado.
  useEffect(() => {
    if (!courseId && active.length) {
      setCourseId(String((active.find((c) => c.scheduleBlocks > 0) || active[0]).id));
    }
  }, [active, courseId]);

  const timeline = useApi(courseId ? `/schedules/timeline/${courseId}` : null);
  const entries = useApi(courseId ? `/schedules?courseId=${courseId}` : null, { initial: [] });
  const grades = [...new Set(active.map((c) => c.grade))];

  return (
    <>
      <PageHero eyebrow="Académico" title="Horarios por curso">Grados 6° a 11°, secciones A, B, C y D. Seleccione un curso para ver su horario semanal.</PageHero>
      <section className="section">
        <div className="container stack">
          <div className="card stack">
            {grades.map((g) => (
              <div key={g} className="row">
                <strong style={{ width: 40 }}>{g}°</strong>
                <div className="chip-group">
                  {active.filter((c) => c.grade === g).map((c) => (
                    <button key={c.id} className={`chip ${String(c.id) === courseId ? 'active' : ''}`} onClick={() => setCourseId(String(c.id))}>
                      {c.code}{c.scheduleBlocks === 0 ? ' ·' : ''}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <p className="xs muted">Los cursos marcados con "·" aún no tienen horario publicado.</p>
          </div>
          {(timeline.loading || entries.loading) && <Loading />}
          {timeline.data && !entries.loading && (entries.data.length ? (
            <ScheduleGrid timeline={timeline.data} entries={entries.data} />
          ) : (
            <div className="card"><EmptyState icon={CalendarDays} title="Este curso aún no tiene horario publicado" /></div>
          ))}
        </div>
      </section>
    </>
  );
}
