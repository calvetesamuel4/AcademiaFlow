/** Piezas de interfaz pequeñas y reutilizables. */
import { Inbox } from 'lucide-react';

export function PageHeader({ title, description, actions, breadcrumb }) {
  return (
    <div className="page-header">
      <div>
        {breadcrumb && <div className="breadcrumb">{breadcrumb}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, hint }) {
  return (
    <div className="card stat-card">
      {Icon && <span className="stat-icon"><Icon /></span>}
      <span className="stat-value">{value ?? '—'}</span>
      <span className="stat-label">{label}</span>
      {hint && <span className="xs muted">{hint}</span>}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title = 'Sin información', children }) {
  return (
    <div className="empty">
      <Icon />
      <h4>{title}</h4>
      {children && <p className="small">{children}</p>}
    </div>
  );
}

export function Field({ label, hint, error, children, className = '' }) {
  return (
    <div className={`field ${className}`}>
      {label && <label>{label}</label>}
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}

export function Switch({ checked, onChange, label, disabled = false }) {
  return (
    <label className="switch">
      <input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
      <span className="switch-track" aria-hidden="true" />
      {label && <span>{label}</span>}
    </label>
  );
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={active === t.id} className={`tab ${active === t.id ? 'active' : ''}`} onClick={() => onChange(t.id)}>
          {t.icon && <t.icon />} {t.label}
        </button>
      ))}
    </div>
  );
}

export function DayPicker({ value = [], onChange, days = [1, 2, 3, 4, 5, 6] }) {
  const names = { 1: 'Lun', 2: 'Mar', 3: 'Mié', 4: 'Jue', 5: 'Vie', 6: 'Sáb', 7: 'Dom' };
  const toggle = (d) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort());
  return (
    <div className="day-picker">
      {days.map((d) => (
        <button type="button" key={d} className={`chip ${value.includes(d) ? 'active' : ''}`} onClick={() => toggle(d)} aria-pressed={value.includes(d)}>
          {names[d]}
        </button>
      ))}
    </div>
  );
}
