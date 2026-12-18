import { Clock, MapPin } from 'lucide-react';
import { dateParts, formatDate } from '../utils/format.js';

export default function EventCard({ event }) {
  const { day, month } = dateParts(event.date);
  const past = new Date(`${event.date}T23:59:59`) < new Date();
  return (
    <article className="card event-card">
      <div className="event-date" aria-hidden="true">
        <div className="d">{day}</div>
        <div className="m">{month}</div>
      </div>
      <div className="event-info">
        <div className="row">
          <h3>{event.name}</h3>
          {past && <span className="badge">Finalizado</span>}
        </div>
        <div className="event-meta">
          <span>{formatDate(event.date, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          {event.timeLabel && <span><Clock /> {event.timeLabel}</span>}
          {event.location && <span><MapPin /> {event.location}</span>}
        </div>
        {event.description && <p className="small muted">{event.description}</p>}
      </div>
    </article>
  );
}
