import { useState } from 'react';
import PageHero from './PageHero.jsx';
import TeacherCard from '../../components/TeacherCard.jsx';
import Loading from '../../components/Loading.jsx';
import SearchBar from '../../components/SearchBar.jsx';
import FilterBar from '../../components/FilterBar.jsx';
import { EmptyState } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';

export default function TeachersPage() {
  const { data, loading, error } = useApi('/teachers/public', { initial: [] });
  const [search, setSearch] = useState('');
  const filtered = data.filter((t) =>
    `${t.fullName} ${t.specialty} ${t.subjects.map((s) => s.name).join(' ')}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <>
      <PageHero eyebrow="Comunidad" title="Docentes">El equipo que acompaña la formación de nuestros estudiantes de secundaria y media.</PageHero>
      <section className="section">
        <div className="container">
          <FilterBar><SearchBar value={search} onChange={setSearch} placeholder="Buscar por nombre o asignatura" /></FilterBar>
          {loading && <Loading />}
          {error && <div className="alert alert-danger">{error}</div>}
          {!loading && !filtered.length && <EmptyState title="No se encontraron docentes" />}
          <div className="grid grid-3">
            {filtered.map((t) => <TeacherCard key={t.id} teacher={t} />)}
          </div>
        </div>
      </section>
    </>
  );
}
