import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import LoginForm from './LoginForm.jsx';
import { ROLE_HOME, useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import facade from '../../assets/brand/aula-login.jpg';

export default function LoginPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />;

  function onSuccess(u) {
    toast.success(`Bienvenido(a), ${u.fullName}.`);
    const from = location.state?.from;
    navigate(from && from.startsWith(ROLE_HOME[u.role]) ? from : ROLE_HOME[u.role], { replace: true });
  }

  return (
    <div className="auth-page">
      <div className="auth-visual">
        <img src={facade} alt="Aula de la institución" />
        <div className="av-body">
          <h2>Plataforma institucional</h2>
          <p>Operadores, profesores y estudiantes ingresan con su correo institucional. Cada rol ve únicamente la información que le corresponde.</p>
        </div>
      </div>
      <div className="auth-form-wrap">
        <div className="auth-card card">
          <h2 style={{ marginBottom: 6 }}>Iniciar sesión</h2>
          <p className="small muted" style={{ marginBottom: 20 }}>Seleccione su tipo de usuario e ingrese sus credenciales.</p>
          <LoginForm onSuccess={onSuccess} />
        </div>
      </div>
    </div>
  );
}
