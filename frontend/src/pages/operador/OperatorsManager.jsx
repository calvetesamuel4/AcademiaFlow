import { useState } from 'react';
import { Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { Field, PageHeader, Switch } from '../../components/ui.jsx';
import Modal from '../../components/Modal.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import Loading from '../../components/Loading.jsx';
import { useApi } from '../../hooks/useApi.js';
import { api, errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDateTime } from '../../utils/format.js';

const EMPTY = { fullName: '', email: '', password: '', position: '', phone: '', active: true };

export default function OperatorsManager() {
  const toast = useToast();
  const { user } = useAuth();
  const operators = useApi('/operators', { initial: [] });
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  function openForm(o) {
    setEditing(o || {});
    setForm(o ? { fullName: o.fullName, email: o.email, password: '', position: o.position || '', phone: o.phone || '', active: o.active } : EMPTY);
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      if (editing.id) await api.put(`/operators/${editing.id}`, form);
      else await api.post('/operators', form);
      toast.success(editing.id ? 'Operador actualizado.' : 'Operador creado.');
      setEditing(null);
      operators.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    try {
      await api.del(`/operators/${deleting.id}`);
      toast.success('Operador eliminado.');
      setDeleting(null);
      operators.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader title="Operadores" description="Usuarios con acceso administrativo completo." actions={<button className="btn btn-primary" onClick={() => openForm(null)}><Plus /> Nuevo operador</button>} />
      {operators.loading ? <Loading /> : (
        <div className="table-wrap">
          <table className="table table-responsive">
            <thead><tr><th>Operador</th><th>Código</th><th>Cargo</th><th>Último ingreso</th><th>Estado</th><th className="actions">Acciones</th></tr></thead>
            <tbody>
              {operators.data.map((o) => (
                <tr key={o.id}>
                  <td data-label="Operador"><div className="cell-title">{o.fullName}{o.userId === user.id && <span className="badge" style={{ marginLeft: 6 }}>Usted</span>}</div><div className="cell-sub">{o.email}</div></td>
                  <td data-label="Código">{o.code}</td>
                  <td data-label="Cargo">{o.position || '—'}</td>
                  <td data-label="Último ingreso">{formatDateTime(o.lastLoginAt)}</td>
                  <td data-label="Estado"><span className={`badge ${o.active ? 'badge-green' : ''}`}>{o.active ? 'Activo' : 'Inactivo'}</span></td>
                  <td className="actions">
                    <button className="icon-btn" onClick={() => openForm(o)} aria-label={`Editar ${o.fullName}`}><Pencil /></button>
                    {o.userId !== user.id && <button className="icon-btn danger" onClick={() => setDeleting(o)} aria-label={`Eliminar ${o.fullName}`}><Trash2 /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={Boolean(editing)} title={editing?.id ? 'Editar operador' : 'Nuevo operador'} onClose={() => setEditing(null)}
        footer={<><button className="btn btn-secondary" onClick={() => setEditing(null)}>Cancelar</button><button className="btn btn-primary" form="operator-form" disabled={busy}><Save /> Guardar</button></>}>
        <form id="operator-form" className="form-grid" onSubmit={save}>
          <Field label="Nombre completo *" className="span-2"><input className="input" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
          <Field label="Correo *"><input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label={editing?.id ? 'Nueva contraseña' : 'Contraseña *'} hint={editing?.id ? 'Déjela vacía para no cambiarla.' : 'Mínimo 8 caracteres.'}>
            <input className="input" type="password" autoComplete="new-password" minLength={8} required={!editing?.id} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <Field label="Cargo"><input className="input" value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} /></Field>
          <Field label="Teléfono"><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <div className="span-2"><Switch checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label="Cuenta activa" disabled={editing?.userId === user.id} /></div>
        </form>
      </Modal>
      <ConfirmDialog open={Boolean(deleting)} danger title="Eliminar operador" confirmLabel="Eliminar" onCancel={() => setDeleting(null)} onConfirm={confirmDelete}
        message={`Se eliminará la cuenta de ${deleting?.fullName}.`} />
    </>
  );
}
