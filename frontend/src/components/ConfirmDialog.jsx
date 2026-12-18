import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import Modal from './Modal.jsx';

export default function ConfirmDialog({ open, title = 'Confirmar acción', message, confirmLabel = 'Confirmar', danger = false, onConfirm, onCancel, children }) {
  const [busy, setBusy] = useState(false);

  async function handleConfirm() {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title={title}
      onClose={busy ? undefined : onCancel}
      size="sm"
      footer={(
        <>
          <button className="btn btn-secondary" onClick={onCancel} disabled={busy}>Cancelar</button>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={handleConfirm} disabled={busy}>
            {busy ? 'Procesando...' : confirmLabel}
          </button>
        </>
      )}
    >
      <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
        <AlertTriangle style={{ color: danger ? 'var(--color-danger)' : 'var(--color-warning)', flex: 'none', width: 22, height: 22 }} />
        <div className="stack-sm">
          {message && <p>{message}</p>}
          {children}
        </div>
      </div>
    </Modal>
  );
}
