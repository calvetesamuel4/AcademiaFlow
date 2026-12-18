import { Link } from 'react-router-dom';
import { BookOpenCheck, CalendarDays, ClipboardCheck, FileText } from 'lucide-react';
import { PageHeader, StatCard } from '../../components/ui.jsx';
import Loading from '../../components/Loading.jsx';
import { useStudentData } from './StudentData.jsx';
import { dayLabel, formatDate, performance } from '../../utils/format.js';

export default function StudentDashboard() {
  const { data, loading, error } = useStudentData();
  if (loading) return <Loading />;
  if (error) return <div className="alert alert-danger">{error}</div>;
  const { profile, grades, attendance, schedule, reportCardCount } = data;
  const avg = grades.length ? grades.reduce((s, g) => s + Number(g.score), 0) / grades.length : null;
  const attended = attendance.filter((a) => a.status !== 'ausente').length;
  const today = ((new Date().getDay() + 6) % 7) + 1;
  const todayClasses = schedule.filter((e) => e.day === today).sort((a, b) => a.block - b.block);

  return (
    <>
      <PageHeader title={`Hola, ${profile.fullName.split(' ')[0]}`} description={`${profile.courseCode || 'Sin curso asignado'} · ${profile.code}`} />
      <div className="stack" style={{ gap: 24 }}>
        <div className="grid grid-4">
          <StatCard icon={BookOpenCheck} label="Promedio general" value={avg !== null ? avg.toFixed(2) : '—'} hint={avg !== null ? performance(avg).label : 'Sin calificaciones'} />
          <StatCard icon={ClipboardCheck} label="Asistencia" value={attendance.length ? `${Math.round((attended / attendance.length) * 100)}%` : '—'} hint={`${attendance.length} registros`} />
          <StatCard icon={CalendarDays} label="Clases por semana" value={schedule.length} />
          <StatCard icon={FileText} label="Boletines publicados" value={reportCardCount} />
        </div>
        <div className="grid grid-2" style={{ alignItems: 'start' }}>
          <div className="card">
            <div className="card-header"><h3>Mi información</h3></div>
            <dl className="kv">
              <dt>Nombre</dt><dd>{profile.fullName}</dd>
              <dt>Identificación</dt><dd>{profile.identification || '—'}</dd>
              <dt>Correo</dt><dd>{profile.email}</dd>
              <dt>Curso</dt><dd>{profile.courseCode || '—'}</dd>
              <dt>Nacimiento</dt><dd>{profile.birthDate ? formatDate(profile.birthDate) : '—'}</dd>
              <dt>Estado</dt><dd>{profile.status}</dd>
            </dl>
          </div>
          <div className="card">
            <div className="card-header"><h3>Hoy · {dayLabel(today)}</h3><Link to="/estudiante/horario" className="btn btn-ghost btn-sm">Ver horario</Link></div>
            {!todayClasses.length && <p className="small muted">No hay clases programadas hoy.</p>}
            <div className="stack-sm">
              {todayClasses.map((e) => {
                const info = data.timeline?.days.find((d) => d.day === e.day)?.blocks[e.block - 1];
                return (
                  <div key={e.id} className="row card card-flat" style={{ padding: 12 }}>
                    <span className="badge badge-dark">{info?.start || `B${e.block}`}</span>
                    <strong className="small">{e.subjectName}</strong>
                    <span className="xs muted">{e.teacherName}</span>
                  </div>
                );
              })}
            </div>
            <Link to="/estudiante/boletines" className="btn btn-primary btn-block" style={{ marginTop: 16 }}><FileText /> Mis boletines</Link>
          </div>
        </div>
      </div>
    </>
  );
}
