import { useEffect, useState } from 'react';
import { BookOpenCheck, ClipboardList, Save } from 'lucide-react';
import { EmptyState, Field, PageHeader, Tabs } from '../../components/ui.jsx';
import Loading from '../../components/Loading.jsx';
import { useApi } from '../../hooks/useApi.js';
import { api, errorMessage, qs } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { ATTENDANCE_LABELS, performance, todayISO } from '../../utils/format.js';

/** Planilla de notas y de asistencia por curso y asignatura (operador y profesor). */
export default function AcademicWorkspace() {
  const { user } = useAuth();
  const toast = useToast();
  const isTeacher = user.role === 'profesor';
  const teacherInfo = useApi(isTeacher ? '/me/teacher' : null);
  const allCourses = useApi(isTeacher ? null : '/courses', { initial: [] });
  const allSubjects = useApi(isTeacher ? null : '/subjects', { initial: [] });
  const courses = isTeacher ? teacherInfo.data?.courses || [] : allCourses.data;
  const subjects = isTeacher ? teacherInfo.data?.subjects || [] : allSubjects.data;

  const [tab, setTab] = useState('notas');
  const [courseId, setCourseId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [period, setPeriod] = useState(1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [date, setDate] = useState(todayISO());
  const [scores, setScores] = useState({});
  const [statuses, setStatuses] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (!courseId && courses.length) setCourseId(String(courses[0].id)); }, [courses, courseId]);
  useEffect(() => { if (!subjectId && subjects.length) setSubjectId(String(subjects[0].id)); }, [subjects, subjectId]);

  const students = useApi(courseId ? `/students?courseId=${courseId}` : null, { initial: [] });
  const grades = useApi(courseId && subjectId ? `/grades${qs({ courseId, subjectId, period, year })}` : null, { initial: [] });
  const attendance = useApi(courseId ? `/attendance${qs({ courseId, date, subjectId })}` : null, { initial: [] });

  useEffect(() => {
    const map = {};
    for (const g of grades.data) map[g.studentId] = { score: g.score, comments: g.comments || '' };
    setScores(map);
  }, [grades.data]);

  useEffect(() => {
    const map = {};
    for (const a of attendance.data) map[a.studentId] = a.status;
    setStatuses(map);
  }, [attendance.data]);

  async function saveGrades() {
    const list = students.data
      .filter((s) => scores[s.id]?.score !== undefined && scores[s.id]?.score !== '')
      .map((s) => ({ studentId: s.id, score: Number(scores[s.id].score), comments: scores[s.id].comments || null }));
    if (!list.length) return toast.warning('Ingrese al menos una nota.');
    setBusy(true);
    try {
      const res = await api.post('/grades/bulk', { subjectId: Number(subjectId), period: Number(period), year: Number(year), grades: list });
      toast.success(`${res.saved} nota(s) guardada(s).`);
      grades.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return null;
  }

  async function saveAttendance() {
    const records = students.data.map((s) => ({ studentId: s.id, status: statuses[s.id] || 'presente' }));
    if (!records.length) return;
    setBusy(true);
    try {
      await api.post('/attendance', { date, subjectId: subjectId ? Number(subjectId) : null, records });
      toast.success(`Asistencia del ${date} guardada para ${records.length} estudiante(s).`);
      attendance.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (isTeacher && teacherInfo.loading) return <Loading />;

  return (
    <>
      <PageHeader title="Notas y asistencia" description={isTeacher ? 'Registre y modifique la información académica de sus cursos y asignaturas.' : 'Gestión académica por curso y asignatura.'} />
      <div className="stack">
        <div className="card filter-bar" style={{ marginBottom: 0 }}>
          <Field label="Curso">
            <select className="select" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
            </select>
          </Field>
          <Field label="Asignatura">
            <select className="select" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          {tab === 'notas' ? (
            <>
              <Field label="Periodo"><select className="select" value={period} onChange={(e) => setPeriod(e.target.value)}>{[1, 2, 3, 4].map((p) => <option key={p} value={p}>Periodo {p}</option>)}</select></Field>
              <Field label="Año"><input className="input" type="number" style={{ width: 110 }} value={year} onChange={(e) => setYear(e.target.value)} /></Field>
            </>
          ) : (
            <Field label="Fecha"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          )}
        </div>
        <Tabs tabs={[{ id: 'notas', label: 'Planilla de notas', icon: BookOpenCheck }, { id: 'asistencia', label: 'Asistencia', icon: ClipboardList }]} active={tab} onChange={setTab} />

        {!courses.length && <div className="card"><EmptyState title="No tiene cursos asignados">Los cursos aparecen cuando tiene clases en el horario o es director de grupo.</EmptyState></div>}
        {students.loading && <Loading />}
        {courseId && !students.loading && !students.data.length && <div className="card"><EmptyState title="El curso no tiene estudiantes" /></div>}

        {students.data.length > 0 && tab === 'notas' && (
          <div className="card stack">
            <div className="table-wrap">
              <table className="table table-responsive">
                <thead><tr><th>Estudiante</th><th>Nota</th><th>Desempeño</th><th>Observación</th></tr></thead>
                <tbody>
                  {students.data.map((s) => {
                    const v = scores[s.id] || { score: '', comments: '' };
                    const perf = performance(v.score);
                    return (
                      <tr key={s.id}>
                        <td data-label="Estudiante"><div className="cell-title">{s.fullName}</div><div className="cell-sub">{s.code}</div></td>
                        <td data-label="Nota"><input className="input input-sm" style={{ width: 90 }} type="number" step="0.1" min="1" max="5" value={v.score} onChange={(e) => setScores({ ...scores, [s.id]: { ...v, score: e.target.value } })} aria-label={`Nota de ${s.fullName}`} /></td>
                        <td data-label="Desempeño">{v.score !== '' ? <span className={`score ${perf.cls}`}>{perf.label}</span> : '—'}</td>
                        <td data-label="Observación"><input className="input input-sm" value={v.comments} onChange={(e) => setScores({ ...scores, [s.id]: { ...v, comments: e.target.value } })} aria-label={`Observación de ${s.fullName}`} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="form-actions"><button className="btn btn-primary" onClick={saveGrades} disabled={busy}><Save /> Guardar planilla</button></div>
          </div>
        )}

        {students.data.length > 0 && tab === 'asistencia' && (
          <div className="card stack">
            <div className="table-wrap">
              <table className="table table-responsive">
                <thead><tr><th>Estudiante</th><th>Estado</th></tr></thead>
                <tbody>
                  {students.data.map((s) => (
                    <tr key={s.id}>
                      <td data-label="Estudiante"><div className="cell-title">{s.fullName}</div><div className="cell-sub">{s.code}</div></td>
                      <td data-label="Estado">
                        <div className="chip-group">
                          {Object.entries(ATTENDANCE_LABELS).map(([k, l]) => (
                            <button key={k} type="button" className={`chip ${(statuses[s.id] || 'presente') === k ? 'active' : ''}`} onClick={() => setStatuses({ ...statuses, [s.id]: k })}>{l}</button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="form-actions"><button className="btn btn-primary" onClick={saveAttendance} disabled={busy}><Save /> Guardar asistencia</button></div>
          </div>
        )}
      </div>
    </>
  );
}
