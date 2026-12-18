import { useEffect, useMemo, useState } from 'react';
import { Plus, Save } from 'lucide-react';
import { Field } from '../../../components/ui.jsx';
import { api, errorMessage } from '../../../services/api.js';
import { useToast } from '../../../context/ToastContext.jsx';

function GradeCard({ rule, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(rule);
  useEffect(() => setForm(rule), [rule]);
  const num = (k) => (e) => setForm({ ...form, [k]: Number(e.target.value) });

  async function save() {
    try {
      await api.put(`/rules/grades/${rule.grade}`, { ...form, startTime: form.startTime || null });
      toast.success(`Reglas de ${rule.grade}° guardadas.`);
      onSaved();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <div className="card card-flat stack-sm">
      <div className="row-between"><h3>Grado {rule.grade}°</h3><span className="badge badge-dark">{form.blocksPerDay} bloques</span></div>
      <div className="form-grid">
        <Field label="Bloques por día"><input className="input input-sm" type="number" min={1} max={15} value={form.blocksPerDay} onChange={num('blocksPerDay')} /></Field>
        <Field label="Jornada">
          <select className="select input-sm" value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value })}>
            <option value="mañana">Mañana</option><option value="tarde">Tarde</option><option value="única">Única</option>
          </select>
        </Field>
        <Field label="Mín. horas diarias"><input className="input input-sm" type="number" min={0} max={15} value={form.minDailyHours} onChange={num('minDailyHours')} /></Field>
        <Field label="Máx. horas diarias"><input className="input input-sm" type="number" min={1} max={15} value={form.maxDailyHours} onChange={num('maxDailyHours')} /></Field>
        <Field label="Hora de inicio propia" hint="Vacío = institucional" className="span-2"><input className="input input-sm" type="time" value={form.startTime || ''} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></Field>
      </div>
      <div className="form-actions"><button type="button" className="btn btn-primary btn-sm" onClick={save}><Save /> Guardar</button></div>
    </div>
  );
}

function WeeklyHours({ rules, subjects, onSaved }) {
  const toast = useToast();
  const grades = rules.gradeRules.map((g) => g.grade);
  const [grade, setGrade] = useState(grades[0] || 6);
  const [hours, setHours] = useState({});

  useEffect(() => {
    const map = {};
    for (const s of subjects) {
      const row = rules.gradeSubjectHours.find((h) => h.grade === grade && h.subjectId === s.id);
      const general = rules.subjectRules.find((r) => r.subjectId === s.id)?.weeklyHours ?? 0;
      map[s.id] = row ? row.weeklyHours : general;
    }
    setHours(map);
  }, [grade, rules, subjects]);

  const gradeRule = rules.gradeRules.find((g) => g.grade === grade);
  const capacity = (gradeRule?.blocksPerDay || 0) * rules.school.schoolDays.length;
  const total = useMemo(() => Object.values(hours).reduce((s, n) => s + (Number(n) || 0), 0), [hours]);

  async function save() {
    try {
      await api.put(`/rules/grade-hours/${grade}`, { hours: Object.entries(hours).map(([subjectId, weeklyHours]) => ({ subjectId: Number(subjectId), weeklyHours: Number(weeklyHours) || 0 })) });
      toast.success(`Horas semanales de ${grade}° guardadas.`);
      onSaved();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <div className="card stack">
      <div className="row-between">
        <div><h3>Horas semanales por asignatura</h3><div className="card-sub">Se aplican a todos los cursos del grado (un curso puede tener su propia asignación).</div></div>
        <div className="row">
          <select className="select" style={{ width: 120 }} value={grade} onChange={(e) => setGrade(Number(e.target.value))} aria-label="Grado">
            {grades.map((g) => <option key={g} value={g}>{g}°</option>)}
          </select>
          <span className={`badge ${total > capacity ? 'badge-red' : total === capacity ? 'badge-green' : 'badge-orange'}`}>{total} h de {capacity} bloques</span>
        </div>
      </div>
      {total > capacity && <div className="alert alert-danger">Las horas superan los bloques disponibles: el generador informará que el horario no puede completarse.</div>}
      <div className="table-wrap">
        <table className="table hours-table">
          <thead><tr><th>Asignatura</th><th>Horas semanales</th></tr></thead>
          <tbody>
            {subjects.map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td><input className="input input-sm" type="number" min={0} max={40} value={hours[s.id] ?? 0} onChange={(e) => setHours({ ...hours, [s.id]: e.target.value })} aria-label={`Horas de ${s.name}`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="form-actions"><button type="button" className="btn btn-primary" onClick={save}><Save /> Guardar horas de {grade}°</button></div>
    </div>
  );
}

export default function GradesTab({ rules, reload, subjects }) {
  const toast = useToast();
  const [newGrade, setNewGrade] = useState('');

  async function addGrade() {
    const g = Number(newGrade);
    if (!g || rules.gradeRules.some((r) => r.grade === g)) return;
    try {
      await api.put(`/rules/grades/${g}`, { blocksPerDay: rules.school.defaultBlocksPerDay, minDailyHours: 0, maxDailyHours: rules.school.defaultBlocksPerDay, shift: 'mañana', startTime: null });
      toast.success(`Regla del grado ${g}° creada.`);
      setNewGrade('');
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <div className="stack">
      <div className="alert alert-info">
        <div><strong>Prioridad de reglas</strong>Regla específica del curso → regla del grado → regla general institucional.</div>
      </div>
      <div className="grid grid-3">
        {rules.gradeRules.map((r) => <GradeCard key={r.grade} rule={r} onSaved={reload} />)}
        <div className="card card-flat stack-sm" style={{ justifyContent: 'center' }}>
          <h4>Agregar regla de grado</h4>
          <div className="row">
            <input className="input input-sm" style={{ width: 90 }} type="number" min={1} max={11} placeholder="Grado" value={newGrade} onChange={(e) => setNewGrade(e.target.value)} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={addGrade}><Plus /> Agregar</button>
          </div>
        </div>
      </div>
      <WeeklyHours rules={rules} subjects={subjects} onSaved={reload} />
    </div>
  );
}
