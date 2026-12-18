import { useMemo, useState } from 'react';
import PageHero from './PageHero.jsx';
import NewsModal from './NewsModal.jsx';
import NewsCard from '../../components/NewsCard.jsx';
import Loading from '../../components/Loading.jsx';
import SearchBar from '../../components/SearchBar.jsx';
import FilterBar from '../../components/FilterBar.jsx';
import { EmptyState } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';

export default function NewsPage() {
  const { data, loading, error } = useApi('/news', { initial: [] });
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [open, setOpen] = useState(null);

  const categories = useMemo(() => [...new Set(data.map((n) => n.category))], [data]);
  const filtered = data.filter((n) =>
    (!category || n.category === category) &&
    (!search || `${n.title} ${n.description}`.toLowerCase().includes(search.toLowerCase())));

  return (
    <>
      <PageHero eyebrow="Actualidad" title="Noticias">Lo que pasa en el Instituto Educativo Nuevo Horizonte: logros, procesos institucionales y vida escolar.</PageHero>
      <section className="section">
        <div className="container">
          <FilterBar>
            <SearchBar value={search} onChange={setSearch} placeholder="Buscar noticias" />
            <div className="chip-group">
              <button className={`chip ${!category ? 'active' : ''}`} onClick={() => setCategory('')}>Todas</button>
              {categories.map((c) => <button key={c} className={`chip ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>{c}</button>)}
            </div>
          </FilterBar>
          {loading && <Loading />}
          {error && <div className="alert alert-danger">{error}</div>}
          {!loading && !filtered.length && <EmptyState title="No hay noticias que coincidan" />}
          <div className="grid grid-3">
            {filtered.map((n, i) => <NewsCard key={n.id} news={n} index={i} onOpen={setOpen} />)}
          </div>
        </div>
      </section>
      <NewsModal news={open} onClose={() => setOpen(null)} />
    </>
  );
}
