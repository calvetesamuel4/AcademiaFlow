import { z } from 'zod';
import { pool, query } from '../config/db.js';
import { logAction } from '../services/logService.js';
import * as scheduleService from '../services/scheduleService.js';
import { validateOperation } from '../services/scheduleValidationService.js';
import { dayName } from '../utils/time.js';
import { block, bool, day, id, nullableText, optionalId, parseId } from '../utils/schemas.js';

const entry = z.object({
  courseId: id,
  day,
  block,
  subjectId: id,
  teacherId: optionalId.transform((v) => v ?? null),
  room: nullableText(60),
});

const flags = {
  acknowledgeWarnings: bool.optional().default(false),
  dryRun: bool.optional().default(false),
};

export const createSchema = entry.extend(flags);
// En edición, un campo ausente conserva su valor actual (no se convierte en null).
export const updateSchema = z.object({
  courseId: id.optional(),
  day: day.optional(),
  block: block.optional(),
  subjectId: id.optional(),
  teacherId: optionalId,
  room: nullableText(60),
  ...flags,
});
export const validateSchema = z.object({ entry, id: optionalId });
export const replaceSchema = z.object({ entries: z.array(entry.omit({ courseId: true }).extend({ courseId: id.optional() })).max(200), operation: z.enum(['guardado', 'generacion']).default('guardado'), ...flags });
export const generateSchema = z.object({ courseId: id, seed: z.coerce.number().int().min(0).max(1e9).optional() });
export const duplicateSchema = z.object({ fromCourseId: id, toCourseId: id, keepTeachers: bool.default(true), ...flags });
export const importSchema = z.object({
  rows: z.array(z.object({
    course: z.string().min(1),
    day,
    block,
    subject: z.string().min(1),
    teacher: z.string().optional().nullable(),
    room: z.string().optional().nullable(),
  })).min(1).max(2000),
  ...flags,
});

/** Respuesta uniforme: 422 cuando la validación del backend impide guardar. */
function respond(res, outcome, extra = {}, status = 200) {
  if (outcome.dryRun) return res.json({ saved: false, validation: outcome.result, ...extra });
  if (!outcome.saved) {
    const r = outcome.result;
    const message = r.requiresConfirmation
      ? 'El horario tiene advertencias. Confirme para guardar de todos modos.'
      : `No se puede guardar: ${r.errors.length} conflicto(s) crítico(s) u obligatorio(s).`;
    return res.status(422).json({ saved: false, message, validation: r, ...extra });
  }
  return res.status(status).json({ saved: true, validation: outcome.result, ...extra });
}

export async function list(req, res) {
  const courseId = req.query.courseId ? parseId(req.query.courseId, 'Curso') : undefined;
  const teacherId = req.query.teacherId ? parseId(req.query.teacherId, 'Profesor') : undefined;
  res.json(await scheduleService.listSchedules({ courseId, teacherId }));
}

export async function timeline(req, res) {
  res.json(await scheduleService.getCourseTimeline(parseId(req.params.courseId, 'Curso')));
}

export async function validateCourse(req, res) {
  res.json(await scheduleService.validateCourse(parseId(req.params.courseId, 'Curso')));
}

/** Validación previa (sin guardar) de un bloque nuevo o editado. */
export async function validate(req, res) {
  const { entry: e, id: entryId } = req.body;
  const { result } = await validateOperation(pool, {
    candidates: [{ ...e, id: entryId ?? null, ref: entryId ? `id-${entryId}` : 'nuevo' }],
    excludeIds: entryId ? [entryId] : [],
  });
  res.json(result);
}

export async function create(req, res) {
  const { acknowledgeWarnings, dryRun, ...data } = req.body;
  const outcome = await scheduleService.createEntry({ user: req.user, data, acknowledgeWarnings, dryRun });
  if (outcome.saved) {
    const e = outcome.entry;
    await logAction(req, 'SCHEDULE_CREATE', {
      entity: 'schedule', entityId: e.id,
      description: `Horario creado: ${e.courseCode} ${dayName(e.day)} bloque ${e.block} — ${e.subjectName}${e.teacherName ? ` (${e.teacherName})` : ''}`,
    });
  }
  respond(res, outcome, { entry: outcome.entry }, 201);
}

export async function update(req, res) {
  const entryId = parseId(req.params.id);
  const { acknowledgeWarnings, dryRun, ...data } = req.body;
  const outcome = await scheduleService.updateEntry({ user: req.user, id: entryId, data, acknowledgeWarnings, dryRun });
  if (outcome.saved) {
    const e = outcome.entry;
    await logAction(req, 'SCHEDULE_UPDATE', {
      entity: 'schedule', entityId: entryId,
      description: `Horario editado: ${e.courseCode} ${dayName(e.day)} bloque ${e.block} — ${e.subjectName}`,
    });
  }
  respond(res, outcome, { entry: outcome.entry });
}

export async function remove(req, res) {
  const e = await scheduleService.deleteEntry(parseId(req.params.id));
  await logAction(req, 'SCHEDULE_DELETE', {
    entity: 'schedule', entityId: e.id,
    description: `Horario eliminado: ${e.courseCode} ${dayName(e.day)} bloque ${e.block} — ${e.subjectName}`,
  });
  res.json({ ok: true });
}

export async function replaceCourse(req, res) {
  const courseId = parseId(req.params.courseId, 'Curso');
  const { entries, operation, acknowledgeWarnings, dryRun } = req.body;
  const normalized = entries.map((e) => ({ ...e, courseId }));
  const outcome = await scheduleService.replaceCourseSchedule({ user: req.user, courseId, entries: normalized, operation, acknowledgeWarnings, dryRun });
  if (outcome.saved) {
    await logAction(req, operation === 'generacion' ? 'SCHEDULE_GENERATE' : 'SCHEDULE_REPLACE', {
      entity: 'course', entityId: courseId, description: `Horario completo guardado (${operation}) con ${entries.length} bloques`,
    });
  }
  respond(res, outcome);
}

export async function generate(req, res) {
  const proposal = await scheduleService.generateForCourse(req.body.courseId, { seed: req.body.seed });
  res.json(proposal);
}

export async function duplicate(req, res) {
  const outcome = await scheduleService.duplicateCourse({ user: req.user, ...req.body });
  if (outcome.saved) {
    await logAction(req, 'SCHEDULE_DUPLICATE', {
      entity: 'course', entityId: req.body.toCourseId, description: `Horario duplicado desde el curso ${req.body.fromCourseId}`,
    });
  }
  respond(res, outcome, { entries: outcome.entries });
}

export async function importRows(req, res) {
  const outcome = await scheduleService.importSchedules({ user: req.user, ...req.body });
  if (outcome.saved) {
    await logAction(req, 'SCHEDULE_IMPORT', { entity: 'schedule', description: `Importación de ${req.body.rows.length} bloques` });
  }
  respond(res, outcome);
}

export async function conflicts(req, res) {
  const params = [];
  const where = [];
  if (req.query.resolved === 'true' || req.query.resolved === 'false') {
    params.push(req.query.resolved === 'true');
    where.push(`sc.resolved = $${params.length}`);
  }
  if (req.query.courseId) {
    params.push(parseId(req.query.courseId, 'Curso'));
    where.push(`sc.course_id = $${params.length}`);
  }
  const { rows } = await query(
    `SELECT sc.*, c.code AS course_code, s.name AS subject_name, tu.full_name AS teacher_name, u.email AS user_email
       FROM schedule_conflicts sc
       LEFT JOIN courses c ON c.id = sc.course_id
       LEFT JOIN subjects s ON s.id = sc.subject_id
       LEFT JOIN teachers t ON t.id = sc.teacher_id LEFT JOIN users tu ON tu.id = t.user_id
       LEFT JOIN users u ON u.id = sc.user_id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY sc.created_at DESC LIMIT 300`,
    params,
  );
  res.json(rows.map((r) => ({
    id: r.id, type: r.conflict_type, severity: r.severity, operation: r.operation, userEmail: r.user_email,
    createdAt: r.created_at, courseCode: r.course_code, teacherName: r.teacher_name, subjectName: r.subject_name,
    day: r.day_of_week, dayName: r.day_of_week ? dayName(r.day_of_week) : null, block: r.block_number,
    description: r.description, blocked: r.blocked, resolved: r.resolved, resolvedAt: r.resolved_at, exceptionId: r.exception_id,
  })));
}

export async function resolveConflict(req, res) {
  const conflictId = parseId(req.params.id);
  const resolved = req.body?.resolved !== false;
  await query('UPDATE schedule_conflicts SET resolved = $1, resolved_at = CASE WHEN $1 THEN NOW() ELSE NULL END WHERE id = $2', [resolved, conflictId]);
  res.json({ ok: true });
}
