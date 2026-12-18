import { AlertTriangle, Coffee, OctagonAlert, Plus, ShieldCheck } from 'lucide-react';
import { softColor } from '../utils/format.js';

const LEVEL = { critical: 3, mandatory: 3, warning: 2, info: 1 };

/** Agrupa las incidencias de validación por bloque (día:bloque) para resaltarlas en la tabla. */
export function indexIssues(validation, courseId) {
  const map = new Map();
  if (!validation) return map;
  const all = [...validation.errors, ...validation.warnings, ...(validation.authorized || [])];
  for (const issue of all) {
    if (!issue.day || !issue.block) continue;
    if (courseId && issue.courseId && issue.courseId !== courseId) continue;
    const key = `${issue.day}:${issue.block}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(issue);
  }
  return map;
}

function slotState(issues) {
  if (!issues?.length) return null;
  const active = issues.filter((i) => !i.authorized);
  if (!active.length) return 'authorized';
  const max = Math.max(...active.map((i) => LEVEL[i.severity] || 0));
  return max >= 3 ? 'conflict' : max === 2 ? 'warning' : null;
}

function Slot({ entry, issues, special, disabled, editable, onClick, proposed }) {
  const state = slotState(issues);
  if (special) return <div className="slot slot-special">{special.name}</div>;
  if (disabled) return <div className="slot slot-disabled">Fuera de jornada</div>;
  if (!entry) {
    return editable ? (
      <button type="button" className="slot slot-empty" style={{ width: '100%', background: 'none' }} onClick={onClick} aria-label="Agregar clase en este bloque">
        <Plus />
      </button>
    ) : <div className="slot slot-empty" />;
  }
  const Icon = state === 'authorized' ? ShieldCheck : state === 'warning' ? AlertTriangle : OctagonAlert;
  const content = (
    <>
      <span className="s-subject">{entry.subjectName}</span>
      {entry.teacherName && <span className="s-teacher">{entry.teacherName}</span>}
      {entry.room && <span className="s-room">{entry.room}</span>}
      {state && (
        <>
          <span className="slot-flag"><Icon /></span>
          <span className="slot-tooltip" role="tooltip">
            {issues.map((i, k) => <span key={k} style={{ display: 'block', marginBottom: 4 }}>{i.authorized ? 'Autorizado: ' : ''}{i.message}</span>)}
          </span>
        </>
      )}
    </>
  );
  const className = `slot slot-filled ${state ? `slot-${state}` : ''} ${proposed ? 'slot-proposed' : ''}`;
  const style = { '--slot-color': entry.subjectColor || '#0071e3', '--slot-bg': softColor(entry.subjectColor, 0.1) };
  return editable ? (
    <button type="button" className={className} style={{ ...style, width: '100%', textAlign: 'left', border: 'none', font: 'inherit' }} onClick={onClick} aria-label={`${entry.subjectName}: editar`}>
      {content}
    </button>
  ) : (
    <div className={className} style={style} tabIndex={state ? 0 : undefined}>{content}</div>
  );
}

/**
 * Tabla de horario semanal (días en columnas, bloques en filas, descansos intercalados).
 * La estructura (horas, bloques, descansos) viene del backend: GET /schedules/timeline/:courseId.
 */
export default function ScheduleGrid({ timeline, entries, issues = new Map(), editable = false, onSlotClick, proposed = false }) {
  if (!timeline) return null;
  const days = timeline.days;
  const reference = days[0];
  const byKey = new Map(entries.map((e) => [`${e.day}:${e.block}`, e]));
  const rows = [];
  const breaksPlaced = new Set();
  const blockCount = timeline.blocksPerDay;

  for (let b = 1; b <= blockCount; b += 1) {
    const refBlock = reference?.blocks[b - 1];
    for (const br of reference?.breaks || []) {
      if (!breaksPlaced.has(br.label) && refBlock && br.end <= refBlock.start) {
        breaksPlaced.add(br.label);
        rows.push({ type: 'break', br });
      }
    }
    rows.push({ type: 'block', block: b, label: refBlock?.label });
  }

  return (
    <>
      <div className={`schedule-scroll has-mobile ${editable ? 'schedule-editable' : ''}`}>
        <table className="schedule-grid">
          <thead>
            <tr>
              <th className="time-col">Bloque</th>
              {days.map((d) => <th key={d.day}>{d.dayName}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (row.type === 'break' ? (
              <tr key={`br-${i}`} className="break-row">
                <td colSpan={days.length + 1}><Coffee />{row.br.name} · {row.br.label}</td>
              </tr>
            ) : (
              <tr key={row.block}>
                <td className="time-col"><strong>Bloque {row.block}</strong>{row.label}</td>
                {days.map((d) => {
                  const info = d.blocks[row.block - 1];
                  const key = `${d.day}:${row.block}`;
                  return (
                    <td key={key}>
                      <Slot
                        entry={byKey.get(key)}
                        issues={issues.get(key)}
                        special={info?.special}
                        disabled={!info}
                        editable={editable}
                        proposed={proposed}
                        onClick={() => onSlotClick?.(d.day, row.block, byKey.get(key))}
                      />
                      {info && info.label !== row.label && <div className="xs muted" style={{ marginTop: 2 }}>{info.label}</div>}
                    </td>
                  );
                })}
              </tr>
            )))}
          </tbody>
        </table>
      </div>

      {/* Vista para celular: lista por día */}
      <div className={`schedule-days ${editable ? 'schedule-editable' : ''}`}>
        {days.map((d) => (
          <div key={d.day} className="card schedule-day">
            <h4>{d.dayName}</h4>
            {d.blocks.map((info) => {
              const key = `${d.day}:${info.block}`;
              const entry = byKey.get(key);
              return (
                <div key={key} className="row" style={{ flexWrap: 'nowrap', alignItems: 'stretch' }}>
                  <span className="xs muted" style={{ width: 96, flex: 'none', paddingTop: 10 }}>B{info.block} · {info.start}</span>
                  <div className="grow">
                    <Slot entry={entry} issues={issues.get(key)} special={info.special} editable={editable} proposed={proposed}
                      onClick={() => onSlotClick?.(d.day, info.block, entry)} />
                  </div>
                </div>
              );
            })}
            {d.breaks.map((br) => <div key={br.label} className="xs muted" style={{ marginTop: 6 }}><Coffee size={13} /> {br.name} · {br.label}</div>)}
          </div>
        ))}
      </div>
    </>
  );
}
