import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { logAction } from '../services/logService.js';
import { notFound } from '../utils/httpError.js';
import { bool, nullableText, parseId, requiredText } from '../utils/schemas.js';

export const subjectSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,10}$/, 'Código de 2 a 10 letras/números'),
  name: requiredText(120),
  area: nullableText(120),
  color: z.union([z.string().regex(/^#[0-9a-fA-F]{6}$/), z.literal(''), z.null()]).optional().transform((v) => v || null),
  active: bool.default(true),
});

export async function list(_req, res) {
  const { rows } = await query(
    `SELECT s.id, s.code, s.name, s.area, s.color, s.active,
            (SELECT JSON_ARRAYAGG(JSON_OBJECT('id', t.id, 'name', u.full_name))
               FROM teacher_subjects ts JOIN teachers t ON t.id = ts.teacher_id JOIN users u ON u.id = t.user_id
              WHERE ts.subject_id = s.id) AS teachers
       FROM subjects s
      ORDER BY s.name`,
  );
  res.json(rows.map((r) => ({ ...r, teachers: r.teachers || [] })));
}

export async function create(req, res) {
  const b = req.body;
  const id = await withTransaction(async (client) => {
    const { insertId } = await client.query(
      'INSERT INTO subjects (code, name, area, color, active) VALUES ($1, $2, $3, $4, $5)',
      [b.code, b.name, b.area ?? null, b.color, b.active],
    );
    // Toda asignatura nace con su fila de reglas (valores institucionales por defecto).
    await client.query('INSERT INTO subject_rules (subject_id) VALUES ($1)', [insertId]);
    return insertId;
  });
  await logAction(req, 'SUBJECT_CREATE', { entity: 'subject', entityId: id, description: `Asignatura creada: ${b.name}` });
  res.status(201).json({ id, ...b });
}

export async function update(req, res) {
  const id = parseId(req.params.id);
  const b = req.body;
  const { rowCount } = await query(
    'UPDATE subjects SET code = $1, name = $2, area = $3, color = $4, active = $5 WHERE id = $6',
    [b.code, b.name, b.area ?? null, b.color, b.active, id],
  );
  if (!rowCount) throw notFound('Asignatura no encontrada.');
  await logAction(req, 'SUBJECT_UPDATE', { entity: 'subject', entityId: id, description: `Asignatura editada: ${b.name}` });
  res.json({ id, ...b });
}

export async function remove(req, res) {
  const id = parseId(req.params.id);
  const { rows } = await query('SELECT name FROM subjects WHERE id = $1', [id]);
  if (!rows[0]) throw notFound('Asignatura no encontrada.');
  await query('DELETE FROM subjects WHERE id = $1', [id]);
  await logAction(req, 'SUBJECT_DELETE', { entity: 'subject', entityId: id, description: `Asignatura eliminada: ${rows[0].name}` });
  res.json({ ok: true });
}
