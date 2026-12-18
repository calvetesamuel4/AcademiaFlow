import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { logAction } from '../services/logService.js';
import { createUser, nextCode, updateUser } from '../services/userService.js';
import { notFound } from '../utils/httpError.js';
import { bool, email, id, nullableText, parseId, password, requiredText } from '../utils/schemas.js';

export const createTeacherSchema = z.object({
  fullName: requiredText(160),
  email,
  password,
  phone: nullableText(40),
  specialty: nullableText(160),
  isTutor: bool.default(false),
  subjectIds: z.array(id).default([]),
  active: bool.default(true),
});

export const updateTeacherSchema = createTeacherSchema.partial().extend({
  password: z.union([password, z.literal('')]).optional(),
});

const SELECT = `
  SELECT t.id, t.code, t.phone, t.specialty, t.is_tutor, u.id AS user_id, u.email, u.full_name, u.active,
         (SELECT JSON_ARRAYAGG(JSON_OBJECT('id', s.id, 'name', s.name, 'code', s.code))
            FROM teacher_subjects ts JOIN subjects s ON s.id = ts.subject_id
           WHERE ts.teacher_id = t.id) AS subjects,
         (SELECT GROUP_CONCAT(c.code ORDER BY c.grade, c.section SEPARATOR ', ')
            FROM courses c WHERE c.tutor_teacher_id = t.id) AS tutor_of
    FROM teachers t
    JOIN users u ON u.id = t.user_id`;

// JSON_ARRAYAGG no garantiza orden: se ordena por nombre aquí.
const sortedSubjects = (list) => (list || []).sort((a, b) => a.name.localeCompare(b.name, 'es'));

const map = (r) => ({
  id: r.id,
  code: r.code,
  userId: r.user_id,
  fullName: r.full_name,
  email: r.email,
  phone: r.phone,
  specialty: r.specialty,
  isTutor: r.is_tutor,
  tutorOf: r.tutor_of,
  active: r.active,
  subjects: sortedSubjects(r.subjects),
  subjectIds: (r.subjects || []).map((s) => s.id),
});

export async function getTeacherById(teacherId) {
  const { rows } = await query(`${SELECT} WHERE t.id = $1`, [teacherId]);
  return rows[0] ? map(rows[0]) : null;
}

export async function list(req, res) {
  const { search = '' } = req.query;
  const params = [];
  let where = '';
  if (search) {
    params.push(`%${search}%`);
    where = `WHERE u.full_name LIKE $1 OR u.email LIKE $1 OR t.code LIKE $1 OR t.specialty LIKE $1`;
  }
  const { rows } = await query(`${SELECT} ${where} ORDER BY u.full_name`, params);
  res.json(rows.map(map));
}

/** Listado público (página /docentes): sin correos ni teléfonos. */
export async function listPublic(_req, res) {
  const { rows } = await query(`${SELECT} WHERE u.active = TRUE ORDER BY u.full_name`);
  res.json(rows.map((r) => {
    const t = map(r);
    return { id: t.id, code: t.code, fullName: t.fullName, specialty: t.specialty, isTutor: t.isTutor, tutorOf: t.tutorOf, subjects: t.subjects };
  }));
}

export async function get(req, res) {
  const teacher = await getTeacherById(parseId(req.params.id));
  if (!teacher) throw notFound('Profesor no encontrado.');
  res.json(teacher);
}

async function setSubjects(client, teacherId, subjectIds) {
  await client.query('DELETE FROM teacher_subjects WHERE teacher_id = $1', [teacherId]);
  for (const subjectId of new Set(subjectIds)) {
    await client.query('INSERT INTO teacher_subjects (teacher_id, subject_id) VALUES ($1, $2)', [teacherId, subjectId]);
  }
}

export async function create(req, res) {
  const b = req.body;
  const teacherId = await withTransaction(async (client) => {
    const userId = await createUser(client, { email: b.email, password: b.password, role: 'profesor', fullName: b.fullName, active: b.active });
    const code = await nextCode(client, 'teachers', 'P', 3);
    const { insertId } = await client.query(
      'INSERT INTO teachers (user_id, code, phone, specialty, is_tutor) VALUES ($1, $2, $3, $4, $5)',
      [userId, code, b.phone ?? null, b.specialty ?? null, b.isTutor],
    );
    await setSubjects(client, insertId, b.subjectIds);
    return insertId;
  });
  const teacher = await getTeacherById(teacherId);
  await logAction(req, 'TEACHER_CREATE', { entity: 'teacher', entityId: teacherId, description: `Profesor creado: ${teacher.fullName} (${teacher.code})` });
  res.status(201).json(teacher);
}

export async function update(req, res) {
  const teacherId = parseId(req.params.id);
  const current = await getTeacherById(teacherId);
  if (!current) throw notFound('Profesor no encontrado.');
  const b = req.body;
  await withTransaction(async (client) => {
    await updateUser(client, current.userId, { email: b.email, fullName: b.fullName, password: b.password || undefined, active: b.active });
    const sets = [];
    const params = [];
    for (const [key, column] of Object.entries({ phone: 'phone', specialty: 'specialty', isTutor: 'is_tutor' })) {
      if (b[key] !== undefined) {
        params.push(b[key]);
        sets.push(`${column} = $${params.length}`);
      }
    }
    if (sets.length) {
      params.push(teacherId);
      await client.query(`UPDATE teachers SET ${sets.join(', ')} WHERE id = $${params.length}`, params);
    }
    if (b.subjectIds) await setSubjects(client, teacherId, b.subjectIds);
  });
  const teacher = await getTeacherById(teacherId);
  await logAction(req, 'TEACHER_UPDATE', { entity: 'teacher', entityId: teacherId, description: `Profesor editado: ${teacher.fullName}` });
  res.json(teacher);
}

export async function remove(req, res) {
  const teacherId = parseId(req.params.id);
  const current = await getTeacherById(teacherId);
  if (!current) throw notFound('Profesor no encontrado.');
  // Sus bloques de horario quedan sin profesor (ON DELETE SET NULL) y se reportarán al validar.
  await query('DELETE FROM users WHERE id = $1', [current.userId]);
  await logAction(req, 'TEACHER_DELETE', { entity: 'teacher', entityId: teacherId, description: `Profesor eliminado: ${current.fullName} (${current.code})` });
  res.json({ ok: true });
}
