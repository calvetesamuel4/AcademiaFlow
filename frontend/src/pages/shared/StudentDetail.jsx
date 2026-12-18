import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpenCheck, ClipboardList, Eye, FileText, Megaphone, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { EmptyState, Field, PageHeader, Tabs } from '../../components/ui.jsx';
import Loading from '../../components/Loading.jsx';
import Modal from '../../components/Modal.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import GradeTable from '../../components/GradeTable.jsx';
import AttendanceTable from '../../components/AttendanceTable.jsx';
import ReportCardViewer from '../../components/ReportCardViewer.jsx';
import { useApi } from '../../hooks/useApi.js';
import { api, errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { ATTENDANCE_LABELS, OBSERVATION_LABELS, formatDate, todayISO } from '../../utils/format.js';

/** Información académica de un estudiante. El backend valida que el usuario pueda verla y modificarla. */
export default function StudentDetail({ base }) {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const isOperator = user.role === 'operador';
  const student = useApi(`/students/${id}`);
  const academic = useApi(`/students/${id}/academic`);
  const allSubjects = useApi('/subjects', { initial: [] });
  const teacherInfo = useApi(user.role === 'profesor' ? '/me/teacher' : null);
  const cards = useApi(`/report-cards?studentId=${id}`, { initial: [] });
  const [tab, setTab] = useState('notas');
  const [gradeForm, setGradeForm] = useState(null);
  const [attForm, setAttForm] = useState(null);
  const [obsForm, setObsForm] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [viewing, setViewing] = useState(null);

  const subjects = user.role === 'profesor' ? (teacherInfo.data?.subjects || []) : allSubjects.data;
  const year = new Date().getFullYear();

  async function run(fn, msg) {
    try {
      await fn();
      toast.success(msg);
      academic.reload();
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      return false;
    }
  }

  if (student.error) return <div className="alert alert-danger">{student.error}</div>;
  if (!student.data || !academic.data) return <Loading />;
  const s = student.data;
  const a = academic.data;

  return (
    <>
      <PageHeader
        breadcrumb={<><Link to={base}>Estudiantes</Link> / {s.code}</>}
        title={s.fullName}
        description={`${s.courseCode || 'Sin curso'} · ${s.email}`}
        actions={(
          <>
            <button className="btn btn-secondary" onClick={() => setObsForm({ type: 'academica', text: '', date: todayISO() })}><Megaphone /> Observación</button>
            <button className="btn btn-secondary" onClick={() => setAttForm({ date: todayISO(), subjectId: '', status: 'presente', notes: '' })}><ClipboardList /> Asistencia</button>
            <button className="btn btn-primary" onClick={() => setGradeForm({ subjectId: subjects[0]?.id || '', period: 1, year, score: '', comments: '' })}><Plus /> Calificación</button>
          </>
        )}
      />
      <div className="grid split-1-2">
        <div className="card">
          <h3 style={{ marginBottom: 12 }}>Datos del estudiante</h3>
          <dl className="kv">
            <dt>Código</dt><dd>{s.code}</dd>
            <dt>Identificación</dt><dd>{s.identification || '—'}</dd>
            <dt>Curso</dt><dd>{s.courseCode || '—'}</dd>
            <dt>Correo</dt><dd>{s.email}</dd>
            <dt>Nacimiento</dt><dd>{s.birthDate ? formatDate(s.birthDate) : '—'}</dd>
            <dt>Teléfono</dt><dd>{s.phone || '—'}</dd>
            <dt>Dirección</dt><dd>{s.address || '—'}</dd>
            <dt>Estado</dt><dd>{s.status}</dd>
          </dl>
        </div>
        <div className="card stack">
          <Tabs tabs={[
            { id: 'notas', label: `Calificaciones (${a.grades.length})`, icon: BookOpenCheck },
            { id: 'asistencia', label: `Asistencia (${a.attendance.length})`, icon: ClipboardList },
            { id: 'observaciones', label: `Observaciones (${a.observations.length})`, icon: Megaphone },
            { id: 'boletines', label: `Boletines (${cards.data.length})`, icon: FileText },
          ]} active={tab} onChange={setTab} />

          {tab === 'notas' && (
            <GradeTable grades={a.grades}
              onEdit={(g) => setGradeForm({ id: g.id, subjectId: g.subjectId, subjectName: g.subjectName, period: g.period, year: g.year, score: g.score, comments: g.comments || '' })}
              onDelete={(g) => setConfirm({ msg: `Eliminar la nota de ${g.subjectName} (P${g.period})?`, fn: () => run(() => api.del(`/grades/${g.id}`), 'Nota eliminada.') })} />
          )}
          {tab === 'asistencia' && (
            <AttendanceTable records={a.attendance}
              onChangeStatus={(r, status) => run(() => api.put(`/attendance/${r.id}`, { status, notes: r.notes }), 'Asistencia actualizada.')}
              onDelete={(r) => setConfirm({ msg: `Eliminar el registro del ${formatDate(r.date)}?`, fn: () => run(() => api.del(`/attendance/${r.id}`), 'Registro eliminado.') })} />
          )}
          {tab === 'observaciones' && (!a.observations.length ? <EmptyState title="Sin observaciones" /> : (
            <div className="stack-sm">
              {a.observations.map((o) => {
                const canEdit = isOperator || o.authorUserId === user.id;
                return (
                  <div key={o.id} className="card card-flat">
                    <div className="row-between">
                      <span className="row"><span className="badge badge-blue">{OBSERVATION_LABELS[o.type]}</span><span className="xs muted">{formatDate(o.date)} · {o.authorName || '—'}</span></span>
                      {canEdit && (
                        <span>
                          <button className="icon-btn" onClick={() => setObsForm({ id: o.id, type: o.type, text: o.text, date: o.date })} aria-label="Editar observación"><Pencil /></button>
                          <button className="icon-btn danger" onClick={() => setConfirm({ msg: 'Eliminar esta observación?', fn: () => run(() => api.del(`/observations/${o.id}`), 'Observación eliminada.') })} aria-label="Eliminar observación"><Trash2 /></button>
                        </span>
                      )}
                    </div>
                    <p className="small" style={{ marginTop: 6 }}>{o.text}</p>
                  </div>
                );
              })}
            </div>
          ))}
          {tab === 'boletines' && (!cards.data.length ? <EmptyState icon={FileText} title="Sin boletines">{isOperator && <Link to="/operador/boletines">Generar un boletín</Link>}</EmptyState> : (
            <div className="stack-sm">
              {cards.data.map((c) => (
                <div key={c.id} className="row-between card card-flat">
                  <span><strong>Periodo {c.period} · {c.year}</strong> <span className={`badge ${c.status === 'publicado' ? 'badge-green' : 'badge-orange'}`}>{c.status}</span></span>
                  <button className="btn btn-secondary btn-sm" onClick={() => setViewing(c)}><Eye /> Ver</button>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <Modal open={Boolean(gradeForm)} title={gradeForm?.id ? 'Modificar calificación' : 'Registrar calificación'} size="sm" onClose={() => setGradeForm(null)}
        footer={<><button className="btn btn-secondary" onClick={() => setGradeForm(null)}>Cancelar</button><button className="btn btn-primary" form="grade-form"><Save /> Guardar</button></>}>
        {gradeForm && (
          <form id="grade-form" className="form-grid" onSubmit={async (e) => {
            e.preventDefault();
            const ok = gradeForm.id
              ? await run(() => api.put(`/grades/${gradeForm.id}`, { score: Number(gradeForm.score), comments: gradeForm.comments }), 'Nota modificada.')
              : await run(() => api.post('/grades', { studentId: Number(id), subjectId: Number(gradeForm.subjectId), period: Number(gradeForm.period), year: Number(gradeForm.year), score: Number(gradeForm.score), comments: gradeForm.comments }), 'Nota registrada.');
            if (ok) setGradeForm(null);
          }}>
            <Field label="Asignatura" className="span-2">
              {gradeForm.id ? <input className="input" disabled value={gradeForm.subjectName} /> : (
                <select className="select" required value={gradeForm.subjectId} onChange={(e) => setGradeForm({ ...gradeForm, subjectId: e.target.value })}>
                  <option value="">Seleccione...</option>
                  {subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              )}
            </Field>
            <Field label="Periodo"><select className="select" disabled={Boolean(gradeForm.id)} value={gradeForm.period} onChange={(e) => setGradeForm({ ...gradeForm, period: e.target.value })}>{[1, 2, 3, 4].map((p) => <option key={p} value={p}>{p}</option>)}</select></Field>
            <Field label="Año"><input className="input" type="number" disabled={Boolean(gradeForm.id)} value={gradeForm.year} onChange={(e) => setGradeForm({ ...gradeForm, year: e.target.value })} /></Field>
            <Field label="Nota (1.0 – 5.0)" className="span-2"><input className="input" type="number" step="0.1" min="1" max="5" required value={gradeForm.score} onChange={(e) => setGradeForm({ ...gradeForm, score: e.target.value })} /></Field>
            <Field label="Observación" className="span-2"><input className="input" maxLength={500} value={gradeForm.comments} onChange={(e) => setGradeForm({ ...gradeForm, comments: e.target.value })} /></Field>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(attForm)} title="Registrar asistencia" size="sm" onClose={() => setAttForm(null)}
        footer={<><button className="btn btn-secondary" onClick={() => setAttForm(null)}>Cancelar</button><button className="btn btn-primary" form="att-form"><Save /> Guardar</button></>}>
        {attForm && (
          <form id="att-form" className="form-grid" onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run(() => api.post('/attendance', { date: attForm.date, subjectId: attForm.subjectId ? Number(attForm.subjectId) : null, records: [{ studentId: Number(id), status: attForm.status, notes: attForm.notes }] }), 'Asistencia registrada.');
            if (ok) setAttForm(null);
          }}>
            <Field label="Fecha"><input className="input" type="date" required value={attForm.date} onChange={(e) => setAttForm({ ...attForm, date: e.target.value })} /></Field>
            <Field label="Estado"><select className="select" value={attForm.status} onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}>{Object.entries(ATTENDANCE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="Asignatura" className="span-2">
              <select className="select" value={attForm.subjectId} onChange={(e) => setAttForm({ ...attForm, subjectId: e.target.value })}>
                {isOperator && <option value="">Jornada completa</option>}
                {!isOperator && <option value="">Seleccione...</option>}
                {subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </Field>
            <Field label="Nota" className="span-2"><input className="input" value={attForm.notes} onChange={(e) => setAttForm({ ...attForm, notes: e.target.value })} /></Field>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(obsForm)} title={obsForm?.id ? 'Modificar observación' : 'Nueva observación'} size="sm" onClose={() => setObsForm(null)}
        footer={<><button className="btn btn-secondary" onClick={() => setObsForm(null)}>Cancelar</button><button className="btn btn-primary" form="obs-form"><Save /> Guardar</button></>}>
        {obsForm && (
          <form id="obs-form" className="form-grid" onSubmit={async (e) => {
            e.preventDefault();
            const body = { type: obsForm.type, text: obsForm.text, date: obsForm.date };
            const ok = obsForm.id
              ? await run(() => api.put(`/observations/${obsForm.id}`, body), 'Observación modificada.')
              : await run(() => api.post('/observations', { ...body, studentId: Number(id) }), 'Observación registrada.');
            if (ok) setObsForm(null);
          }}>
            <Field label="Tipo"><select className="select" value={obsForm.type} onChange={(e) => setObsForm({ ...obsForm, type: e.target.value })}>{Object.entries(OBSERVATION_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="Fecha"><input className="input" type="date" value={obsForm.date} onChange={(e) => setObsForm({ ...obsForm, date: e.target.value })} /></Field>
            <Field label="Observación" className="span-2"><textarea className="textarea" required rows={4} value={obsForm.text} onChange={(e) => setObsForm({ ...obsForm, text: e.target.value })} /></Field>
          </form>
        )}
      </Modal>

      <ConfirmDialog open={Boolean(confirm)} danger confirmLabel="Eliminar" message={confirm?.msg} onCancel={() => setConfirm(null)} onConfirm={async () => { await confirm.fn(); setConfirm(null); }} />
      <ReportCardViewer card={viewing} onClose={() => setViewing(null)} />
    </>
  );
}
