import { Award, Compass, Lightbulb, ShieldAlert, Sparkles, Target, TrendingDown, TrendingUp, Users } from 'lucide-react';
import PageHero from './PageHero.jsx';
import InstitutionLink from '../../components/InstitutionLink.jsx';
import { institutionalLinks } from '../../data/institutionalLinks.js';
import campus from '../../assets/brand/gimnasio.jpg';
import facade from '../../assets/brand/aula.jpg';

const VALUES = [
  { icon: Lightbulb, name: 'Innovación', text: 'Usamos la tecnología para mejorar los servicios de la institución.' },
  { icon: ShieldAlert, name: 'Responsabilidad', text: 'Cuidamos la información de la comunidad educativa.' },
  { icon: Users, name: 'Trabajo en equipo', text: 'Construimos la plataforma entre estudiantes, docentes e instructor.' },
  { icon: Award, name: 'Calidad', text: 'Entregamos una herramienta funcional, clara y confiable.' },
];

const DOFA = [
  { title: 'Fortalezas', icon: TrendingUp, badge: 'badge-green', items: ['Equipo con conocimiento de programación.', 'Proyecto enfocado en una necesidad real.', 'Plataforma diseñada específicamente para la institución.', 'Mejora frente al sistema actual.'] },
  { title: 'Oportunidades', icon: Sparkles, badge: 'badge-blue', items: ['Crecimiento de la transformación digital educativa.', 'Mayor acceso a herramientas de desarrollo web.', 'Interés institucional por modernizar procesos.', 'Integración de nuevos servicios tecnológicos.'] },
  { title: 'Debilidades', icon: TrendingDown, badge: 'badge-orange', items: ['Dependencia de la disponibilidad de internet.', 'Recursos limitados para el desarrollo.', 'Tiempo reducido para la implementación.', 'Necesidad de capacitación para algunos usuarios.'] },
  { title: 'Amenazas', icon: ShieldAlert, badge: 'badge-red', items: ['Fallos técnicos o de conectividad.', 'Cambios en los requerimientos institucionales.', 'Riesgos de seguridad informática.', 'Posible resistencia al cambio frente al sistema anterior.'] },
];

const PLAN = [
  { title: 'Análisis y diagnóstico', dates: '08/07/2026 – 10/07/2026' },
  { title: 'Diseño de la plataforma', dates: '19/08/2026 – 21/08/2026' },
  { title: 'Desarrollo', dates: '30/08/2026 – 30/10/2026' },
  { title: 'Pruebas', dates: '31/10/2026 – 09/11/2026' },
  { title: 'Correcciones y mejoras', dates: '09/11/2026 – 16/11/2026' },
];

const IMPACT = [
  ['Académico', 'Facilita el acceso a horarios, calificaciones y boletines para estudiantes y docentes.'],
  ['Social', 'Mejora la comunicación y el acceso a la información dentro de la comunidad educativa.'],
  ['Productivo', 'Fortalece las competencias de programación y desarrollo web del equipo.'],
  ['Ambiental', 'Reduce la necesidad de imprimir avisos, horarios y boletines.'],
];

export default function InstitutionPage() {
  return (
    <>
      <PageHero eyebrow="Sobre nosotros" title="Institución Educativa Distrital Nuevo Horizonte">
        "Unidos de la mano de Dios, camino a la excelencia." Conoce la identidad del proyecto de modernización de nuestra plataforma institucional.
      </PageHero>

      <section className="section">
        <div className="container grid grid-2" style={{ gap: 24 }}>
          <div className="card stack">
            <span className="stat-icon"><Target /></span>
            <h2>Misión</h2>
            <p className="muted">Diseñar e implementar una nueva plataforma web institucional que modernice y optimice los servicios digitales de la Institución Educativa, integrando herramientas de consulta académica, comunicación y participación para toda la comunidad educativa.</p>
          </div>
          <div className="card stack">
            <span className="stat-icon"><Compass /></span>
            <h2>Visión</h2>
            <p className="muted">Ser una plataforma digital innovadora que fortalezca la comunicación, la organización y la participación de la comunidad educativa mediante el uso de tecnologías modernas.</p>
          </div>
        </div>
      </section>

      <section className="section section-white">
        <div className="container">
          <div className="section-head"><div><span className="eyebrow">Lo que nos guía</span><h2>Valores</h2></div></div>
          <div className="grid grid-4">
            {VALUES.map((v) => (
              <div key={v.name} className="card card-flat stack-sm">
                <span className="stat-icon" style={{ background: 'var(--color-sj-accent)' }}><v.icon /></span>
                <h3>{v.name}</h3>
                <p className="small muted">{v.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container grid grid-2" style={{ gap: 32, alignItems: 'center' }}>
          <div className="stack">
            <span className="eyebrow">El proyecto</span>
            <h2>Una plataforma hecha para el Instituto Educativo Nuevo Horizonte</h2>
            <p className="muted">El proyecto reúne en una aplicación web las noticias, eventos, horarios validados automáticamente, gestión académica (notas, asistencia y observaciones) y consulta de boletines en línea, con roles de operador, profesor y estudiante.</p>
            <p className="muted"><strong>Recursos:</strong> React, Vite, Node.js, Express, MySQL, Visual Studio Code, control de versiones y los equipos de la institución.</p>
            <p className="muted"><strong>Desarrolladores principales:</strong> el equipo AcademiaFlow. <strong>Equipo:</strong> equipo de producto de AcademiaFlow. <strong>Instructor:</strong> Coordinación académica.</p>
          </div>
          <div className="grid grid-2">
            <div className="media-tile" style={{ minHeight: 260 }}><img src={facade} alt="Aula de la institución" loading="lazy" /></div>
            <div className="media-tile" style={{ minHeight: 260 }}><img src={campus} alt="Gimnasio de la institución" loading="lazy" /></div>
          </div>
        </div>
      </section>

      <section className="section section-white">
        <div className="container">
          <div className="section-head"><div><span className="eyebrow">Diagnóstico</span><h2>Análisis DOFA</h2></div></div>
          <div className="dofa">
            {DOFA.map((d) => (
              <div key={d.title} className="card card-flat">
                <h3><span className={`badge ${d.badge}`}><d.icon /></span> {d.title}</h3>
                <ul>{d.items.map((i) => <li key={i}>{i}</li>)}</ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container grid grid-2" style={{ gap: 32, alignItems: 'start' }}>
          <div>
            <div className="section-head"><div><span className="eyebrow">Cronograma</span><h2>Plan de trabajo</h2></div></div>
            <div className="timeline">
              {PLAN.map((p) => (
                <div key={p.title} className="timeline-item">
                  <div className="t-date">{p.dates}</div>
                  <strong>{p.title}</strong>
                </div>
              ))}
            </div>
            <p className="small muted">Responsable: equipo de aprendices.</p>
          </div>
          <div>
            <div className="section-head"><div><span className="eyebrow">Resultados</span><h2>Impacto esperado</h2></div></div>
            <div className="grid grid-2">
              {IMPACT.map(([t, text]) => (
                <div key={t} className="card card-dark">
                  <h3 style={{ color: 'var(--color-sj-accent)', fontSize: 17 }}>{t}</h3>
                  <p className="small" style={{ color: 'var(--color-glyph-silver)', marginTop: 6 }}>{text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section section-white">
        <div className="container">
          <div className="section-head"><div><span className="eyebrow">Servicios</span><h2>Enlaces institucionales</h2></div></div>
          <div className="auto-grid">
            {institutionalLinks.map((l) => <InstitutionLink key={l.id} {...l} />)}
          </div>
        </div>
      </section>
    </>
  );
}
