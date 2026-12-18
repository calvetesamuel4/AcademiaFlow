import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail, MailOpen, Save, SlidersHorizontal } from 'lucide-react';
import { EmptyState, Field, PageHeader } from '../../components/ui.jsx';
import Loading from '../../components/Loading.jsx';
import { useApi } from '../../hooks/useApi.js';
import { api, errorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDateTime } from '../../utils/format.js';

const FIELDS = [
  ['institution_name', 'Nombre de la institución'],
  ['institution_short', 'Nombre corto'],
  ['slogan', 'Slogan'],
  ['address', 'Dirección'],
  ['office_hours', 'Horario de atención'],
  ['current_period', 'Periodo académico actual'],
  ['current_year', 'Año académico actual'],
  ['facebook_url', 'Facebook'],
  ['youtube_url', 'YouTube'],
];

export default function SettingsPage() {
  const toast = useToast();
  const settings = useApi('/settings', { initial: {} });
  const messages = useApi('/contact', { initial: [] });
  const [form, setForm] = useState({});

  useEffect(() => setForm(settings.data), [settings.data]);

  async function save(e) {
    e.preventDefault();
    try {
      await api.put('/settings', { settings: Object.fromEntries(FIELDS.map(([k]) => [k, String(form[k] ?? '')])) });
      toast.success('Configuración guardada.');
      settings.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function markRead(m) {
    await api.patch(`/contact/${m.id}`, { read: !m.read }).catch(() => {});
    messages.reload();
  }

  return (
    <>
      <PageHeader title="Configuración" description="Datos institucionales y mensajes recibidos." />
      <div className="stack">
        <Link to="/operador/configuracion/reglas" className="card card-link row-between" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <span className="stat-icon" style={{ background: 'var(--color-sj-accent)', margin: 0 }}><SlidersHorizontal /></span>
            <div><h3>Reglas escolares</h3><p className="small muted">Jornada, grados, asignaturas, disponibilidad docente, descansos, excepciones y validaciones de horarios.</p></div>
          </div>
          <ArrowRight />
        </Link>
        <div className="grid grid-2" style={{ alignItems: 'start' }}>
          <form className="card stack" onSubmit={save}>
            <h3>Datos institucionales</h3>
            {settings.loading ? <Loading /> : FIELDS.map(([k, label]) => (
              <Field key={k} label={label}><input className="input" value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></Field>
            ))}
            <div className="form-actions"><button className="btn btn-primary"><Save /> Guardar</button></div>
          </form>
          <div className="card stack">
            <h3>Mensajes de contacto</h3>
            {messages.loading && <Loading />}
            {!messages.loading && !messages.data.length && <EmptyState icon={Mail} title="Sin mensajes" />}
            {messages.data.map((m) => (
              <div key={m.id} className="card card-flat stack-sm" style={{ opacity: m.read ? 0.7 : 1 }}>
                <div className="row-between">
                  <strong>{m.name} <span className="xs muted">· {m.email}</span></strong>
                  <button className="icon-btn" onClick={() => markRead(m)} title={m.read ? 'Marcar como no leído' : 'Marcar como leído'} aria-label="Cambiar estado de lectura">{m.read ? <MailOpen /> : <Mail />}</button>
                </div>
                <p className="small" style={{ whiteSpace: 'pre-line' }}>{m.message}</p>
                <span className="xs muted">{formatDateTime(m.createdAt)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
