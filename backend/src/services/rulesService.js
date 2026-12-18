import fs from 'node:fs/promises';
import path from 'node:path';
import { pool, runSqlScript } from '../config/db.js';
import { PROJECT_ROOT } from '../config/env.js';
import { toMinutes } from '../utils/time.js';

/**
 * Lee TODAS las reglas escolares desde MySQL y las devuelve en una
 * estructura indexada que consume el motor de validación y el generador.
 * Se consulta en cada operación de horarios: un cambio en la configuración
 * tiene efecto inmediato (sección 43.19).
 */
export async function loadRuleset(db = pool) {
  const [
    school, rules, gradeRules, courseRules, courses, subjects, subjectRules, gradeHours,
    assignments, teachers, teacherSubjects, availability, breaks, breakCourses, schedExc, ruleExc,
  ] = await Promise.all([
    db.query('SELECT * FROM school_rules WHERE id = 1'),
    db.query('SELECT * FROM validation_rules ORDER BY sort_order'),
    db.query('SELECT * FROM grade_rules'),
    db.query('SELECT * FROM course_rules'),
    db.query('SELECT id, code, grade, section, tutor_teacher_id, active FROM courses'),
    db.query('SELECT id, code, name, color, active FROM subjects'),
    db.query('SELECT * FROM subject_rules'),
    db.query('SELECT * FROM grade_subject_hours'),
    db.query('SELECT * FROM course_subject_assignments'),
    db.query(`SELECT t.id, t.code, u.full_name FROM teachers t JOIN users u ON u.id = t.user_id`),
    db.query('SELECT teacher_id, subject_id FROM teacher_subjects'),
    db.query('SELECT * FROM teacher_availability'),
    db.query('SELECT * FROM breaks WHERE active = TRUE'),
    db.query('SELECT * FROM break_courses'),
    db.query('SELECT * FROM schedule_exceptions WHERE active = TRUE'),
    db.query('SELECT * FROM rule_exceptions WHERE active = TRUE'),
  ]);

  const s = school.rows[0];
  if (!s) throw new Error('No existen reglas institucionales (school_rules). Ejecute los scripts SQL de MySQL.');

  const byBreak = new Map();
  for (const bc of breakCourses.rows) {
    if (!byBreak.has(bc.break_id)) byBreak.set(bc.break_id, new Set());
    byBreak.get(bc.break_id).add(bc.course_id);
  }

  const teacherSubjectMap = new Map();
  for (const ts of teacherSubjects.rows) {
    if (!teacherSubjectMap.has(ts.teacher_id)) teacherSubjectMap.set(ts.teacher_id, new Set());
    teacherSubjectMap.get(ts.teacher_id).add(ts.subject_id);
  }

  const availabilityMap = new Map();
  for (const a of availability.rows) {
    if (!availabilityMap.has(a.teacher_id)) availabilityMap.set(a.teacher_id, []);
    availabilityMap.get(a.teacher_id).push({
      id: a.id,
      day: a.day_of_week,
      start: toMinutes(a.start_time),
      end: toMinutes(a.end_time),
      available: a.available,
    });
  }

  return {
    school: {
      dayStart: toMinutes(s.day_start),
      dayEnd: toMinutes(s.day_end),
      blockDuration: s.block_duration_minutes,
      defaultBlocksPerDay: s.default_blocks_per_day,
      schoolDays: [...s.school_days].map(Number).sort((a, b) => a - b),
      defaultMaxConsecutive: s.default_max_consecutive,
      defaultMaxDaily: s.default_max_daily,
      repetitionForbiddenGap: s.repetition_forbidden_gap,
      allowSaveWithWarnings: s.allow_save_with_warnings,
      academicYear: s.academic_year,
    },
    rules: Object.fromEntries(
      rules.rows.map((r) => [
        r.rule_key,
        {
          key: r.rule_key,
          name: r.name,
          category: r.category,
          enabled: r.enabled,
          severity: r.severity,
          ruleClass: r.rule_class,
          allowException: r.allow_exception,
          severityLocked: r.severity_locked,
        },
      ]),
    ),
    gradeRules: new Map(gradeRules.rows.map((g) => [g.grade, {
      blocksPerDay: g.blocks_per_day,
      minDaily: g.min_daily_hours,
      maxDaily: g.max_daily_hours,
      shift: g.shift,
      startTime: toMinutes(g.start_time),
    }])),
    courseRules: new Map(courseRules.rows.map((c) => [c.course_id, {
      blocksPerDay: c.blocks_per_day,
      minDaily: c.min_daily_hours,
      maxDaily: c.max_daily_hours,
      startTime: toMinutes(c.start_time),
    }])),
    courses: new Map(courses.rows.map((c) => [c.id, {
      id: c.id, code: c.code, grade: c.grade, section: c.section, tutorTeacherId: c.tutor_teacher_id, active: c.active,
    }])),
    subjects: new Map(subjects.rows.map((x) => [x.id, { id: x.id, code: x.code, name: x.name, color: x.color, active: x.active }])),
    subjectRules: new Map(subjectRules.rows.map((r) => [r.subject_id, {
      defaultTeacherId: r.default_teacher_id,
      weeklyHours: r.weekly_hours,
      maxConsecutive: r.max_consecutive,
      minConsecutive: r.min_consecutive,
      maxDaily: r.max_daily,
      allowSameDayRepeat: r.allow_same_day_repeat,
      requiresConsecutive: r.requires_consecutive,
      allowFirstBlock: r.allow_first_block,
      allowLastBlock: r.allow_last_block,
      allowedDays: r.allowed_days ? r.allowed_days.map(Number) : null,
      requiresSpecialRoom: r.requires_special_room,
      specialRoom: r.special_room,
    }])),
    gradeSubjectHours: new Map(gradeHours.rows.map((g) => [`${g.grade}:${g.subject_id}`, g.weekly_hours])),
    courseAssignments: new Map(assignments.rows.map((a) => [`${a.course_id}:${a.subject_id}`, {
      id: a.id, teacherId: a.teacher_id, weeklyHours: a.weekly_hours,
    }])),
    teachers: new Map(teachers.rows.map((t) => [t.id, { id: t.id, code: t.code, name: t.full_name }])),
    teacherSubjects: teacherSubjectMap,
    availability: availabilityMap,
    breaks: breaks.rows.map((b) => ({
      id: b.id,
      name: b.name,
      kind: b.kind,
      mode: b.mode,
      start: toMinutes(b.start_time),
      end: b.start_time ? toMinutes(b.start_time) + b.duration_minutes : null,
      blockNumber: b.block_number,
      days: new Set(b.days.map(Number)),
      appliesToAll: b.applies_to_all,
      courseIds: byBreak.get(b.id) || new Set(),
    })),
    scheduleExceptions: schedExc.rows.map((e) => ({
      id: e.id,
      type: e.exception_type,
      date: e.exception_date,
      day: e.day_of_week,
      courseId: e.course_id,
      teacherId: e.teacher_id,
      subjectId: e.subject_id,
      block: e.block_number,
      reason: e.reason,
    })),
    ruleExceptions: ruleExc.rows.map((e) => ({
      id: e.id,
      ruleKey: e.rule_key,
      courseId: e.course_id,
      day: e.day_of_week,
      block: e.block_number,
      subjectId: e.subject_id,
      teacherId: e.teacher_id,
      reason: e.reason,
    })),
  };
}

/** Vuelve a ejecutar database/default_rules.sql (fuente única de las reglas por defecto) en una transacción. */
export async function restoreDefaultRules() {
  const file = path.join(PROJECT_ROOT, 'database', 'default_rules.sql');
  const sql = await fs.readFile(file, 'utf8');
  await runSqlScript(sql, { transaction: true });
}
