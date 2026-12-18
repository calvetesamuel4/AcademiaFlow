import { useMemo, useState } from 'react';
import { AlertTriangle, OctagonAlert, Save, Wand2 } from 'lucide-react';
import CoursePicker from './CoursePicker.jsx';
import ScheduleGrid, { indexIssues } from '../../../components/ScheduleGrid.jsx';
import ConflictPanel from '../../../components/ConflictPanel.jsx';
import ConfirmDialog from '../../../components/ConfirmDialog.jsx';
import Loading from '../../../components/Loading.jsx';
import { useApi } from '../../../hooks/useApi.js';
import { api, errorMessage } from '../../../services/api.js';
import { useToast } from '../../../context/ToastContext.jsx';

/**
 * Generación automática. El backend propone un horario usando el MISMO motor
 * de validación del editor manual; guardarlo vuelve a validarlo completo.
 */
export default function GeneratorTab({ courses, courseId, setCourseId, reloadCourses }) {
  const toast = useToast();
  const course = courses.find((c) => String(c.id) === String(courseId));
  const timeline = useApi(courseId ? `/schedules/timeline/${courseId}` : null);
  const [proposal, setProposal] = useState(null);
  const [saveResult, setSaveResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const issues = useMemo(() => indexIssues(saveResult || proposal?.validation, Number(courseId)), [proposal, saveResult, courseId]);

  async function generate() {
    setBusy(true);
    setProposal(null);
    setSaveResult(null);
    try {
      const res = await api.post('/schedules/generate', { courseId: Number(courseId), seed: Math.floor(Math.random() * 100000) });
      setProposal(res);
      if (res.success) toast.success(`Propuesta generada en ${res.stats.attempts} intento(s).`);
      else toast.warning('No fue posible generar un horario completo con las reglas actuales.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function save(acknowledgeWarnings = false) {
    setBusy(true);
    try {
      const entries = proposal.entries.map(({ day, block, subjectId, teacherId }) => ({ day, block, subjectId, teacherId }));
      const res = await api.put(`/schedules/course/${courseId}`, { entries, operation: 'generacion', acknowledgeWarnings });
      toast.success(`Horario de ${course.code} guardado (${entries.length} bloques).`);
      setSaveResult(res.validation);
      setProposal(null);
      reloadCourses();
    } catch (err) {
      if (err.status === 422 && err.data?.validation) {
        setSaveResult(err.data.validation);
        if (err.data.validation.requiresConfirmation) setConfirming(true);
        else toast.error(err.data.message);
      } else toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <div className="card stack">
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <CoursePicker courses={courses} value={courseId} onChange={(v) => { setCourseId(v); setProposal(null); setSaveResult(null); }} />
          <button className="btn btn-primary" onClick={generate} disabled={!courseId || busy}><Wand2 /> {busy && !proposal ? 'Generando...' : proposal ? 'Generar otra propuesta' : 'Generar propuesta'}</button>
          {proposal?.success && <button className="btn btn-dark" onClick={() => save(false)} disabled={busy}><Save /> Guardar horario generado</button>}
        </div>
        <p className="small muted">
          El generador lee las reglas vigentes en la base de datos (jornada, grado, curso, asignaturas, disponibilidad docente, descansos y excepciones) y respeta las clases que los profesores ya tienen en otros cursos.
          {course?.scheduleBlocks > 0 && <strong> Guardar reemplaza los {course.scheduleBlocks} bloques actuales de {course.code}.</strong>}
        </p>
      </div>

      {busy && !proposal && <Loading label="Buscando una combinación válida..." />}

      {proposal && !proposal.success && (
        <div className="card stack">
          <div className="alert alert-danger"><OctagonAlert /><div><strong>Las reglas actuales impiden completar el horario</strong>El sistema no guarda horarios inválidos. Revise los conflictos entre reglas y sus posibles soluciones.</div></div>
          <ConflictPanel validation={{ errors: proposal.diagnostics, warnings: [], info: [], authorized: [] }} compact />
        </div>
      )}

      {proposal && timeline.data && proposal.entries.length > 0 && (
        <div className="editor-layout">
          <div className="stack">
            <div className="row-between">
              <h3>Propuesta para {course?.code}</h3>
              <span className="badge badge-blue">{proposal.stats.placedHours}/{proposal.stats.requiredHours} horas · semilla {proposal.stats.seed}</span>
            </div>
            <ScheduleGrid timeline={timeline.data} entries={proposal.entries} issues={issues} proposed />
          </div>
          <div className="editor-side">
            <div className="card">
              <div className="card-header"><h3>Validación de la propuesta</h3></div>
              {proposal.validation && <ConflictPanel validation={proposal.validation} />}
            </div>
          </div>
        </div>
      )}

      {saveResult && !proposal && (
        <div className="card">
          <div className="card-header"><h3>Resultado del guardado</h3></div>
          {saveResult.errors.length > 0 && <div className="alert alert-danger" style={{ marginBottom: 12 }}><OctagonAlert /><div><strong>El servidor rechazó el horario</strong>Otro cambio pudo haber creado un conflicto. Genere una nueva propuesta.</div></div>}
          <ConflictPanel validation={saveResult} />
        </div>
      )}

      <ConfirmDialog open={confirming} title="Guardar con advertencias" confirmLabel="Guardar de todos modos" onCancel={() => setConfirming(false)}
        onConfirm={async () => { setConfirming(false); await save(true); }}>
        <p className="row"><AlertTriangle size={18} /> La configuración exige confirmar para guardar horarios con advertencias.</p>
      </ConfirmDialog>
    </div>
  );
}
