import { useState } from 'react';
import { Plus, Save } from 'lucide-react';
import { Field, PageHeader } from '../../components/ui.jsx';
import Modal from '../../components/Modal.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import Loading from '../../components/Loading.jsx';
import SearchBar from '../../components/SearchBar.jsx';
import FilterBar from '../../components/FilterBar.jsx';
import StudentTable from '../../components/StudentTable.jsx';
import { useApi, useDebounce } from '../../hooks/useApi.js';
import { api, errorMessage, qs } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

const EMPTY = { fullName: '', email: '', password: '', identification: '', courseId: '', birthDate: '', phone: '', address: '', status: 'activo' };

export default function StudentsManager() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [courseId, setCourseId] = useState('');
  const debounced = useDebounce(search);
  const students = useApi(`/students${qs({ search: debounced, courseId })}`, { initial: [] });
  const courses = useApi('/courses', { initial: [] });
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  function openForm(student) {
    setEditing(student || {});
    setForm(student ? {
      fullName: student.fullName, email: student.email, password: '', identification: student.identification || '',
      courseId: student.courseId || '', birthDate: student.birthDate || '', phone: student.phone || '', address: student.address || '', status: student.status,
    } : EMPTY);
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const body = { ...form, courseId: form.courseId ? Number(form.courseId) : null };
    try {
      if (editing.id) {
        await api.put(`/students/${editing.id}`, body);
        toast.success('Estudiante actualizado.');
      } else {
        await api.post('/students', body);
        toast.success('Estudiante creado.');
      }
      setEditing(null);
      students.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    try {
      await api.del(`/students/${deleting.id}`);
      toast.success('Estudiante eliminado.');
      setDeleting(null);
      students.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <PageHeader title="Estudiantes" description="Registro, edición y consulta de estudiantes." actions={<button className="btn btn-primary" onClick={() => openForm(null)}><Plus /> Nuevo estudiante</button>} />
      <FilterBar>
        <SearchBar value={search} onChange={setSearch} placeholder="Buscar por nombre, correo, código o identificación" />
        <select className="select" style={{ width: 180 }} value={courseId} onChange={(e) => setCourseId(e.target.value)} aria-label="Filtrar por curso">
          <option value="">Todos los cursos</option>
          {courses.data.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
        </select>
      </FilterBar>
      {students.loading ? <Loading /> : <StudentTable students={students.data} detailBase="/operador/estudiantes" onEdit={openForm} onDelete={setDeleting} />}

      <Modal
        open={Boolean(editing)}
        title={editing?.id ? `Editar estudiante — ${editing.code}` : 'Nuevo estudiante'}
        onClose={() => setEditing(null)}
        footer={<><button className="btn btn-secondary" onClick={() => setEditing(null)}>Cancelar</button><button className="btn btn-primary" form="student-form" disabled={busy}><Save /> Guardar</button></>}
      >
        <form id="student-form" className="form-grid" onSubmit={save}>
          <Field label="Nombre completo *" className="span-2"><input className="input" required value={form.fullName} onChange={set('fullName')} /></Field>
          <Field label="Correo *"><input className="input" type="email" required value={form.email} onChange={set('email')} /></Field>
          <Field label={editing?.id ? 'Nueva contraseña' : 'Contraseña *'} hint={editing?.id ? 'Déjela vacía para no cambiarla.' : 'Mínimo 8 caracteres.'}>
            <input className="input" type="password" autoComplete="new-password" minLength={8} required={!editing?.id} value={form.password} onChange={set('password')} />
          </Field>
          <Field label="Identificación"><input className="input" value={form.identification} onChange={set('identification')} /></Field>
          <Field label="Curso">
            <select className="select" value={form.courseId} onChange={set('courseId')}>
              <option value="">Sin curso</option>
              {courses.data.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
            </select>
          </Field>
          <Field label="Fecha de nacimiento"><input className="input" type="date" value={form.birthDate} onChange={set('birthDate')} /></Field>
          <Field label="Teléfono"><input className="input" value={form.phone} onChange={set('phone')} /></Field>
          <Field label="Dirección" className="span-2"><input className="input" value={form.address} onChange={set('address')} /></Field>
          <Field label="Estado">
            <select className="select" value={form.status} onChange={set('status')}>
              <option value="activo">Activo</option><option value="inactivo">Inactivo</option><option value="retirado">Retirado</option><option value="graduado">Graduado</option>
            </select>
          </Field>
        </form>
      </Modal>

      <ConfirmDialog open={Boolean(deleting)} danger title="Eliminar estudiante" confirmLabel="Eliminar" onCancel={() => setDeleting(null)} onConfirm={confirmDelete}
        message={`Se eliminará a ${deleting?.fullName} junto con sus calificaciones, asistencia, observaciones y boletines. Esta acción no se puede deshacer.`} />
    </>
  );
}
