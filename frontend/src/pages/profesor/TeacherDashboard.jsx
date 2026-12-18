import { Link } from 'react-router-dom';
import { BookOpen, CalendarDays, ClipboardList, School, Users } from 'lucide-react';
import { PageHeader, StatCard } from '../../components/ui.jsx';
import Loading from '../../components/Loading.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { dayLabel } from '../../utils/format.js';

export default function TeacherDashboard() {
  const { user } = useAuth();
  const { data, loading, error } = useApi('/me/teacher');
  const today = ((new Date().getDay() + 6) % 7) + 1;

  return (
    <>
      <PageHeader title={`Hola, ${user.fullName}`} description="Sus cursos, asignaturas y clases de la semana." />
      {loading && <Loading />}
      {error && <div className="alert alert-danger">{error}</div>}
      {data && (
        <div className="stack" style={{ gap: 24 }}>
          <div className="grid grid-4">
            <StatCard icon={School} label="Cursos" value={data.courses.length} />
            <StatCard icon={Users} label="Estudiantes asignados" value={data.studentCount} />
            <StatCard icon={BookOpen} label="Asignaturas" value={data.subjects.length} hint={data.subjects.map((s) => s.name).join(', ')} />
            <StatCard icon={CalendarDays} label="Clases por semana" value={data.schedule.length} />
          </div>
          <div className="grid grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <div className="card-header"><h3>Clases de hoy · {dayLabel(today)}</h3><Link to="/profesor/horario" className="btn btn-ghost btn-sm">Horario completo</Link></div>
              {data.schedule.filter((e) => e.day === today).length === 0 && <p className="small muted">No tiene clases programadas hoy.</p>}
              <div className="stack-sm">
                {data.schedule.filter((e) => e.day === today).sort((a, b) => a.block - b.block).map((e) => (
                  <div key={e.id} className="row card card-flat" style={{ padding: 14 }}>
                    <span className="badge badge-dark">Bloque {e.block}</span>
                    <strong>{e.courseCode}</strong>
                    <span className="muted small">{e.subjectName}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="card">
              <div className="card-header"><h3>Mis cursos</h3><Link to="/profesor/academico" className="btn btn-ghost btn-sm"><ClipboardList /> Notas y asistencia</Link></div>
              <div className="grid grid-2">
                {data.courses.map((c) => (
                  <Link key={c.id} to={`/profesor/estudiantes?curso=${c.id}`} className="card card-flat card-link" style={{ color: 'inherit', textDecoration: 'none' }}>
                    <strong style={{ fontSize: 20, fontFamily: 'var(--font-display)' }}>{c.code}</strong>
                    <div className="xs muted">{c.studentCount} estudiante(s)</div>
                    {c.isTutor && <span className="badge badge-yellow" style={{ marginTop: 6 }}>Director de grupo</span>}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
