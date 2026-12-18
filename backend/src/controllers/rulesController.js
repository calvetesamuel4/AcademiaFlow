import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { logAction } from '../services/logService.js';
import { restoreDefaultRules } from '../services/rulesService.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { block, bool, date, day, id, nullableText, nullableTime, optionalId, parseId, requiredText, time } from '../utils/schemas.js';
import { dayName, toMinutes } from '../utils/time.js';

const hhmm = (t) => (t ? String(t).slice(0, 5) : null);
const days = z.array(day).min(1, 'Seleccione al menos un día').transform((d) => [...new Set(d)].sort());
const smallInt = (min, max) => z.coerce.number().int().min(min).max(max);
const nullableSmall = (min, max) => z.union([smallInt(min, max), z.null(), z.literal('')]).optional().transform((v) => (v === '' ? null : v));

// ---------------------------------------------------------------------------
// Esquemas
// ---------------------------------------------------------------------------
export const schoolSchema = z.object({
  dayStart: time,
  dayEnd: time,
  blockDurationMinutes: smallInt(20, 120),
  defaultBlocksPerDay: smallInt(1, 15),
  schoolDays: days,
  defaultMaxConsecutive: smallInt(1, 15),
  defaultMaxDaily: smallInt(1, 15),
  repetitionForbiddenGap: smallInt(1, 10),
  allowSaveWithWarnings: bool,
  academicYear: smallInt(2000, 2100),
}).refine((v) => toMinutes(v.dayStart) < toMinutes(v.dayEnd), { message: 'La hora de inicio debe ser anterior a la hora de fin.', path: ['dayEnd'] });

export const validationRuleSchema = z.object({
  enabled: bool.optional(),
  severity: z.enum(['critical', 'mandatory', 'warning', 'info']).optional(),
  allowException: bool.optional(),
});

export const gradeRuleSchema = z.object({
  blocksPerDay: smallInt(1, 15),
  minDailyHours: smallInt(0, 15),
  maxDailyHours: smallInt(1, 15),
  shift: z.enum(['mañana', 'tarde', 'única']).default('mañana'),
  startTime: nullableTime,
}).refine((v) => v.minDailyHours <= v.maxDailyHours, { message: 'El mínimo diario no puede superar el máximo.', path: ['minDailyHours'] });

export const courseRuleSchema = z.object({
  blocksPerDay: nullableSmall(1, 15),
  minDailyHours: nullableSmall(0, 15),
  maxDailyHours: nullableSmall(1, 15),
  startTime: nullableTime,
  notes: nullableText(500),
});

export const assignmentSchema = z.object({
  courseId: id,
  subjectId: id,
  teacherId: optionalId,
  weeklyHours: nullableSmall(0, 40),
});

export const subjectRuleSchema = z.object({
  defaultTeacherId: optionalId,
  weeklyHours: smallInt(0, 40),
  maxConsecutive: nullableSmall(1, 15),
  minConsecutive: smallInt(1, 15),
  maxDaily: nullableSmall(1, 15),
  allowSameDayRepeat: bool,
  requiresConsecutive: bool,
  allowFirstBlock: bool,
  allowLastBlock: bool,
  allowedDays: z.union([days, z.null()]).optional(),
  requiresSpecialRoom: bool,
  specialRoom: nullableText(80),
});

export const gradeHoursSchema = z.object({
  hours: z.array(z.object({ subjectId: id, weeklyHours: smallInt(0, 40) })).max(100),
});

export const availabilitySchema = z.object({
  slots: z.array(z.object({
    day,
    startTime: time,
    endTime: time,
    available: bool.default(true),
    notes: nullableText(200),
  }).refine((s) => toMinutes(s.startTime) < toMinutes(s.endTime), { message: 'La hora inicial debe ser anterior a la final.' })).max(100),
});

export const breakSchema = z.object({
  name: requiredText(120),
  kind: z.enum(['recreo', 'descanso', 'almuerzo', 'bloque_especial']),
  mode: z.enum(['intervalo', 'bloque']),
  startTime: nullableTime,
  durationMinutes: nullableSmall(5, 240),
  blockNumber: z.union([block, z.null(), z.literal('')]).optional().transform((v) => (v === '' ? null : v)),
  days,
  appliesToAll: bool.default(true),
  courseIds: z.array(id).default([]),
  active: bool.default(true),
}).superRefine((v, ctx) => {
  if (v.mode === 'intervalo' && (!v.startTime || !v.durationMinutes)) {
    ctx.addIssue({ code: 'custom', message: 'Un descanso por intervalo requiere hora y duración.', path: ['startTime'] });
  }
  if (v.mode === 'bloque' && !v.blockNumber) {
    ctx.addIssue({ code: 'custom', message: 'Un bloque especial requiere el número de bloque.', path: ['blockNumber'] });
  }
  if (!v.appliesToAll && !v.courseIds.length) {
    ctx.addIssue({ code: 'custom', message: 'Seleccione los cursos afectados o marque "todos los cursos".', path: ['courseIds'] });
  }
});

export const scheduleExceptionSchema = z.object({
  exceptionType: z.enum([
    'dia_sin_clases', 'profesor_no_disponible', 'asignatura_suspendida', 'jornada_especial',
    'evento_institucional', 'evaluacion', 'reunion_docente', 'actividad_extracurricular',
  ]),
  exceptionDate: z.union([date, z.literal(''), z.null()]).optional().transform((v) => v || null),
  dayOfWeek: z.union([day, z.literal(''), z.null()]).optional().transform((v) => (v === '' ? null : v)),
  courseId: optionalId,
  teacherId: optionalId,
  subjectId: optionalId,
  blockNumber: z.union([block, z.literal(''), z.null()]).optional().transform((v) => (v === '' ? null : v)),
  reason: requiredText(500),
  active: bool.default(true),
}).refine((v) => v.exceptionDate || v.dayOfWeek, { message: 'Indique una fecha o un día recurrente.', path: ['exceptionDate'] });

export const ruleExceptionSchema = z.object({
  ruleKey: z.string().min(2).max(40),
  courseId: id,
  dayOfWeek: day,
  blockNumber: z.union([block, z.null()]).optional(),
  subjectId: optionalId,
  teacherId: optionalId,
  reason: requiredText(500),
  observation: nullableText(1000),
});

// ---------------------------------------------------------------------------
// Lectura completa
// ---------------------------------------------------------------------------
export async function getAll(_req, res) {
  const [school, validation, grades, courseRules, subjectRules, gradeHours, assignments, breaks, breakCourses, schedExc, ruleExc] = await Promise.all([
    query('SELECT * FROM school_rules WHERE id = 1'),
    query('SELECT * FROM validation_rules ORDER BY sort_order'),
    query('SELECT * FROM grade_rules ORDER BY grade'),
    query('SELECT cr.*, c.code AS course_code FROM course_rules cr JOIN courses c ON c.id = cr.course_id ORDER BY c.grade, c.section'),
    query(`SELECT sr.*, s.name AS subject_name, s.code AS subject_code, u.full_name AS teacher_name
             FROM subject_rules sr JOIN subjects s ON s.id = sr.subject_id
             LEFT JOIN teachers t ON t.id = sr.default_teacher_id LEFT JOIN users u ON u.id = t.user_id
            ORDER BY s.name`),
    query('SELECT grade, subject_id, weekly_hours FROM grade_subject_hours ORDER BY grade'),
    query(`SELECT a.*, c.code AS course_code, s.name AS subject_name, u.full_name AS teacher_name
             FROM course_subject_assignments a JOIN courses c ON c.id = a.course_id JOIN subjects s ON s.id = a.subject_id
             LEFT JOIN teachers t ON t.id = a.teacher_id LEFT JOIN users u ON u.id = t.user_id
            ORDER BY c.grade, c.section, s.name`),
    query('SELECT * FROM breaks ORDER BY start_time IS NULL, start_time, block_number'),
    query('SELECT * FROM break_courses'),
    query(`SELECT e.*, c.code AS course_code, s.name AS subject_name, u.full_name AS teacher_name
             FROM schedule_exceptions e LEFT JOIN courses c ON c.id = e.course_id LEFT JOIN subjects s ON s.id = e.subject_id
             LEFT JOIN teachers t ON t.id = e.teacher_id LEFT JOIN users u ON u.id = t.user_id
            ORDER BY e.created_at DESC`),
    query(`SELECT r.*, vr.name AS rule_name, c.code AS course_code, s.name AS subject_name, tu.full_name AS teacher_name, au.full_name AS authorized_by_name
             FROM rule_exceptions r JOIN validation_rules vr ON vr.rule_key = r.rule_key JOIN courses c ON c.id = r.course_id
             LEFT JOIN subjects s ON s.id = r.subject_id LEFT JOIN teachers t ON t.id = r.teacher_id LEFT JOIN users tu ON tu.id = t.user_id
             LEFT JOIN users au ON au.id = r.authorized_by
            ORDER BY r.authorized_at DESC`),
  ]);
  const s = school.rows[0];
  res.json({
    school: s && {
      dayStart: hhmm(s.day_start), dayEnd: hhmm(s.day_end), blockDurationMinutes: s.block_duration_minutes,
      defaultBlocksPerDay: s.default_blocks_per_day, schoolDays: s.school_days.map(Number),
      defaultMaxConsecutive: s.default_max_consecutive, defaultMaxDaily: s.default_max_daily,
      repetitionForbiddenGap: s.repetition_forbidden_gap, allowSaveWithWarnings: s.allow_save_with_warnings,
      academicYear: s.academic_year, updatedAt: s.updated_at,
    },
    validationRules: validation.rows.map((r) => ({
      key: r.rule_key, name: r.name, description: r.description, category: r.category, enabled: r.enabled,
      severity: r.severity, ruleClass: r.rule_class, severityLocked: r.severity_locked, allowException: r.allow_exception,
    })),
    gradeRules: grades.rows.map((g) => ({
      id: g.id, grade: g.grade, blocksPerDay: g.blocks_per_day, minDailyHours: g.min_daily_hours,
      maxDailyHours: g.max_daily_hours, shift: g.shift, startTime: hhmm(g.start_time),
    })),
    courseRules: courseRules.rows.map((c) => ({
      id: c.id, courseId: c.course_id, courseCode: c.course_code, blocksPerDay: c.blocks_per_day,
      minDailyHours: c.min_daily_hours, maxDailyHours: c.max_daily_hours, startTime: hhmm(c.start_time), notes: c.notes,
    })),
    subjectRules: subjectRules.rows.map((r) => ({
      id: r.id, subjectId: r.subject_id, subjectName: r.subject_name, subjectCode: r.subject_code,
      defaultTeacherId: r.default_teacher_id, teacherName: r.teacher_name, weeklyHours: r.weekly_hours,
      maxConsecutive: r.max_consecutive, minConsecutive: r.min_consecutive, maxDaily: r.max_daily,
      allowSameDayRepeat: r.allow_same_day_repeat, requiresConsecutive: r.requires_consecutive,
      allowFirstBlock: r.allow_first_block, allowLastBlock: r.allow_last_block,
      allowedDays: r.allowed_days ? r.allowed_days.map(Number) : null,
      requiresSpecialRoom: r.requires_special_room, specialRoom: r.special_room,
    })),
    gradeSubjectHours: gradeHours.rows.map((g) => ({ grade: g.grade, subjectId: g.subject_id, weeklyHours: g.weekly_hours })),
    courseAssignments: assignments.rows.map((a) => ({
      id: a.id, courseId: a.course_id, courseCode: a.course_code, subjectId: a.subject_id, subjectName: a.subject_name,
      teacherId: a.teacher_id, teacherName: a.teacher_name, weeklyHours: a.weekly_hours,
    })),
    breaks: breaks.rows.map((b) => ({
      id: b.id, name: b.name, kind: b.kind, mode: b.mode, startTime: hhmm(b.start_time), durationMinutes: b.duration_minutes,
      blockNumber: b.block_number, days: b.days.map(Number), appliesToAll: b.applies_to_all, active: b.active,
      courseIds: breakCourses.rows.filter((bc) => bc.break_id === b.id).map((bc) => bc.course_id),
    })),
    scheduleExceptions: schedExc.rows.map((e) => ({
      id: e.id, exceptionType: e.exception_type, exceptionDate: e.exception_date, dayOfWeek: e.day_of_week,
      dayName: e.day_of_week ? dayName(e.day_of_week) : null, courseId: e.course_id, courseCode: e.course_code,
      teacherId: e.teacher_id, teacherName: e.teacher_name, subjectId: e.subject_id, subjectName: e.subject_name,
      blockNumber: e.block_number, reason: e.reason, active: e.active, createdAt: e.created_at,
    })),
    ruleExceptions: ruleExc.rows.map((r) => ({
      id: r.id, ruleKey: r.rule_key, ruleName: r.rule_name, courseId: r.course_id, courseCode: r.course_code,
      dayOfWeek: r.day_of_week, dayName: dayName(r.day_of_week), blockNumber: r.block_number, subjectId: r.subject_id,
      subjectName: r.subject_name, teacherId: r.teacher_id, teacherName: r.teacher_name, reason: r.reason,
      observation: r.observation, authorizedBy: r.authorized_by_name, authorizedAt: r.authorized_at, active: r.active,
    })),
  });
}

const audit = (req, description) => logAction(req, 'RULES_UPDATE', { entity: 'rules', description });

// ---------------------------------------------------------------------------
// General / validaciones
// ---------------------------------------------------------------------------
export async function updateSchool(req, res) {
  const b = req.body;
  await query(
    `UPDATE school_rules SET day_start = $1, day_end = $2, block_duration_minutes = $3, default_blocks_per_day = $4,
            school_days = $5, default_max_consecutive = $6, default_max_daily = $7,
            repetition_forbidden_gap = $8, allow_save_with_warnings = $9, academic_year = $10, updated_at = NOW()
      WHERE id = 1`,
    [b.dayStart, b.dayEnd, b.blockDurationMinutes, b.defaultBlocksPerDay, JSON.stringify(b.schoolDays), b.defaultMaxConsecutive,
      b.defaultMaxDaily, b.repetitionForbiddenGap, b.allowSaveWithWarnings, b.academicYear],
  );
  await audit(req, `Jornada actualizada: ${b.dayStart}–${b.dayEnd}, bloques de ${b.blockDurationMinutes} min, máx. consecutivo ${b.defaultMaxConsecutive}`);
  res.json({ ok: true });
}

export async function updateValidationRule(req, res) {
  const key = req.params.key;
  const { rows } = await query('SELECT * FROM validation_rules WHERE rule_key = $1', [key]);
  const rule = rows[0];
  if (!rule) throw notFound('Regla no encontrada.');
  const b = req.body;
  if (rule.severity_locked && b.severity && b.severity !== rule.severity) {
    throw badRequest('La severidad de esta regla está bloqueada: es un conflicto físico y siempre es crítico.');
  }
  if (b.severity === 'critical' && !rule.severity_locked) throw badRequest('Solo los conflictos físicos pueden ser críticos. Use "obligatoria".');
  const severity = b.severity ?? rule.severity;
  const allowException = b.allowException ?? rule.allow_exception;
  const enabled = b.enabled ?? rule.enabled;
  // Tipo de regla (43.14) derivado de la severidad configurada.
  const ruleClass = severity === 'warning' || severity === 'info' ? 'informativa' : allowException ? 'restrictiva' : 'obligatoria';
  await query(
    'UPDATE validation_rules SET enabled = $1, severity = $2, allow_exception = $3, rule_class = $4 WHERE rule_key = $5',
    [enabled, severity, allowException && !rule.severity_locked, ruleClass, key],
  );
  await audit(req, `Regla "${rule.name}": ${enabled ? 'activa' : 'desactivada'}, severidad ${severity}`);
  res.json({ ok: true, ruleClass });
}

export async function restoreDefaults(req, res) {
  await restoreDefaultRules();
  await logAction(req, 'RULES_RESTORE', { entity: 'rules', description: 'Reglas escolares restauradas a los valores predeterminados' });
  res.json({ ok: true });
}

// ---------------------------------------------------------------------------
// Grados y cursos
// ---------------------------------------------------------------------------
export async function upsertGradeRule(req, res) {
  const grade = parseId(req.params.grade, 'Grado');
  const b = req.body;
  await query(
    `INSERT INTO grade_rules (grade, blocks_per_day, min_daily_hours, max_daily_hours, shift, start_time)
     VALUES ($1, $2, $3, $4, $5, $6) AS new
     ON DUPLICATE KEY UPDATE blocks_per_day = new.blocks_per_day, min_daily_hours = new.min_daily_hours,
       max_daily_hours = new.max_daily_hours, shift = new.shift, start_time = new.start_time`,
    [grade, b.blocksPerDay, b.minDailyHours, b.maxDailyHours, b.shift, b.startTime],
  );
  await audit(req, `Reglas de grado ${grade}°: ${b.blocksPerDay} bloques diarios (mín. ${b.minDailyHours}, máx. ${b.maxDailyHours})`);
  res.json({ ok: true });
}

export async function upsertCourseRule(req, res) {
  const courseId = parseId(req.params.courseId, 'Curso');
  const b = req.body;
  await query(
    `INSERT INTO course_rules (course_id, blocks_per_day, min_daily_hours, max_daily_hours, start_time, notes)
     VALUES ($1, $2, $3, $4, $5, $6) AS new
     ON DUPLICATE KEY UPDATE blocks_per_day = new.blocks_per_day, min_daily_hours = new.min_daily_hours,
       max_daily_hours = new.max_daily_hours, start_time = new.start_time, notes = new.notes`,
    [courseId, b.blocksPerDay, b.minDailyHours, b.maxDailyHours, b.startTime, b.notes],
  );
  await audit(req, `Regla específica del curso ${courseId} actualizada`);
  res.json({ ok: true });
}

export async function deleteCourseRule(req, res) {
  await query('DELETE FROM course_rules WHERE course_id = $1', [parseId(req.params.courseId, 'Curso')]);
  await audit(req, `Regla específica del curso ${req.params.courseId} eliminada (hereda del grado)`);
  res.json({ ok: true });
}

export async function createAssignment(req, res) {
  const b = req.body;
  // LAST_INSERT_ID(id) hace que insertId devuelva el ID existente cuando se actualiza.
  const { insertId } = await query(
    `INSERT INTO course_subject_assignments (course_id, subject_id, teacher_id, weekly_hours) VALUES ($1, $2, $3, $4) AS new
     ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id), teacher_id = new.teacher_id, weekly_hours = new.weekly_hours`,
    [b.courseId, b.subjectId, b.teacherId ?? null, b.weeklyHours],
  );
  await audit(req, `Asignación de asignatura a curso guardada (curso ${b.courseId}, asignatura ${b.subjectId})`);
  res.status(201).json({ id: insertId });
}

export async function deleteAssignment(req, res) {
  await query('DELETE FROM course_subject_assignments WHERE id = $1', [parseId(req.params.id)]);
  await audit(req, 'Asignación de asignatura a curso eliminada');
  res.json({ ok: true });
}

// ---------------------------------------------------------------------------
// Asignaturas
// ---------------------------------------------------------------------------
export async function upsertSubjectRule(req, res) {
  const subjectId = parseId(req.params.subjectId, 'Asignatura');
  const b = req.body;
  await query(
    `INSERT INTO subject_rules (subject_id, default_teacher_id, weekly_hours, max_consecutive, min_consecutive, max_daily,
                                allow_same_day_repeat, requires_consecutive, allow_first_block, allow_last_block,
                                allowed_days, requires_special_room, special_room)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) AS new
     ON DUPLICATE KEY UPDATE default_teacher_id = new.default_teacher_id, weekly_hours = new.weekly_hours,
       max_consecutive = new.max_consecutive, min_consecutive = new.min_consecutive, max_daily = new.max_daily,
       allow_same_day_repeat = new.allow_same_day_repeat, requires_consecutive = new.requires_consecutive,
       allow_first_block = new.allow_first_block, allow_last_block = new.allow_last_block,
       allowed_days = new.allowed_days, requires_special_room = new.requires_special_room, special_room = new.special_room`,
    [subjectId, b.defaultTeacherId ?? null, b.weeklyHours, b.maxConsecutive, b.minConsecutive, b.maxDaily,
      b.allowSameDayRepeat, b.requiresConsecutive, b.allowFirstBlock, b.allowLastBlock,
      b.allowedDays ? JSON.stringify(b.allowedDays) : null,
      b.requiresSpecialRoom, b.requiresSpecialRoom ? b.specialRoom : null],
  );
  await audit(req, `Reglas de la asignatura ${subjectId} actualizadas (máx. consecutivo: ${b.maxConsecutive ?? 'institucional'})`);
  res.json({ ok: true });
}

export async function replaceGradeHours(req, res) {
  const grade = parseId(req.params.grade, 'Grado');
  await withTransaction(async (client) => {
    await client.query('DELETE FROM grade_subject_hours WHERE grade = $1', [grade]);
    for (const h of req.body.hours) {
      await client.query('INSERT INTO grade_subject_hours (grade, subject_id, weekly_hours) VALUES ($1, $2, $3)', [grade, h.subjectId, h.weeklyHours]);
    }
  });
  const total = req.body.hours.reduce((s, h) => s + h.weeklyHours, 0);
  await audit(req, `Horas semanales del grado ${grade}° actualizadas (total ${total} h)`);
  res.json({ ok: true, total });
}

// ---------------------------------------------------------------------------
// Disponibilidad docente
// ---------------------------------------------------------------------------
export async function getAvailability(req, res) {
  const { rows } = await query(
    'SELECT * FROM teacher_availability WHERE teacher_id = $1 ORDER BY day_of_week, start_time',
    [parseId(req.params.teacherId, 'Profesor')],
  );
  res.json(rows.map((a) => ({
    id: a.id, day: a.day_of_week, dayName: dayName(a.day_of_week), startTime: hhmm(a.start_time), endTime: hhmm(a.end_time),
    available: a.available, notes: a.notes,
  })));
}

export async function replaceAvailability(req, res) {
  const teacherId = parseId(req.params.teacherId, 'Profesor');
  await withTransaction(async (client) => {
    await client.query('DELETE FROM teacher_availability WHERE teacher_id = $1', [teacherId]);
    for (const s of req.body.slots) {
      await client.query(
        'INSERT INTO teacher_availability (teacher_id, day_of_week, start_time, end_time, available, notes) VALUES ($1, $2, $3, $4, $5, $6)',
        [teacherId, s.day, s.startTime, s.endTime, s.available, s.notes ?? null],
      );
    }
  });
  await audit(req, `Disponibilidad del profesor ${teacherId} actualizada (${req.body.slots.length} franjas)`);
  res.json({ ok: true });
}

// ---------------------------------------------------------------------------
// Descansos
// ---------------------------------------------------------------------------
async function saveBreak(client, breakId, b) {
  const params = [b.name, b.kind, b.mode, b.mode === 'intervalo' ? b.startTime : null, b.mode === 'intervalo' ? b.durationMinutes : null,
    b.mode === 'bloque' ? b.blockNumber : null, JSON.stringify(b.days), b.appliesToAll, b.active];
  let id = breakId;
  if (id) {
    params.push(id);
    await client.query(
      `UPDATE breaks SET name = $1, kind = $2, mode = $3, start_time = $4, duration_minutes = $5, block_number = $6,
              days = $7, applies_to_all = $8, active = $9 WHERE id = $10`,
      params,
    );
  } else {
    const { insertId } = await client.query(
      `INSERT INTO breaks (name, kind, mode, start_time, duration_minutes, block_number, days, applies_to_all, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      params,
    );
    id = insertId;
  }
  await client.query('DELETE FROM break_courses WHERE break_id = $1', [id]);
  if (!b.appliesToAll) {
    for (const courseId of new Set(b.courseIds)) {
      await client.query('INSERT INTO break_courses (break_id, course_id) VALUES ($1, $2)', [id, courseId]);
    }
  }
  return id;
}

export async function createBreak(req, res) {
  const id = await withTransaction((client) => saveBreak(client, null, req.body));
  await audit(req, `Descanso creado: ${req.body.name}`);
  res.status(201).json({ id });
}

export async function updateBreak(req, res) {
  const id = parseId(req.params.id);
  const { rows } = await query('SELECT id FROM breaks WHERE id = $1', [id]);
  if (!rows[0]) throw notFound('Descanso no encontrado.');
  await withTransaction((client) => saveBreak(client, id, req.body));
  await audit(req, `Descanso editado: ${req.body.name}`);
  res.json({ id });
}

export async function deleteBreak(req, res) {
  await query('DELETE FROM breaks WHERE id = $1', [parseId(req.params.id)]);
  await audit(req, 'Descanso eliminado');
  res.json({ ok: true });
}

// ---------------------------------------------------------------------------
// Excepciones de calendario y excepciones autorizadas
// ---------------------------------------------------------------------------
export async function createScheduleException(req, res) {
  const b = req.body;
  const { insertId } = await query(
    `INSERT INTO schedule_exceptions (exception_type, exception_date, day_of_week, course_id, teacher_id, subject_id, block_number, reason, active, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [b.exceptionType, b.exceptionDate, b.exceptionDate ? null : b.dayOfWeek, b.courseId ?? null, b.teacherId ?? null,
      b.subjectId ?? null, b.blockNumber, b.reason, b.active, req.user.id],
  );
  await audit(req, `Excepción de calendario creada: ${b.exceptionType} — ${b.reason}`);
  res.status(201).json({ id: insertId });
}

export async function updateScheduleException(req, res) {
  const id = parseId(req.params.id);
  const b = req.body;
  const { rowCount } = await query(
    `UPDATE schedule_exceptions SET exception_type = $1, exception_date = $2, day_of_week = $3, course_id = $4, teacher_id = $5,
            subject_id = $6, block_number = $7, reason = $8, active = $9 WHERE id = $10`,
    [b.exceptionType, b.exceptionDate, b.exceptionDate ? null : b.dayOfWeek, b.courseId ?? null, b.teacherId ?? null,
      b.subjectId ?? null, b.blockNumber, b.reason, b.active, id],
  );
  if (!rowCount) throw notFound('Excepción no encontrada.');
  await audit(req, `Excepción de calendario editada: ${b.reason}`);
  res.json({ id });
}

export async function deleteScheduleException(req, res) {
  await query('DELETE FROM schedule_exceptions WHERE id = $1', [parseId(req.params.id)]);
  await audit(req, 'Excepción de calendario eliminada');
  res.json({ ok: true });
}

/** 44.16: crea una excepción autorizada para UNA situación concreta (no desactiva la regla global). */
export async function createRuleException(req, res) {
  const b = req.body;
  const { rows: rules } = await query('SELECT name, allow_exception, enabled FROM validation_rules WHERE rule_key = $1', [b.ruleKey]);
  if (!rules[0]) throw notFound('Regla no encontrada.');
  if (!rules[0].allow_exception) throw badRequest(`La regla "${rules[0].name}" no admite excepciones manuales (es obligatoria).`);
  const { insertId } = await query(
    `INSERT INTO rule_exceptions (rule_key, course_id, day_of_week, block_number, subject_id, teacher_id, reason, observation, authorized_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [b.ruleKey, b.courseId, b.dayOfWeek, b.blockNumber ?? null, b.subjectId ?? null, b.teacherId ?? null, b.reason, b.observation ?? null, req.user.id],
  );
  const { rows } = await query('SELECT id, authorized_at FROM rule_exceptions WHERE id = $1', [insertId]);
  await logAction(req, 'RULE_EXCEPTION_CREATE', {
    entity: 'rule_exception', entityId: insertId,
    description: `Excepción autorizada para "${rules[0].name}" (curso ${b.courseId}, ${dayName(b.dayOfWeek)}${b.blockNumber ? `, bloque ${b.blockNumber}` : ''}): ${b.reason}`,
  });
  res.status(201).json({ id: rows[0].id, authorizedAt: rows[0].authorized_at, authorizedBy: req.user.fullName });
}

export async function toggleRuleException(req, res) {
  const id = parseId(req.params.id);
  const active = req.body?.active !== false;
  const { rowCount } = await query('UPDATE rule_exceptions SET active = $1 WHERE id = $2', [active, id]);
  if (!rowCount) throw notFound('Excepción no encontrada.');
  await audit(req, `Excepción autorizada ${id} ${active ? 'activada' : 'desactivada'}`);
  res.json({ ok: true });
}

export async function deleteRuleException(req, res) {
  await query('DELETE FROM rule_exceptions WHERE id = $1', [parseId(req.params.id)]);
  await audit(req, 'Excepción autorizada eliminada');
  res.json({ ok: true });
}
