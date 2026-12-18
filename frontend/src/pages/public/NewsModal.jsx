import Modal from '../../components/Modal.jsx';
import { formatDate } from '../../utils/format.js';

export default function NewsModal({ news, onClose }) {
  return (
    <Modal open={Boolean(news)} title={news?.title || ''} onClose={onClose}>
      {news && (
        <div className="stack">
          <div className="row">
            <span className="badge badge-yellow">{news.category}</span>
            <span className="small muted">{formatDate(news.date)}</span>
          </div>
          {news.imageUrl && <img src={news.imageUrl} alt="" style={{ borderRadius: 18 }} />}
          <p style={{ whiteSpace: 'pre-line' }}>{news.description}</p>
        </div>
      )}
    </Modal>
  );
}
