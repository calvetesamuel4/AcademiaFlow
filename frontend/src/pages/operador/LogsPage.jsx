import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { EmptyState, PageHeader } from '../../components/ui.jsx';
import SearchBar from '../../components/SearchBar.jsx';
import FilterBar from '../../components/FilterBar.jsx';
import Loading from '../../components/Loading.jsx';
import { useApi, useDebounce } from '../../hooks/useApi.js';
import { qs } from '../../services/api.js';
import { formatDateTime } from '../../utils/format.js';

export default function LogsPage() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const { data, loading, error } = useApi(`/logs${qs({ page, pageSize: 10, action, search: debounced })}`);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHeader title="Registros" description="Acciones importantes: ingresos, cambios de usuarios, notas, boletines, horarios y reglas." />
      <FilterBar>
        <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Buscar en la descripción o el usuario" />
        <select className="select" style={{ width: 240 }} value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} aria-label="Filtrar por acción">
          <option value="">Todas las acciones</option>
          {(data?.actions || []).map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </FilterBar>
      {loading && !data && <Loading />}
      {error && <div className="alert alert-danger">{error}</div>}
      {data && (!data.items.length ? <EmptyState title="Sin registros" /> : (
        <div className="stack">
          <div className="table-wrap">
            <table className="table table-responsive">
              <thead><tr><th>Fecha</th><th>Acción</th><th>Descripción</th><th>Usuario</th><th>IP</th></tr></thead>
              <tbody>
                {data.items.map((l) => (
                  <tr key={l.id}>
                    <td data-label="Fecha" className="nowrap small">{formatDateTime(l.createdAt)}</td>
                    <td data-label="Acción"><span className="badge badge-dark">{l.action}</span></td>
                    <td data-label="Descripción" className="small">{l.description}</td>
                    <td data-label="Usuario" className="small">{l.userEmail || 'sistema'}{l.role && <div className="cell-sub">{l.role}</div>}</td>
                    <td data-label="IP" className="xs muted">{l.ip || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row logs-pagination" style={{ justifyContent: 'center' }}>
            <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft /> Anterior</button>
            <span className="small muted">Página {page} de {pages} · {data.total} registros</span>
            <button className="btn btn-secondary btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Siguiente <ChevronRight /></button>
          </div>
        </div>
      ))}
    </>
  );
}
