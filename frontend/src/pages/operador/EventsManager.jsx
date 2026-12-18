import { useState } from 'react';
import { Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { EmptyState, Field, PageHeader } from '../../components/ui.jsx';
import Modal from '../../components/Modal.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import Loading from '../../components/Loading.jsx';
import { useApi } from '../../hooks/useApi.js';
import { api, errorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate, todayISO } from '../../utils/format.js';

const EMPTY = { name: '', date: todayISO(), timeLabel: '', location: '', description: '' };

export default function EventsManager() {
  const toast = useToast();
  const events = useApi('/events', { initial: [] });
  const [form, setForm] = useState(null);
  const [deleting, setDeleting] = useState(null);

  async function save(e) {
    e.preventDefault();
    try {
      if (form.id) await api.put(`/events/${form.id}`, form);
      else await api.post('/events', form);
      toast.success('Evento guardado.');
      setForm(null);
      events.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function confirmDelete() {
    try {
      await api.del(`/events/${deleting.id}`);
      toast.success('Evento eliminado.');
      setDeleting(null);
      events.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader title="Eventos" description="Agenda institucional publicada en el sitio." actions={<button className="btn btn-primary" onClick={() => setForm(EMPTY)}><Plus /> Nuevo evento</button>} />
      {events.loading ? <Loading /> : !events.data.length ? <EmptyState title="Sin eventos" /> : (
        <div className="table-wrap">
          <table className="table table-responsive">
            <thead><tr><th>Evento</th><th>Fecha</th><th>Hora</th><th>Lugar</th><th className="actions" /></tr></thead>
            <tbody>
              {events.data.map((ev) => (
                <tr key={ev.id}>
                  <td data-label="Evento"><div className="cell-title">{ev.name}</div><div className="cell-sub">{ev.description}</div></td>
                  <td data-label="Fecha" className="nowrap">{formatDate(ev.date)}</td>
                  <td data-label="Hora">{ev.timeLabel || '—'}</td>
                  <td data-label="Lugar">{ev.location || '—'}</td>
                  <td className="actions">
                    <button className="icon-btn" onClick={() => setForm({ ...ev, timeLabel: ev.timeLabel || '', location: ev.location || '', description: ev.description || '' })} aria-label="Editar"><Pencil /></button>
                    <button className="icon-btn danger" onClick={() => setDeleting(ev)} aria-label="Eliminar"><Trash2 /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={Boolean(form)} title={form?.id ? 'Editar evento' : 'Nuevo evento'} onClose={() => setForm(null)}
        footer={<><button className="btn btn-secondary" onClick={() => setForm(null)}>Cancelar</button><button className="btn btn-primary" form="event-form"><Save /> Guardar</button></>}>
        {form && (
          <form id="event-form" className="form-grid" onSubmit={save}>
            <Field label="Nombre" className="span-2"><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Fecha"><input className="input" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Hora"><input className="input" placeholder="8:00 a.m." value={form.timeLabel} onChange={(e) => setForm({ ...form, timeLabel: e.target.value })} /></Field>
            <Field label="Lugar" className="span-2"><input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></Field>
            <Field label="Descripción" className="span-2"><textarea className="textarea" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          </form>
        )}
      </Modal>
      <ConfirmDialog open={Boolean(deleting)} danger title="Eliminar evento" confirmLabel="Eliminar" onCancel={() => setDeleting(null)} onConfirm={confirmDelete} message={`Se eliminará "${deleting?.name}".`} />
    </>
  );
}
