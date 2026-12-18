import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { assertCanViewStudent, teacherCourseIds } from '../services/accessService.js';
import { logAction } from '../services/logService.js';
import { createUser, nextCode, updateUser } from '../services/userService.js';
import { notFound } from '../utils/httpError.js';
import { email, nullableDate, nullableText, optionalId, parseId, password, requiredText } from '../utils/schemas.js';

const status = z.enum(['activo', 'inactivo', 'retirado', 'graduado']);

export const createStudentSchema = z.object({
  fullName: requiredText(160),
  email,
  password,
  identification: nullableText(30),
  courseId: optionalId,
  birthDate: nullableDate,
  phone: nullableText(40),
  address: nullableText(200),
  status: status.default('activo'),
});

export const updateStudentSchema = createStudentSchema.partial().extend({
  password: z.union([password, z.literal('')]).optional(),
});

const SELECT = `
  SELECT s.id, s.code, s.identification, s.course_id, c.code AS course_code, s.birth_date, s.phone,
         s.address, s.status, u.id AS user_id, u.email, u.full_name, u.active, u.last_login_at
    FROM students s
    JOIN users u ON u.id = s.user_id
    LEFT JOIN courses c ON c.id = s.course_id`;

const map = (r) => ({
  id: r.id,
  code: r.code,
  userId: r.user_id,
  fullName: r.full_name,
  email: r.email,
  identification: r.identification,
  courseId: r.course_id,
  courseCode: r.course_code,
  birthDate: r.birth_date,
  phone: r.phone,
  address: r.address,
  status: r.status,
  active: r.active,
  lastLoginAt: r.last_login_at,
});

export async function getStudentById(id) {
  const { rows } = await query(`${SELECT} WHERE s.id = $1`, [id]);
  return rows[0] ? map(rows[0]) : null;
}

export async function list(req, res) {
  const { search = '', courseId } = req.query;
  const params = [];
  const where = [];
  if (search) {
    params.push(`%${search}%`);
    // La intercalación utf8mb4_0900_ai_ci hace que LIKE ignore mayúsculas y tildes.
    where.push(`(u.full_name LIKE $${params.length} OR u.email LIKE $${params.length} OR s.code LIKE $${params.length} OR s.identification LIKE $${params.length})`);
  }
  if (courseId) {
    params.push(parseId(courseId, 'Curso'));
    where.push(`s.course_id = $${params.length}`);
  }
  if (req.user.role === 'profesor') {
    params.push(await teacherCourseIds(req.user.teacherId));
    where.push(`s.course_id IN ($${params.length})`);
  }
  const { rows } = await query(
    `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY c.grade IS NULL, c.grade, c.section, u.full_name`,
    params,
  );
  res.json(rows.map(map));
}

export async function get(req, res) {
  const id = parseId(req.params.id);
  await assertCanViewStudent(req.user, id);
  const student = await getStudentById(id);
  if (!student) throw notFound('Estudiante no encontrado.');
  res.json(student);
}

export async function create(req, res) {
  const b = req.body;
  const id = await withTransaction(async (client) => {
    const userId = await createUser(client, { email: b.email, password: b.password, role: 'estudiante', fullName: b.fullName });
    const code = await nextCode(client, 'students', 'EST', 3);
    const { insertId } = await client.query(
      `INSERT INTO students (user_id, code, identification, course_id, birth_date, phone, address, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [userId, code, b.identification ?? null, b.courseId ?? null, b.birthDate ?? null, b.phone ?? null, b.address ?? null, b.status],
    );
    return insertId;
  });
  const student = await getStudentById(id);
  await logAction(req, 'STUDENT_CREATE', { entity: 'student', entityId: id, description: `Estudiante creado: ${student.fullName} (${student.code})` });
  res.status(201).json(student);
}

export async function update(req, res) {
  const id = parseId(req.params.id);
  const current = await getStudentById(id);
  if (!current) throw notFound('Estudiante no encontrado.');
  const b = req.body;
  await withTransaction(async (client) => {
    await updateUser(client, current.userId, {
      email: b.email,
      fullName: b.fullName,
      password: b.password || undefined,
      // Inactivo/retirado no puede ingresar; un graduado conserva acceso para consultar sus boletines.
      active: b.status ? !['inactivo', 'retirado'].includes(b.status) : undefined,
    });
    const fields = { identification: 'identification', courseId: 'course_id', birthDate: 'birth_date', phone: 'phone', address: 'address', status: 'status' };
    const sets = [];
    const params = [];
    for (const [key, column] of Object.entries(fields)) {
      if (b[key] !== undefined) {
        params.push(b[key]);
        sets.push(`${column} = $${params.length}`);
      }
    }
    if (sets.length) {
      params.push(id);
      await client.query(`UPDATE students SET ${sets.join(', ')} WHERE id = $${params.length}`, params);
    }
  });
  const student = await getStudentById(id);
  await logAction(req, 'STUDENT_UPDATE', { entity: 'student', entityId: id, description: `Estudiante editado: ${student.fullName}${b.password ? ' (contraseña actualizada)' : ''}` });
  res.json(student);
}

export async function remove(req, res) {
  const id = parseId(req.params.id);
  const current = await getStudentById(id);
  if (!current) throw notFound('Estudiante no encontrado.');
  // Al eliminar el usuario se eliminan en cascada el perfil, notas, asistencia, observaciones y boletines.
  await query('DELETE FROM users WHERE id = $1', [current.userId]);
  await logAction(req, 'STUDENT_DELETE', { entity: 'student', entityId: id, description: `Estudiante eliminado: ${current.fullName} (${current.code})` });
  res.json({ ok: true });
}

/** Resumen académico de un estudiante (notas, asistencia y observaciones). */
export async function academic(req, res) {
  const id = parseId(req.params.id);
  await assertCanViewStudent(req.user, id);
  res.json(await academicSummary(id));
}

export async function academicSummary(studentId) {
  const [grades, attendance, observations] = await Promise.all([
    query(
      `SELECT g.id, g.subject_id, s.name AS subject_name, g.period, g.year, g.score, g.comments, g.teacher_id,
              u.full_name AS teacher_name, g.updated_at
         FROM grades g JOIN subjects s ON s.id = g.subject_id
         LEFT JOIN teachers t ON t.id = g.teacher_id LEFT JOIN users u ON u.id = t.user_id
        WHERE g.student_id = $1 ORDER BY g.year DESC, g.period, s.name`,
      [studentId],
    ),
    query(
      `SELECT a.id, a.date, a.status, a.notes, a.subject_id, s.name AS subject_name
         FROM attendance a LEFT JOIN subjects s ON s.id = a.subject_id
        WHERE a.student_id = $1 ORDER BY a.date DESC`,
      [studentId],
    ),
    query(
      `SELECT o.id, o.date, o.type, o.period, o.year, o.text, u.full_name AS author_name, o.author_user_id
         FROM observations o LEFT JOIN users u ON u.id = o.author_user_id
        WHERE o.student_id = $1 ORDER BY o.date DESC, o.id DESC`,
      [studentId],
    ),
  ]);
  return {
    grades: grades.rows.map((g) => ({
      id: g.id, subjectId: g.subject_id, subjectName: g.subject_name, period: g.period, year: g.year,
      score: g.score, comments: g.comments, teacherId: g.teacher_id, teacherName: g.teacher_name, updatedAt: g.updated_at,
    })),
    attendance: attendance.rows.map((a) => ({
      id: a.id, date: a.date, status: a.status, notes: a.notes, subjectId: a.subject_id, subjectName: a.subject_name,
    })),
    observations: observations.rows.map((o) => ({
      id: o.id, date: o.date, type: o.type, period: o.period, year: o.year, text: o.text, authorName: o.author_name, authorUserId: o.author_user_id,
    })),
  };
}
