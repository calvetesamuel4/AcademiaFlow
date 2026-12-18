import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

const ICONS = { success: CheckCircle2, error: XCircle, warning: AlertTriangle, info: Info };

export default function Toast({ type = 'info', message, onClose }) {
  const Icon = ICONS[type] || Info;
  return (
    <div className={`toast toast-${type}`}>
      <Icon />
      <span className="grow">{message}</span>
      <button className="icon-btn" style={{ width: 24, height: 24, color: '#ccc' }} onClick={onClose} aria-label="Cerrar notificación">
        <X />
      </button>
    </div>
  );
}
