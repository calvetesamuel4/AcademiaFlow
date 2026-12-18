import { useState } from 'react';
import { Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { DayPicker, Field, Switch } from '../../../components/ui.jsx';
import Modal from '../../../components/Modal.jsx';
import ConfirmDialog from '../../../components/ConfirmDialog.jsx';
import { api, errorMessage } from '../../../services/api.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { DAYS } from '../../../utils/format.js';

const EMPTY_SUBJECT = { code: '', name: '', area: '', color: '#0071e3', active: true };

export default function SubjectsTab({ rules, reload, subjects, teachers, reloadSubjects }) {
  const toast = useToast();
  const [editing, setEditing] = useState(null);
  const [subjectForm, setSubjectForm] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const school = rules.school;

  function openRule(r) {
    setEditing({
      ...r,
      defaultTeacherId: r.defaultTeacherId || '',
      maxConsecutive: r.maxConsecutive ?? '',
      maxDaily: r.maxDaily ?? '',
      specialRoom: r.specialRoom || '',
      restrictDays: Boolean(r.allowedDays),
      allowedDays: r.allowedDays || school.schoolDays,
    });
  }

  async function saveRule(e) {
    e.preventDefault();
    try {
      await api.put(`/rules/subjects/${editing.subjectId}`, {
        defaultTeacherId: editing.defaultTeacherId ? Number(editing.defaultTeacherId) : null,
        weeklyHours: Number(editing.weeklyHours) || 0,
        maxConsecutive: editing.maxConsecutive === '' ? null : Number(editing.maxConsecutive),
        minConsecutive: Number(editing.minConsecutive) || 1,
        maxDaily: editing.maxDaily === '' ? null : Number(editing.maxDaily),
        allowSameDayRepeat: editing.allowSameDayRepeat,
        requiresConsecutive: editing.requiresConsecutive,
        allowFirstBlock: editing.allowFirstBlock,
        allowLastBlock: editing.allowLastBlock,
        allowedDays: editing.restrictDays ? editing.allowedDays : null,
        requiresSpecialRoom: editing.requiresSpecialRoom,
        specialRoom: editing.specialRoom,
      });
      toast.success(`Reglas de ${editing.subjectName} guardadas.`);
      setEditing(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function saveSubject(e) {
    e.preventDefault();
    try {
      if (subjectForm.id) await api.put(`/subjects/${subjectForm.id}`, subjectForm);
      else await api.post('/subjects', subjectForm);
      toast.success('Asignatura guardada.');
      setSubjectForm(null);
      reloadSubjects();
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function removeSubject() {
    try {
      await api.del(`/subjects/${deleting.id}`);
      toast.success('Asignatura eliminada.');
      setDeleting(null);
      reloadSubjects();
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
      setDeleting(null);
    }
  }

  const dayNames = (days) => (days ? days.map((d) => DAYS.find((x) => x.value === d)?.short).join(', ') : 'Todos');
  const set = (k) => (v) => setEditing({ ...editing, [k]: v });

  return (
    <div className="card">
      <div className="card-header">
        <div><h3>Reglas por asignatura</h3><div className="card-sub">Vacío en máximo consecutivo/diario = valor institucional ({school.defaultMaxConsecutive} / {school.defaultMaxDaily}).</div></div>
        <button className="btn btn-primary btn-sm" onClick={() => setSubjectForm(EMPTY_SUBJECT)}><Plus /> Nueva asignatura</button>
      </div>
      <div className="table-wrap">
        <table className="table table-responsive">
          <thead><tr><th>Asignatura</th><th>Profesor</th><th>Horas</th><th>Consecutivas</th><th>Máx. día</th><th>Ubicación</th><th>Espacio</th><th className="actions" /></tr></thead>
          <tbody>
            {rules.subjectRules.map((r) => {
              const subject = subjects.find((s) => s.id === r.subjectId);
              return (
                <tr key={r.id}>
                  <td data-label="Asignatura"><span className="row" style={{ gap: 8 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: subject?.color || '#999', display: 'inline-block' }} /><strong>{r.subjectName}</strong></span></td>
                  <td data-label="Profesor">{r.teacherName || '—'}</td>
                  <td data-label="Horas">{r.weeklyHours}</td>
                  <td data-label="Consecutivas">{r.minConsecutive}–{r.maxConsecutive ?? school.defaultMaxConsecutive}{r.requiresConsecutive && <span className="badge badge-blue" style={{ marginLeft: 4 }}>doble</span>}</td>
                  <td data-label="Máx. día">{r.maxDaily ?? school.defaultMaxDaily}{!r.allowSameDayRepeat && <div className="cell-sub">sin repetir el día</div>}</td>
                  <td data-label="Ubicación" className="small">{dayNames(r.allowedDays)}{!r.allowFirstBlock && ' · no 1er bloque'}{!r.allowLastBlock && ' · no último'}</td>
                  <td data-label="Espacio" className="small">{r.requiresSpecialRoom ? r.specialRoom : '—'}</td>
                  <td className="actions">
                    <button className="icon-btn" onClick={() => openRule(r)} aria-label={`Editar reglas de ${r.subjectName}`} title="Reglas"><Pencil /></button>
                    {subject && <button className="icon-btn danger" onClick={() => setDeleting(subject)} aria-label={`Eliminar ${r.subjectName}`}><Trash2 /></button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={Boolean(editing)} title={`Reglas de ${editing?.subjectName || ''}`} size="lg" onClose={() => setEditing(null)}
        footer={<><button className="btn btn-secondary" onClick={() => setEditing(null)}>Cancelar</button><button className="btn btn-primary" form="subject-rule-form"><Save /> Guardar</button></>}>
        {editing && (
          <form id="subject-rule-form" className="stack" onSubmit={saveRule}>
            <div className="form-grid">
              <Field label="Profesor por defecto"><select className="select" value={editing.defaultTeacherId} onChange={(e) => set('defaultTeacherId')(e.target.value)}><option value="">Sin definir</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}</select></Field>
              <Field label="Horas semanales (general)" hint="Las horas por grado tienen prioridad."><input className="input" type="number" min={0} max={40} value={editing.weeklyHours} onChange={(e) => set('weeklyHours')(e.target.value)} /></Field>
              <Field label="Máximo de horas consecutivas" hint={`Vacío = ${school.defaultMaxConsecutive}`}><input className="input" type="number" min={1} max={15} value={editing.maxConsecutive} onChange={(e) => set('maxConsecutive')(e.target.value)} /></Field>
              <Field label="Mínimo de horas consecutivas"><input className="input" type="number" min={1} max={15} value={editing.minConsecutive} onChange={(e) => set('minConsecutive')(e.target.value)} /></Field>
              <Field label="Máximo de apariciones por día" hint={`Vacío = ${school.defaultMaxDaily}`}><input className="input" type="number" min={1} max={15} value={editing.maxDaily} onChange={(e) => set('maxDaily')(e.target.value)} /></Field>
            </div>
            <div className="grid grid-2">
              <Switch checked={editing.allowSameDayRepeat} onChange={set('allowSameDayRepeat')} label="Puede repetirse el mismo día (respetando la separación)" />
              <Switch checked={editing.requiresConsecutive} onChange={set('requiresConsecutive')} label="Requiere bloques consecutivos" />
              <Switch checked={editing.allowFirstBlock} onChange={set('allowFirstBlock')} label="Puede ocupar el primer bloque" />
              <Switch checked={editing.allowLastBlock} onChange={set('allowLastBlock')} label="Puede ocupar el último bloque" />
              <Switch checked={editing.restrictDays} onChange={set('restrictDays')} label="Solo ciertos días" />
              <Switch checked={editing.requiresSpecialRoom} onChange={set('requiresSpecialRoom')} label="Requiere aula o espacio especial" />
            </div>
            {editing.restrictDays && <Field label="Días permitidos"><DayPicker value={editing.allowedDays} onChange={set('allowedDays')} days={school.schoolDays} /></Field>}
            {editing.requiresSpecialRoom && <Field label="Espacio especial" hint="Dos cursos no podrán usarlo al mismo tiempo."><input className="input" required value={editing.specialRoom} onChange={(e) => set('specialRoom')(e.target.value)} /></Field>}
          </form>
        )}
      </Modal>

      <Modal open={Boolean(subjectForm)} title={subjectForm?.id ? 'Editar asignatura' : 'Nueva asignatura'} size="sm" onClose={() => setSubjectForm(null)}
        footer={<><button className="btn btn-secondary" onClick={() => setSubjectForm(null)}>Cancelar</button><button className="btn btn-primary" form="subject-form"><Save /> Guardar</button></>}>
        {subjectForm && (
          <form id="subject-form" className="form-grid" onSubmit={saveSubject}>
            <Field label="Nombre" className="span-2"><input className="input" required value={subjectForm.name} onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })} /></Field>
            <Field label="Código"><input className="input" required maxLength={10} value={subjectForm.code} onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value.toUpperCase() })} /></Field>
            <Field label="Color"><input className="input" type="color" value={subjectForm.color || '#0071e3'} onChange={(e) => setSubjectForm({ ...subjectForm, color: e.target.value })} style={{ padding: 4 }} /></Field>
            <Field label="Área" className="span-2"><input className="input" value={subjectForm.area || ''} onChange={(e) => setSubjectForm({ ...subjectForm, area: e.target.value })} /></Field>
          </form>
        )}
      </Modal>

      <ConfirmDialog open={Boolean(deleting)} danger title="Eliminar asignatura" confirmLabel="Eliminar" onCancel={() => setDeleting(null)} onConfirm={removeSubject}
        message={`Se eliminará ${deleting?.name}. No es posible si tiene horarios o calificaciones registradas.`} />
    </div>
  );
}
