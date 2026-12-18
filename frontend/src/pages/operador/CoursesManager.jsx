import { useState } from 'react';
import { Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { Field, PageHeader, Switch } from '../../components/ui.jsx';
import Modal from '../../components/Modal.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import Loading from '../../components/Loading.jsx';
import { useApi } from '../../hooks/useApi.js';
import { api, errorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

const EMPTY = { grade: 6, section: 'A', tutorTeacherId: '', active: true };

export default function CoursesManager() {
  const toast = useToast();
  const courses = useApi('/courses', { initial: [] });
  const teachers = useApi('/teachers', { initial: [] });
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [deleting, setDeleting] = useState(null);

  function openForm(c) {
    setEditing(c || {});
    setForm(c ? { grade: c.grade, section: c.section, tutorTeacherId: c.tutorTeacherId || '', active: c.active } : EMPTY);
  }

  async function save(e) {
    e.preventDefault();
    const body = { ...form, grade: Number(form.grade), tutorTeacherId: form.tutorTeacherId ? Number(form.tutorTeacherId) : null };
    try {
      if (editing.id) await api.put(`/courses/${editing.id}`, body);
      else await api.post('/courses', body);
      toast.success('Curso guardado.');
      setEditing(null);
      courses.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function confirmDelete() {
    try {
      await api.del(`/courses/${deleting.id}`);
      toast.success('Curso eliminado.');
      setDeleting(null);
      courses.reload();
    } catch (err) {
      toast.error(errorMessage(err));
      setDeleting(null);
    }
  }

  const grades = [...new Set(courses.data.map((c) => c.grade))];

  return (
    <>
      <PageHeader title="Cursos" description="Grados 6° a 11° con secciones A, B, C y D." actions={<button className="btn btn-primary" onClick={() => openForm(null)}><Plus /> Nuevo curso</button>} />
      {courses.loading ? <Loading /> : (
        <div className="stack">
          {grades.map((g) => (
            <div key={g} className="card">
              <div className="card-header"><h3>Grado {g}°</h3></div>
              <div className="grid grid-4">
                {courses.data.filter((c) => c.grade === g).map((c) => (
                  <div key={c.id} className="card card-flat stack-sm">
                    <div className="row-between">
                      <strong style={{ fontSize: 22, fontFamily: 'var(--font-display)' }}>{c.code}</strong>
                      <span className={`badge ${c.active ? 'badge-green' : ''}`}>{c.active ? 'Activo' : 'Inactivo'}</span>
                    </div>
                    <div className="xs muted">{c.studentCount} estudiante(s) · {c.scheduleBlocks} bloques de horario</div>
                    <div className="xs">Director: {c.tutorName || <span className="muted">sin asignar</span>}</div>
                    <div className="row" style={{ justifyContent: 'flex-end' }}>
                      <button className="icon-btn" onClick={() => openForm(c)} aria-label={`Editar ${c.code}`}><Pencil /></button>
                      <button className="icon-btn danger" onClick={() => setDeleting(c)} aria-label={`Eliminar ${c.code}`}><Trash2 /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={Boolean(editing)} title={editing?.id ? `Editar curso ${editing.code}` : 'Nuevo curso'} onClose={() => setEditing(null)} size="sm"
        footer={<><button className="btn btn-secondary" onClick={() => setEditing(null)}>Cancelar</button><button className="btn btn-primary" form="course-form"><Save /> Guardar</button></>}>
        <form id="course-form" className="form-grid" onSubmit={save}>
          <Field label="Grado"><input className="input" type="number" min={1} max={11} required value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} /></Field>
          <Field label="Sección"><input className="input" required maxLength={2} value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value.toUpperCase() })} /></Field>
          <Field label="Director de grupo" className="span-2">
            <select className="select" value={form.tutorTeacherId} onChange={(e) => setForm({ ...form, tutorTeacherId: e.target.value })}>
              <option value="">Sin asignar</option>
              {teachers.data.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
            </select>
          </Field>
          <div className="span-2"><Switch checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label="Curso activo" /></div>
        </form>
      </Modal>
      <ConfirmDialog open={Boolean(deleting)} danger title="Eliminar curso" confirmLabel="Eliminar" onCancel={() => setDeleting(null)} onConfirm={confirmDelete}
        message={`Se eliminará ${deleting?.code} y su horario. Solo es posible si no tiene estudiantes.`} />
    </>
  );
}
