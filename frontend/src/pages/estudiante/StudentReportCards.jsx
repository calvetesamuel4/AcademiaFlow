import { useState } from 'react';
import { Download, Eye, FileText } from 'lucide-react';
import { EmptyState, PageHeader } from '../../components/ui.jsx';
import Loading from '../../components/Loading.jsx';
import ReportCardViewer, { downloadReportCard } from '../../components/ReportCardViewer.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDateTime } from '../../utils/format.js';

/** "Mis boletines": el backend solo devuelve los boletines publicados del estudiante de la sesión. */
export default function StudentReportCards() {
  const toast = useToast();
  const { data, loading, error } = useApi('/report-cards', { initial: [] });
  const [viewing, setViewing] = useState(null);

  return (
    <>
      <PageHeader title="Mis boletines" description="Boletines publicados por la institución para cada periodo académico." />
      {loading && <Loading />}
      {error && <div className="alert alert-danger">{error}</div>}
      {!loading && !data.length && <div className="card"><EmptyState icon={FileText} title="Aún no tienes boletines publicados">Cuando la institución publique un boletín aparecerá aquí.</EmptyState></div>}
      <div className="grid grid-2">
        {data.map((c) => (
          <div key={c.id} className="card stack-sm">
            <div className="row-between">
              <h3>Periodo {c.period}</h3>
              <span className="badge badge-green">{c.status}</span>
            </div>
            <dl className="kv">
              <dt>Año</dt><dd>{c.year}</dd>
              <dt>Fecha</dt><dd>{formatDateTime(c.generatedAt)}</dd>
              <dt>Curso</dt><dd>{c.courseCode || '—'}</dd>
            </dl>
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn btn-primary btn-sm" onClick={() => setViewing(c)}><Eye /> Ver boletín</button>
              {c.file && <button className="btn btn-secondary btn-sm" onClick={() => downloadReportCard(c, toast)}><Download /> Descargar</button>}
            </div>
          </div>
        ))}
      </div>
      <ReportCardViewer card={viewing} onClose={() => setViewing(null)} />
    </>
  );
}
