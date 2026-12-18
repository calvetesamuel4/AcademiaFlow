import { ArrowRight } from 'lucide-react';
import { formatDate } from '../utils/format.js';
import campus from '../assets/brand/campus-fachada.jpg';
import courts from '../assets/brand/canchas.jpg';
import classroom from '../assets/brand/aula-docente.jpg';
import library from '../assets/brand/aula-biblioteca.jpg';
import group from '../assets/brand/aula-grupo.jpg';

const NEWS_IMAGES = [campus, courts, classroom, library, group];

/** Tarjeta de noticia. Sin imagen propia usa las fotos institucionales. */
export default function NewsCard({ news, onOpen, index = 0 }) {
  const image = news.imageUrl || NEWS_IMAGES[index % NEWS_IMAGES.length];
  return (
    <article className="card card-link news-card">
      <div className="news-media">
        <img src={image} alt="" loading="lazy" />
      </div>
      <div className="news-body">
        <div className="row">
          <span className="badge badge-yellow">{news.category}</span>
          <span className="xs muted">{formatDate(news.date)}</span>
        </div>
        <h3>{news.title}</h3>
        <p>{news.description.length > 160 ? `${news.description.slice(0, 160)}...` : news.description}</p>
        {onOpen && (
          <div className="news-foot">
            <button className="btn btn-ghost btn-sm" onClick={() => onOpen(news)}>Leer más <ArrowRight /></button>
          </div>
        )}
      </div>
    </article>
  );
}
