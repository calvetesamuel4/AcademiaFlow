import { Lock } from 'lucide-react';
import { Switch } from '../../../components/ui.jsx';
import { api, errorMessage } from '../../../services/api.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { RULE_CLASS, SEVERITY } from '../../../utils/format.js';

const CATEGORY = {
  profesores: 'Profesores', cursos: 'Cursos', descansos: 'Descansos', asignaturas: 'Asignaturas',
  excepciones: 'Excepciones', grados: 'Grados y jornada', validaciones: 'Validaciones generales',
};

/** 43.13 / 43.14 / 44.12 Interruptores, severidad y tipo de cada regla. */
export default function ValidationsTab({ rules, reload }) {
  const toast = useToast();

  async function update(rule, patch) {
    try {
      await api.put(`/rules/validation/${rule.key}`, patch);
      toast.success(`Regla "${rule.name}" actualizada.`);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const groups = [...new Set(rules.validationRules.map((r) => r.category))];

  return (
    <div className="stack">
      <div className="card">
        <div className="grid grid-4">
          {Object.entries(SEVERITY).map(([k, s]) => (
            <div key={k} className="stack-sm">
              <span className={`badge ${s.badge}`} style={{ alignSelf: 'flex-start' }}>{s.level} · {s.label}</span>
              <span className="small muted">
                {k === 'critical' && 'Conflicto físico. Impide guardar.'}
                {k === 'mandatory' && 'Regla obligatoria. Impide guardar.'}
                {k === 'warning' && 'Advertencia. Permite guardar.'}
                {k === 'info' && 'Información. No bloquea.'}
              </span>
            </div>
          ))}
        </div>
        <hr className="divider" />
        <p className="small muted">Tipos de regla: <span className="badge badge-red">Obligatoria</span> no puede romperse · <span className="badge badge-orange">Restrictiva</span> bloquea, pero admite una excepción manual autorizada · <span className="badge badge-blue">Informativa</span> solo advierte.</p>
      </div>
      {groups.map((g) => (
        <div key={g} className="card">
          <div className="card-header" style={{ marginBottom: 0 }}><h3>{CATEGORY[g] || g}</h3></div>
          {rules.validationRules.filter((r) => r.category === g).map((r) => (
            <div key={r.key} className="rule-row">
              <div className="rr-info">
                <strong>{r.name} {r.severityLocked && <Lock size={13} style={{ verticalAlign: -1, color: 'var(--color-steel)' }} />}</strong>
                <p>{r.description}</p>
                <div className="row" style={{ marginTop: 6, gap: 6 }}>
                  <span className={`badge ${RULE_CLASS[r.ruleClass]?.badge}`}>Regla {RULE_CLASS[r.ruleClass]?.label.toLowerCase()}</span>
                  <span className="badge">{r.key}</span>
                </div>
              </div>
              <div className="rr-controls">
                <select className="select" value={r.severity} disabled={r.severityLocked || !r.enabled} onChange={(e) => update(r, { severity: e.target.value })} aria-label={`Severidad de ${r.name}`}>
                  {r.severityLocked && <option value="critical">Nivel 1 · Crítico</option>}
                  {!r.severityLocked && <option value="mandatory">Nivel 2 · Obligatoria (bloquea)</option>}
                  {!r.severityLocked && <option value="warning">Nivel 3 · Advertencia</option>}
                  {!r.severityLocked && <option value="info">Nivel 4 · Información</option>}
                </select>
                {!r.severityLocked && r.severity === 'mandatory' && (
                  <Switch checked={r.allowException} onChange={(v) => update(r, { allowException: v })} label="Admite excepción" disabled={!r.enabled} />
                )}
                <Switch checked={r.enabled} onChange={(v) => update(r, { enabled: v })} label={r.enabled ? 'Activa' : 'Desactivada'} />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
