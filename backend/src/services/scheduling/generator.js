/**
 * Generador automático de horarios por curso.
 *
 * NO tiene reglas propias: cada ubicación candidata se comprueba con el mismo
 * motor de validación (validationEngine) que usa el editor manual, y el
 * resultado final se valida completo antes de proponerse (sección 44.18).
 */
import { dayName, formatClock } from '../../utils/time.js';
import { curriculum, effectiveCourseConfig, subjectConfig } from './ruleResolver.js';
import { ScheduleState, SLOT_RULES, evaluateCandidates, validateEntries } from './validationEngine.js';

const HARD_SLOT_RULES = [
  'TEACHER_CONFLICT', 'BREAK_CONFLICT', 'ROOM_CONFLICT', 'TEACHER_AVAILABILITY',
  'SCHEDULE_EXCEPTION', 'DAILY_BLOCKS_LIMIT', 'SUBJECT_PLACEMENT',
];

const CAUSE_SOLUTIONS = {
  TEACHER_CONFLICT: 'El profesor ya tiene clases en otros cursos en esos bloques: reubique esas clases o asigne otro profesor para este curso (Reglas → Cursos).',
  TEACHER_AVAILABILITY: 'Amplíe la disponibilidad del profesor (Reglas → Profesores) o cambie la regla a advertencia.',
  SCHEDULE_EXCEPTION: 'Revise las excepciones recurrentes que bloquean esos bloques (Reglas → Excepciones).',
  BREAK_CONFLICT: 'Revise los bloques especiales configurados (Reglas → Descansos).',
  ROOM_CONFLICT: 'El espacio especial está ocupado por otros cursos: libere esos bloques o cambie el espacio requerido.',
  SUBJECT_PLACEMENT: 'Permita más días o el primer/último bloque para la asignatura (Reglas → Asignaturas).',
  DAILY_BLOCKS_LIMIT: 'Aumente los bloques diarios del grado/curso o los días lectivos.',
};

/** Generador pseudoaleatorio con semilla (resultados reproducibles). */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Divide las horas de una asignatura en tramos (bloques dobles cuando se permite). */
export function splitIntoChunks(hours, subj) {
  const min = subj.requiresConsecutive || subj.minConsecutive > 1 ? subj.minConsecutive : 1;
  const preferred = Math.max(min, Math.min(2, subj.maxConsecutive));
  const chunks = [];
  let left = hours;
  while (left > 0) {
    if (left >= preferred) {
      chunks.push(preferred);
      left -= preferred;
    } else if (left >= min) {
      chunks.push(left);
      left = 0;
    } else if (chunks.length && chunks[chunks.length - 1] + left <= subj.maxConsecutive) {
      chunks[chunks.length - 1] += left;
      left = 0;
    } else {
      chunks.push(left); // no cumple el mínimo: el motor lo reportará como advertencia
      left = 0;
    }
  }
  return chunks;
}

function courseSlots(state, courseId, days, blocksPerDay) {
  const slots = [];
  for (const day of days) {
    const tl = state.timeline(courseId, day);
    for (let b = 1; b <= blocksPerDay; b += 1) {
      if (!tl.blocks[b - 1].specialBreak) slots.push({ day, block: b });
    }
  }
  return slots;
}

/**
 * Análisis de conflictos entre reglas (sección 44.11): detecta cuándo las
 * reglas vigentes impiden completar el horario y explica por qué.
 */
export function diagnoseCourse(ruleset, baseEntries, courseId) {
  const course = ruleset.courses.get(courseId);
  const cfg = effectiveCourseConfig(ruleset, courseId);
  const plan = curriculum(ruleset, courseId);
  const days = ruleset.school.schoolDays;
  const state = new ScheduleState(ruleset, baseEntries);
  const slots = courseSlots(state, courseId, days, cfg.blocksPerDay);
  const issues = [];
  const total = plan.reduce((s, p) => s + p.hours, 0);

  const make = (message, extra) => ({
    type: 'RULES_CONFLICT',
    severity: 'critical',
    blocking: true,
    ruleClass: 'obligatoria',
    courseId,
    courseCode: course.code,
    message,
    ...extra,
  });

  if (total > slots.length) {
    issues.push(make(
      `Las reglas actuales impiden completar el horario de ${course.code}: se requieren ${total} horas semanales, pero solo existen ${slots.length} bloques disponibles (${days.length} días × ${cfg.blocksPerDay} bloques).`,
      {
        ruleKey: 'WEEKLY_HOURS',
        ruleName: 'Horas semanales vs. bloques de la jornada',
        solutions: ['Reduzca horas semanales de alguna asignatura.', 'Aumente los bloques diarios del grado o del curso.', 'Agregue días lectivos.'],
      },
    ));
  }

  for (const p of plan) {
    const subj = subjectConfig(ruleset, p.subjectId);
    const teacherName = p.teacherId ? ruleset.teachers.get(p.teacherId)?.name : null;
    if (!p.teacherId) {
      issues.push(make(`No hay profesor asignado para ${p.subjectName} en ${course.code}.`, {
        ruleKey: 'TEACHER_SUBJECT', ruleName: 'Docente asignado', subjectId: p.subjectId, subjectName: p.subjectName,
        solutions: ['Asigne un docente a la asignatura (Reglas → Cursos o Reglas → Asignaturas).'],
      }));
      continue;
    }
    const compatible = [];
    const causes = new Map();
    for (const s of slots) {
      const e = state.add({ courseId, day: s.day, block: s.block, subjectId: p.subjectId, teacherId: p.teacherId });
      const found = evaluateCandidates(state, [e], { scope: 'entry', courseChecks: false, only: HARD_SLOT_RULES })
        .filter((i) => i.blocking);
      state.remove(e);
      if (found.length) {
        for (const f of found) causes.set(f.ruleKey, (causes.get(f.ruleKey) || 0) + 1);
      } else {
        compatible.push(s);
      }
    }
    const perDay = new Map();
    for (const s of compatible) perDay.set(s.day, (perDay.get(s.day) || 0) + 1);
    const maxByDaily = [...perDay.values()].reduce((sum, n) => sum + Math.min(n, subj.maxDaily), 0);
    const topCauses = [...causes.entries()].sort((a, b) => b[1] - a[1]);
    const causeName = topCauses.length ? ruleset.rules[topCauses[0][0]]?.name : null;
    const blocksText = compatible.map((s) => `${dayName(s.day)} b${s.block}`).join(', ') || 'ninguno';

    if (compatible.length < p.hours) {
      issues.push(make(
        `Las reglas actuales impiden completar el horario de ${p.subjectName}. Se requieren ${p.hours} horas semanales, pero solamente existen ${compatible.length} bloques compatibles.`,
        {
          ruleKey: topCauses[0]?.[0] ?? 'WEEKLY_HOURS',
          ruleName: causeName ?? 'Horas semanales',
          subjectId: p.subjectId,
          subjectName: p.subjectName,
          teacherId: p.teacherId,
          teacherName,
          blocks: compatible,
          detail: `Bloques compatibles: ${blocksText}. Bloques descartados por regla: ${topCauses.map(([k, n]) => `${ruleset.rules[k]?.name ?? k} (${n})`).join('; ') || 'ninguno'}.`,
          solutions: [...topCauses.map(([k]) => CAUSE_SOLUTIONS[k]).filter(Boolean), `Reduzca las horas semanales de ${p.subjectName} para ${course.code}.`],
        },
      ));
    } else if (maxByDaily < p.hours) {
      issues.push(make(
        `Las reglas actuales impiden completar el horario de ${p.subjectName}: requiere ${p.hours} horas, pero con un máximo de ${subj.maxDaily} bloque(s) por día solo caben ${maxByDaily} en los días compatibles.`,
        {
          ruleKey: 'MAX_DAILY_OCCURRENCES',
          ruleName: ruleset.rules.MAX_DAILY_OCCURRENCES?.name,
          subjectId: p.subjectId,
          subjectName: p.subjectName,
          teacherId: p.teacherId,
          teacherName,
          blocks: compatible,
          detail: `Bloques compatibles: ${blocksText}.`,
          solutions: ['Aumente el máximo diario de la asignatura.', 'Amplíe los días o bloques compatibles.'],
        },
      ));
    }
  }
  return issues;
}

/**
 * Genera una propuesta de horario completo para un curso.
 * @returns {{ success, entries, validation, diagnostics, stats }}
 */
export function generateCourseSchedule(ruleset, baseEntries, courseId, options = {}) {
  const { seed = Date.now() % 100000, maxAttempts = 25, maxSteps = 25000 } = options;
  const course = ruleset.courses.get(courseId);
  if (!course) throw new Error(`Curso ${courseId} inexistente.`);
  const cfg = effectiveCourseConfig(ruleset, courseId);
  const plan = curriculum(ruleset, courseId);
  const days = ruleset.school.schoolDays;

  const diagnostics = diagnoseCourse(ruleset, baseEntries, courseId);
  if (diagnostics.length) {
    return { success: false, entries: [], validation: null, diagnostics, stats: { attempts: 0, seed } };
  }

  const chunks = [];
  for (const p of plan) {
    const subj = subjectConfig(ruleset, p.subjectId);
    splitIntoChunks(p.hours, subj).forEach((size, i) => chunks.push({ ...p, size, index: i }));
  }

  let best = { placedHours: -1, entries: [], unplaced: chunks };
  let attemptsUsed = 0;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    attemptsUsed = attempt + 1;
    const rng = mulberry32(seed + attempt * 7919);
    const state = new ScheduleState(ruleset, baseEntries);
    const subjectDays = new Map(); // subjectId -> Map(day -> count)
    let steps = 0;

    // Orden: tramos más grandes y asignaturas con más horas primero, con algo de azar entre reinicios.
    const order = [...chunks].sort((a, b) => b.size - a.size || b.hours - a.hours || rng() - 0.5);
    const placed = new Array(order.length).fill(null);

    const occupied = (day, block) => state.courseDay(courseId, day).some((e) => e.block === block);

    const options = (chunk) => {
      const list = [];
      const used = subjectDays.get(chunk.subjectId) || new Map();
      for (const day of days) {
        const load = state.courseDay(courseId, day).length;
        for (let start = 1; start + chunk.size - 1 <= cfg.blocksPerDay; start += 1) {
          let free = true;
          for (let b = start; b < start + chunk.size; b += 1) if (occupied(day, b)) free = false;
          if (!free) continue;
          list.push({ day, start, score: (used.get(day) || 0) * 100 + load * 3 + rng() * 5 });
        }
      }
      return list.sort((a, b) => a.score - b.score);
    };

    const tryPlace = (chunk, day, start) => {
      const added = [];
      for (let b = start; b < start + chunk.size; b += 1) {
        added.push(state.add({ courseId, day, block: b, subjectId: chunk.subjectId, teacherId: chunk.teacherId }));
      }
      const issues = evaluateCandidates(state, added, { scope: 'entry', courseChecks: false, only: SLOT_RULES });
      if (issues.some((i) => i.blocking)) {
        added.forEach((e) => state.remove(e));
        return null;
      }
      return added;
    };

    const markDay = (subjectId, day, delta) => {
      if (!subjectDays.has(subjectId)) subjectDays.set(subjectId, new Map());
      const m = subjectDays.get(subjectId);
      m.set(day, (m.get(day) || 0) + delta);
    };

    const dfs = (i) => {
      if (i === order.length) return true;
      if (steps > maxSteps) return false;
      const chunk = order[i];
      for (const opt of options(chunk)) {
        steps += 1;
        if (steps > maxSteps) return false;
        const added = tryPlace(chunk, opt.day, opt.start);
        if (!added) continue;
        placed[i] = added;
        markDay(chunk.subjectId, opt.day, 1);
        if (dfs(i + 1)) return true;
        markDay(chunk.subjectId, opt.day, -1);
        added.forEach((e) => state.remove(e));
        placed[i] = null;
      }
      return false;
    };

    const ok = dfs(0);
    const entries = placed.filter(Boolean).flat().map((e) => ({
      courseId, day: e.day, block: e.block, subjectId: e.subjectId, teacherId: e.teacherId,
    }));
    const placedHours = entries.length;
    if (placedHours > best.placedHours) {
      best = { placedHours, entries, unplaced: order.filter((_, idx) => !placed[idx]) };
    }
    if (ok) break;
  }

  const complete = best.unplaced.length === 0;
  const { result } = validateEntries(ruleset, baseEntries, best.entries, { scope: 'course' });

  const unplacedIssues = best.unplaced.map((c) => ({
    type: 'RULES_CONFLICT',
    severity: 'critical',
    blocking: true,
    ruleKey: 'WEEKLY_HOURS',
    ruleName: 'Combinación de reglas',
    courseId,
    courseCode: course.code,
    subjectId: c.subjectId,
    subjectName: c.subjectName,
    teacherId: c.teacherId,
    teacherName: c.teacherId ? ruleset.teachers.get(c.teacherId)?.name : null,
    message: `No fue posible ubicar ${c.size} bloque(s) de ${c.subjectName} sin romper las reglas activas (disponibilidad, conflictos con otros cursos, separación o máximo diario).`,
    solutions: [
      'Revise la disponibilidad del profesor y sus clases en otros cursos.',
      'Flexibilice la regla de repetición o el máximo diario de la asignatura.',
      'Vuelva a intentar la generación (usa otra combinación aleatoria).',
    ],
  }));

  return {
    success: complete && result.valid,
    entries: best.entries,
    validation: result,
    diagnostics: unplacedIssues,
    stats: {
      attempts: attemptsUsed,
      seed,
      placedHours: best.placedHours,
      requiredHours: plan.reduce((s, p) => s + p.hours, 0),
      dayStart: formatClock(cfg.startTime),
    },
  };
}
