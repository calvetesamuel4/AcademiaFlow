import { useState } from 'react';
import { BookUser, GraduationCap, LogIn, ShieldCheck } from 'lucide-react';
import { Field } from '../../components/ui.jsx';
import { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

const ROLES = [
  { id: 'estudiante', label: 'Estudiante', icon: GraduationCap },
  { id: 'profesor', label: 'Profesor', icon: BookUser },
  { id: 'operador', label: 'Operador', icon: ShieldCheck },
];

function lastRole() {
  try {
    return localStorage.getItem('academiaflow_last_role') || 'estudiante';
  } catch {
    return 'estudiante';
  }
}

/** Formulario de ingreso: correo + contraseña + tipo de usuario, validado contra MySQL. */
export default function LoginForm({ onSuccess, fixedRole }) {
  const { login } = useAuth();
  const [role, setRole] = useState(fixedRole || lastRole());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(email.trim(), password, role);
      onSuccess(user);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      {!fixedRole && (
        <div className="field">
          <span className="field-label">Tipo de usuario</span>
          <div className="role-picker" role="radiogroup" aria-label="Tipo de usuario">
            {ROLES.map((r) => (
              <button type="button" key={r.id} role="radio" aria-checked={role === r.id} className={`role-option ${role === r.id ? 'active' : ''}`} onClick={() => setRole(r.id)}>
                <r.icon /> {r.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <Field label="Correo electrónico">
        <input className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nombre@nuevohorizonte.edu" />
      </Field>
      <Field label="Contraseña">
        <input className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Escribe tu contraseña" />
      </Field>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <button className="btn btn-primary btn-block" disabled={busy}><LogIn /> {busy ? 'Verificando...' : 'Ingresar'}</button>
    </form>
  );
}
