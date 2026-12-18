import { useEffect, useState } from 'react';
import { Download, Eye, FileCog, FileText, RefreshCw, Trash2, Upload } from 'lucide-react';
import { EmptyState, Field, PageHeader, Switch } from '../../components/ui.jsx';
import SearchBar from '../../components/SearchBar.jsx';
import Loading from '../../components/Loading.jsx';
import Modal from '../../components/Modal.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import ReportCardViewer, { downloadReportCard } from '../../components/ReportCardViewer.jsx';
import ReportCardUploader from '../../components/ReportCardUploader.jsx';
import { useApi, useDebounce } from '../../hooks/useApi.js';
import { api, errorMessage, qs } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { fileSize, formatDateTime } from '../../utils/format.js';

/** Módulo de boletines del operador: buscar estudiante, generar, cargar, reemplazar, publicar y eliminar. */
export default function ReportCardsManager() {
  const toast = useToast();
  const settings = useApi('/settings', { initial: {} });
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const students = useApi(`/students${qs({ search: debounced })}`, { initial: [] });
  const [student, setStudent] = useState(null);
  const cards = useApi(student ? `/report-cards?studentId=${student.id}` : '/report-cards', { initial: [] });
  const [period, setPeriod] = useState(1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [publish, setPublish] = useState(true);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [replacing, setReplacing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [conflict, setConflict] = useState(false);

  useEffect(() => {
    if (settings.data.current_period) setPeriod(Number(settings.data.current_period));
    if (settings.data.current_year) setYear(Number(settings.data.current_year));
  }, [settings.data]);

  const existing = student ? cards.data.find((c) => c.period === Number(period) && c.year === Number(year)) : null;

  async function generate(replace = false) {
    setBusy(true);
    try {
      await api.post('/report-cards/generate', { studentId: student.id, period: Number(period), year: Number(year), publish, replace });
      toast.success(replace ? 'Boletín regenerado con los datos actuales.' : 'Boletín generado en PDF.');
      setConflict(false);
      cards.reload();
    } catch (err) {
      if (err.status === 409) setConflict(true);
      else toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus(card) {
    try {
      await api.put(`/report-cards/${card.id}`, { status: card.status === 'publicado' ? 'borrador' : 'publicado' });
      cards.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function confirmDelete() {
    try {
      await api.del(`/report-cards/${deleting.id}`);
      toast.success('Boletín eliminado.');
      setDeleting(null);
      cards.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader title="Boletines" description="Generación en PDF a partir de las calificaciones, asistencia y observaciones registradas, o carga de un PDF existente." />
      <div className="grid split-1-2" style={{ alignItems: 'start' }}>
        <div className="card stack">
          <h3>1. Buscar estudiante</h3>
          <SearchBar value={search} onChange={setSearch} placeholder="Nombre, código o correo" />
          <div className="stack-sm" style={{ maxHeight: 380, overflowY: 'auto' }}>
            {students.loading && <Loading />}
            {students.data.map((s) => (
              <button key={s.id} type="button" className={`chip ${student?.id === s.id ? 'active' : ''}`} style={{ textAlign: 'left', borderRadius: 16 }} onClick={() => setStudent(s)}>
                <strong>{s.fullName}</strong><br /><span className="xs" style={{ opacity: 0.7 }}>{s.code} · {s.courseCode || 'sin curso'}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          <div className="card stack">
            <h3>2. Periodo académico</h3>
            {!student ? <p className="muted small">Seleccione un estudiante para generar o cargar su boletín.</p> : (
              <>
                <div className="alert alert-info"><FileText /><div><strong>{student.fullName}</strong>{student.code} · {student.courseCode || 'sin curso'}</div></div>
                <div className="form-grid">
                  <Field label="Periodo"><select className="select" value={period} onChange={(e) => { setPeriod(e.target.value); setConflict(false); }}>{[1, 2, 3, 4].map((p) => <option key={p} value={p}>Periodo {p}</option>)}</select></Field>
                  <Field label="Año"><input className="input" type="number" min={2000} max={2100} value={year} onChange={(e) => { setYear(e.target.value); setConflict(false); }} /></Field>
                </div>
                <Switch checked={publish} onChange={setPublish} label="Publicar para el estudiante al generar" />
                {existing && <div className="alert alert-warning"><div>Ya existe un boletín de este periodo ({existing.source}, {existing.status}). Generar o cargar lo reemplazará.</div></div>}
                <div className="form-actions">
                  <button className="btn btn-primary" disabled={busy} onClick={() => generate(Boolean(existing))}><FileCog /> {busy ? 'Generando...' : existing ? 'Regenerar boletín' : 'Generar boletín'}</button>
                </div>
                {conflict && <div className="alert alert-warning"><div>Ya existe un boletín. <button className="btn btn-ghost btn-sm" onClick={() => generate(true)}>Reemplazarlo</button></div></div>}
                <hr className="divider" />
                <h4>O cargar un PDF</h4>
                <ReportCardUploader studentId={student.id} period={period} year={year} onDone={cards.reload} />
              </>
            )}
          </div>

          <div className="card">
            <div className="card-header"><h3>{student ? `Boletines de ${student.fullName}` : 'Boletines recientes'}</h3><button className="btn btn-ghost btn-sm" onClick={cards.reload}><RefreshCw /> Actualizar</button></div>
            {cards.loading ? <Loading /> : !cards.data.length ? <EmptyState icon={FileText} title="Sin boletines" /> : (
              <div className="table-wrap">
                <table className="table table-responsive">
                  <thead><tr>{!student && <th>Estudiante</th>}<th>Periodo</th><th>Origen</th><th>Fecha</th><th>Estado</th><th className="actions">Acciones</th></tr></thead>
                  <tbody>
                    {cards.data.map((c) => (
                      <tr key={c.id}>
                        {!student && <td data-label="Estudiante"><div className="cell-title">{c.studentName}</div><div className="cell-sub">{c.courseCode}</div></td>}
                        <td data-label="Periodo">P{c.period} · {c.year}</td>
                        <td data-label="Origen"><span className="badge">{c.source}</span>{c.file && <div className="cell-sub">{fileSize(c.file.size)}</div>}</td>
                        <td data-label="Fecha" className="small">{formatDateTime(c.generatedAt)}</td>
                        <td data-label="Estado"><button className={`badge ${c.status === 'publicado' ? 'badge-green' : 'badge-orange'}`} style={{ border: 'none', cursor: 'pointer' }} onClick={() => toggleStatus(c)} title="Cambiar estado">{c.status}</button></td>
                        <td className="actions">
                          <button className="icon-btn" onClick={() => setViewing(c)} aria-label="Ver boletín" title="Ver"><Eye /></button>
                          {c.file && <button className="icon-btn" onClick={() => downloadReportCard(c, toast)} aria-label="Descargar" title="Descargar"><Download /></button>}
                          <button className="icon-btn" onClick={() => setReplacing(c)} aria-label="Reemplazar archivo" title="Reemplazar archivo"><Upload /></button>
                          <button className="icon-btn danger" onClick={() => setDeleting(c)} aria-label="Eliminar" title="Eliminar"><Trash2 /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      <ReportCardViewer card={viewing} onClose={() => setViewing(null)} />
      <Modal open={Boolean(replacing)} title="Reemplazar archivo del boletín" size="sm" onClose={() => setReplacing(null)}>
        {replacing && <ReportCardUploader card={replacing} onDone={() => { setReplacing(null); cards.reload(); }} />}
      </Modal>
      <ConfirmDialog open={Boolean(deleting)} danger title="Eliminar boletín" confirmLabel="Eliminar" onCancel={() => setDeleting(null)} onConfirm={confirmDelete}
        message={`Se eliminará el boletín del periodo ${deleting?.period}-${deleting?.year} y sus archivos.`} />
    </>
  );
}
