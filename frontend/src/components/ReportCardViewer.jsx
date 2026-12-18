import { useEffect, useState } from 'react';
import { Download, FileText, LayoutList } from 'lucide-react';
import Modal from './Modal.jsx';
import ReportCard from './ReportCard.jsx';
import Loading from './Loading.jsx';
import { Tabs } from './ui.jsx';
import { api, errorMessage } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';

/** Descarga el PDF del boletín (con la sesión actual) y lo guarda en el equipo. */
export async function downloadReportCard(card, toast) {
  try {
    const blob = await api.blob(`/report-cards/${card.id}/file?download=1`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = card.file?.name || `Boletin_P${card.period}_${card.year}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch (err) {
    toast.error(errorMessage(err));
  }
}

/** Visor del boletín: versión HTML (datos) y PDF (archivo generado o cargado). */
export default function ReportCardViewer({ card, onClose }) {
  const toast = useToast();
  const [detail, setDetail] = useState(null);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [tab, setTab] = useState('pdf');
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!card) return undefined;
    let url = null;
    setDetail(null);
    setPdfUrl(null);
    setError(null);
    setTab(card.file ? 'pdf' : 'html');
    api.get(`/report-cards/${card.id}`).then(setDetail).catch((err) => setError(errorMessage(err)));
    if (card.file) {
      api.blob(`/report-cards/${card.id}/file`)
        .then((blob) => { url = URL.createObjectURL(blob); setPdfUrl(url); })
        .catch((err) => setError(errorMessage(err)));
    }
    return () => url && URL.revokeObjectURL(url);
  }, [card]);

  if (!card) return null;
  return (
    <Modal
      open
      size="lg"
      title={`Boletín — Periodo ${card.period} · ${card.year}`}
      onClose={onClose}
      footer={(
        <>
          <button className="btn btn-secondary" onClick={onClose}>Cerrar</button>
          {card.file && <button className="btn btn-primary" onClick={() => downloadReportCard(card, toast)}><Download /> Descargar PDF</button>}
        </>
      )}
    >
      <div className="stack">
        <Tabs
          tabs={[
            ...(card.file ? [{ id: 'pdf', label: 'Documento PDF', icon: FileText }] : []),
            { id: 'html', label: 'Resumen de datos', icon: LayoutList },
          ]}
          active={tab}
          onChange={setTab}
        />
        {error && <div className="alert alert-danger">{error}</div>}
        {tab === 'pdf' && (pdfUrl ? (
          <iframe title="Boletín en PDF" src={pdfUrl} style={{ width: '100%', height: '70vh', border: '1px solid var(--color-line)', borderRadius: 16 }} />
        ) : !error && <Loading label="Cargando PDF..." />)}
        {tab === 'html' && (detail ? <ReportCard content={detail.content} /> : !error && <Loading />)}
      </div>
    </Modal>
  );
}
