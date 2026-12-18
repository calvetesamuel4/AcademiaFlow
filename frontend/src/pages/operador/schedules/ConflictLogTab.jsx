import { useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import Loading from '../../../components/Loading.jsx';
import { EmptyState } from '../../../components/ui.jsx';
import { useApi } from '../../../hooks/useApi.js';
import { api, errorMessage, qs } from '../../../services/api.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { SEVERITY, formatDateTime } from '../../../utils/format.js';

/** 44.17 Registro de conflictos detectados durante la creación de horarios. */
export default function ConflictLogTab({ courses }) {
  const toast = useToast();
  const [resolved, setResolved] = useState('false');
  const [courseId, setCourseId] = useState('');
  const { data, loading, error, reload } = useApi(`/schedules/conflicts${qs({ resolved, courseId })}`, { initial: [] });

  async function mark(c, value) {
    try {
      await api.patch(`/schedules/conflicts/${c.id}`, { resolved: value });
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <div className="stack">
      <div className="filter-bar">
        <div className="field">
          <label>Estado</label>
          <select className="select" value={resolved} onChange={(e) => setResolved(e.target.value)}>
            <option value="false">Sin solucionar</option>
            <option value="true">Solucionados</option>
            <option value="">Todos</option>
          </select>
        </div>
        <div className="field">
          <label>Curso</label>
          <select className="select" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">Todos</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
          </select>
        </div>
      </div>
      {loading && <Loading />}
      {error && <div className="alert alert-danger">{error}</div>}
      {!loading && !data.length && <div className="card"><EmptyState title="No hay conflictos registrados con este filtro" /></div>}
      {data.length > 0 && (
        <div className="table-wrap">
          <table className="table table-responsive">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>Severidad</th><th>Curso / bloque</th><th>Descripción</th><th>Usuario</th><th>Estado</th><th className="actions" /></tr></thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id}>
                  <td data-label="Fecha" className="nowrap small">{formatDateTime(c.createdAt)}</td>
                  <td data-label="Tipo"><span className="badge">{c.type}</span><div className="cell-sub">{c.operation}</div></td>
                  <td data-label="Severidad"><span className={`badge ${SEVERITY[c.severity]?.badge}`}>{SEVERITY[c.severity]?.label}</span>{c.blocked && <div className="cell-sub">Bloqueó el guardado</div>}</td>
                  <td data-label="Curso / bloque">{c.courseCode || '—'}{c.dayName && <div className="cell-sub">{c.dayName}{c.block ? ` · bloque ${c.block}` : ''}</div>}</td>
                  <td data-label="Descripción" className="small" style={{ maxWidth: 380 }}>{c.description}{c.exceptionId && <div className="cell-sub">Con excepción autorizada #{c.exceptionId}</div>}</td>
                  <td data-label="Usuario" className="small">{c.userEmail || '—'}</td>
                  <td data-label="Estado">{c.resolved ? <span className="badge badge-green">Solucionado</span> : <span className="badge badge-orange">Pendiente</span>}</td>
                  <td className="actions">
                    {c.resolved
                      ? <button className="icon-btn" title="Marcar como pendiente" onClick={() => mark(c, false)} aria-label="Marcar como pendiente"><RotateCcw /></button>
                      : <button className="icon-btn" title="Marcar como solucionado" onClick={() => mark(c, true)} aria-label="Marcar como solucionado"><CheckCircle2 /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
