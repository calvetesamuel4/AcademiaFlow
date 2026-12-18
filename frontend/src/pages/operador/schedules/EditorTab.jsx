import { useMemo, useRef, useState } from 'react';
import { CalendarDays, RefreshCw } from 'lucide-react';
import CoursePicker from './CoursePicker.jsx';
import ScheduleGrid, { indexIssues } from '../../../components/ScheduleGrid.jsx';
import ScheduleEditor from '../../../components/ScheduleEditor.jsx';
import ConflictPanel from '../../../components/ConflictPanel.jsx';
import RuleExceptionModal from '../../../components/RuleExceptionModal.jsx';
import Loading from '../../../components/Loading.jsx';
import { EmptyState } from '../../../components/ui.jsx';
import { useApi } from '../../../hooks/useApi.js';

function HoursPanel({ requirements = [] }) {
  if (!requirements.length) return null;
  const total = requirements.reduce((s, r) => s + r.assigned, 0);
  const required = requirements.reduce((s, r) => s + r.required, 0);
  return (
    <div className="card">
      <div className="card-header"><h3>Horas semanales</h3><span className="badge badge-dark">{total} / {required}</span></div>
      <div className="hours-bar">
        {requirements.map((r) => {
          const pct = r.required ? Math.min(100, (r.assigned / r.required) * 100) : 100;
          const state = r.assigned > r.required ? 'over' : r.assigned === r.required ? 'ok' : '';
          return (
            <div key={r.subjectId} className="hours-item">
              <span>{r.subjectName}{r.teacherName && <span className="xs muted"> · {r.teacherName}</span>}</span>
              <strong className="nowrap" style={{ color: state === 'over' ? 'var(--color-danger)' : undefined }}>{r.assigned}/{r.required}</strong>
              <div className="hours-track"><div className={`hours-fill ${state}`} style={{ width: `${pct}%` }} /></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function EditorTab({ courses, subjects, teachers, courseId, setCourseId, reloadCourses }) {
  const course = courses.find((c) => String(c.id) === String(courseId));
  const timeline = useApi(courseId ? `/schedules/timeline/${courseId}` : null);
  const entries = useApi(courseId ? `/schedules?courseId=${courseId}` : null, { initial: [] });
  const validation = useApi(courseId ? `/schedules/validate-course/${courseId}` : null);
  const [slot, setSlot] = useState(null);
  const [exceptionFor, setExceptionFor] = useState(null);
  const gridRef = useRef(null);

  const issues = useMemo(() => indexIssues(validation.data, Number(courseId)), [validation.data, courseId]);

  function refresh() {
    entries.reload();
    validation.reload();
    reloadCourses();
  }

  function focusIssue(issue) {
    gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const entry = entries.data.find((e) => e.day === issue.day && e.block === issue.block);
    if (entry) setTimeout(() => setSlot({ day: issue.day, block: issue.block, entry }), 400);
  }

  return (
    <div className="stack">
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <CoursePicker courses={courses} value={courseId} onChange={setCourseId} />
        {courseId && <button className="btn btn-secondary" onClick={refresh}><RefreshCw /> Revalidar</button>}
        {course && <span className="small muted">Haga clic en un bloque vacío para asignar una clase, o en una clase para editarla.</span>}
      </div>

      {!courseId && <div className="card"><EmptyState icon={CalendarDays} title="Seleccione un curso">Elija un curso para ver y editar su horario semanal.</EmptyState></div>}

      {courseId && (timeline.loading || entries.loading) && <Loading />}

      {courseId && timeline.data && (
        <div className="editor-layout">
          <div className="stack" ref={gridRef}>
            <div className="row-between">
              <h3>{course?.code} · {timeline.data.blocksPerDay} bloques diarios <span className="xs muted">(regla del {timeline.data.source})</span></h3>
              <div className="legend">
                <span><i style={{ background: 'var(--color-danger)' }} /> Bloquea</span>
                <span><i style={{ background: 'var(--color-launch-orange)' }} /> Advertencia</span>
                <span><i style={{ background: 'var(--color-success)' }} /> Excepción autorizada</span>
              </div>
            </div>
            <ScheduleGrid timeline={timeline.data} entries={entries.data} issues={issues} editable onSlotClick={(day, block, entry) => setSlot({ day, block, entry })} />
          </div>
          <div className="editor-side">
            <HoursPanel requirements={validation.data?.requirements} />
            <div className="card">
              <div className="card-header"><h3>Validación del curso</h3></div>
              {validation.loading ? <Loading /> : <ConflictPanel validation={validation.data} onFocus={focusIssue} onCreateException={setExceptionFor} />}
            </div>
          </div>
        </div>
      )}

      <ScheduleEditor
        open={Boolean(slot)}
        course={course}
        slot={slot}
        timeline={timeline.data}
        subjects={subjects}
        teachers={teachers}
        onClose={() => setSlot(null)}
        onSaved={refresh}
        onCreateException={(issue) => { setSlot(null); setExceptionFor(issue); }}
      />
      <RuleExceptionModal issue={exceptionFor} onClose={() => setExceptionFor(null)} onCreated={refresh} />
    </div>
  );
}
