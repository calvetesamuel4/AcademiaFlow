import { useEffect, useState } from 'react';
import Modal from './Modal.jsx';
import { Field } from './ui.jsx';
import { api, errorMessage } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { dayLabel, formatDateTime } from '../utils/format.js';

/**
 * 44.16 Crear excepción: permite UNA situación concreta que rompe una regla
 * restrictiva, sin desactivar la regla global. Queda registrada en MySQL.
 */
export default function RuleExceptionModal({ issue, onClose, onCreated }) {
  const { user } = useAuth();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [observation, setObservation] = useState('');
  const [scope, setScope] = useState('block');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setReason('');
    setObservation('');
    setScope('block');
  }, [issue]);

  if (!issue) return null;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/rules/rule-exceptions', {
        ruleKey: issue.ruleKey,
        courseId: issue.courseId,
        dayOfWeek: issue.day,
        blockNumber: scope === 'block' ? issue.block : null,
        subjectId: issue.subjectId,
        reason,
        observation,
      });
      toast.success('Excepción autorizada registrada. La regla global sigue activa.');
      onCreated?.();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title="Crear excepción autorizada"
      onClose={onClose}
      footer={(
        <>
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" form="rule-exception-form" disabled={busy || reason.trim().length < 3}>{busy ? 'Guardando...' : 'Autorizar excepción'}</button>
        </>
      )}
    >
      <form id="rule-exception-form" className="stack" onSubmit={submit}>
        <div className="alert alert-info">
          <div>
            <strong>Regla ignorada: {issue.ruleName}</strong>
            {issue.message}
          </div>
        </div>
        <dl className="kv">
          <dt>Curso</dt><dd>{issue.courseCode}</dd>
          <dt>Asignatura</dt><dd>{issue.subjectName || '—'}</dd>
          <dt>Día</dt><dd>{dayLabel(issue.day)}</dd>
          <dt>Usuario que autoriza</dt><dd>{user?.fullName} ({user?.email})</dd>
          <dt>Fecha</dt><dd>{formatDateTime(new Date())}</dd>
        </dl>
        <Field label="Alcance">
          <select className="select" value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="block">Solo el bloque {issue.block}</option>
            <option value="day">Todo el {dayLabel(issue.day)}</option>
          </select>
        </Field>
        <Field label="Motivo *">
          <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3} maxLength={500} placeholder="Ej. Refuerzo antes de la evaluación institucional" />
        </Field>
        <Field label="Observación">
          <textarea className="textarea" value={observation} onChange={(e) => setObservation(e.target.value)} maxLength={1000} />
        </Field>
      </form>
    </Modal>
  );
}
