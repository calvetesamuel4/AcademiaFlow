import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { assertCanViewStudent, teacherCourseIds } from '../services/accessService.js';
import { logAction } from '../services/logService.js';
import { REPORT_DIR, buildReportContent, removeStoredFile, renderReportPdf } from '../services/reportCardService.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/httpError.js';
import { bool, id, nullableText, parseId } from '../utils/schemas.js';

const period = z.coerce.number().int().min(1).max(4);
const year = z.coerce.number().int().min(2000).max(2100);

export const generateSchema = z.object({
  studentId: id, period, year,
  publish: bool.default(true),
  replace: bool.default(false),
  notes: nullableText(500),
});
export const uploadSchema = generateSchema;
export const updateSchema = z.object({ status: z.enum(['borrador', 'publicado']).optional(), notes: nullableText(500) });

/** Carga de archivos: solo PDF, nombre aleatorio, tamaño limitado. */
export const upload = multer({
  storage: multer.diskStorage({
    destination: REPORT_DIR,
    filename: (_req, _file, cb) => cb(null, `${crypto.randomUUID()}.pdf`),
  }),
  limits: { fileSize: env.maxUploadMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = file.mimetype === 'application/pdf' && path.extname(file.originalname).toLowerCase() === '.pdf';
    cb(ok ? null : badRequest('Solo se permiten archivos PDF.'), ok);
  },
});

const SELECT = `
  SELECT rc.id, rc.student_id, su.full_name AS student_name, st.code AS student_code, c.code AS course_code,
         rc.period, rc.year, rc.status, rc.source, rc.notes, rc.generated_at, rc.updated_at, gu.full_name AS generated_by_name,
         f.id AS file_id, f.original_name, f.size_bytes, f.uploaded_at
    FROM report_cards rc
    JOIN students st ON st.id = rc.student_id JOIN users su ON su.id = st.user_id
    LEFT JOIN courses c ON c.id = st.course_id
    LEFT JOIN users gu ON gu.id = rc.generated_by
    LEFT JOIN report_card_files f ON f.report_card_id = rc.id AND f.is_current = TRUE`;

const map = (r) => ({
  id: r.id, studentId: r.student_id, studentName: r.student_name, studentCode: r.student_code, courseCode: r.course_code,
  period: r.period, year: r.year, status: r.status, source: r.source, notes: r.notes,
  generatedAt: r.generated_at, updatedAt: r.updated_at, generatedBy: r.generated_by_name,
  file: r.file_id ? { id: r.file_id, name: r.original_name, size: r.size_bytes, uploadedAt: r.uploaded_at } : null,
});

async function loadCard(cardId) {
  const { rows } = await query(`${SELECT} WHERE rc.id = $1`, [cardId]);
  if (!rows[0]) throw notFound('Boletín no encontrado.');
  return rows[0];
}

/** Acceso: estudiante solo los suyos y publicados; profesor los de sus cursos; operador todos. */
async function assertCanSee(user, card) {
  await assertCanViewStudent(user, card.student_id);
  if (user.role === 'estudiante' && card.status !== 'publicado') throw forbidden('El boletín aún no está publicado.');
}

export async function list(req, res) {
  const params = [];
  const where = [];
  if (req.user.role === 'estudiante') {
    params.push(req.user.studentId);
    where.push(`rc.student_id = $${params.length}`, `rc.status = 'publicado'`);
  } else if (req.user.role === 'profesor') {
    params.push(await teacherCourseIds(req.user.teacherId));
    where.push(`st.course_id IN ($${params.length})`);
  }
  if (req.query.studentId) {
    params.push(parseId(req.query.studentId));
    where.push(`rc.student_id = $${params.length}`);
  }
  if (req.query.year) {
    params.push(Number(req.query.year));
    where.push(`rc.year = $${params.length}`);
  }
  const { rows } = await query(`${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY rc.year DESC, rc.period DESC, su.full_name`, params);
  res.json(rows.map(map));
}

export async function get(req, res) {
  const card = await loadCard(parseId(req.params.id));
  await assertCanSee(req.user, card);
  const { rows } = await query('SELECT content FROM report_cards WHERE id = $1', [card.id]);
  res.json({ ...map(card), content: rows[0].content });
}

export async function file(req, res) {
  const card = await loadCard(parseId(req.params.id));
  await assertCanSee(req.user, card);
  const { rows } = await query('SELECT stored_name, original_name FROM report_card_files WHERE report_card_id = $1 AND is_current = TRUE', [card.id]);
  if (!rows[0]) throw notFound('El boletín no tiene archivo PDF.');
  const filePath = path.join(REPORT_DIR, path.basename(rows[0].stored_name));
  if (!fs.existsSync(filePath)) throw notFound('El archivo del boletín no se encuentra en el servidor.');
  const disposition = req.query.download === '1' ? 'attachment' : 'inline';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(rows[0].original_name)}"`);
  fs.createReadStream(filePath).pipe(res);
}

async function existingCard(studentId, period, year) {
  const { rows } = await query('SELECT id FROM report_cards WHERE student_id = $1 AND period = $2 AND year = $3', [studentId, period, year]);
  return rows[0]?.id ?? null;
}

/** Inserta o reemplaza el boletín y deja `fileInfo` como archivo vigente. */
async function persistCard({ user, studentId, period, year, publish, notes, source, content, fileInfo, existingId }) {
  return withTransaction(async (client) => {
    let cardId = existingId;
    const status = publish ? 'publicado' : 'borrador';
    if (cardId) {
      await client.query(
        `UPDATE report_cards SET status = $1, source = $2, content = $3, notes = $4, generated_at = NOW(), generated_by = $5, updated_at = NOW() WHERE id = $6`,
        [status, source, JSON.stringify(content), notes ?? null, user.id, cardId],
      );
      await client.query('UPDATE report_card_files SET is_current = FALSE WHERE report_card_id = $1', [cardId]);
    } else {
      const { insertId } = await client.query(
        `INSERT INTO report_cards (student_id, period, year, status, source, content, notes, generated_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [studentId, period, year, status, source, JSON.stringify(content), notes ?? null, user.id],
      );
      cardId = insertId;
    }
    await client.query(
      `INSERT INTO report_card_files (report_card_id, original_name, stored_name, mime_type, size_bytes, uploaded_by)
       VALUES ($1, $2, $3, 'application/pdf', $4, $5)`,
      [cardId, fileInfo.originalName, fileInfo.storedName, fileInfo.size, user.id],
    );
    return cardId;
  });
}

export async function generate(req, res) {
  const { studentId, period: p, year: y, publish, replace, notes } = req.body;
  const existingId = await existingCard(studentId, p, y);
  if (existingId && !replace) throw conflict('Ya existe un boletín para ese estudiante, periodo y año. Use "Reemplazar".', { existingId });
  const content = await buildReportContent(studentId, p, y);
  const pdf = await renderReportPdf(content);
  const fileName = `Boletin_${content.student.code}_P${p}_${y}.pdf`;
  const cardId = await persistCard({
    user: req.user, studentId, period: p, year: y, publish, notes, source: 'generado', content,
    fileInfo: { originalName: fileName, storedName: pdf.storedName, size: pdf.size }, existingId,
  });
  await logAction(req, existingId ? 'REPORT_CARD_REPLACE' : 'REPORT_CARD_CREATE', {
    entity: 'report_card', entityId: cardId, description: `Boletín generado: ${content.student.fullName}, periodo ${p}-${y}`,
  });
  res.status(existingId ? 200 : 201).json(map(await loadCard(cardId)));
}

export async function uploadCard(req, res) {
  if (!req.file) throw badRequest('Adjunte el archivo PDF del boletín.');
  try {
    const b = uploadSchema.parse(req.body);
    const existingId = await existingCard(b.studentId, b.period, b.year);
    if (existingId && !b.replace) throw conflict('Ya existe un boletín para ese estudiante, periodo y año. Use "Reemplazar".', { existingId });
    const content = await buildReportContent(b.studentId, b.period, b.year);
    const cardId = await persistCard({
      user: req.user, studentId: b.studentId, period: b.period, year: b.year, publish: b.publish, notes: b.notes,
      source: 'cargado', content,
      fileInfo: { originalName: req.file.originalname, storedName: req.file.filename, size: req.file.size }, existingId,
    });
    await logAction(req, 'REPORT_CARD_UPLOAD', {
      entity: 'report_card', entityId: cardId, description: `Boletín cargado (${req.file.originalname}) para el estudiante ${b.studentId}, periodo ${b.period}-${b.year}`,
    });
    res.status(existingId ? 200 : 201).json(map(await loadCard(cardId)));
  } catch (err) {
    await removeStoredFile(req.file.filename);
    throw err;
  }
}

export async function replaceFile(req, res) {
  if (!req.file) throw badRequest('Adjunte el archivo PDF del boletín.');
  const cardId = parseId(req.params.id);
  try {
    await loadCard(cardId);
    await withTransaction(async (client) => {
      await client.query('UPDATE report_card_files SET is_current = FALSE WHERE report_card_id = $1', [cardId]);
      await client.query(
        `INSERT INTO report_card_files (report_card_id, original_name, stored_name, mime_type, size_bytes, uploaded_by)
         VALUES ($1, $2, $3, 'application/pdf', $4, $5)`,
        [cardId, req.file.originalname, req.file.filename, req.file.size, req.user.id],
      );
      await client.query(`UPDATE report_cards SET source = 'cargado', updated_at = NOW() WHERE id = $1`, [cardId]);
    });
  } catch (err) {
    await removeStoredFile(req.file.filename);
    throw err;
  }
  await logAction(req, 'REPORT_CARD_UPLOAD', { entity: 'report_card', entityId: cardId, description: `Archivo del boletín reemplazado (${req.file.originalname})` });
  res.json(map(await loadCard(cardId)));
}

export async function update(req, res) {
  const cardId = parseId(req.params.id);
  await loadCard(cardId);
  await query('UPDATE report_cards SET status = COALESCE($1, status), notes = COALESCE($2, notes), updated_at = NOW() WHERE id = $3', [req.body.status ?? null, req.body.notes ?? null, cardId]);
  await logAction(req, 'REPORT_CARD_UPDATE', { entity: 'report_card', entityId: cardId, description: `Boletín actualizado${req.body.status ? ` (${req.body.status})` : ''}` });
  res.json(map(await loadCard(cardId)));
}

export async function remove(req, res) {
  const cardId = parseId(req.params.id);
  const card = await loadCard(cardId);
  const { rows: files } = await query('SELECT stored_name FROM report_card_files WHERE report_card_id = $1', [cardId]);
  await query('DELETE FROM report_cards WHERE id = $1', [cardId]);
  for (const f of files) await removeStoredFile(f.stored_name);
  await logAction(req, 'REPORT_CARD_DELETE', { entity: 'report_card', entityId: cardId, description: `Boletín eliminado: ${card.student_name}, periodo ${card.period}-${card.year}` });
  res.json({ ok: true });
}
