import { useState } from 'react';
import { Upload } from 'lucide-react';
import { Field, Switch } from './ui.jsx';
import { api, errorMessage } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';

/**
 * Carga de un boletín en PDF. Si `card` existe, reemplaza su archivo;
 * si no, crea el boletín para el estudiante/periodo/año indicados.
 */
export default function ReportCardUploader({ studentId, period, year, card, onDone }) {
  const toast = useToast();
  const [file, setFile] = useState(null);
  const [publish, setPublish] = useState(true);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!file) return;
    if (file.type !== 'application/pdf') {
      toast.error('Solo se permiten archivos PDF.');
      return;
    }
    const fd = new FormData();
    fd.append('file', file);
    setBusy(true);
    try {
      if (card) {
        await api.upload(`/report-cards/${card.id}/file`, fd, 'PUT');
        toast.success('Archivo del boletín reemplazado.');
      } else {
        fd.append('studentId', studentId);
        fd.append('period', period);
        fd.append('year', year);
        fd.append('publish', publish);
        fd.append('replace', 'true');
        await api.upload('/report-cards/upload', fd);
        toast.success('Boletín cargado correctamente.');
      }
      setFile(null);
      e.target.reset();
      onDone?.();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <Field label={card ? 'Nuevo archivo PDF' : 'Archivo PDF del boletín'} hint="Máximo 10 MB. Solo PDF.">
        <input className="input" type="file" accept="application/pdf,.pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} required style={{ paddingTop: 9 }} />
      </Field>
      {!card && <Switch checked={publish} onChange={setPublish} label="Publicar para el estudiante" />}
      <div className="form-actions">
        <button className="btn btn-dark" disabled={busy || !file || (!card && !studentId)}>
          <Upload /> {busy ? 'Cargando...' : card ? 'Reemplazar archivo' : 'Cargar boletín'}
        </button>
      </div>
    </form>
  );
}
