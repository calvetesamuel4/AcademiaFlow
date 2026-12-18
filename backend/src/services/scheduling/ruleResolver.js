import { overlaps } from '../../utils/time.js';

/**
 * Resolución de reglas con prioridad (sección 43.9):
 *   regla específica del curso → regla del grado → regla general institucional
 */

export const MAX_BLOCKS = 15;

export function effectiveCourseConfig(ruleset, courseId) {
  const course = ruleset.courses.get(courseId);
  const grade = course ? ruleset.gradeRules.get(course.grade) : null;
  const own = ruleset.courseRules.get(courseId) || {};
  const pick = (key, fallback) => (own[key] ?? grade?.[key] ?? fallback);

  const blocksPerDay = pick('blocksPerDay', ruleset.school.defaultBlocksPerDay);
  return {
    courseId,
    grade: course?.grade ?? null,
    blocksPerDay,
    maxDaily: pick('maxDaily', blocksPerDay),
    minDaily: pick('minDaily', 0),
    startTime: own.startTime ?? grade?.startTime ?? ruleset.school.dayStart,
    source: own.blocksPerDay != null ? 'curso' : grade ? 'grado' : 'institucional',
  };
}

export function subjectConfig(ruleset, subjectId) {
  const r = ruleset.subjectRules.get(subjectId) || {};
  return {
    maxConsecutive: r.maxConsecutive ?? ruleset.school.defaultMaxConsecutive,
    minConsecutive: r.minConsecutive ?? 1,
    maxDaily: r.maxDaily ?? ruleset.school.defaultMaxDaily,
    allowSameDayRepeat: r.allowSameDayRepeat ?? true,
    requiresConsecutive: r.requiresConsecutive ?? false,
    allowFirstBlock: r.allowFirstBlock ?? true,
    allowLastBlock: r.allowLastBlock ?? true,
    allowedDays: r.allowedDays ?? null,
    requiresSpecialRoom: r.requiresSpecialRoom ?? false,
    specialRoom: r.specialRoom ?? null,
    defaultTeacherId: r.defaultTeacherId ?? null,
    weeklyHours: r.weeklyHours ?? 0,
  };
}

/** Horas semanales requeridas: curso → grado → valor general de la asignatura. */
export function requiredHours(ruleset, courseId, subjectId) {
  const assignment = ruleset.courseAssignments.get(`${courseId}:${subjectId}`);
  if (assignment && assignment.weeklyHours != null) return assignment.weeklyHours;
  const course = ruleset.courses.get(courseId);
  const gradeKey = `${course?.grade}:${subjectId}`;
  if (ruleset.gradeSubjectHours.has(gradeKey)) return ruleset.gradeSubjectHours.get(gradeKey);
  return subjectConfig(ruleset, subjectId).weeklyHours;
}

/** Docente esperado: asignación del curso → docente por defecto de la asignatura → primer docente habilitado. */
export function expectedTeacher(ruleset, courseId, subjectId) {
  const assignment = ruleset.courseAssignments.get(`${courseId}:${subjectId}`);
  if (assignment?.teacherId) return assignment.teacherId;
  const def = subjectConfig(ruleset, subjectId).defaultTeacherId;
  if (def) return def;
  for (const [teacherId, subjects] of ruleset.teacherSubjects) {
    if (subjects.has(subjectId)) return teacherId;
  }
  return null;
}

/** Plan de estudios efectivo del curso (asignaturas con horas > 0). */
export function curriculum(ruleset, courseId) {
  const list = [];
  for (const subject of ruleset.subjects.values()) {
    if (!subject.active) continue;
    const hours = requiredHours(ruleset, courseId, subject.id);
    if (hours > 0) {
      list.push({ subjectId: subject.id, subjectName: subject.name, hours, teacherId: expectedTeacher(ruleset, courseId, subject.id) });
    }
  }
  return list;
}

export function breakApplies(brk, courseId, day) {
  return brk.days.has(day) && (brk.appliesToAll || brk.courseIds.has(courseId));
}

/**
 * Línea de tiempo de un curso en un día: bloques académicos y descansos.
 * Los descansos tipo "intervalo" desplazan los bloques siguientes; los tipo
 * "bloque" ocupan un bloque completo (queda bloqueado para asignaturas).
 * Se calculan MAX_BLOCKS bloques para poder ubicar en el tiempo incluso un
 * bloque fuera del límite del curso (y reportarlo como error).
 */
export function buildTimeline(ruleset, courseId, day) {
  const cfg = effectiveCourseConfig(ruleset, courseId);
  const duration = ruleset.school.blockDuration;
  const applicable = ruleset.breaks.filter((b) => breakApplies(b, courseId, day));
  const intervals = applicable.filter((b) => b.mode === 'intervalo').sort((a, b) => a.start - b.start);
  const blockBreaks = new Map(applicable.filter((b) => b.mode === 'bloque').map((b) => [b.blockNumber, b]));

  const blocks = [];
  let t = cfg.startTime;
  for (let n = 1; n <= MAX_BLOCKS; n += 1) {
    let moved = true;
    while (moved) {
      moved = false;
      for (const b of intervals) {
        if (overlaps(t, t + duration, b.start, b.end)) {
          t = b.end;
          moved = true;
        }
      }
    }
    blocks.push({
      block: n,
      start: t,
      end: t + duration,
      withinLimit: n <= cfg.blocksPerDay,
      specialBreak: blockBreaks.get(n) || null,
    });
    t += duration;
  }
  return {
    blocks,
    intervalBreaks: intervals.map((b) => ({ id: b.id, name: b.name, kind: b.kind, start: b.start, end: b.end })),
    config: cfg,
  };
}

/** Caché de líneas de tiempo para una evaluación (ruleset inmutable durante la operación). */
export function timelineCache(ruleset) {
  const cache = new Map();
  return (courseId, day) => {
    const key = `${courseId}:${day}`;
    if (!cache.has(key)) cache.set(key, buildTimeline(ruleset, courseId, day));
    return cache.get(key);
  };
}
