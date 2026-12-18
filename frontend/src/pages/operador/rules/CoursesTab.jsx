import { useState } from 'react';
import { Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { EmptyState, Field } from '../../../components/ui.jsx';
import Modal from '../../../components/Modal.jsx';
import { api, errorMessage } from '../../../services/api.js';
import { useToast } from '../../../context/ToastContext.jsx';

const EMPTY_RULE = { courseId: '', blocksPerDay: '', minDailyHours: '', maxDailyHours: '', startTime: '', notes: '' };
const EMPTY_ASSIGN = { courseId: '', subjectId: '', teacherId: '', weeklyHours: '' };

export default function CoursesTab({ rules, reload, courses, subjects, teachers }) {
  const toast = useToast();
  const [ruleForm, setRuleForm] = useState(null);
  const [assignForm, setAssignForm] = useState(null);

  async function saveRule(e) {
    e.preventDefault();
    try {
      await api.put(`/rules/courses/${ruleForm.courseId}`, {
        blocksPerDay: ruleForm.blocksPerDay === '' ? null : Number(ruleForm.blocksPerDay),
        minDailyHours: ruleForm.minDailyHours === '' ? null : Number(ruleForm.minDailyHours),
        maxDailyHours: ruleForm.maxDailyHours === '' ? null : Number(ruleForm.maxDailyHours),
        startTime: ruleForm.startTime || null,
        notes: ruleForm.notes,
      });
      toast.success('Regla del curso guardada.');
      setRuleForm(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function removeRule(courseId) {
    try {
      await api.del(`/rules/courses/${courseId}`);
      toast.success('El curso vuelve a heredar las reglas del grado.');
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function saveAssign(e) {
    e.preventDefault();
    try {
      await api.post('/rules/assignments', {
        courseId: Number(assignForm.courseId),
        subjectId: Number(assignForm.subjectId),
        teacherId: assignForm.teacherId ? Number(assignForm.teacherId) : null,
        weeklyHours: assignForm.weeklyHours === '' ? null : Number(assignForm.weeklyHours),
      });
      toast.success('Asignación guardada.');
      setAssignForm(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function removeAssign(id) {
    try {
      await api.del(`/rules/assignments/${id}`);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const val = (v) => (v === null || v === undefined ? '' : v);

  return (
    <div className="stack">
      <div className="card">
        <div className="card-header">
          <div><h3>Reglas específicas por curso</h3><div className="card-sub">Excepciones a la regla del grado. Los campos vacíos se heredan.</div></div>
          <button className="btn btn-primary btn-sm" onClick={() => setRuleForm(EMPTY_RULE)}><Plus /> Nueva regla de curso</button>
        </div>
        {!rules.courseRules.length ? <EmptyState title="Ningún curso tiene reglas propias">Todos heredan las reglas de su grado.</EmptyState> : (
          <div className="table-wrap">
            <table className="table table-responsive">
              <thead><tr><th>Curso</th><th>Bloques diarios</th><th>Mín./máx. diario</th><th>Inicio</th><th>Notas</th><th className="actions" /></tr></thead>
              <tbody>
                {rules.courseRules.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Curso" className="cell-title">{r.courseCode}</td>
                    <td data-label="Bloques diarios">{r.blocksPerDay ?? <span className="muted">grado</span>}</td>
                    <td data-label="Mín./máx. diario">{r.minDailyHours ?? '—'} / {r.maxDailyHours ?? '—'}</td>
                    <td data-label="Inicio">{r.startTime || <span className="muted">heredado</span>}</td>
                    <td data-label="Notas" className="small">{r.notes || '—'}</td>
                    <td className="actions">
                      <button className="icon-btn" onClick={() => setRuleForm({ courseId: r.courseId, blocksPerDay: val(r.blocksPerDay), minDailyHours: val(r.minDailyHours), maxDailyHours: val(r.maxDailyHours), startTime: r.startTime || '', notes: r.notes || '' })} aria-label="Editar"><Pencil /></button>
                      <button className="icon-btn danger" onClick={() => removeRule(r.courseId)} aria-label="Eliminar"><Trash2 /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <div><h3>Asignaturas y docentes por curso</h3><div className="card-sub">Ej. 10-A: Física con Jorge Mendoza. Sobrescribe el docente y las horas del grado.</div></div>
          <button className="btn btn-primary btn-sm" onClick={() => setAssignForm(EMPTY_ASSIGN)}><Plus /> Nueva asignación</button>
        </div>
        {!rules.courseAssignments.length ? <EmptyState title="Sin asignaciones específicas">Se usa el docente por defecto de cada asignatura.</EmptyState> : (
          <div className="table-wrap">
            <table className="table table-responsive">
              <thead><tr><th>Curso</th><th>Asignatura</th><th>Docente</th><th>Horas semanales</th><th className="actions" /></tr></thead>
              <tbody>
                {rules.courseAssignments.map((a) => (
                  <tr key={a.id}>
                    <td data-label="Curso" className="cell-title">{a.courseCode}</td>
                    <td data-label="Asignatura">{a.subjectName}</td>
                    <td data-label="Docente">{a.teacherName || '—'}</td>
                    <td data-label="Horas semanales">{a.weeklyHours ?? <span className="muted">del grado</span>}</td>
                    <td className="actions">
                      <button className="icon-btn" onClick={() => setAssignForm({ courseId: a.courseId, subjectId: a.subjectId, teacherId: a.teacherId || '', weeklyHours: val(a.weeklyHours) })} aria-label="Editar"><Pencil /></button>
                      <button className="icon-btn danger" onClick={() => removeAssign(a.id)} aria-label="Eliminar"><Trash2 /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={Boolean(ruleForm)} title="Regla específica del curso" size="sm" onClose={() => setRuleForm(null)}
        footer={<><button className="btn btn-secondary" onClick={() => setRuleForm(null)}>Cancelar</button><button className="btn btn-primary" form="course-rule-form"><Save /> Guardar</button></>}>
        {ruleForm && (
          <form id="course-rule-form" className="form-grid" onSubmit={saveRule}>
            <Field label="Curso" className="span-2">
              <select className="select" required value={ruleForm.courseId} onChange={(e) => setRuleForm({ ...ruleForm, courseId: e.target.value })}>
                <option value="">Seleccione...</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
              </select>
            </Field>
            <Field label="Bloques diarios"><input className="input" type="number" min={1} max={15} value={ruleForm.blocksPerDay} onChange={(e) => setRuleForm({ ...ruleForm, blocksPerDay: e.target.value })} /></Field>
            <Field label="Hora de inicio"><input className="input" type="time" value={ruleForm.startTime} onChange={(e) => setRuleForm({ ...ruleForm, startTime: e.target.value })} /></Field>
            <Field label="Mín. horas diarias"><input className="input" type="number" min={0} max={15} value={ruleForm.minDailyHours} onChange={(e) => setRuleForm({ ...ruleForm, minDailyHours: e.target.value })} /></Field>
            <Field label="Máx. horas diarias"><input className="input" type="number" min={1} max={15} value={ruleForm.maxDailyHours} onChange={(e) => setRuleForm({ ...ruleForm, maxDailyHours: e.target.value })} /></Field>
            <Field label="Notas" className="span-2"><textarea className="textarea" rows={2} value={ruleForm.notes} onChange={(e) => setRuleForm({ ...ruleForm, notes: e.target.value })} /></Field>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(assignForm)} title="Asignatura y docente del curso" size="sm" onClose={() => setAssignForm(null)}
        footer={<><button className="btn btn-secondary" onClick={() => setAssignForm(null)}>Cancelar</button><button className="btn btn-primary" form="assign-form"><Save /> Guardar</button></>}>
        {assignForm && (
          <form id="assign-form" className="form-grid" onSubmit={saveAssign}>
            <Field label="Curso"><select className="select" required value={assignForm.courseId} onChange={(e) => setAssignForm({ ...assignForm, courseId: e.target.value })}><option value="">Seleccione...</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select></Field>
            <Field label="Asignatura"><select className="select" required value={assignForm.subjectId} onChange={(e) => setAssignForm({ ...assignForm, subjectId: e.target.value })}><option value="">Seleccione...</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <Field label="Docente" className="span-2"><select className="select" value={assignForm.teacherId} onChange={(e) => setAssignForm({ ...assignForm, teacherId: e.target.value })}><option value="">Docente por defecto</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}</select></Field>
            <Field label="Horas semanales" hint="Vacío = horas del grado"><input className="input" type="number" min={0} max={40} value={assignForm.weeklyHours} onChange={(e) => setAssignForm({ ...assignForm, weeklyHours: e.target.value })} /></Field>
          </form>
        )}
      </Modal>
    </div>
  );
}
