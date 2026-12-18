import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, CalendarDays, Clock, FileText, GraduationCap, MapPin, Megaphone, UsersRound } from 'lucide-react';
import NewsCard from '../../components/NewsCard.jsx';
import EventCard from '../../components/EventCard.jsx';
import TeacherCard from '../../components/TeacherCard.jsx';
import InstitutionLink from '../../components/InstitutionLink.jsx';
import Loading from '../../components/Loading.jsx';
import NewsModal from './NewsModal.jsx';
import { useApi } from '../../hooks/useApi.js';
import { institutionalLinks } from '../../data/institutionalLinks.js';
import campus from '../../assets/brand/campus-principal.jpg';
import courts from '../../assets/brand/canchas.jpg';

const QUICK = [
  { to: '/horarios', icon: CalendarDays, title: 'Horarios', text: 'Consulta el horario de tu curso.' },
  { to: '/boletines', icon: FileText, title: 'Boletines', text: 'Ingresa y descarga tus boletines.' },
  { to: '/institucion', icon: GraduationCap, title: 'Institución', text: 'Conoce nuestro proyecto educativo.' },
  { to: '/docentes', icon: UsersRound, title: 'Docentes', text: 'Conoce a nuestro equipo.' },
];

export default function Home() {
  const news = useApi('/news?limit=3', { initial: [] });
  const events = useApi('/events?upcoming=1', { initial: [] });
  const notices = useApi('/notices', { initial: [] });
  const teachers = useApi('/teachers/public', { initial: [] });
  const [openNews, setOpenNews] = useState(null);

  return (
    <>
      <section className="hero">
        <div className="hero-media"><img src={campus} alt="Sede principal de la institución" /></div>
        <div className="container hero-content">
          <span className="eyebrow" style={{ color: 'var(--color-sj-accent)' }}>Instituto Educativo · Ciudad Aurora</span>
          <h1>Nuevo Horizonte. <span className="accent">Aprender, crear y</span> avanzar.</h1>
          <p className="hero-lead">La plataforma institucional que conecta a estudiantes, docentes y familias: horarios, boletines, noticias y toda la vida escolar en un solo lugar.</p>
          <div className="hero-actions">
            <Link to="/login" className="btn btn-accent">Ingresar a la plataforma <ArrowRight /></Link>
            <Link to="/institucion" className="btn btn-light">Conocer la institución</Link>
          </div>
          <div className="hero-meta">
            <span><MapPin /> Av. del Aprendizaje 240, Ciudad Aurora</span>
            <span><Clock /> Atención 8:00 a.m. – 12:30 p.m.</span>
            <span><GraduationCap /> Grados 6° a 11°</span>
          </div>
        </div>
      </section>

      <div className="container">
        <div className="quick-grid">
          {QUICK.map((q) => {
            const body = (
              <>
                <span className="qc-icon"><q.icon /></span>
                <strong>{q.title}</strong>
                <span>{q.text}</span>
              </>
            );
            return q.href
              ? <a key={q.href} href={q.href} target="_blank" rel="noopener noreferrer" className="quick-card">{body}</a>
              : <Link key={q.to} to={q.to} className="quick-card">{body}</Link>;
          })}
        </div>
      </div>

      {notices.data.length > 0 && (
        <section className="section-tight" style={{ paddingBottom: 0 }}>
          <div className="container stack">
            <h2 className="row" style={{ fontSize: 22 }}><Bell size={22} /> Avisos</h2>
            <div className="grid grid-2">
              {notices.data.map((n) => (
                <div key={n.id} className={`notice notice-${n.level}`}>
                  <Megaphone />
                  <div>
                    <div className="row"><strong>{n.title}</strong>{n.level !== 'info' && <span className={`badge ${n.level === 'urgente' ? 'badge-red' : 'badge-yellow'}`}>{n.level}</span>}</div>
                    <p className="small muted" style={{ marginTop: 4 }}>{n.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Actualidad</span>
              <h2>Noticias institucionales</h2>
            </div>
            <Link to="/noticias" className="btn btn-ghost">Ver todas <ArrowRight /></Link>
          </div>
          {news.loading ? <Loading /> : (
            <div className="grid grid-3">
              {news.data.map((n, i) => <NewsCard key={n.id} news={n} index={i} onOpen={setOpenNews} />)}
            </div>
          )}
        </div>
      </section>

      <section className="section section-white">
        <div className="container grid grid-2" style={{ alignItems: 'start', gap: 32 }}>
          <div>
            <div className="section-head">
              <div>
                <span className="eyebrow">Agenda</span>
                <h2>Próximos eventos</h2>
              </div>
              <Link to="/eventos" className="btn btn-ghost">Calendario <ArrowRight /></Link>
            </div>
            <div className="stack">
              {events.loading && <Loading />}
              {!events.loading && events.data.length === 0 && <p className="muted">No hay eventos próximos programados.</p>}
              {events.data.slice(0, 3).map((e) => <EventCard key={e.id} event={e} />)}
            </div>
          </div>
          <div className="media-tile">
            <img src={courts} alt="Canchas deportivas de la institución" loading="lazy" />
            <div className="mt-body">
              <span className="eyebrow" style={{ color: 'var(--color-sj-accent)' }}>Horarios académicos</span>
              <h3>6° a 11°, cuatro cursos por grado</h3>
              <p style={{ color: 'rgba(255,255,255,.8)', marginTop: 8 }}>Horarios validados automáticamente: sin cruces de docentes ni de cursos.</p>
              <Link to="/horarios" className="btn btn-accent" style={{ marginTop: 16 }}>Consultar horario <ArrowRight /></Link>
            </div>
          </div>
        </div>
      </section>


      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Equipo docente</span>
              <h2>Nuestros docentes</h2>
            </div>
            <Link to="/docentes" className="btn btn-ghost">Ver todos <ArrowRight /></Link>
          </div>
          <div className="grid grid-4">
            {teachers.data.slice(0, 4).map((t) => <TeacherCard key={t.id} teacher={t} />)}
          </div>
        </div>
      </section>

      <section className="section section-white">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Servicios</span>
              <h2>Enlaces institucionales</h2>
            </div>
          </div>
          <div className="auto-grid">
            {institutionalLinks.slice(0, 6).map((l) => <InstitutionLink key={l.id} {...l} />)}
          </div>
        </div>
      </section>

      <NewsModal news={openNews} onClose={() => setOpenNews(null)} />
    </>
  );
}
