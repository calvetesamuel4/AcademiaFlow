import { useState } from 'react';
import PageHero from './PageHero.jsx';
import EventCard from '../../components/EventCard.jsx';
import Loading from '../../components/Loading.jsx';
import { EmptyState, Tabs } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';

export default function EventsPage() {
  const { data, loading, error } = useApi('/events', { initial: [] });
  const [tab, setTab] = useState('proximos');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = data.filter((e) => new Date(`${e.date}T12:00:00`) >= today).sort((a, b) => a.date.localeCompare(b.date));
  const past = data.filter((e) => new Date(`${e.date}T12:00:00`) < today);
  const list = tab === 'proximos' ? upcoming : past;

  return (
    <>
      <PageHero eyebrow="Agenda institucional" title="Eventos">Reuniones, jornadas académicas, actividades culturales y fechas importantes del año escolar.</PageHero>
      <section className="section">
        <div className="container stack">
          <Tabs tabs={[{ id: 'proximos', label: `Próximos (${upcoming.length})` }, { id: 'pasados', label: `Realizados (${past.length})` }]} active={tab} onChange={setTab} />
          {loading && <Loading />}
          {error && <div className="alert alert-danger">{error}</div>}
          {!loading && !list.length && <EmptyState title={tab === 'proximos' ? 'No hay eventos próximos' : 'No hay eventos anteriores'} />}
          <div className="grid grid-2">
            {list.map((e) => <EventCard key={e.id} event={e} />)}
          </div>
        </div>
      </section>
    </>
  );
}
