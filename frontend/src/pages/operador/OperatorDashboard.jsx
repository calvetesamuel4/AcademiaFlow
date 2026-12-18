import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarDays, FileText, GraduationCap, Mail, Megaphone, Newspaper, School, ShieldCheck, UserCog, Users, UsersRound } from 'lucide-react';
import { PageHeader, StatCard } from '../../components/ui.jsx';
import Loading from '../../components/Loading.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate, formatDateTime } from '../../utils/format.js';

export default function OperatorDashboard() {
  const { user } = useAuth();
  const { data, loading, error } = useApi('/dashboard/operator');

  return (
    <>
      <PageHeader title={`Hola, ${user.fullName.split(' ')[0]}`} description="Resumen general de la plataforma institucional." />
      {loading && <Loading />}
      {error && <div className="alert alert-danger">{error}</div>}
      {data && (
        <div className="stack" style={{ gap: 24 }}>
          {data.stats.openConflicts > 0 && (
            <div className="alert alert-warning">
              <AlertTriangle />
              <div><strong>{data.stats.openConflicts} conflicto(s) de horario sin resolver</strong>Revise el registro de conflictos en <Link to="/operador/horarios">Horarios</Link>.</div>
            </div>
          )}
          <div className="grid grid-4">
            <StatCard icon={GraduationCap} label="Estudiantes" value={data.stats.students} />
            <StatCard icon={UsersRound} label="Profesores" value={data.stats.teachers} />
            <StatCard icon={UserCog} label="Operadores" value={data.stats.operators} />
            <StatCard icon={School} label="Cursos activos" value={data.stats.courses} hint={`${data.stats.coursesWithSchedule} con horario`} />
            <StatCard icon={Newspaper} label="Noticias" value={data.stats.news} />
            <StatCard icon={Megaphone} label="Eventos" value={data.stats.events} />
            <StatCard icon={FileText} label="Boletines" value={data.stats.reportCards} />
            <StatCard icon={Users} label="Usuarios" value={data.stats.users} hint={data.stats.unreadMessages ? `${data.stats.unreadMessages} mensaje(s) de contacto sin leer` : undefined} />
          </div>

          <div className="grid grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <div className="card-header"><h3>Actividad reciente</h3><Link to="/operador/registros" className="btn btn-ghost btn-sm">Ver registros</Link></div>
              <div className="stack-sm">
                {data.recentLogs.map((l) => (
                  <div key={l.id} className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                    <span className="badge badge-dark" style={{ flex: 'none' }}>{l.action}</span>
                    <div className="grow">
                      <div className="small">{l.description}</div>
                      <div className="xs muted">{l.userEmail || 'sistema'} · {formatDateTime(l.createdAt)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="stack">
              <div className="card">
                <div className="card-header"><h3>Accesos rápidos</h3></div>
                <div className="grid grid-2">
                  <Link className="btn btn-secondary" to="/operador/horarios"><CalendarDays /> Horarios</Link>
                  <Link className="btn btn-secondary" to="/operador/boletines"><FileText /> Boletines</Link>
                  <Link className="btn btn-secondary" to="/operador/configuracion/reglas"><ShieldCheck /> Reglas</Link>
                  <Link className="btn btn-secondary" to="/operador/configuracion"><Mail /> Mensajes</Link>
                </div>
              </div>
              <div className="card">
                <div className="card-header"><h3>Próximos eventos</h3><Link to="/operador/eventos" className="btn btn-ghost btn-sm">Gestionar</Link></div>
                {data.upcomingEvents.length === 0 && <p className="small muted">No hay eventos próximos.</p>}
                <div className="stack-sm">
                  {data.upcomingEvents.map((e) => (
                    <div key={e.id}><strong className="small">{e.name}</strong><div className="xs muted">{formatDate(e.date)} · {e.timeLabel} · {e.location}</div></div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
