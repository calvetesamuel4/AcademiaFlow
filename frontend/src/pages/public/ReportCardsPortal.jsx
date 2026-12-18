import { Link, Navigate, useNavigate } from 'react-router-dom';
import { FileText, LockKeyhole, ShieldCheck } from 'lucide-react';
import PageHero from './PageHero.jsx';
import LoginForm from './LoginForm.jsx';
import { ROLE_HOME, useAuth } from '../../context/AuthContext.jsx';

/** Acceso a la consulta de boletines: el estudiante inicia sesión con correo y contraseña. */
export default function ReportCardsPortal() {
  const { user } = useAuth();
  const navigate = useNavigate();

  if (user?.role === 'estudiante') return <Navigate to="/estudiante/boletines" replace />;

  return (
    <>
      <PageHero eyebrow="Consulta académica" title="Consulta de boletines">Ingresa con tu correo electrónico y contraseña para ver y descargar tus boletines publicados.</PageHero>
      <section className="section">
        <div className="container grid grid-2" style={{ gap: 24, alignItems: 'start' }}>
          <div className="card">
            {user ? (
              <div className="stack">
                <h3>Ya iniciaste sesión como {user.role}</h3>
                <p className="muted">La consulta de "Mis boletines" es para estudiantes. Desde tu panel puedes gestionar o consultar boletines según tus permisos.</p>
                <Link className="btn btn-primary" to={ROLE_HOME[user.role]}>Ir a mi panel</Link>
              </div>
            ) : (
              <>
                <h3 style={{ marginBottom: 16 }}>Ingreso de estudiantes</h3>
                <LoginForm fixedRole="estudiante" onSuccess={() => navigate('/estudiante/boletines')} />
              </>
            )}
          </div>
          <div className="stack">
            <div className="card card-flat row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <FileText /><div><strong>Boletines por periodo</strong><p className="small muted">Periodo, año, fecha de generación y estado de cada boletín publicado.</p></div>
            </div>
            <div className="card card-flat row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <ShieldCheck /><div><strong>Solo tu información</strong><p className="small muted">El servidor verifica tu sesión: nadie puede consultar el boletín de otro estudiante.</p></div>
            </div>
            <div className="card card-flat row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <LockKeyhole /><div><strong>¿Olvidaste tu contraseña?</strong><p className="small muted">Solicítala en la coordinación académica: el operador puede asignarte una nueva.</p></div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
