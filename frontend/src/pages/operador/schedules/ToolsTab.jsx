import { useState } from 'react';
import { CheckCircle2, Copy, FileUp, ShieldCheck } from 'lucide-react';
import CoursePicker from './CoursePicker.jsx';
import ConflictPanel from '../../../components/ConflictPanel.jsx';
import { Field, Switch } from '../../../components/ui.jsx';
import { api, errorMessage } from '../../../services/api.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { DAYS } from '../../../utils/format.js';

const SAMPLE = `curso,dia,bloque,asignatura,docente,aula
8-B,Lunes,1,MAT,P005,
8-B,Lunes,2,MAT,P005,
8-B,Martes,1,ING,P004,`;

/** Convierte el CSV pegado en filas para POST /schedules/import. */
function parseCsv(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const start = /curso/i.test(lines[0]) ? 1 : 0;
  return lines.slice(start).map((line) => {
    const [course, day, block, subject, teacher, room] = line.split(/[,;\t]/).map((c) => c?.trim());
    const dayNum = Number(day) || DAYS.find((d) => d.label.toLowerCase() === String(day).toLowerCase() || d.short.toLowerCase() === String(day).toLowerCase())?.value;
    return { course, day: dayNum, block: Number(block), subject, teacher: teacher || null, room: room || null };
  });
}

function useOperation(toast) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  async function run(fn, successMsg) {
    setBusy(true);
    try {
      const res = await fn();
      setResult({ ...res, ok: true });
      if (successMsg && res.saved) toast.success(successMsg);
      return res;
    } catch (err) {
      if (err.status === 422 && err.data?.validation) setResult({ ...err.data, ok: false });
      else {
        setResult(null);
        toast.error(errorMessage(err) + (Array.isArray(err.data?.details) ? ` ${err.data.details.join(' ')}` : ''));
      }
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { result, busy, run, setResult };
}

export default function ToolsTab({ courses, reloadCourses }) {
  const toast = useToast();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [keepTeachers, setKeepTeachers] = useState(true);
  const [csv, setCsv] = useState(SAMPLE);
  const dup = useOperation(toast);
  const imp = useOperation(toast);

  const dupBody = (dryRun, acknowledgeWarnings = false) => ({ fromCourseId: Number(from), toCourseId: Number(to), keepTeachers, dryRun, acknowledgeWarnings });

  return (
    <div className="grid grid-2" style={{ alignItems: 'start' }}>
      <div className="card stack">
        <div className="card-header" style={{ marginBottom: 0 }}><h3 className="row"><Copy size={20} /> Duplicar horario</h3></div>
        <p className="small muted">Copia el horario de un curso a otro y lo valida completo. Si se conservan los docentes, el sistema detectará los cruces de profesor.</p>
        <div className="form-grid">
          <CoursePicker courses={courses} value={from} onChange={setFrom} label="Curso de origen" />
          <CoursePicker courses={courses} value={to} onChange={setTo} label="Curso de destino" />
        </div>
        <Switch checked={keepTeachers} onChange={setKeepTeachers} label="Conservar los mismos docentes" />
        <div className="form-actions">
          <button className="btn btn-secondary" disabled={!from || !to || dup.busy} onClick={() => dup.run(() => api.post('/schedules/duplicate', dupBody(true)))}><ShieldCheck /> Validar</button>
          <button className="btn btn-primary" disabled={!from || !to || dup.busy} onClick={async () => { const r = await dup.run(() => api.post('/schedules/duplicate', dupBody(false)), 'Horario duplicado.'); if (r) reloadCourses(); }}><Copy /> Duplicar</button>
          {dup.result?.validation?.requiresConfirmation && <button className="btn btn-dark" onClick={() => dup.run(() => api.post('/schedules/duplicate', dupBody(false, true)), 'Horario duplicado con advertencias.')}>Duplicar con advertencias</button>}
        </div>
        {dup.result && (
          <>
            {dup.result.saved && <div className="alert alert-success"><CheckCircle2 /><div>Duplicado y guardado.</div></div>}
            {!dup.result.saved && dup.result.ok && <div className="alert alert-info"><div><strong>Solo validación</strong>No se guardó ningún cambio.</div></div>}
            <ConflictPanel validation={dup.result.validation} showInfo={false} />
          </>
        )}
      </div>

      <div className="card stack">
        <div className="card-header" style={{ marginBottom: 0 }}><h3 className="row"><FileUp size={20} /> Importar horario (CSV)</h3></div>
        <p className="small muted">Columnas: curso, día (nombre o número), bloque, asignatura (código o nombre), docente (código, ej. P004), aula. La importación reemplaza el horario de los cursos incluidos y se valida con las mismas reglas.</p>
        <Field label="Contenido CSV">
          <textarea className="textarea" rows={9} style={{ fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 13 }} value={csv} onChange={(e) => setCsv(e.target.value)} />
        </Field>
        <div className="form-actions">
          <button className="btn btn-secondary" disabled={imp.busy} onClick={() => imp.run(() => api.post('/schedules/import', { rows: parseCsv(csv), dryRun: true }))}><ShieldCheck /> Validar</button>
          <button className="btn btn-primary" disabled={imp.busy} onClick={async () => { const r = await imp.run(() => api.post('/schedules/import', { rows: parseCsv(csv) }), 'Horario importado.'); if (r) reloadCourses(); }}><FileUp /> Importar</button>
          {imp.result?.validation?.requiresConfirmation && <button className="btn btn-dark" onClick={() => imp.run(() => api.post('/schedules/import', { rows: parseCsv(csv), acknowledgeWarnings: true }), 'Horario importado con advertencias.')}>Importar con advertencias</button>}
        </div>
        {imp.result && (
          <>
            {imp.result.saved && <div className="alert alert-success"><CheckCircle2 /><div>Importación guardada.</div></div>}
            <ConflictPanel validation={imp.result.validation} showInfo={false} />
          </>
        )}
      </div>
    </div>
  );
}
