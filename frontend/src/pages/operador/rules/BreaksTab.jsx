import { useState } from 'react';
import { Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { DayPicker, EmptyState, Field, Switch } from '../../../components/ui.jsx';
import Modal from '../../../components/Modal.jsx';
import { api, errorMessage } from '../../../services/api.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { DAYS } from '../../../utils/format.js';

const KINDS = { recreo: 'Recreo', descanso: 'Descanso', almuerzo: 'Almuerzo', bloque_especial: 'Bloque especial' };
const EMPTY = { name: 'Recreo', kind: 'recreo', mode: 'intervalo', startTime: '09:00', durationMinutes: 30, blockNumber: '', days: [1, 2, 3, 4, 5], appliesToAll: true, courseIds: [], active: true };

/** 43.11 Descansos, recreos y bloques especiales: quedan bloqueados para asignaturas. */
export default function BreaksTab({ rules, reload, courses }) {
  const toast = useToast();
  const [form, setForm] = useState(null);

  async function save(e) {
    e.preventDefault();
    const body = {
      ...form,
      durationMinutes: form.mode === 'intervalo' ? Number(form.durationMinutes) : null,
      blockNumber: form.mode === 'bloque' ? Number(form.blockNumber) : null,
      startTime: form.mode === 'intervalo' ? form.startTime : null,
    };
    try {
      if (form.id) await api.put(`/rules/breaks/${form.id}`, body);
      else await api.post('/rules/breaks', body);
      toast.success('Descanso guardado.');
      setForm(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function remove(id) {
    try {
      await api.del(`/rules/breaks/${id}`);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const toggleCourse = (id) => setForm((f) => ({ ...f, courseIds: f.courseIds.includes(id) ? f.courseIds.filter((x) => x !== id) : [...f.courseIds, id] }));
  const end = (b) => {
    if (!b.startTime) return '';
    const [h, m] = b.startTime.split(':').map(Number);
    const t = h * 60 + m + b.durationMinutes;
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  };

  return (
    <div className="card">
      <div className="card-header">
        <div><h3>Descansos y bloques especiales</h3><div className="card-sub">Por intervalo (ej. 9:00–9:30: los bloques siguientes se desplazan) o por bloque completo (queda reservado).</div></div>
        <button className="btn btn-primary btn-sm" onClick={() => setForm(EMPTY)}><Plus /> Nuevo descanso</button>
      </div>
      {!rules.breaks.length ? <EmptyState title="No hay descansos configurados" /> : (
        <div className="table-wrap">
          <table className="table table-responsive">
            <thead><tr><th>Nombre</th><th>Tipo</th><th>Horario</th><th>Días</th><th>Cursos</th><th>Estado</th><th className="actions" /></tr></thead>
            <tbody>
              {rules.breaks.map((b) => (
                <tr key={b.id}>
                  <td data-label="Nombre" className="cell-title">{b.name}</td>
                  <td data-label="Tipo">{KINDS[b.kind]}</td>
                  <td data-label="Horario">{b.mode === 'intervalo' ? `${b.startTime} – ${end(b)}` : `Bloque ${b.blockNumber}`}</td>
                  <td data-label="Días">{b.days.map((d) => DAYS.find((x) => x.value === d)?.short).join(', ')}</td>
                  <td data-label="Cursos">{b.appliesToAll ? 'Todos' : courses.filter((c) => b.courseIds.includes(c.id)).map((c) => c.code).join(', ')}</td>
                  <td data-label="Estado"><span className={`badge ${b.active ? 'badge-green' : ''}`}>{b.active ? 'Activo' : 'Inactivo'}</span></td>
                  <td className="actions">
                    <button className="icon-btn" onClick={() => setForm({ ...b, blockNumber: b.blockNumber || '', startTime: b.startTime || '09:00', durationMinutes: b.durationMinutes || 30 })} aria-label="Editar"><Pencil /></button>
                    <button className="icon-btn danger" onClick={() => remove(b.id)} aria-label="Eliminar"><Trash2 /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={Boolean(form)} title={form?.id ? 'Editar descanso' : 'Nuevo descanso'} onClose={() => setForm(null)}
        footer={<><button className="btn btn-secondary" onClick={() => setForm(null)}>Cancelar</button><button className="btn btn-primary" form="break-form"><Save /> Guardar</button></>}>
        {form && (
          <form id="break-form" className="stack" onSubmit={save}>
            <div className="form-grid">
              <Field label="Nombre"><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="Tipo"><select className="select" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
              <Field label="Modo" className="span-2">
                <select className="select" value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
                  <option value="intervalo">Por intervalo de tiempo (desplaza los bloques siguientes)</option>
                  <option value="bloque">Ocupa un bloque completo (bloque especial)</option>
                </select>
              </Field>
              {form.mode === 'intervalo' ? (
                <>
                  <Field label="Hora"><input className="input" type="time" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></Field>
                  <Field label="Duración (min)"><input className="input" type="number" min={5} max={240} required value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} /></Field>
                </>
              ) : (
                <Field label="Número de bloque"><input className="input" type="number" min={1} max={15} required value={form.blockNumber} onChange={(e) => setForm({ ...form, blockNumber: e.target.value })} /></Field>
              )}
            </div>
            <Field label="Días afectados"><DayPicker value={form.days} onChange={(v) => setForm({ ...form, days: v })} days={rules.school.schoolDays} /></Field>
            <Switch checked={form.appliesToAll} onChange={(v) => setForm({ ...form, appliesToAll: v })} label="Aplica a todos los cursos" />
            {!form.appliesToAll && (
              <Field label="Cursos afectados">
                <div className="chip-group">{courses.map((c) => <button type="button" key={c.id} className={`chip ${form.courseIds.includes(c.id) ? 'active' : ''}`} onClick={() => toggleCourse(c.id)}>{c.code}</button>)}</div>
              </Field>
            )}
            <Switch checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label="Activo" />
          </form>
        )}
      </Modal>
    </div>
  );
}
