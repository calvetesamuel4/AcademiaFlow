import { useState } from 'react';
import { Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { EmptyState, Field, PageHeader, Switch } from '../../components/ui.jsx';
import Modal from '../../components/Modal.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import Loading from '../../components/Loading.jsx';
import SearchBar from '../../components/SearchBar.jsx';
import FilterBar from '../../components/FilterBar.jsx';
import { useApi, useDebounce } from '../../hooks/useApi.js';
import { api, errorMessage, qs } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

const EMPTY = { fullName: '', email: '', password: '', phone: '', specialty: '', isTutor: false, subjectIds: [], active: true };

export default function TeachersManager() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const teachers = useApi(`/teachers${qs({ search: debounced })}`, { initial: [] });
  const subjects = useApi('/subjects', { initial: [] });
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  function openForm(t) {
    setEditing(t || {});
    setForm(t ? { fullName: t.fullName, email: t.email, password: '', phone: t.phone || '', specialty: t.specialty || '', isTutor: t.isTutor, subjectIds: t.subjectIds, active: t.active } : EMPTY);
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      if (editing.id) await api.put(`/teachers/${editing.id}`, form);
      else await api.post('/teachers', form);
      toast.success(editing.id ? 'Profesor actualizado.' : 'Profesor creado.');
      setEditing(null);
      teachers.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    try {
      await api.del(`/teachers/${deleting.id}`);
      toast.success('Profesor eliminado.');
      setDeleting(null);
      teachers.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const toggleSubject = (id) => setForm((f) => ({ ...f, subjectIds: f.subjectIds.includes(id) ? f.subjectIds.filter((x) => x !== id) : [...f.subjectIds, id] }));

  return (
    <>
      <PageHeader title="Profesores" description="Docentes, asignaturas que dictan y dirección de grupo." actions={<button className="btn btn-primary" onClick={() => openForm(null)}><Plus /> Nuevo profesor</button>} />
      <FilterBar><SearchBar value={search} onChange={setSearch} placeholder="Buscar profesor" /></FilterBar>
      {teachers.loading ? <Loading /> : !teachers.data.length ? <EmptyState title="No hay profesores" /> : (
        <div className="table-wrap">
          <table className="table table-responsive">
            <thead><tr><th>Profesor</th><th>Código</th><th>Asignaturas</th><th>Director de grupo</th><th>Estado</th><th className="actions">Acciones</th></tr></thead>
            <tbody>
              {teachers.data.map((t) => (
                <tr key={t.id}>
                  <td data-label="Profesor"><div className="cell-title">{t.fullName}</div><div className="cell-sub">{t.email}</div></td>
                  <td data-label="Código">{t.code}</td>
                  <td data-label="Asignaturas"><div className="chip-group">{t.subjects.map((s) => <span key={s.id} className="badge badge-blue">{s.name}</span>)}</div></td>
                  <td data-label="Director de grupo">{t.isTutor ? <span className="badge badge-yellow">Sí{t.tutorOf ? ` · ${t.tutorOf}` : ''}</span> : 'No'}</td>
                  <td data-label="Estado"><span className={`badge ${t.active ? 'badge-green' : ''}`}>{t.active ? 'Activo' : 'Inactivo'}</span></td>
                  <td className="actions">
                    <button className="icon-btn" onClick={() => openForm(t)} aria-label={`Editar ${t.fullName}`}><Pencil /></button>
                    <button className="icon-btn danger" onClick={() => setDeleting(t)} aria-label={`Eliminar ${t.fullName}`}><Trash2 /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={Boolean(editing)} title={editing?.id ? `Editar profesor — ${editing.code}` : 'Nuevo profesor'} onClose={() => setEditing(null)}
        footer={<><button className="btn btn-secondary" onClick={() => setEditing(null)}>Cancelar</button><button className="btn btn-primary" form="teacher-form" disabled={busy}><Save /> Guardar</button></>}>
        <form id="teacher-form" className="form-grid" onSubmit={save}>
          <Field label="Nombre completo *" className="span-2"><input className="input" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
          <Field label="Correo *"><input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label={editing?.id ? 'Nueva contraseña' : 'Contraseña *'} hint={editing?.id ? 'Déjela vacía para no cambiarla.' : 'Mínimo 8 caracteres.'}>
            <input className="input" type="password" autoComplete="new-password" minLength={8} required={!editing?.id} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <Field label="Teléfono"><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="Especialidad"><input className="input" value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} /></Field>
          <Field label="Asignaturas que dicta" className="span-2">
            <div className="chip-group">
              {subjects.data.map((s) => <button type="button" key={s.id} className={`chip ${form.subjectIds.includes(s.id) ? 'active' : ''}`} onClick={() => toggleSubject(s.id)}>{s.name}</button>)}
            </div>
          </Field>
          <div className="span-2 row" style={{ gap: 24 }}>
            <Switch checked={form.isTutor} onChange={(v) => setForm({ ...form, isTutor: v })} label="Director de grupo" />
            <Switch checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label="Cuenta activa" />
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={Boolean(deleting)} danger title="Eliminar profesor" confirmLabel="Eliminar" onCancel={() => setDeleting(null)} onConfirm={confirmDelete}
        message={`Se eliminará a ${deleting?.fullName}. Sus bloques de horario quedarán sin profesor y aparecerán como advertencia al validar.`} />
    </>
  );
}
