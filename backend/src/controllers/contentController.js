import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { logAction } from '../services/logService.js';
import { notFound } from '../utils/httpError.js';
import { bool, date, email, nullableDate, nullableText, parseId, requiredText } from '../utils/schemas.js';

// ---------------------------------------------------------------------------
// Noticias
// ---------------------------------------------------------------------------
export const newsSchema = z.object({
  title: requiredText(200),
  date,
  category: requiredText(60),
  description: requiredText(5000),
  imageUrl: z.union([z.string().trim().url('URL de imagen inválida').max(400), z.literal(''), z.null()]).optional().transform((v) => v || null),
  published: bool.default(true),
});

const mapNews = (n) => ({
  id: n.id, title: n.title, date: n.date, category: n.category, description: n.description,
  imageUrl: n.image_url, published: n.published, createdAt: n.created_at,
});

export async function listNews(req, res) {
  const all = req.query.all === '1' && req.user?.role === 'operador';
  const limit = Math.min(Number(req.query.limit) || 100, 100);
  const { rows } = await query(
    `SELECT * FROM news ${all ? '' : 'WHERE published = TRUE'} ORDER BY date DESC, id DESC LIMIT $1`,
    [limit],
  );
  res.json(rows.map(mapNews));
}

export async function getNews(req, res) {
  const { rows } = await query('SELECT * FROM news WHERE id = $1 AND published = TRUE', [parseId(req.params.id)]);
  if (!rows[0]) throw notFound('Noticia no encontrada.');
  res.json(mapNews(rows[0]));
}

/** Lee una fila por ID. `table` siempre es un nombre fijo del código. */
async function findById(table, id) {
  const { rows } = await query(`SELECT * FROM ${table} WHERE id = $1`, [id]);
  return rows[0] || null;
}

/** Elimina una fila y devuelve lo que tenía, o null si no existía. */
async function deleteById(table, id) {
  const row = await findById(table, id);
  if (row) await query(`DELETE FROM ${table} WHERE id = $1`, [id]);
  return row;
}

export async function createNews(req, res) {
  const b = req.body;
  const { insertId } = await query(
    `INSERT INTO news (title, date, category, description, image_url, published, author_id) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [b.title, b.date, b.category, b.description, b.imageUrl, b.published, req.user.id],
  );
  await logAction(req, 'NEWS_CREATE', { entity: 'news', entityId: insertId, description: `Noticia creada: ${b.title}` });
  res.status(201).json(mapNews(await findById('news', insertId)));
}

export async function updateNews(req, res) {
  const b = req.body;
  const id = parseId(req.params.id);
  const { rowCount } = await query(
    `UPDATE news SET title = $1, date = $2, category = $3, description = $4, image_url = $5, published = $6, updated_at = NOW()
      WHERE id = $7`,
    [b.title, b.date, b.category, b.description, b.imageUrl, b.published, id],
  );
  if (!rowCount) throw notFound('Noticia no encontrada.');
  await logAction(req, 'NEWS_UPDATE', { entity: 'news', entityId: id, description: `Noticia editada: ${b.title}` });
  res.json(mapNews(await findById('news', id)));
}

export async function deleteNews(req, res) {
  const row = await deleteById('news', parseId(req.params.id));
  if (!row) throw notFound('Noticia no encontrada.');
  await logAction(req, 'NEWS_DELETE', { entity: 'news', entityId: req.params.id, description: `Noticia eliminada: ${row.title}` });
  res.json({ ok: true });
}

// ---------------------------------------------------------------------------
// Eventos
// ---------------------------------------------------------------------------
export const eventSchema = z.object({
  name: requiredText(200),
  date,
  timeLabel: nullableText(40),
  location: nullableText(160),
  description: nullableText(3000),
});

const mapEvent = (e) => ({ id: e.id, name: e.name, date: e.date, timeLabel: e.time_label, location: e.location, description: e.description });

export async function listEvents(req, res) {
  const upcoming = req.query.upcoming === '1';
  const { rows } = await query(
    `SELECT * FROM events ${upcoming ? 'WHERE date >= CURRENT_DATE' : ''} ORDER BY date ${upcoming ? 'ASC' : 'DESC'}, id`,
  );
  res.json(rows.map(mapEvent));
}

export async function createEvent(req, res) {
  const b = req.body;
  const { insertId } = await query(
    'INSERT INTO events (name, date, time_label, location, description) VALUES ($1, $2, $3, $4, $5)',
    [b.name, b.date, b.timeLabel ?? null, b.location ?? null, b.description ?? null],
  );
  await logAction(req, 'EVENT_CREATE', { entity: 'event', entityId: insertId, description: `Evento creado: ${b.name}` });
  res.status(201).json(mapEvent(await findById('events', insertId)));
}

export async function updateEvent(req, res) {
  const b = req.body;
  const id = parseId(req.params.id);
  const { rowCount } = await query(
    `UPDATE events SET name = $1, date = $2, time_label = $3, location = $4, description = $5, updated_at = NOW() WHERE id = $6`,
    [b.name, b.date, b.timeLabel ?? null, b.location ?? null, b.description ?? null, id],
  );
  if (!rowCount) throw notFound('Evento no encontrado.');
  await logAction(req, 'EVENT_UPDATE', { entity: 'event', entityId: id, description: `Evento editado: ${b.name}` });
  res.json(mapEvent(await findById('events', id)));
}

export async function deleteEvent(req, res) {
  const row = await deleteById('events', parseId(req.params.id));
  if (!row) throw notFound('Evento no encontrado.');
  await logAction(req, 'EVENT_DELETE', { entity: 'event', entityId: req.params.id, description: `Evento eliminado: ${row.name}` });
  res.json({ ok: true });
}

// ---------------------------------------------------------------------------
// Avisos
// ---------------------------------------------------------------------------
export const noticeSchema = z.object({
  title: requiredText(200),
  body: requiredText(2000),
  level: z.enum(['info', 'importante', 'urgente']).default('info'),
  startsOn: nullableDate,
  endsOn: nullableDate,
  active: bool.default(true),
});

const mapNotice = (n) => ({ id: n.id, title: n.title, body: n.body, level: n.level, startsOn: n.starts_on, endsOn: n.ends_on, active: n.active });

export async function listNotices(req, res) {
  const all = req.query.all === '1' && req.user?.role === 'operador';
  const { rows } = await query(
    `SELECT * FROM notices
      ${all ? '' : `WHERE active = TRUE AND (starts_on IS NULL OR starts_on <= CURRENT_DATE) AND (ends_on IS NULL OR ends_on >= CURRENT_DATE)`}
      ORDER BY CASE level WHEN 'urgente' THEN 1 WHEN 'importante' THEN 2 ELSE 3 END, created_at DESC`,
  );
  res.json(rows.map(mapNotice));
}

export async function createNotice(req, res) {
  const b = req.body;
  const { insertId } = await query(
    'INSERT INTO notices (title, body, level, starts_on, ends_on, active) VALUES ($1, $2, $3, $4, $5, $6)',
    [b.title, b.body, b.level, b.startsOn, b.endsOn, b.active],
  );
  await logAction(req, 'NOTICE_CREATE', { entity: 'notice', entityId: insertId, description: `Aviso creado: ${b.title}` });
  res.status(201).json(mapNotice(await findById('notices', insertId)));
}

export async function updateNotice(req, res) {
  const b = req.body;
  const id = parseId(req.params.id);
  const { rowCount } = await query(
    'UPDATE notices SET title = $1, body = $2, level = $3, starts_on = $4, ends_on = $5, active = $6 WHERE id = $7',
    [b.title, b.body, b.level, b.startsOn, b.endsOn, b.active, id],
  );
  if (!rowCount) throw notFound('Aviso no encontrado.');
  await logAction(req, 'NOTICE_UPDATE', { entity: 'notice', entityId: id, description: `Aviso editado: ${b.title}` });
  res.json(mapNotice(await findById('notices', id)));
}

export async function deleteNotice(req, res) {
  const row = await deleteById('notices', parseId(req.params.id));
  if (!row) throw notFound('Aviso no encontrado.');
  await logAction(req, 'NOTICE_DELETE', { entity: 'notice', entityId: req.params.id, description: `Aviso eliminado: ${row.title}` });
  res.json({ ok: true });
}

// ---------------------------------------------------------------------------
// Configuración institucional
// ---------------------------------------------------------------------------
const PUBLIC_SETTINGS = ['institution_name', 'institution_short', 'slogan', 'address', 'office_hours', 'facebook_url', 'youtube_url', 'current_period', 'current_year'];

export const settingsSchema = z.object({
  settings: z.record(z.string().regex(/^[a-z_]{2,80}$/), z.string().max(500)),
});

export async function getSettings(req, res) {
  const { rows } = await query('SELECT setting_key, setting_value FROM settings ORDER BY setting_key');
  const isOperator = req.user?.role === 'operador';
  res.json(Object.fromEntries(rows
    .filter((r) => isOperator || PUBLIC_SETTINGS.includes(r.setting_key))
    .map((r) => [r.setting_key, r.setting_value])));
}

export async function updateSettings(req, res) {
  const entries = Object.entries(req.body.settings);
  await withTransaction(async (client) => {
    for (const [key, value] of entries) {
      await client.query(
        'INSERT INTO settings (setting_key, setting_value) VALUES ($1, $2) AS new ON DUPLICATE KEY UPDATE setting_value = new.setting_value',
        [key, value],
      );
    }
  });
  await logAction(req, 'SETTINGS_UPDATE', { entity: 'settings', description: `Configuración actualizada: ${entries.map(([k]) => k).join(', ')}` });
  res.json({ ok: true });
}

// ---------------------------------------------------------------------------
// Contacto
// ---------------------------------------------------------------------------
export const contactSchema = z.object({ name: requiredText(160), email, message: requiredText(3000) });

export async function createContact(req, res) {
  const b = req.body;
  await query('INSERT INTO contact_messages (name, email, message) VALUES ($1, $2, $3)', [b.name, b.email, b.message]);
  res.status(201).json({ ok: true });
}

export async function listContact(_req, res) {
  const { rows } = await query('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 200');
  res.json(rows.map((m) => ({ id: m.id, name: m.name, email: m.email, message: m.message, read: m.is_read, createdAt: m.created_at })));
}

export async function markContact(req, res) {
  await query('UPDATE contact_messages SET is_read = $1 WHERE id = $2', [req.body?.read !== false, parseId(req.params.id)]);
  res.json({ ok: true });
}
