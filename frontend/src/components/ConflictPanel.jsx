import { AlertTriangle, CheckCircle2, Info, OctagonAlert, ShieldCheck } from 'lucide-react';
import { RULE_CLASS, SEVERITY } from '../utils/format.js';

const ICON = { critical: OctagonAlert, mandatory: OctagonAlert, warning: AlertTriangle, info: Info };

function IssueCard({ issue, onFocus, onCreateException }) {
  const Icon = issue.authorized ? ShieldCheck : ICON[issue.severity] || Info;
  const sev = SEVERITY[issue.severity] || SEVERITY.info;
  const cls = RULE_CLASS[issue.ruleClass];
  return (
    <div className={`issue issue-${issue.authorized ? 'authorized' : issue.severity}`}>
      <Icon />
      <div className="grow">
        <div className="issue-title">
          {issue.ruleName || issue.type}
          {issue.authorized ? <span className="badge badge-green">Excepción autorizada</span> : <span className={`badge ${sev.badge}`}>{sev.level} · {sev.label}</span>}
          {cls && !issue.authorized && <span className={`badge ${cls.badge}`}>Regla {cls.label.toLowerCase()}</span>}
        </div>
        <div className="issue-msg">{issue.message}</div>
        <div className="issue-meta">
          {issue.courseCode && <span>Curso: <strong>{issue.courseCode}</strong></span>}
          {issue.subjectName && <span>Asignatura: <strong>{issue.subjectName}</strong></span>}
          {issue.teacherName && <span>Profesor: <strong>{issue.teacherName}</strong></span>}
          {issue.dayName && <span>Bloque: <strong>{issue.dayName}{issue.block ? ` — ${issue.block}` : ''}{issue.timeRange ? ` (${issue.timeRange})` : ''}</strong></span>}
          {issue.related?.courseCode && <span>Choca con: <strong>{issue.related.courseCode} · {issue.related.subjectName}</strong></span>}
          {issue.exceptionReason && <span>Motivo de la excepción: {issue.exceptionReason}</span>}
        </div>
        {issue.detail && <div className="xs muted" style={{ marginTop: 6 }}>{issue.detail}</div>}
        {issue.solutions?.length > 0 && !issue.authorized && (
          <ul className="issue-solutions">
            {issue.solutions.map((s) => <li key={s}>{s}</li>)}
          </ul>
        )}
        {(onFocus || (onCreateException && issue.exceptionAllowed && !issue.authorized)) && (
          <div className="issue-actions">
            {onFocus && issue.day && <button className="btn btn-secondary btn-sm" onClick={() => onFocus(issue)}>Ver conflicto</button>}
            {onCreateException && issue.exceptionAllowed && !issue.authorized && (
              <button className="btn btn-secondary btn-sm" onClick={() => onCreateException(issue)}><ShieldCheck /> Crear excepción</button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Muestra el resultado estructurado de la validación del backend (sección 44.13).
 * El frontend no decide nada: solo presenta errores, advertencias, información y excepciones.
 */
export default function ConflictPanel({ validation, onFocus, onCreateException, showInfo = true, compact = false }) {
  if (!validation) return null;
  const { errors = [], warnings = [], info = [], authorized = [] } = validation;
  const nothing = !errors.length && !warnings.length && !authorized.length && (!showInfo || !info.length);
  return (
    <div className="validation-panel">
      {!compact && (
        <div className="summary-chips">
          <span className={`badge ${errors.length ? 'badge-red' : 'badge-green'}`}>{errors.length} error(es) que bloquean</span>
          <span className={`badge ${warnings.length ? 'badge-orange' : ''}`}>{warnings.length} advertencia(s)</span>
          {showInfo && <span className="badge badge-blue">{info.length} informativa(s)</span>}
          {authorized.length > 0 && <span className="badge badge-green">{authorized.length} autorizada(s)</span>}
        </div>
      )}
      {nothing && (
        <div className="alert alert-success"><CheckCircle2 /><div><strong>Sin conflictos</strong>El horario cumple todas las reglas activas.</div></div>
      )}
      {errors.map((i, k) => <IssueCard key={`e${k}`} issue={i} onFocus={onFocus} onCreateException={onCreateException} />)}
      {warnings.map((i, k) => <IssueCard key={`w${k}`} issue={i} onFocus={onFocus} onCreateException={onCreateException} />)}
      {authorized.map((i, k) => <IssueCard key={`a${k}`} issue={i} onFocus={onFocus} />)}
      {showInfo && info.map((i, k) => <IssueCard key={`i${k}`} issue={i} onFocus={onFocus} />)}
    </div>
  );
}
