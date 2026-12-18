import { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { EmptyState, Field } from '../../../components/ui.jsx';
import Loading from '../../../components/Loading.jsx';
import { useApi } from '../../../hooks/useApi.js';
import { api, errorMessage } from '../../../services/api.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { DAYS } from '../../../utils/format.js';

/** 43.12 Disponibilidad docente: franjas disponibles y no disponibles por día. */
export default function TeachersTab({ teachers, rules }) {
  const toast = useToast();
  const [teacherId, setTeacherId] = useState('');
  const availability = useApi(teacherId ? `/rules/availability/${teacherId}` : null, { initial: [] });
  const [slots, setSlots] = useState([]);

  useEffect(() => {
    if (!teacherId && teachers.length) setTeacherId(String((teachers.find((t) => t.code === 'P004') || teachers[0]).id));
  }, [teachers, teacherId]);

  useEffect(() => setSlots(availability.data.map((s) => ({ ...s, notes: s.notes || '' }))), [availability.data]);

  const update = (i, patch) => setSlots(slots.map((s, k) => (k === i ? { ...s, ...patch } : s)));

  async function save() {
    try {
      await api.put(`/rules/availability/${teacherId}`, { slots: slots.map(({ day, startTime, endTime, available, notes }) => ({ day: Number(day), startTime, endTime, available, notes })) });
      toast.success('Disponibilidad guardada. El generador y el editor la aplican desde ahora.');
      availability.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const teacher = teachers.find((t) => String(t.id) === teacherId);
  const availabilityRule = rules.validationRules.find((r) => r.key === 'TEACHER_AVAILABILITY');

  return (
    <div className="card stack">
      <div className="row-between">
        <div><h3>Disponibilidad docente</h3><div className="card-sub">Si un día no tiene franjas "Disponible", el profesor está disponible todo ese día salvo las franjas "No disponible".</div></div>
        <Field label="Profesor">
          <select className="select" style={{ minWidth: 240 }} value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
            {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
          </select>
        </Field>
      </div>
      {availabilityRule && (
        <div className={`alert ${availabilityRule.enabled ? 'alert-info' : 'alert-warning'}`}>
          <div>Regla "Respetar disponibilidad docente": <strong style={{ display: 'inline' }}>{availabilityRule.enabled ? `activa (${availabilityRule.severity === 'warning' ? 'solo advertencia' : 'bloquea el guardado'})` : 'desactivada'}</strong>. Puede cambiarla en Validaciones.</div>
        </div>
      )}
      {availability.loading ? <Loading /> : (
        <>
          {!slots.length && <EmptyState title={`${teacher?.fullName || 'El profesor'} está disponible toda la jornada`}>Agregue franjas para restringir su disponibilidad.</EmptyState>}
          {slots.length > 0 && (
            <div className="table-wrap">
              <table className="table table-responsive">
                <thead><tr><th>Día</th><th>Desde</th><th>Hasta</th><th>Tipo</th><th>Nota</th><th className="actions" /></tr></thead>
                <tbody>
                  {slots.map((s, i) => (
                    <tr key={i}>
                      <td data-label="Día"><select className="select input-sm" value={s.day} onChange={(e) => update(i, { day: Number(e.target.value) })}>{DAYS.slice(0, 6).map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}</select></td>
                      <td data-label="Desde"><input className="input input-sm" type="time" value={s.startTime} onChange={(e) => update(i, { startTime: e.target.value })} /></td>
                      <td data-label="Hasta"><input className="input input-sm" type="time" value={s.endTime} onChange={(e) => update(i, { endTime: e.target.value })} /></td>
                      <td data-label="Tipo">
                        <select className="select input-sm" value={s.available ? '1' : '0'} onChange={(e) => update(i, { available: e.target.value === '1' })}>
                          <option value="1">Disponible</option><option value="0">No disponible</option>
                        </select>
                      </td>
                      <td data-label="Nota"><input className="input input-sm" value={s.notes} onChange={(e) => update(i, { notes: e.target.value })} /></td>
                      <td className="actions"><button className="icon-btn danger" onClick={() => setSlots(slots.filter((_, k) => k !== i))} aria-label="Quitar franja"><Trash2 /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="form-actions">
            <button className="btn btn-secondary" onClick={() => setSlots([...slots, { day: 1, startTime: '07:00', endTime: '12:00', available: true, notes: '' }])}><Plus /> Agregar franja</button>
            <button className="btn btn-primary" onClick={save} disabled={!teacherId}><Save /> Guardar disponibilidad</button>
          </div>
        </>
      )}
    </div>
  );
}
