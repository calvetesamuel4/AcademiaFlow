import { useState } from 'react';
import { Bell, Newspaper, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { EmptyState, Field, PageHeader, Switch, Tabs } from '../../components/ui.jsx';
import Modal from '../../components/Modal.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import Loading from '../../components/Loading.jsx';
import { useApi } from '../../hooks/useApi.js';
import { api, errorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate, todayISO } from '../../utils/format.js';

const EMPTY_NEWS = { title: '', date: todayISO(), category: 'Institucional', description: '', imageUrl: '', published: true };
const EMPTY_NOTICE = { title: '', body: '', level: 'info', startsOn: '', endsOn: '', active: true };

function useCrud(path, label) {
  const toast = useToast();
  const list = useApi(`${path}?all=1`, { initial: [] });
  async function save(item) {
    try {
      if (item.id) await api.put(`${path}/${item.id}`, item);
      else await api.post(path, item);
      toast.success(`${label} guardado(a).`);
      list.reload();
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      return false;
    }
  }
  async function remove(item) {
    try {
      await api.del(`${path}/${item.id}`);
      toast.success(`${label} eliminado(a).`);
      list.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }
  return { list, save, remove };
}

export default function NewsManager() {
  const [tab, setTab] = useState('news');
  const news = useCrud('/news', 'Noticia');
  const notices = useCrud('/notices', 'Aviso');
  const [newsForm, setNewsForm] = useState(null);
  const [noticeForm, setNoticeForm] = useState(null);
  const [deleting, setDeleting] = useState(null);

  return (
    <>
      <PageHeader title="Noticias y avisos" description="Contenido publicado en el sitio institucional."
        actions={tab === 'news'
          ? <button className="btn btn-primary" onClick={() => setNewsForm(EMPTY_NEWS)}><Plus /> Nueva noticia</button>
          : <button className="btn btn-primary" onClick={() => setNoticeForm(EMPTY_NOTICE)}><Plus /> Nuevo aviso</button>} />
      <div className="stack">
        <Tabs tabs={[{ id: 'news', label: 'Noticias', icon: Newspaper }, { id: 'notices', label: 'Avisos', icon: Bell }]} active={tab} onChange={setTab} />
        {tab === 'news' && (news.list.loading ? <Loading /> : !news.list.data.length ? <EmptyState title="Sin noticias" /> : (
          <div className="table-wrap">
            <table className="table table-responsive">
              <thead><tr><th>Título</th><th>Categoría</th><th>Fecha</th><th>Estado</th><th className="actions" /></tr></thead>
              <tbody>
                {news.list.data.map((n) => (
                  <tr key={n.id}>
                    <td data-label="Título"><div className="cell-title">{n.title}</div><div className="cell-sub">{n.description.slice(0, 90)}...</div></td>
                    <td data-label="Categoría"><span className="badge badge-yellow">{n.category}</span></td>
                    <td data-label="Fecha">{formatDate(n.date)}</td>
                    <td data-label="Estado"><span className={`badge ${n.published ? 'badge-green' : ''}`}>{n.published ? 'Publicada' : 'Borrador'}</span></td>
                    <td className="actions">
                      <button className="icon-btn" onClick={() => setNewsForm({ ...n, imageUrl: n.imageUrl || '' })} aria-label="Editar"><Pencil /></button>
                      <button className="icon-btn danger" onClick={() => setDeleting({ kind: 'news', item: n })} aria-label="Eliminar"><Trash2 /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
        {tab === 'notices' && (notices.list.loading ? <Loading /> : !notices.list.data.length ? <EmptyState title="Sin avisos" /> : (
          <div className="table-wrap">
            <table className="table table-responsive">
              <thead><tr><th>Aviso</th><th>Nivel</th><th>Vigencia</th><th>Estado</th><th className="actions" /></tr></thead>
              <tbody>
                {notices.list.data.map((n) => (
                  <tr key={n.id}>
                    <td data-label="Aviso"><div className="cell-title">{n.title}</div><div className="cell-sub">{n.body}</div></td>
                    <td data-label="Nivel"><span className={`badge ${n.level === 'urgente' ? 'badge-red' : n.level === 'importante' ? 'badge-yellow' : 'badge-blue'}`}>{n.level}</span></td>
                    <td data-label="Vigencia" className="small">{n.startsOn ? formatDate(n.startsOn) : 'Siempre'} – {n.endsOn ? formatDate(n.endsOn) : 'sin fin'}</td>
                    <td data-label="Estado"><span className={`badge ${n.active ? 'badge-green' : ''}`}>{n.active ? 'Activo' : 'Inactivo'}</span></td>
                    <td className="actions">
                      <button className="icon-btn" onClick={() => setNoticeForm({ ...n, startsOn: n.startsOn || '', endsOn: n.endsOn || '' })} aria-label="Editar"><Pencil /></button>
                      <button className="icon-btn danger" onClick={() => setDeleting({ kind: 'notice', item: n })} aria-label="Eliminar"><Trash2 /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      <Modal open={Boolean(newsForm)} title={newsForm?.id ? 'Editar noticia' : 'Nueva noticia'} onClose={() => setNewsForm(null)}
        footer={<><button className="btn btn-secondary" onClick={() => setNewsForm(null)}>Cancelar</button><button className="btn btn-primary" form="news-form"><Save /> Guardar</button></>}>
        {newsForm && (
          <form id="news-form" className="form-grid" onSubmit={async (e) => { e.preventDefault(); if (await news.save(newsForm)) setNewsForm(null); }}>
            <Field label="Título" className="span-2"><input className="input" required value={newsForm.title} onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })} /></Field>
            <Field label="Fecha"><input className="input" type="date" required value={newsForm.date} onChange={(e) => setNewsForm({ ...newsForm, date: e.target.value })} /></Field>
            <Field label="Categoría"><input className="input" required list="news-categories" value={newsForm.category} onChange={(e) => setNewsForm({ ...newsForm, category: e.target.value })} /></Field>
            <datalist id="news-categories"><option value="Institucional" /><option value="Academico" /><option value="Cultural" /><option value="Deportes" /></datalist>
            <Field label="Descripción" className="span-2"><textarea className="textarea" rows={6} required value={newsForm.description} onChange={(e) => setNewsForm({ ...newsForm, description: e.target.value })} /></Field>
            <Field label="URL de imagen (opcional)" className="span-2" hint="Si se deja vacía se usan las fotos institucionales."><input className="input" type="url" value={newsForm.imageUrl} onChange={(e) => setNewsForm({ ...newsForm, imageUrl: e.target.value })} /></Field>
            <div className="span-2"><Switch checked={newsForm.published} onChange={(v) => setNewsForm({ ...newsForm, published: v })} label="Publicada" /></div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(noticeForm)} title={noticeForm?.id ? 'Editar aviso' : 'Nuevo aviso'} onClose={() => setNoticeForm(null)}
        footer={<><button className="btn btn-secondary" onClick={() => setNoticeForm(null)}>Cancelar</button><button className="btn btn-primary" form="notice-form"><Save /> Guardar</button></>}>
        {noticeForm && (
          <form id="notice-form" className="form-grid" onSubmit={async (e) => { e.preventDefault(); if (await notices.save(noticeForm)) setNoticeForm(null); }}>
            <Field label="Título" className="span-2"><input className="input" required value={noticeForm.title} onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })} /></Field>
            <Field label="Mensaje" className="span-2"><textarea className="textarea" rows={4} required value={noticeForm.body} onChange={(e) => setNoticeForm({ ...noticeForm, body: e.target.value })} /></Field>
            <Field label="Nivel"><select className="select" value={noticeForm.level} onChange={(e) => setNoticeForm({ ...noticeForm, level: e.target.value })}><option value="info">Información</option><option value="importante">Importante</option><option value="urgente">Urgente</option></select></Field>
            <div />
            <Field label="Desde"><input className="input" type="date" value={noticeForm.startsOn} onChange={(e) => setNoticeForm({ ...noticeForm, startsOn: e.target.value })} /></Field>
            <Field label="Hasta"><input className="input" type="date" value={noticeForm.endsOn} onChange={(e) => setNoticeForm({ ...noticeForm, endsOn: e.target.value })} /></Field>
            <div className="span-2"><Switch checked={noticeForm.active} onChange={(v) => setNoticeForm({ ...noticeForm, active: v })} label="Activo" /></div>
          </form>
        )}
      </Modal>

      <ConfirmDialog open={Boolean(deleting)} danger title="Eliminar" confirmLabel="Eliminar" onCancel={() => setDeleting(null)}
        onConfirm={async () => { await (deleting.kind === 'news' ? news : notices).remove(deleting.item); setDeleting(null); }}
        message={`Se eliminará "${deleting?.item.title}".`} />
    </>
  );
}
