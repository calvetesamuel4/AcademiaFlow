import { useState } from 'react';
import { Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { EmptyState, Field, Switch } from '../../../components/ui.jsx';
import Modal from '../../../components/Modal.jsx';
import { api, errorMessage } from '../../../services/api.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { DAYS, EXCEPTION_TYPES, formatDate, formatDateTime } from '../../../utils/format.js';

const EMPTY = { exceptionType: 'reunion_docente', when: 'recurrente', exceptionDate: '', dayOfWeek: 3, courseId: '', teacherId: '', subjectId: '', blockNumber: '', reason: '', active: true };

export default function ExceptionsTab({ rules, reload, courses, teachers, subjects }) {
  const toast = useToast();
  const [form, setForm] = useState(null);

  async function save(e) {
    e.preventDefault();
    const body = {
      exceptionType: form.exceptionType,
      exceptionDate: form.when === 'fecha' ? form.exceptionDate : null,
      dayOfWeek: form.when === 'recurrente' ? Number(form.dayOfWeek) : null,
      courseId: form.courseId ? Number(form.courseId) : null,
      teacherId: form.teacherId ? Number(form.teacherId) : null,
      subjectId: form.subjectId ? Number(form.subjectId) : null,
      blockNumber: form.blockNumber ? Number(form.blockNumber) : null,
      reason: form.reason,
      active: form.active,
    };
    try {
      if (form.id) await api.put(`/rules/exceptions/${form.id}`, body);
      else await api.post('/rules/exceptions', body);
      toast.success('Excepción guardada.');
      setForm(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function call(fn) {
    try {
      await fn();
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <div className="stack">
      <div className="card">
        <div className="card-header">
          <div>
            <h3>Excepciones de calendario</h3>
            <div className="card-sub">Recurrentes (cada semana) bloquean los bloques afectados en el editor y el generador. De fecha concreta generan un aviso al validar el horario.</div>
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => setForm(EMPTY)}><Plus /> Nueva excepción</button>
        </div>
        {!rules.scheduleExceptions.length ? <EmptyState title="No hay excepciones registradas" /> : (
          <div className="table-wrap">
            <table className="table table-responsive">
              <thead><tr><th>Tipo</th><th>Cuándo</th><th>Afecta a</th><th>Bloque</th><th>Motivo</th><th>Estado</th><th className="actions" /></tr></thead>
              <tbody>
                {rules.scheduleExceptions.map((x) => (
                  <tr key={x.id}>
                    <td data-label="Tipo"><span className="badge badge-yellow">{EXCEPTION_TYPES[x.exceptionType]}</span></td>
                    <td data-label="Cuándo">{x.exceptionDate ? formatDate(x.exceptionDate) : `Cada ${x.dayName?.toLowerCase()}`}</td>
                    <td data-label="Afecta a" className="small">{[x.courseCode, x.teacherName, x.subjectName].filter(Boolean).join(' · ') || 'Toda la institución'}</td>
                    <td data-label="Bloque">{x.blockNumber || 'Todos'}</td>
                    <td data-label="Motivo" className="small">{x.reason}</td>
                    <td data-label="Estado"><span className={`badge ${x.active ? 'badge-green' : ''}`}>{x.active ? 'Activa' : 'Inactiva'}</span></td>
                    <td className="actions">
                      <button className="icon-btn" aria-label="Editar" onClick={() => setForm({ id: x.id, exceptionType: x.exceptionType, when: x.exceptionDate ? 'fecha' : 'recurrente', exceptionDate: x.exceptionDate || '', dayOfWeek: x.dayOfWeek || 1, courseId: x.courseId || '', teacherId: x.teacherId || '', subjectId: x.subjectId || '', blockNumber: x.blockNumber || '', reason: x.reason, active: x.active })}><Pencil /></button>
                      <button className="icon-btn danger" aria-label="Eliminar" onClick={() => call(() => api.del(`/rules/exceptions/${x.id}`))}><Trash2 /></button>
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
          <div><h3>Excepciones autorizadas</h3><div className="card-sub">Permiten una situación concreta que rompe una regla restrictiva sin desactivar la regla global. Se crean desde el editor de horarios con "Crear excepción".</div></div>
        </div>
        {!rules.ruleExceptions.length ? <EmptyState title="No hay excepciones autorizadas" /> : (
          <div className="table-wrap">
            <table className="table table-responsive">
              <thead><tr><th>Regla ignorada</th><th>Curso / bloque</th><th>Motivo</th><th>Autorizada por</th><th>Activa</th><th className="actions" /></tr></thead>
              <tbody>
                {rules.ruleExceptions.map((x) => (
                  <tr key={x.id}>
                    <td data-label="Regla ignorada" className="cell-title">{x.ruleName}</td>
                    <td data-label="Curso / bloque">{x.courseCode}<div className="cell-sub">{x.dayName}{x.blockNumber ? ` · bloque ${x.blockNumber}` : ' · todo el día'}{x.subjectName ? ` · ${x.subjectName}` : ''}</div></td>
                    <td data-label="Motivo" className="small">{x.reason}{x.observation && <div className="cell-sub">{x.observation}</div>}</td>
                    <td data-label="Autorizada por" className="small">{x.authorizedBy}<div className="cell-sub">{formatDateTime(x.authorizedAt)}</div></td>
                    <td data-label="Activa"><Switch checked={x.active} onChange={(v) => call(() => api.patch(`/rules/rule-exceptions/${x.id}`, { active: v }))} /></td>
                    <td className="actions"><button className="icon-btn danger" aria-label="Eliminar" onClick={() => call(() => api.del(`/rules/rule-exceptions/${x.id}`))}><Trash2 /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={Boolean(form)} title={form?.id ? 'Editar excepción' : 'Nueva excepción de calendario'} onClose={() => setForm(null)}
        footer={<><button className="btn btn-secondary" onClick={() => setForm(null)}>Cancelar</button><button className="btn btn-primary" form="exception-form"><Save /> Guardar</button></>}>
        {form && (
          <form id="exception-form" className="form-grid" onSubmit={save}>
            <Field label="Tipo" className="span-2"><select className="select" value={form.exceptionType} onChange={(e) => setForm({ ...form, exceptionType: e.target.value })}>{Object.entries(EXCEPTION_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="Periodicidad"><select className="select" value={form.when} onChange={(e) => setForm({ ...form, when: e.target.value })}><option value="recurrente">Cada semana</option><option value="fecha">Fecha concreta</option></select></Field>
            {form.when === 'fecha'
              ? <Field label="Fecha"><input className="input" type="date" required value={form.exceptionDate} onChange={(e) => setForm({ ...form, exceptionDate: e.target.value })} /></Field>
              : <Field label="Día"><select className="select" value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}>{DAYS.slice(0, 6).map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}</select></Field>}
            <Field label="Curso"><select className="select" value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}><option value="">Todos</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select></Field>
            <Field label="Profesor"><select className="select" value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}><option value="">Todos</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}</select></Field>
            <Field label="Asignatura"><select className="select" value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}><option value="">Todas</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <Field label="Bloque afectado" hint="Vacío = todos los bloques"><input className="input" type="number" min={1} max={15} value={form.blockNumber} onChange={(e) => setForm({ ...form, blockNumber: e.target.value })} /></Field>
            <Field label="Motivo" className="span-2"><input className="input" required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Field>
            <div className="span-2"><Switch checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label="Activa" /></div>
          </form>
        )}
      </Modal>
    </div>
  );
}
