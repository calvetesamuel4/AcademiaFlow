import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { assertCanEditAcademic, assertCanViewStudent, teacherCourseIds, teacherSubjectIds } from '../services/accessService.js';
import { logAction } from '../services/logService.js';
import { forbidden, notFound } from '../utils/httpError.js';
import { date, id, nullableText, optionalId, parseId, requiredText } from '../utils/schemas.js';

const period = z.coerce.number().int().min(1).max(4);
const year = z.coerce.number().int().min(2000).max(2100);
const score = z.coerce.number().min(1, 'La nota mínima es 1.0').max(5, 'La nota máxima es 5.0').transform((n) => Math.round(n * 10) / 10);
const attendanceStatus = z.enum(['presente', 'ausente', 'tarde', 'excusa']);

export const gradeSchema = z.object({ studentId: id, subjectId: id, period, year, score, comments: nullableText(500) });
export const gradeUpdateSchema = z.object({ score, comments: nullableText(500) });
export const gradeBulkSchema = z.object({
  subjectId: id, period, year,
  grades: z.array(z.object({ studentId: id, score, comments: nullableText(500) })).min(1).max(60),
});
export const attendanceBulkSchema = z.object({
  date, subjectId: optionalId,
  records: z.array(z.object({ studentId: id, status: attendanceStatus, notes: nullableText(300) })).min(1).max(60),
});
export const attendanceUpdateSchema = z.object({ status: attendanceStatus, notes: nullableText(300) });
export const observationSchema = z.object({
  studentId: id,
  date: date.optional(),
  type: z.enum(['academica', 'convivencia', 'felicitacion', 'general']).default('general'),
  period: z.union([period, z.null()]).optional(),
  year: z.union([year, z.null()]).optional(),
  text: requiredText(2000),
});
export const observationUpdateSchema = observationSchema.omit({ studentId: true }).partial();

/** Restricción de alcance por rol para listados académicos. */
async function scopeFilter(user, params, where, alias = 'st') {
  if (user.role === 'estudiante') {
    params.push(user.studentId);
    where.push(`${alias}.id = $${params.length}`);
  } else if (user.role === 'profesor') {
    params.push(await teacherCourseIds(user.teacherId));
    where.push(`${alias}.course_id IN ($${params.length})`);
  }
}

// ---------------------------------------------------------------------------
// Calificaciones
// ---------------------------------------------------------------------------
export async function listGrades(req, res) {
  const params = [];
  const where = [];
  await scopeFilter(req.user, params, where);
  for (const [key, col] of [['studentId', 'g.student_id'], ['subjectId', 'g.subject_id'], ['period', 'g.period'], ['year', 'g.year'], ['courseId', 'st.course_id']]) {
    if (req.query[key]) {
      params.push(parseId(req.query[key], key));
      where.push(`${col} = $${params.length}`);
    }
  }
  const { rows } = await query(
    `SELECT g.id, g.student_id, su.full_name AS student_name, g.subject_id, s.name AS subject_name, g.period, g.year,
            g.score, g.comments, g.teacher_id, tu.full_name AS teacher_name, g.updated_at
       FROM grades g
       JOIN students st ON st.id = g.student_id JOIN users su ON su.id = st.user_id
       JOIN subjects s ON s.id = g.subject_id
       LEFT JOIN teachers t ON t.id = g.teacher_id LEFT JOIN users tu ON tu.id = t.user_id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY g.year DESC, g.period, su.full_name, s.name`,
    params,
  );
  res.json(rows.map((g) => ({
    id: g.id, studentId: g.student_id, studentName: g.student_name, subjectId: g.subject_id, subjectName: g.subject_name,
    period: g.period, year: g.year, score: g.score, comments: g.comments, teacherId: g.teacher_id, teacherName: g.teacher_name, updatedAt: g.updated_at,
  })));
}

async function upsertGrade(db, user, g) {
  const teacherId = user.role === 'profesor' ? user.teacherId : null;
  const { rows: existing } = await db.query(
    'SELECT id FROM grades WHERE student_id = $1 AND subject_id = $2 AND period = $3 AND year = $4',
    [g.studentId, g.subjectId, g.period, g.year],
  );
  // LAST_INSERT_ID(id) hace que insertId devuelva el ID existente cuando la nota se actualiza.
  const { insertId } = await db.query(
    `INSERT INTO grades (student_id, subject_id, teacher_id, period, year, score, comments)
     VALUES ($1, $2, COALESCE($3, (SELECT MIN(ts.teacher_id) FROM teacher_subjects ts WHERE ts.subject_id = $2)), $4, $5, $6, $7) AS new
     ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id), score = new.score, comments = new.comments,
       teacher_id = COALESCE($3, grades.teacher_id), updated_at = NOW()`,
    [g.studentId, g.subjectId, teacherId, g.period, g.year, g.score, g.comments ?? null],
  );
  return { id: insertId, inserted: existing.length === 0 };
}

export async function createGrade(req, res) {
  const b = req.body;
  await assertCanEditAcademic(req.user, b.studentId, b.subjectId);
  const row = await upsertGrade({ query }, req.user, b);
  await logAction(req, row.inserted ? 'GRADE_CREATE' : 'GRADE_UPDATE', {
    entity: 'grade', entityId: row.id, description: `Nota ${b.score} registrada (estudiante ${b.studentId}, asignatura ${b.subjectId}, P${b.period}-${b.year})`,
  });
  res.status(row.inserted ? 201 : 200).json({ id: row.id });
}

export async function bulkGrades(req, res) {
  const b = req.body;
  for (const g of b.grades) await assertCanEditAcademic(req.user, g.studentId, b.subjectId);
  const saved = await withTransaction(async (client) => {
    const out = [];
    for (const g of b.grades) out.push(await upsertGrade(client, req.user, { ...g, subjectId: b.subjectId, period: b.period, year: b.year }));
    return out;
  });
  await logAction(req, 'GRADE_UPDATE', {
    entity: 'grade', description: `Planilla de notas guardada: ${saved.length} estudiantes (asignatura ${b.subjectId}, P${b.period}-${b.year})`,
  });
  res.json({ saved: saved.length });
}

async function loadGrade(gradeId) {
  const { rows } = await query('SELECT * FROM grades WHERE id = $1', [gradeId]);
  if (!rows[0]) throw notFound('Calificación no encontrada.');
  return rows[0];
}

export async function updateGrade(req, res) {
  const gradeId = parseId(req.params.id);
  const g = await loadGrade(gradeId);
  await assertCanEditAcademic(req.user, g.student_id, g.subject_id);
  await query('UPDATE grades SET score = $1, comments = $2, updated_at = NOW() WHERE id = $3', [req.body.score, req.body.comments ?? null, gradeId]);
  await logAction(req, 'GRADE_UPDATE', { entity: 'grade', entityId: gradeId, description: `Nota modificada de ${g.score} a ${req.body.score}` });
  res.json({ ok: true });
}

export async function deleteGrade(req, res) {
  const gradeId = parseId(req.params.id);
  const g = await loadGrade(gradeId);
  await assertCanEditAcademic(req.user, g.student_id, g.subject_id);
  await query('DELETE FROM grades WHERE id = $1', [gradeId]);
  await logAction(req, 'GRADE_DELETE', { entity: 'grade', entityId: gradeId, description: `Nota eliminada (${g.score})` });
  res.json({ ok: true });
}

// ---------------------------------------------------------------------------
// Asistencia
// ---------------------------------------------------------------------------
export async function listAttendance(req, res) {
  const params = [];
  const where = [];
  await scopeFilter(req.user, params, where);
  if (req.query.studentId) { params.push(parseId(req.query.studentId)); where.push(`a.student_id = $${params.length}`); }
  if (req.query.courseId) { params.push(parseId(req.query.courseId)); where.push(`st.course_id = $${params.length}`); }
  if (req.query.date) { params.push(date.parse(req.query.date)); where.push(`a.date = $${params.length}`); }
  if (req.query.subjectId) { params.push(parseId(req.query.subjectId)); where.push(`a.subject_id = $${params.length}`); }
  const { rows } = await query(
    `SELECT a.id, a.student_id, su.full_name AS student_name, a.date, a.status, a.notes, a.subject_id, s.name AS subject_name
       FROM attendance a
       JOIN students st ON st.id = a.student_id JOIN users su ON su.id = st.user_id
       LEFT JOIN subjects s ON s.id = a.subject_id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY a.date DESC, su.full_name LIMIT 1000`,
    params,
  );
  res.json(rows.map((a) => ({
    id: a.id, studentId: a.student_id, studentName: a.student_name, date: a.date, status: a.status, notes: a.notes,
    subjectId: a.subject_id, subjectName: a.subject_name,
  })));
}

export async function bulkAttendance(req, res) {
  const b = req.body;
  for (const r of b.records) await assertCanEditAcademic(req.user, r.studentId);
  if (req.user.role === 'profesor' && b.subjectId) {
    const subjects = await teacherSubjectIds(req.user.teacherId);
    if (!subjects.includes(b.subjectId)) throw forbidden('Solo puede registrar asistencia de las asignaturas que dicta.');
  }
  const teacherId = req.user.role === 'profesor' ? req.user.teacherId : null;
  await withTransaction(async (client) => {
    for (const r of b.records) {
      await client.query(
        `INSERT INTO attendance (student_id, subject_id, teacher_id, date, status, notes)
         VALUES ($1, $2, $3, $4, $5, $6)
         AS new
         ON DUPLICATE KEY UPDATE status = new.status, notes = new.notes, teacher_id = COALESCE(new.teacher_id, attendance.teacher_id)`,
        [r.studentId, b.subjectId ?? null, teacherId, b.date, r.status, r.notes ?? null],
      );
    }
  });
  await logAction(req, 'ATTENDANCE_SAVE', { entity: 'attendance', description: `Asistencia del ${b.date} registrada para ${b.records.length} estudiantes` });
  res.json({ saved: b.records.length });
}

async function loadAttendance(attendanceId) {
  const { rows } = await query('SELECT * FROM attendance WHERE id = $1', [attendanceId]);
  if (!rows[0]) throw notFound('Registro de asistencia no encontrado.');
  return rows[0];
}

export async function updateAttendance(req, res) {
  const attendanceId = parseId(req.params.id);
  const a = await loadAttendance(attendanceId);
  await assertCanEditAcademic(req.user, a.student_id);
  await query('UPDATE attendance SET status = $1, notes = $2 WHERE id = $3', [req.body.status, req.body.notes ?? null, attendanceId]);
  await logAction(req, 'ATTENDANCE_UPDATE', { entity: 'attendance', entityId: attendanceId, description: `Asistencia del ${a.date} cambiada a ${req.body.status}` });
  res.json({ ok: true });
}

export async function deleteAttendance(req, res) {
  const attendanceId = parseId(req.params.id);
  const a = await loadAttendance(attendanceId);
  await assertCanEditAcademic(req.user, a.student_id);
  await query('DELETE FROM attendance WHERE id = $1', [attendanceId]);
  await logAction(req, 'ATTENDANCE_DELETE', { entity: 'attendance', entityId: attendanceId, description: `Asistencia del ${a.date} eliminada` });
  res.json({ ok: true });
}

// ---------------------------------------------------------------------------
// Observaciones
// ---------------------------------------------------------------------------
export async function listObservations(req, res) {
  const params = [];
  const where = [];
  await scopeFilter(req.user, params, where);
  if (req.query.studentId) {
    const studentId = parseId(req.query.studentId);
    await assertCanViewStudent(req.user, studentId);
    params.push(studentId);
    where.push(`o.student_id = $${params.length}`);
  }
  const { rows } = await query(
    `SELECT o.id, o.student_id, su.full_name AS student_name, o.date, o.type, o.period, o.year, o.text,
            o.author_user_id, au.full_name AS author_name
       FROM observations o
       JOIN students st ON st.id = o.student_id JOIN users su ON su.id = st.user_id
       LEFT JOIN users au ON au.id = o.author_user_id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY o.date DESC, o.id DESC LIMIT 500`,
    params,
  );
  res.json(rows.map((o) => ({
    id: o.id, studentId: o.student_id, studentName: o.student_name, date: o.date, type: o.type, period: o.period,
    year: o.year, text: o.text, authorUserId: o.author_user_id, authorName: o.author_name,
  })));
}

export async function createObservation(req, res) {
  const b = req.body;
  await assertCanEditAcademic(req.user, b.studentId);
  const { insertId } = await query(
    `INSERT INTO observations (student_id, author_user_id, date, type, period, year, text)
     VALUES ($1, $2, COALESCE($3, CURRENT_DATE), $4, $5, $6, $7)`,
    [b.studentId, req.user.id, b.date ?? null, b.type, b.period ?? null, b.year ?? null, b.text],
  );
  await logAction(req, 'OBSERVATION_CREATE', { entity: 'observation', entityId: insertId, description: `Observación (${b.type}) para el estudiante ${b.studentId}` });
  res.status(201).json({ id: insertId });
}

async function loadObservation(req) {
  const obsId = parseId(req.params.id);
  const { rows } = await query('SELECT * FROM observations WHERE id = $1', [obsId]);
  if (!rows[0]) throw notFound('Observación no encontrada.');
  const o = rows[0];
  await assertCanEditAcademic(req.user, o.student_id);
  if (req.user.role === 'profesor' && o.author_user_id !== req.user.id) throw forbidden('Solo puede modificar las observaciones que usted registró.');
  return o;
}

export async function updateObservation(req, res) {
  const o = await loadObservation(req);
  const b = req.body;
  await query(
    `UPDATE observations SET date = COALESCE($1, date), type = COALESCE($2, type), period = COALESCE($3, period),
            year = COALESCE($4, year), text = COALESCE($5, text), updated_at = NOW() WHERE id = $6`,
    [b.date ?? null, b.type ?? null, b.period ?? null, b.year ?? null, b.text ?? null, o.id],
  );
  await logAction(req, 'OBSERVATION_UPDATE', { entity: 'observation', entityId: o.id, description: 'Observación modificada' });
  res.json({ ok: true });
}

export async function deleteObservation(req, res) {
  const o = await loadObservation(req);
  await query('DELETE FROM observations WHERE id = $1', [o.id]);
  await logAction(req, 'OBSERVATION_DELETE', { entity: 'observation', entityId: o.id, description: 'Observación eliminada' });
  res.json({ ok: true });
}
