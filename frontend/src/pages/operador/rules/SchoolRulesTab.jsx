import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { DayPicker, Field, Switch } from '../../../components/ui.jsx';
import ScheduleGrid from '../../../components/ScheduleGrid.jsx';
import { useApi } from '../../../hooks/useApi.js';
import { api, errorMessage } from '../../../services/api.js';
import { useToast } from '../../../context/ToastContext.jsx';

/** Reglas institucionales (school_rules). `mode` separa la vista General de la vista Horarios. */
export default function SchoolRulesTab({ rules, reload, courses, mode }) {
  const toast = useToast();
  const [form, setForm] = useState(rules.school);
  const [busy, setBusy] = useState(false);
  const [previewCourse, setPreviewCourse] = useState('');
  const preview = useApi(mode === 'horarios' && previewCourse ? `/schedules/timeline/${previewCourse}` : null);

  useEffect(() => setForm(rules.school), [rules.school]);
  useEffect(() => {
    if (!previewCourse && courses.length) setPreviewCourse(String(courses[0].id));
  }, [courses, previewCourse]);

  const num = (k) => (e) => setForm({ ...form, [k]: e.target.value === '' ? '' : Number(e.target.value) });

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.put('/rules/school', form);
      toast.success('Reglas institucionales guardadas.');
      reload();
      preview.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={save}>
      {mode === 'general' ? (
        <div className="grid grid-2" style={{ alignItems: 'start' }}>
          <div className="card stack">
            <div className="card-header" style={{ marginBottom: 0 }}><div><h3>Jornada escolar</h3><div className="card-sub">Regla general institucional (prioridad más baja).</div></div></div>
            <div className="form-grid">
              <Field label="Hora de inicio"><input className="input" type="time" required value={form.dayStart} onChange={(e) => setForm({ ...form, dayStart: e.target.value })} /></Field>
              <Field label="Hora de finalización"><input className="input" type="time" required value={form.dayEnd} onChange={(e) => setForm({ ...form, dayEnd: e.target.value })} /></Field>
              <Field label="Duración de cada bloque (min)"><input className="input" type="number" min={20} max={120} required value={form.blockDurationMinutes} onChange={num('blockDurationMinutes')} /></Field>
              <Field label="Bloques por día (por defecto)" hint="Los grados y cursos pueden sobrescribirlo."><input className="input" type="number" min={1} max={15} required value={form.defaultBlocksPerDay} onChange={num('defaultBlocksPerDay')} /></Field>
              <Field label="Año académico"><input className="input" type="number" min={2000} max={2100} required value={form.academicYear} onChange={num('academicYear')} /></Field>
            </div>
          </div>
          <div className="card stack">
            <div className="card-header" style={{ marginBottom: 0 }}><div><h3>Días lectivos</h3><div className="card-sub">Días de la semana con clases.</div></div></div>
            <DayPicker value={form.schoolDays} onChange={(v) => setForm({ ...form, schoolDays: v })} days={[1, 2, 3, 4, 5, 6]} />
            <p className="small muted">Los descansos, recreos y bloques especiales se configuran en la pestaña Descansos; las reglas por grado en Grados.</p>
          </div>
        </div>
      ) : (
        <div className="grid split-1-2" style={{ alignItems: 'start' }}>
          <div className="card stack">
            <div className="card-header" style={{ marginBottom: 0 }}><div><h3>Distribución de asignaturas</h3><div className="card-sub">Valores institucionales; cada asignatura puede tener los suyos.</div></div></div>
            <Field label="Máximo de bloques consecutivos" hint="Regla actual: 2 (Inglés-Inglés sí; tres seguidos no).">
              <input className="input number-input" type="number" min={1} max={15} required value={form.defaultMaxConsecutive} onChange={num('defaultMaxConsecutive')} />
            </Field>
            <Field label="Máximo de bloques por día de una asignatura">
              <input className="input number-input" type="number" min={1} max={15} required value={form.defaultMaxDaily} onChange={num('defaultMaxDaily')} />
            </Field>
            <Field label="Separación prohibida entre apariciones (bloques intermedios)" hint="Con 1: Inglés, Matemáticas, Inglés NO se permite. Active o desactive la regla en Validaciones.">
              <input className="input number-input" type="number" min={1} max={10} required value={form.repetitionForbiddenGap} onChange={num('repetitionForbiddenGap')} />
            </Field>
            <Switch checked={form.allowSaveWithWarnings} onChange={(v) => setForm({ ...form, allowSaveWithWarnings: v })} label="Permitir guardar horarios con advertencias sin confirmación" />
          </div>
          <div className="card stack">
            <div className="row-between">
              <div><h3>Vista previa de la jornada</h3><div className="card-sub">Bloques y descansos calculados por el servidor para un curso.</div></div>
              <select className="select" style={{ width: 140 }} value={previewCourse} onChange={(e) => setPreviewCourse(e.target.value)} aria-label="Curso para la vista previa">
                {courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
              </select>
            </div>
            {preview.data && <ScheduleGrid timeline={preview.data} entries={[]} />}
          </div>
        </div>
      )}
      <div className="form-actions"><button className="btn btn-primary" disabled={busy}><Save /> {busy ? 'Guardando...' : 'Guardar cambios'}</button></div>
    </form>
  );
}
