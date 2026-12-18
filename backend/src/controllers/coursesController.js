import { z } from 'zod';
import { query } from '../config/db.js';
import { logAction } from '../services/logService.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { bool, optionalId, parseId } from '../utils/schemas.js';

export const courseSchema = z.object({
  grade: z.coerce.number().int().min(1).max(11),
  section: z.string().trim().toUpperCase().regex(/^[A-Z]{1,2}$/, 'Sección de 1 o 2 letras'),
  tutorTeacherId: optionalId,
  active: bool.default(true),
});

const SELECT = `
  SELECT c.id, c.code, c.grade, c.section, c.active, c.tutor_teacher_id, u.full_name AS tutor_name,
         (SELECT COUNT(*) FROM students s WHERE s.course_id = c.id) AS student_count,
         (SELECT COUNT(*) FROM schedules sc WHERE sc.course_id = c.id) AS schedule_blocks
    FROM courses c
    LEFT JOIN teachers t ON t.id = c.tutor_teacher_id
    LEFT JOIN users u ON u.id = t.user_id`;

const map = (r) => ({
  id: r.id, code: r.code, grade: r.grade, section: r.section, active: r.active,
  tutorTeacherId: r.tutor_teacher_id, tutorName: r.tutor_name,
  studentCount: r.student_count, scheduleBlocks: r.schedule_blocks,
});

export async function list(_req, res) {
  const { rows } = await query(`${SELECT} ORDER BY c.grade, c.section`);
  res.json(rows.map(map));
}

export async function create(req, res) {
  const { grade, section, tutorTeacherId, active } = req.body;
  const { insertId } = await query(
    'INSERT INTO courses (code, grade, section, tutor_teacher_id, active) VALUES ($1, $2, $3, $4, $5)',
    [`${grade}-${section}`, grade, section, tutorTeacherId ?? null, active],
  );
  await logAction(req, 'COURSE_CREATE', { entity: 'course', entityId: insertId, description: `Curso creado: ${grade}-${section}` });
  const created = await query(`${SELECT} WHERE c.id = $1`, [insertId]);
  res.status(201).json(map(created.rows[0]));
}

export async function update(req, res) {
  const id = parseId(req.params.id);
  const { grade, section, tutorTeacherId, active } = req.body;
  const { rowCount } = await query(
    `UPDATE courses SET grade = $1, section = $2, code = CONCAT($1, '-', $2), tutor_teacher_id = $3, active = $4 WHERE id = $5`,
    [grade, section, tutorTeacherId ?? null, active, id],
  );
  if (!rowCount) throw notFound('Curso no encontrado.');
  await logAction(req, 'COURSE_UPDATE', { entity: 'course', entityId: id, description: `Curso editado: ${grade}-${section}` });
  const updated = await query(`${SELECT} WHERE c.id = $1`, [id]);
  res.json(map(updated.rows[0]));
}

export async function remove(req, res) {
  const id = parseId(req.params.id);
  const { rows } = await query(`${SELECT} WHERE c.id = $1`, [id]);
  if (!rows[0]) throw notFound('Curso no encontrado.');
  if (rows[0].student_count > 0) {
    throw badRequest(`No se puede eliminar ${rows[0].code}: tiene ${rows[0].student_count} estudiante(s). Reasígnelos o desactive el curso.`);
  }
  await query('DELETE FROM courses WHERE id = $1', [id]);
  await logAction(req, 'COURSE_DELETE', { entity: 'course', entityId: id, description: `Curso eliminado: ${rows[0].code}` });
  res.json({ ok: true });
}
