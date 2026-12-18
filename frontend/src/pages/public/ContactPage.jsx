import { useState } from 'react';
import { CheckCircle2, Clock, Mail, MapPin, Send } from 'lucide-react';
import PageHero from './PageHero.jsx';
import { Field } from '../../components/ui.jsx';
import { api, errorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

export default function ContactPage() {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/contact', form);
      setSent(true);
      setForm({ name: '', email: '', message: '' });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHero eyebrow="Escríbenos" title="Contacto">Preguntas, sugerencias o solicitudes: el equipo institucional responderá a tu mensaje.</PageHero>
      <section className="section">
        <div className="container grid split-2-1" style={{ gap: 24 }}>
          <div className="card">
            <h3 style={{ marginBottom: 16 }}>Enviar un mensaje</h3>
            {sent && <div className="alert alert-success" style={{ marginBottom: 16 }}><CheckCircle2 /><div><strong>Mensaje enviado</strong>Quedó registrado y será revisado por la coordinación.</div></div>}
            <form className="stack" onSubmit={submit}>
              <div className="form-grid">
                <Field label="Nombre completo"><input className="input" required maxLength={160} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ej. María García" /></Field>
                <Field label="Correo electrónico"><input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="tu-correo@ejemplo.com" /></Field>
                <Field label="Mensaje" className="span-2"><textarea className="textarea" rows={6} required maxLength={3000} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Escribe aquí tu pregunta, sugerencia o solicitud..." /></Field>
              </div>
              <div className="form-actions"><button className="btn btn-primary" disabled={busy}><Send /> {busy ? 'Enviando...' : 'Enviar mensaje'}</button></div>
            </form>
          </div>
          <div className="card stack">
            <h3>Información de contacto</h3>
            <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><MapPin size={20} /><div><strong>Dirección</strong><div className="small muted">Av. del Aprendizaje 240, Ciudad Aurora — Colombia</div></div></div>
            <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><Clock size={20} /><div><strong>Horario de atención</strong><div className="small muted">8:00 a.m. a 12:30 p.m.</div></div></div>
            <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><Mail size={20} /><div><strong>Redes sociales</strong><div className="small"><a href="https://www.facebook.com/distrital.nuevohorizonte.54/" target="_blank" rel="noopener noreferrer">Facebook</a> · <a href="https://www.youtube.com/channel/UCbirRs-V_nAX-8SuP3mVPVg?view_as=subscriber" target="_blank" rel="noopener noreferrer">YouTube</a></div></div></div>
          </div>
        </div>
      </section>
    </>
  );
}
