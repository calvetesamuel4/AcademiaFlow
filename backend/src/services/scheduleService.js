import { pool } from '../config/db.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { loadRuleset } from './rulesService.js';
import { commitScheduleOperation, courseTimeline, loadEntries, validateOperation } from './scheduleValidationService.js';
import { generateCourseSchedule } from './scheduling/generator.js';
import { curriculum } from './scheduling/ruleResolver.js';

const SELECT_SCHEDULE = `
  SELECT sc.id, sc.course_id, c.code AS course_code, sc.day_of_week, sc.block_number,
         sc.subject_id, s.name AS subject_name, s.code AS subject_code, s.color AS subject_color,
         sc.teacher_id, u.full_name AS teacher_name, t.code AS teacher_code, sc.room, sc.updated_at
    FROM schedules sc
    JOIN courses  c ON c.id = sc.course_id
    JOIN subjects s ON s.id = sc.subject_id
    LEFT JOIN teachers t ON t.id = sc.teacher_id
    LEFT JOIN users    u ON u.id = t.user_id`;

export const mapSchedule = (r) => ({
  id: r.id,
  courseId: r.course_id,
  courseCode: r.course_code,
  day: r.day_of_week,
  block: r.block_number,
  subjectId: r.subject_id,
  subjectName: r.subject_name,
  subjectCode: r.subject_code,
  subjectColor: r.subject_color,
  teacherId: r.teacher_id,
  teacherName: r.teacher_name,
  teacherCode: r.teacher_code,
  room: r.room,
});

export async function listSchedules({ courseId, teacherId } = {}, db = pool) {
  const where = [];
  const params = [];
  if (courseId) {
    params.push(courseId);
    where.push(`sc.course_id = $${params.length}`);
  }
  if (teacherId) {
    params.push(teacherId);
    where.push(`sc.teacher_id = $${params.length}`);
  }
  const { rows } = await db.query(
    `${SELECT_SCHEDULE} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY c.grade, c.section, sc.day_of_week, sc.block_number`,
    params,
  );
  return rows.map(mapSchedule);
}

async function getSchedule(id, db = pool) {
  const { rows } = await db.query(`${SELECT_SCHEDULE} WHERE sc.id = $1`, [id]);
  return rows[0] ? mapSchedule(rows[0]) : null;
}

async function insertEntries(client, entries, userId) {
  const saved = [];
  for (const e of entries) {
    const { insertId } = await client.query(
      `INSERT INTO schedules (course_id, day_of_week, block_number, subject_id, teacher_id, room, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [e.courseId, e.day, e.block, e.subjectId, e.teacherId ?? null, e.room ?? null, userId ?? null],
    );
    saved.push(insertId);
  }
  return saved;
}

export async function createEntry({ user, data, acknowledgeWarnings, dryRun }) {
  const outcome = await commitScheduleOperation({
    user,
    operation: 'creacion',
    candidates: [{ ...data, ref: 'nuevo' }],
    acknowledgeWarnings,
    dryRun,
    apply: async (client) => (await insertEntries(client, [data], user?.id))[0],
  });
  if (outcome.saved) outcome.entry = await getSchedule(outcome.data);
  return outcome;
}

export async function updateEntry({ user, id, data, acknowledgeWarnings, dryRun }) {
  const current = await getSchedule(id);
  if (!current) throw notFound('Bloque de horario no encontrado.');
  const merged = {
    courseId: data.courseId ?? current.courseId,
    day: data.day ?? current.day,
    block: data.block ?? current.block,
    subjectId: data.subjectId ?? current.subjectId,
    teacherId: data.teacherId === undefined ? current.teacherId : data.teacherId,
    room: data.room === undefined ? current.room : data.room,
  };
  const outcome = await commitScheduleOperation({
    user,
    operation: 'edicion',
    candidates: [{ ...merged, id, ref: `id-${id}` }],
    excludeIds: [id], // 44.10: el registro editado no choca consigo mismo
    acknowledgeWarnings,
    dryRun,
    apply: async (client) => {
      await client.query(
        `UPDATE schedules SET course_id = $1, day_of_week = $2, block_number = $3, subject_id = $4,
                teacher_id = $5, room = $6, updated_at = NOW() WHERE id = $7`,
        [merged.courseId, merged.day, merged.block, merged.subjectId, merged.teacherId, merged.room, id],
      );
      return id;
    },
  });
  if (outcome.saved) outcome.entry = await getSchedule(id);
  outcome.previous = current;
  return outcome;
}

export async function deleteEntry(id) {
  const current = await getSchedule(id);
  if (!current) throw notFound('Bloque de horario no encontrado.');
  await pool.query('DELETE FROM schedules WHERE id = $1', [id]);
  return current;
}

/** Reemplaza el horario completo de uno o varios cursos (generación, importación, duplicación, guardado masivo). */
export async function replaceCourseSchedule({ user, courseId, courseIds, entries, operation, acknowledgeWarnings, dryRun }) {
  const targets = courseIds || [courseId];
  for (const e of entries) {
    if (!targets.includes(e.courseId)) throw badRequest('Todos los bloques deben pertenecer a los cursos que se reemplazan.');
  }
  return commitScheduleOperation({
    user,
    operation,
    candidates: entries.map((e, i) => ({ ...e, ref: e.ref ?? `fila-${i + 1}` })),
    replaceCourseIds: targets,
    scope: 'course',
    acknowledgeWarnings,
    dryRun,
    apply: async (client) => {
      await client.query('DELETE FROM schedules WHERE course_id IN ($1)', [targets]);
      return insertEntries(client, entries, user?.id);
    },
  });
}

/** Propuesta de horario generada automáticamente (no guarda). */
export async function generateForCourse(courseId, { seed } = {}) {
  const ruleset = await loadRuleset();
  if (!ruleset.courses.has(courseId)) throw notFound('Curso no encontrado.');
  const base = await loadEntries(pool, { excludeCourseIds: [courseId] });
  const proposal = generateCourseSchedule(ruleset, base, courseId, { seed });
  const subjects = ruleset.subjects;
  proposal.entries = proposal.entries.map((e) => ({
    ...e,
    subjectName: subjects.get(e.subjectId)?.name,
    subjectColor: subjects.get(e.subjectId)?.color,
    teacherName: e.teacherId ? ruleset.teachers.get(e.teacherId)?.name : null,
    courseCode: ruleset.courses.get(courseId).code,
  }));
  return proposal;
}

export async function duplicateCourse({ user, fromCourseId, toCourseId, keepTeachers = true, acknowledgeWarnings, dryRun }) {
  if (fromCourseId === toCourseId) throw badRequest('El curso de origen y el de destino deben ser diferentes.');
  const source = await listSchedules({ courseId: fromCourseId });
  if (!source.length) throw badRequest('El curso de origen no tiene horario para duplicar.');
  const entries = source.map((e) => ({
    courseId: toCourseId, day: e.day, block: e.block, subjectId: e.subjectId,
    teacherId: keepTeachers ? e.teacherId : null, room: e.room,
  }));
  const outcome = await replaceCourseSchedule({ user, courseId: toCourseId, entries, operation: 'duplicacion', acknowledgeWarnings, dryRun });
  outcome.entries = entries;
  return outcome;
}

/**
 * Importación: filas con códigos legibles (curso, asignatura, docente) que se
 * resuelven a IDs y se validan juntas con el mismo servicio.
 */
export async function importSchedules({ user, rows, acknowledgeWarnings, dryRun }) {
  const ruleset = await loadRuleset();
  const courseByCode = new Map([...ruleset.courses.values()].map((c) => [c.code.toUpperCase(), c.id]));
  const subjectByKey = new Map();
  for (const s of ruleset.subjects.values()) {
    subjectByKey.set(s.code.toUpperCase(), s.id);
    subjectByKey.set(s.name.toUpperCase(), s.id);
  }
  const teacherByCode = new Map([...ruleset.teachers.values()].map((t) => [t.code.toUpperCase(), t.id]));
  const errors = [];
  const entries = rows.map((r, i) => {
    const courseId = courseByCode.get(String(r.course).trim().toUpperCase());
    const subjectId = subjectByKey.get(String(r.subject).trim().toUpperCase());
    const teacherId = r.teacher ? teacherByCode.get(String(r.teacher).trim().toUpperCase()) : null;
    if (!courseId) errors.push(`Fila ${i + 1}: curso "${r.course}" no existe.`);
    if (!subjectId) errors.push(`Fila ${i + 1}: asignatura "${r.subject}" no existe.`);
    if (r.teacher && !teacherId) errors.push(`Fila ${i + 1}: docente "${r.teacher}" no existe (use el código, ej. P004).`);
    return { courseId, day: r.day, block: r.block, subjectId, teacherId, room: r.room || null, ref: `fila-${i + 1}` };
  });
  if (errors.length) throw badRequest('El archivo de importación tiene referencias inválidas.', errors);
  const courseIds = [...new Set(entries.map((e) => e.courseId))];
  return replaceCourseSchedule({ user, courseIds, entries, operation: 'importacion', acknowledgeWarnings, dryRun });
}

/** Revalida el horario guardado de un curso con las reglas vigentes. */
export async function validateCourse(courseId) {
  const entries = await listSchedules({ courseId });
  const { result, ruleset } = await validateOperation(pool, {
    candidates: entries.map((e) => ({ ...e, ref: `id-${e.id}` })),
    replaceCourseIds: [courseId],
    scope: 'course',
  });
  // Horas requeridas vs. asignadas por asignatura (para la barra de progreso del editor).
  const assigned = new Map();
  for (const e of entries) assigned.set(e.subjectId, (assigned.get(e.subjectId) || 0) + 1);
  const plan = curriculum(ruleset, courseId);
  const requirements = plan.map((p) => ({
    subjectId: p.subjectId,
    subjectName: p.subjectName,
    required: p.hours,
    assigned: assigned.get(p.subjectId) || 0,
    teacherId: p.teacherId,
    teacherName: p.teacherId ? ruleset.teachers.get(p.teacherId)?.name : null,
  }));
  for (const [subjectId, n] of assigned) {
    if (!plan.some((p) => p.subjectId === subjectId)) {
      requirements.push({ subjectId, subjectName: ruleset.subjects.get(subjectId)?.name, required: 0, assigned: n, teacherId: null, teacherName: null });
    }
  }
  return { ...result, requirements };
}

export async function getCourseTimeline(courseId) {
  const ruleset = await loadRuleset();
  if (!ruleset.courses.has(courseId)) throw notFound('Curso no encontrado.');
  return courseTimeline(ruleset, courseId);
}
