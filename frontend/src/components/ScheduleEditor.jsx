import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, OctagonAlert, Save, Trash2 } from 'lucide-react';
import Modal from './Modal.jsx';
import ConflictPanel from './ConflictPanel.jsx';
import { Field } from './ui.jsx';
import { api, errorMessage } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { useDebounce } from '../hooks/useApi.js';
import { DAYS } from '../utils/format.js';

/**
 * Editor de un bloque del horario: curso, día, bloque, asignatura y profesor.
 * Antes de guardar consulta al backend (/schedules/validate) y muestra el
 * resultado; al guardar, el backend vuelve a validar y puede rechazar (422).
 */
export default function ScheduleEditor({ open, course, slot, timeline, subjects, teachers, onClose, onSaved, onCreateException }) {
  const toast = useToast();
  const editing = Boolean(slot?.entry);
  const [form, setForm] = useState({ day: 1, block: 1, subjectId: '', teacherId: '', room: '' });
  const [preview, setPreview] = useState(null);
  const [rejected, setRejected] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !slot) return;
    const e = slot.entry;
    setForm({
      day: slot.day,
      block: slot.block,
      subjectId: e?.subjectId ?? '',
      teacherId: e?.teacherId ?? '',
      room: e?.room ?? '',
    });
    setPreview(null);
    setRejected(null);
  }, [open, slot]);

  const subjectTeachers = useMemo(() => {
    if (!form.subjectId) return teachers;
    const qualified = teachers.filter((t) => t.subjectIds.includes(Number(form.subjectId)));
    return qualified.length ? qualified : teachers;
  }, [teachers, form.subjectId]);

  // Al cambiar de asignatura se propone el primer docente habilitado.
  function changeSubject(subjectId) {
    const qualified = teachers.filter((t) => t.subjectIds.includes(Number(subjectId)));
    setForm((f) => ({
      ...f,
      subjectId,
      teacherId: qualified.some((t) => t.id === Number(f.teacherId)) ? f.teacherId : (qualified[0]?.id ?? ''),
    }));
  }

  const payload = useMemo(() => ({
    courseId: course?.id,
    day: Number(form.day),
    block: Number(form.block),
    subjectId: Number(form.subjectId),
    teacherId: form.teacherId ? Number(form.teacherId) : null,
    room: form.room || null,
  }), [course, form]);

  const debounced = useDebounce(payload, 350);

  // Validación previa en el backend mientras el operador completa el formulario.
  useEffect(() => {
    if (!open || !debounced.subjectId || !debounced.courseId) return;
    let cancelled = false;
    api.post('/schedules/validate', { entry: debounced, id: slot?.entry?.id ?? null })
      .then((r) => !cancelled && setPreview(r))
      .catch(() => !cancelled && setPreview(null));
    return () => { cancelled = true; };
  }, [debounced, open, slot]);

  async function save(acknowledgeWarnings = false) {
    setBusy(true);
    setRejected(null);
    try {
      const body = { ...payload, acknowledgeWarnings };
      const res = editing ? await api.put(`/schedules/${slot.entry.id}`, body) : await api.post('/schedules', body);
      const w = res.validation?.warnings?.length;
      toast.success(`Bloque guardado${w ? ` con ${w} advertencia(s)` : ''}.`);
      onSaved();
      onClose();
    } catch (err) {
      if (err.status === 422 && err.data?.validation) {
        setRejected(err.data.validation);
      } else {
        toast.error(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await api.del(`/schedules/${slot.entry.id}`);
      toast.success('Bloque eliminado del horario.');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!open || !slot) return null;
  const blocks = timeline?.days.find((d) => d.day === Number(form.day))?.blocks || [];
  const shown = rejected || preview;
  const firstError = rejected?.errors?.[0];

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={`${editing ? 'Editar' : 'Asignar'} bloque — ${course?.code}`}
      footer={(
        <>
          {editing && <button className="btn btn-secondary" style={{ marginRight: 'auto', color: 'var(--color-danger)' }} onClick={remove} disabled={busy}><Trash2 /> Eliminar</button>}
          <button className="btn btn-secondary" onClick={onClose} disabled={busy}>Cancelar</button>
          {rejected?.requiresConfirmation ? (
            <button className="btn btn-dark" onClick={() => save(true)} disabled={busy}><AlertTriangle /> Guardar con advertencias</button>
          ) : (
            <button className="btn btn-primary" onClick={() => save(false)} disabled={busy || !form.subjectId}><Save /> {busy ? 'Validando...' : 'Guardar'}</button>
          )}
        </>
      )}
    >
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <div className="stack">
          <div className="form-grid">
            <Field label="Curso"><input className="input" value={course?.code || ''} disabled /></Field>
            <Field label="Día">
              <select className="select" value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })}>
                {DAYS.filter((d) => timeline?.days.some((x) => x.day === d.value)).map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
              </select>
            </Field>
            <Field label="Bloque horario" className="span-2">
              <select className="select" value={form.block} onChange={(e) => setForm({ ...form, block: e.target.value })}>
                {blocks.map((b) => <option key={b.block} value={b.block}>Bloque {b.block} · {b.label}{b.special ? ` (${b.special.name})` : ''}</option>)}
              </select>
            </Field>
            <Field label="Asignatura" className="span-2">
              <select className="select" value={form.subjectId} onChange={(e) => changeSubject(e.target.value)} required>
                <option value="">Seleccione...</option>
                {subjects.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Profesor" className="span-2" hint="Se listan primero los docentes habilitados para la asignatura.">
              <select className="select" value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}>
                <option value="">Sin profesor</option>
                {subjectTeachers.map((t) => <option key={t.id} value={t.id}>{t.fullName} ({t.code})</option>)}
              </select>
            </Field>
            <Field label="Aula o espacio (opcional)" className="span-2" hint="Si la asignatura requiere un espacio especial se usa automáticamente.">
              <input className="input" value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} maxLength={60} />
            </Field>
          </div>
        </div>
        <div className="stack">
          {firstError && (
            <div className="alert alert-danger">
              <OctagonAlert />
              <div>
                <strong>Conflicto de horario</strong>
                {firstError.teacherName && <div>Profesor: {firstError.teacherName}</div>}
                <div>Curso actual: {course?.code}</div>
                <div>Bloque: {firstError.dayName} — {firstError.timeRange || `bloque ${firstError.block}`}</div>
                <div style={{ marginTop: 4 }}>Conflicto: {firstError.message}</div>
              </div>
            </div>
          )}
          {rejected?.requiresConfirmation && (
            <div className="alert alert-warning"><AlertTriangle /><div><strong>Hay advertencias</strong>La configuración exige confirmar antes de guardar con advertencias.</div></div>
          )}
          <h4>{rejected ? 'Resultado de la validación del servidor' : 'Validación previa'}</h4>
          {shown ? (
            <ConflictPanel validation={shown} compact={!rejected} showInfo={false} onCreateException={onCreateException} />
          ) : (
            <p className="small muted">Seleccione una asignatura para validar el bloque contra las reglas activas.</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
