/**
 * Motor de validación de horarios (puro: no accede a la base de datos).
 *
 * Recibe el conjunto de reglas leído de MySQL (rulesService.loadRuleset)
 * y un estado de horario, y produce un resultado estructurado con errores,
 * advertencias, información y excepciones autorizadas (secciones 43–44).
 *
 * Lo usan, a través de scheduleValidationService, TODAS las operaciones:
 * creación, edición, duplicación, importación y generación automática.
 */
import { dayName, formatClock, isoDayOfDate, overlaps } from '../../utils/time.js';
import {
  curriculum,
  effectiveCourseConfig,
  expectedTeacher,
  requiredHours,
  subjectConfig,
  timelineCache,
} from './ruleResolver.js';

export const SEVERITY_ORDER = { critical: 1, mandatory: 2, warning: 3, info: 4 };
export const BLOCKING = new Set(['critical', 'mandatory']);

/** Reglas que dependen solo del bloque/día (las usa el generador para descartar ubicaciones). */
export const SLOT_RULES = [
  'INVALID_REFERENCE', 'COURSE_CONFLICT', 'TEACHER_CONFLICT', 'BREAK_CONFLICT', 'ROOM_CONFLICT',
  'TEACHER_AVAILABILITY', 'SCHEDULE_EXCEPTION', 'DAILY_BLOCKS_LIMIT', 'SUBJECT_PLACEMENT',
  'MAX_CONSECUTIVE', 'SUBJECT_REPETITION', 'MAX_DAILY_OCCURRENCES', 'TEACHER_SUBJECT', 'MIN_CONSECUTIVE',
];

const BUILTIN_RULES = {
  INVALID_REFERENCE: {
    key: 'INVALID_REFERENCE', name: 'Referencias válidas', enabled: true, severity: 'critical',
    ruleClass: 'obligatoria', allowException: false,
  },
};

// ---------------------------------------------------------------------------
// Estado indexado del horario
// ---------------------------------------------------------------------------
export class ScheduleState {
  constructor(ruleset, entries = []) {
    this.ruleset = ruleset;
    this.timeline = timelineCache(ruleset);
    this.byCourseDay = new Map();
    this.byTeacherDay = new Map();
    this.byRoomDay = new Map();
    this.byCourse = new Map();
    this.seq = 0;
    for (const e of entries) this.add(e);
  }

  normalize(raw) {
    const tl = this.timeline(raw.courseId, raw.day);
    const slot = tl.blocks[raw.block - 1];
    const subj = subjectConfig(this.ruleset, raw.subjectId);
    const room = raw.room || (subj.requiresSpecialRoom ? subj.specialRoom : null);
    this.seq += 1;
    return {
      id: raw.id ?? null,
      ref: raw.ref ?? null,
      courseId: raw.courseId,
      day: raw.day,
      block: raw.block,
      subjectId: raw.subjectId,
      teacherId: raw.teacherId ?? null,
      room: raw.room ?? null,
      _uid: this.seq,
      start: slot ? slot.start : null,
      end: slot ? slot.end : null,
      roomKey: room ? room.trim().toLowerCase() : null,
      roomLabel: room,
    };
  }

  static push(map, key, e) {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(e);
  }

  static pull(map, key, e) {
    const list = map.get(key);
    if (!list) return;
    const i = list.findIndex((x) => x._uid === e._uid);
    if (i >= 0) list.splice(i, 1);
  }

  add(raw) {
    const e = raw._uid ? raw : this.normalize(raw);
    ScheduleState.push(this.byCourseDay, `${e.courseId}:${e.day}`, e);
    ScheduleState.push(this.byCourse, e.courseId, e);
    if (e.teacherId) ScheduleState.push(this.byTeacherDay, `${e.teacherId}:${e.day}`, e);
    if (e.roomKey) ScheduleState.push(this.byRoomDay, `${e.roomKey}:${e.day}`, e);
    return e;
  }

  remove(e) {
    ScheduleState.pull(this.byCourseDay, `${e.courseId}:${e.day}`, e);
    ScheduleState.pull(this.byCourse, e.courseId, e);
    if (e.teacherId) ScheduleState.pull(this.byTeacherDay, `${e.teacherId}:${e.day}`, e);
    if (e.roomKey) ScheduleState.pull(this.byRoomDay, `${e.roomKey}:${e.day}`, e);
  }

  courseDay(courseId, day) {
    return this.byCourseDay.get(`${courseId}:${day}`) || [];
  }

  courseEntries(courseId) {
    return this.byCourse.get(courseId) || [];
  }
}

// ---------------------------------------------------------------------------
// Utilidades de descripción
// ---------------------------------------------------------------------------
function names(ruleset, e) {
  return {
    courseCode: ruleset.courses.get(e.courseId)?.code ?? `curso ${e.courseId}`,
    subjectName: ruleset.subjects.get(e.subjectId)?.name ?? `asignatura ${e.subjectId}`,
    teacherName: e.teacherId ? ruleset.teachers.get(e.teacherId)?.name ?? `profesor ${e.teacherId}` : null,
  };
}

const range = (e) => (e.start === null ? '' : `${formatClock(e.start)}–${formatClock(e.end)}`);
const slotLabel = (e) => `${dayName(e.day)}, bloque ${e.block}${e.start === null ? '' : ` (${range(e)})`}`;

function matchRuleException(ruleset, ruleKey, ctx) {
  return ruleset.ruleExceptions.find(
    (x) =>
      x.ruleKey === ruleKey &&
      x.courseId === ctx.courseId &&
      x.day === ctx.day &&
      (x.block == null || x.block === ctx.block) &&
      (x.subjectId == null || x.subjectId === ctx.subjectId) &&
      (x.teacherId == null || x.teacherId === ctx.teacherId),
  );
}

// ---------------------------------------------------------------------------
// Evaluación
// ---------------------------------------------------------------------------
/**
 * Evalúa los `candidates` (ya agregados a `state`) contra todas las reglas activas.
 * @param {object}   opts.scope        'entry' (bloque individual) | 'course' (horario completo del curso)
 * @param {boolean}  opts.courseChecks evaluar reglas de nivel curso (horas semanales, etc.)
 * @param {string[]} opts.only         limitar a estas reglas (generador)
 * @param {Date}     opts.now          fecha de referencia para excepciones próximas
 */
export function evaluateCandidates(state, candidates, opts = {}) {
  const { scope = 'entry', courseChecks = true, only = null, now = new Date() } = opts;
  const ruleset = state.ruleset;
  const candidateUids = new Set(candidates.map((c) => c._uid));
  const issues = [];
  const seen = new Set();
  const wants = (key) => !only || only.includes(key);

  function issue(ruleKey, ctx, message, extra = {}) {
    const rule = ruleset.rules[ruleKey] || BUILTIN_RULES[ruleKey];
    if (!rule || !rule.enabled || !wants(ruleKey)) return;
    const dedupe = `${ruleKey}|${extra.pairKey ?? ''}|${message}`;
    if (seen.has(dedupe)) return;
    seen.add(dedupe);

    let severity = rule.severity;
    if (extra.completeness && scope === 'entry') severity = 'info';

    const n = ctx.courseId ? names(ruleset, { courseId: ctx.courseId, subjectId: ctx.subjectId, teacherId: ctx.teacherId }) : {};
    const out = {
      type: ruleKey,
      ruleKey,
      ruleName: rule.name,
      severity,
      ruleClass: rule.ruleClass,
      blocking: BLOCKING.has(severity),
      message,
      courseId: ctx.courseId ?? null,
      courseCode: n.courseCode ?? null,
      subjectId: ctx.subjectId ?? null,
      subjectName: ctx.subjectId ? n.subjectName : null,
      teacherId: ctx.teacherId ?? null,
      teacherName: n.teacherName ?? null,
      day: ctx.day ?? null,
      dayName: ctx.day ? dayName(ctx.day) : null,
      block: ctx.block ?? null,
      timeRange: ctx.start != null ? range(ctx) : null,
      entryRef: ctx.ref ?? null,
      entryId: ctx.id ?? null,
      related: extra.related ?? null,
      solutions: extra.solutions ?? [],
      exceptionAllowed: Boolean(rule.allowException) && ctx.day != null && ctx.courseId != null,
      authorized: false,
      exceptionId: null,
    };

    if (rule.allowException && ctx.courseId && ctx.day) {
      const exc = matchRuleException(ruleset, ruleKey, ctx);
      if (exc) {
        out.authorized = true;
        out.blocking = false;
        out.exceptionId = exc.id;
        out.exceptionReason = exc.reason;
      }
    }
    issues.push(out);
  }

  const relatedInfo = (o) => {
    const n = names(ruleset, o);
    return { ...n, courseId: o.courseId, day: o.day, block: o.block, timeRange: range(o), entryId: o.id, entryRef: o.ref };
  };

  // ---------------- Reglas por bloque ----------------
  for (const c of candidates) {
    const n = names(ruleset, c);
    const course = ruleset.courses.get(c.courseId);
    const cfg = effectiveCourseConfig(ruleset, c.courseId);
    const subj = subjectConfig(ruleset, c.subjectId);

    // Referencias
    if (!course) issue('INVALID_REFERENCE', c, `El curso ${c.courseId} no existe.`);
    if (!ruleset.subjects.has(c.subjectId)) issue('INVALID_REFERENCE', c, `La asignatura ${c.subjectId} no existe.`);
    if (c.teacherId && !ruleset.teachers.has(c.teacherId)) issue('INVALID_REFERENCE', c, `El profesor ${c.teacherId} no existe.`);
    if (!course || !ruleset.subjects.has(c.subjectId)) continue;

    // 44.3 Conflicto de curso
    for (const o of state.courseDay(c.courseId, c.day)) {
      if (o._uid === c._uid) continue;
      const sameBlock = o.block === c.block || (o.start !== null && c.start !== null && overlaps(o.start, o.end, c.start, c.end));
      if (!sameBlock) continue;
      const on = names(ruleset, o);
      issue('COURSE_CONFLICT', c,
        `Conflicto de curso: ${n.courseCode} ya tiene ${on.subjectName} el ${slotLabel(o)}. Un curso solo puede tener una asignatura por bloque.`,
        {
          pairKey: [c._uid, o._uid].sort().join('-'),
          related: relatedInfo(o),
          solutions: ['Elija un bloque libre para esta asignatura.', `Edite la clase existente de ${on.subjectName} en lugar de crear otra.`],
        });
    }

    // 44.4 Conflicto de profesor (por solapamiento real de horas)
    if (c.teacherId && c.start !== null) {
      for (const o of state.byTeacherDay.get(`${c.teacherId}:${c.day}`) || []) {
        if (o._uid === c._uid || o.start === null) continue;
        if (o.courseId === c.courseId && o.block === c.block) continue; // ya es conflicto de curso
        if (!overlaps(o.start, o.end, c.start, c.end)) continue;
        const on = names(ruleset, o);
        issue('TEACHER_CONFLICT', c,
          `Conflicto de profesor: ${n.teacherName} ya tiene clase con el curso ${on.courseCode} durante este bloque (${dayName(c.day)}, ${range(o)}).`,
          {
            pairKey: [c._uid, o._uid].sort().join('-'),
            related: relatedInfo(o),
            solutions: [
              `Mueva ${n.subjectName} de ${n.courseCode} a otro bloque.`,
              `Asigne otro profesor habilitado para ${n.subjectName}.`,
              `Mueva la clase de ${on.courseCode} (${on.subjectName}) a otro bloque.`,
            ],
          });
      }
    }

    // 44.9 Descansos
    const tl = state.timeline(c.courseId, c.day);
    const slot = tl.blocks[c.block - 1];
    if (slot?.specialBreak) {
      issue('BREAK_CONFLICT', c,
        `El ${dayName(c.day)} el bloque ${c.block} de ${n.courseCode} está reservado para "${slot.specialBreak.name}" y no puede recibir asignaturas.`,
        { solutions: ['Elija otro bloque.', 'Modifique el bloque especial en Reglas → Descansos.'] });
    }
    if (c.start !== null) {
      for (const b of tl.intervalBreaks) {
        if (overlaps(b.start, b.end, c.start, c.end)) {
          issue('BREAK_CONFLICT', c,
            `La clase de ${n.subjectName} (${range(c)}) se cruza con "${b.name}" (${formatClock(b.start)}–${formatClock(b.end)}).`,
            { solutions: ['Elija otro bloque.'] });
        }
      }
    }

    // Aulas especiales
    if (c.roomKey && c.start !== null) {
      for (const o of state.byRoomDay.get(`${c.roomKey}:${c.day}`) || []) {
        if (o._uid === c._uid || o.courseId === c.courseId || o.start === null) continue;
        if (!overlaps(o.start, o.end, c.start, c.end)) continue;
        const on = names(ruleset, o);
        issue('ROOM_CONFLICT', c,
          `El espacio "${c.roomLabel}" ya está ocupado por ${on.courseCode} (${on.subjectName}) el ${dayName(c.day)} de ${range(o)}.`,
          { pairKey: [c._uid, o._uid].sort().join('-'), related: relatedInfo(o), solutions: ['Elija otro bloque.', 'Asigne otro espacio a la clase.'] });
      }
    }

    // 44.8 Disponibilidad docente
    if (c.teacherId && c.start !== null) {
      const rows = (ruleset.availability.get(c.teacherId) || []).filter((a) => a.day === c.day);
      const windows = rows.filter((a) => a.available);
      const blocked = rows.filter((a) => !a.available);
      const fmt = (a) => `${formatClock(a.start)}–${formatClock(a.end)}`;
      if (windows.length && !windows.some((a) => a.start <= c.start && c.end <= a.end)) {
        issue('TEACHER_AVAILABILITY', c,
          `${n.teacherName} no está disponible el ${dayName(c.day)} de ${range(c)}. Disponibilidad: ${windows.map(fmt).join(', ')}.`,
          { solutions: ['Mueva la clase a un bloque dentro de la disponibilidad del profesor.', 'Actualice la disponibilidad en Reglas → Profesores.'] });
      }
      for (const a of blocked) {
        if (overlaps(a.start, a.end, c.start, c.end)) {
          issue('TEACHER_AVAILABILITY', c,
            `${n.teacherName} no está disponible el ${dayName(c.day)} de ${fmt(a)} y la clase es de ${range(c)}.`,
            { solutions: ['Mueva la clase a otro bloque.', 'Actualice la disponibilidad en Reglas → Profesores.'] });
        }
      }
    }

    // 43.10 Excepciones recurrentes
    for (const x of ruleset.scheduleExceptions) {
      if (x.date || x.day !== c.day) continue;
      if (x.courseId && x.courseId !== c.courseId) continue;
      if (x.teacherId && x.teacherId !== c.teacherId) continue;
      if (x.subjectId && x.subjectId !== c.subjectId) continue;
      if (x.block && x.block !== c.block) continue;
      issue('SCHEDULE_EXCEPTION', c,
        `El ${slotLabel(c)} está bloqueado por una excepción (${x.type.replace(/_/g, ' ')}): ${x.reason}`,
        { solutions: ['Elija otro bloque.', 'Desactive o modifique la excepción en Reglas → Excepciones.'] });
    }

    // Jornada / bloques diarios
    if (!ruleset.school.schoolDays.includes(c.day)) {
      issue('DAILY_BLOCKS_LIMIT', c, `${dayName(c.day)} no es un día lectivo según la configuración de la jornada.`,
        { solutions: ['Use un día lectivo.', 'Agregue el día en Reglas → General.'] });
    }
    if (c.block > cfg.blocksPerDay) {
      issue('DAILY_BLOCKS_LIMIT', c,
        `${n.courseCode} tiene ${cfg.blocksPerDay} bloques diarios (regla del ${cfg.source}); el bloque ${c.block} está fuera de su jornada.`,
        { solutions: [`Use un bloque entre 1 y ${cfg.blocksPerDay}.`, 'Modifique los bloques del grado o del curso en Reglas.'] });
    } else if (c.end !== null && c.end > ruleset.school.dayEnd) {
      issue('DAILY_BLOCKS_LIMIT', c,
        `El bloque ${c.block} de ${n.courseCode} termina a las ${formatClock(c.end)}, después del fin de la jornada (${formatClock(ruleset.school.dayEnd)}).`,
        { solutions: ['Ajuste la hora de fin de la jornada o la duración de los bloques en Reglas → General.'] });
    }

    // Ubicación permitida de la asignatura
    if (!subj.allowFirstBlock && c.block === 1) {
      issue('SUBJECT_PLACEMENT', c, `${n.subjectName} no puede ocupar el primer bloque del día.`, { solutions: ['Mueva la clase a otro bloque.'] });
    }
    if (!subj.allowLastBlock && c.block === cfg.blocksPerDay) {
      issue('SUBJECT_PLACEMENT', c, `${n.subjectName} no puede ocupar el último bloque del día (bloque ${cfg.blocksPerDay}).`, { solutions: ['Mueva la clase a otro bloque.'] });
    }
    if (subj.allowedDays && !subj.allowedDays.includes(c.day)) {
      issue('SUBJECT_PLACEMENT', c,
        `${n.subjectName} solo puede dictarse los días: ${subj.allowedDays.map(dayName).join(', ')}.`,
        { solutions: ['Mueva la clase a un día permitido.'] });
    }

    // Docente habilitado
    if (c.teacherId) {
      const teaches = ruleset.teacherSubjects.get(c.teacherId);
      if (!teaches || !teaches.has(c.subjectId)) {
        issue('TEACHER_SUBJECT', c, `${n.teacherName} no tiene registrada la asignatura ${n.subjectName}.`,
          { solutions: ['Asigne un profesor que dicte la asignatura.', 'Agregue la asignatura al perfil del profesor.'] });
      }
      const assigned = ruleset.courseAssignments.get(`${c.courseId}:${c.subjectId}`);
      if (assigned?.teacherId && assigned.teacherId !== c.teacherId) {
        const expected = ruleset.teachers.get(assigned.teacherId)?.name;
        issue('TEACHER_SUBJECT', c, `En ${n.courseCode}, ${n.subjectName} está asignada a ${expected}, no a ${n.teacherName}.`,
          { solutions: [`Use a ${expected}.`, 'Cambie la asignación en Reglas → Cursos.'] });
      }
    } else {
      issue('TEACHER_SUBJECT', c, `La clase de ${n.subjectName} en ${n.courseCode} (${slotLabel(c)}) no tiene profesor asignado.`,
        { solutions: ['Asigne un profesor.'] });
    }
  }

  // ---------------- Reglas por curso y día ----------------
  const groups = new Set(candidates.map((c) => `${c.courseId}:${c.day}`));
  for (const key of groups) {
    const [courseId, day] = key.split(':').map(Number);
    if (!ruleset.courses.has(courseId)) continue;
    const list = [...state.courseDay(courseId, day)].sort((a, b) => a.block - b.block);
    const cfg = effectiveCourseConfig(ruleset, courseId);
    const courseCode = ruleset.courses.get(courseId).code;
    const involves = (arr) => arr.some((e) => candidateUids.has(e._uid));
    const firstCandidate = (arr) => arr.find((e) => candidateUids.has(e._uid)) || arr[0];

    // Máximo de bloques diarios del curso
    if (list.length > cfg.maxDaily && involves(list)) {
      issue('DAILY_BLOCKS_LIMIT', firstCandidate(list),
        `${courseCode} supera el máximo de ${cfg.maxDaily} bloques diarios el ${dayName(day)} (tiene ${list.length}).`,
        { pairKey: `daily-${key}`, solutions: ['Elimine o mueva clases a otro día.', 'Ajuste el máximo diario del grado o del curso.'] });
    }

    // Tramos (runs) de bloques consecutivos de la misma asignatura
    const runsBySubject = new Map();
    let current = null;
    for (const e of list) {
      if (current && current.subjectId === e.subjectId && e.block === current.last.block + 1) {
        current.entries.push(e);
        current.last = e;
      } else {
        current = { subjectId: e.subjectId, entries: [e], first: e, last: e };
        if (!runsBySubject.has(e.subjectId)) runsBySubject.set(e.subjectId, []);
        runsBySubject.get(e.subjectId).push(current);
      }
    }

    for (const [subjectId, runs] of runsBySubject) {
      const subj = subjectConfig(ruleset, subjectId);
      const subjectName = ruleset.subjects.get(subjectId)?.name ?? `asignatura ${subjectId}`;
      const all = runs.flatMap((r) => r.entries);

      for (const run of runs) {
        if (!involves(run.entries)) continue;
        if (run.entries.length > subj.maxConsecutive) {
          issue('MAX_CONSECUTIVE', firstCandidate(run.entries),
            `${subjectName} supera el máximo de horas consecutivas en ${courseCode}: ${run.entries.length} bloques seguidos el ${dayName(day)} (bloques ${run.first.block}–${run.last.block}; máximo ${subj.maxConsecutive}).`,
            { pairKey: `run-${run.first._uid}`, solutions: ['Mueva uno de los bloques a otro día.', 'Ajuste el máximo consecutivo de la asignatura en Reglas → Asignaturas.'] });
        }
        if ((subj.requiresConsecutive || subj.minConsecutive > 1) && run.entries.length < subj.minConsecutive) {
          issue('MIN_CONSECUTIVE', firstCandidate(run.entries),
            `${subjectName} requiere al menos ${subj.minConsecutive} bloques consecutivos; el ${dayName(day)} en ${courseCode} tiene ${run.entries.length} (bloque ${run.first.block}).`,
            { pairKey: `minrun-${run.first._uid}`, completeness: true, solutions: ['Agregue un bloque contiguo de la misma asignatura.'] });
        }
      }

      for (let i = 1; i < runs.length; i += 1) {
        const prev = runs[i - 1];
        const next = runs[i];
        if (!involves(prev.entries) && !involves(next.entries)) continue;
        const gap = next.first.block - prev.last.block - 1;
        const target = involves(next.entries) ? firstCandidate(next.entries) : firstCandidate(prev.entries);
        if (!subj.allowSameDayRepeat) {
          issue('SUBJECT_REPETITION', target,
            `${subjectName} no puede repetirse el mismo día en ${courseCode} (${dayName(day)}: bloques ${prev.last.block} y ${next.first.block}).`,
            { pairKey: `rep-${prev.first._uid}-${next.first._uid}`, solutions: ['Junte los bloques de forma consecutiva o muévalos a otro día.'] });
        } else if (gap >= 1 && gap <= ruleset.school.repetitionForbiddenGap) {
          issue('SUBJECT_REPETITION', target,
            `La asignatura ${subjectName} no puede repetirse dejando ${gap === 1 ? 'una hora intermedia' : `${gap} horas intermedias`} (${courseCode}, ${dayName(day)}: bloques ${prev.last.block} y ${next.first.block}).`,
            {
              pairKey: `rep-${prev.first._uid}-${next.first._uid}`,
              related: { block: prev.last.block, day },
              solutions: ['Coloque los bloques de forma consecutiva.', 'Mueva una de las apariciones a otro día.', 'Cree una excepción autorizada si la situación lo justifica.'],
            });
        }
      }

      if (all.length > subj.maxDaily && involves(all)) {
        issue('MAX_DAILY_OCCURRENCES', firstCandidate(all),
          `${subjectName} tiene ${all.length} bloques el ${dayName(day)} en ${courseCode}; el máximo diario es ${subj.maxDaily}.`,
          { pairKey: `maxd-${key}-${subjectId}`, solutions: ['Mueva bloques a otro día.'] });
      }
    }
  }

  // ---------------- Reglas por curso (horario completo) ----------------
  if (courseChecks) {
    const touchedCourses = new Set(candidates.map((c) => c.courseId));
    const candidateSubjects = new Set(candidates.map((c) => `${c.courseId}:${c.subjectId}`));

    for (const courseId of touchedCourses) {
      const course = ruleset.courses.get(courseId);
      if (!course) continue;
      const cfg = effectiveCourseConfig(ruleset, courseId);
      const entries = state.courseEntries(courseId);
      const counts = new Map();
      const daysBySubject = new Map();
      for (const e of entries) {
        counts.set(e.subjectId, (counts.get(e.subjectId) || 0) + 1);
        if (!daysBySubject.has(e.subjectId)) daysBySubject.set(e.subjectId, new Set());
        daysBySubject.get(e.subjectId).add(e.day);
      }
      const subjectIds = new Set([...curriculum(ruleset, courseId).map((c) => c.subjectId), ...counts.keys()]);

      // 44.7 Horas semanales
      for (const subjectId of subjectIds) {
        if (scope === 'entry' && !candidateSubjects.has(`${courseId}:${subjectId}`)) continue;
        const required = requiredHours(ruleset, courseId, subjectId);
        const assigned = counts.get(subjectId) || 0;
        const subjectName = ruleset.subjects.get(subjectId)?.name;
        const ctx = { courseId, subjectId, teacherId: expectedTeacher(ruleset, courseId, subjectId) };
        if (assigned < required) {
          issue('WEEKLY_HOURS', ctx,
            `${subjectName} requiere ${required} horas semanales en ${course.code}, pero actualmente tiene ${assigned} (faltan ${required - assigned}).`,
            { completeness: true, pairKey: `wh-${courseId}-${subjectId}`, solutions: [`Agregue ${required - assigned} bloque(s) de ${subjectName}.`] });
        } else if (assigned > required) {
          issue('WEEKLY_HOURS', ctx,
            `${subjectName} tiene ${assigned} horas semanales en ${course.code} y solo requiere ${required} (${assigned - required} excedente${assigned - required > 1 ? 's' : ''}).`,
            { pairKey: `whx-${courseId}-${subjectId}`, solutions: [`Elimine ${assigned - required} bloque(s) de ${subjectName}.`, 'Ajuste las horas semanales en Reglas → Asignaturas o Cursos.'] });
        }
      }

      if (scope === 'course') {
        // Mínimo de horas diarias
        for (const day of ruleset.school.schoolDays) {
          const n = state.courseDay(courseId, day).length;
          if (n < cfg.minDaily) {
            issue('MIN_DAILY_HOURS', { courseId, day },
              `${course.code} tiene ${n} horas el ${dayName(day)}; el mínimo diario es ${cfg.minDaily}.`,
              { completeness: true, pairKey: `mind-${courseId}-${day}`, solutions: ['Complete los bloques libres del día.'] });
          }
        }

        // Distribución semanal equilibrada
        for (const [subjectId, n] of counts) {
          if (n < 3) continue;
          const days = daysBySubject.get(subjectId).size;
          const expectedDays = Math.ceil(n / 2);
          if (days < expectedDays) {
            const subjectName = ruleset.subjects.get(subjectId)?.name;
            issue('DISTRIBUTION_BALANCE', { courseId, subjectId },
              `${subjectName} tiene una distribución poco equilibrada en ${course.code}: ${n} horas concentradas en ${days} día(s).`,
              { pairKey: `bal-${courseId}-${subjectId}`, solutions: ['Distribuya las horas en más días de la semana.'] });
          }
        }

        // Uso completo de bloques
        const capacity = cfg.blocksPerDay * ruleset.school.schoolDays.length;
        if (entries.length >= capacity) {
          issue('FULL_USAGE', { courseId }, `El horario de ${course.code} utiliza todos los bloques disponibles (${capacity}).`, { pairKey: `full-${courseId}` });
        }

        // Excepciones de fecha próximas (14 días)
        const today = new Date(now);
        today.setHours(0, 0, 0, 0);
        const limit = new Date(today);
        limit.setDate(limit.getDate() + 14);
        for (const x of ruleset.scheduleExceptions) {
          if (!x.date) continue;
          const d = new Date(`${x.date}T12:00:00`);
          if (d < today || d > limit) continue;
          if (x.courseId && x.courseId !== courseId) continue;
          const day = isoDayOfDate(x.date);
          const affected = state.courseDay(courseId, day).filter(
            (e) => (!x.block || e.block === x.block) && (!x.teacherId || e.teacherId === x.teacherId) && (!x.subjectId || e.subjectId === x.subjectId),
          );
          if (!affected.length) continue;
          issue('UPCOMING_EXCEPTIONS', { courseId, day },
            `El ${x.date} (${dayName(day)}) hay una excepción (${x.type.replace(/_/g, ' ')}): ${x.reason}. Afecta ${affected.length} bloque(s) de ${course.code}.`,
            { pairKey: `upx-${x.id}-${courseId}` });
        }
      }
    }
  }

  return issues;
}

/** Construye el resultado estructurado de la sección 44.13. */
export function buildResult(ruleset, issues, { acknowledgeWarnings = false } = {}) {
  const sorted = [...issues].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
  const authorized = sorted.filter((i) => i.authorized);
  const active = sorted.filter((i) => !i.authorized);
  const errors = active.filter((i) => BLOCKING.has(i.severity));
  const warnings = active.filter((i) => i.severity === 'warning');
  const info = active.filter((i) => i.severity === 'info');
  const valid = errors.length === 0;
  const requiresConfirmation = valid && warnings.length > 0 && !ruleset.school.allowSaveWithWarnings && !acknowledgeWarnings;
  return {
    valid,
    canSave: valid && !requiresConfirmation,
    requiresConfirmation,
    errors,
    warnings,
    info,
    authorized,
    summary: {
      critical: errors.filter((e) => e.severity === 'critical').length,
      mandatory: errors.filter((e) => e.severity === 'mandatory').length,
      warnings: warnings.length,
      info: info.length,
      authorized: authorized.length,
    },
  };
}

/** Atajo: valida `candidates` sobre `baseEntries` y devuelve el resultado completo. */
export function validateEntries(ruleset, baseEntries, candidates, opts = {}) {
  const state = new ScheduleState(ruleset, baseEntries);
  const added = candidates.map((c) => state.add(c));
  const issues = evaluateCandidates(state, added, opts);
  return { result: buildResult(ruleset, issues, opts), state, added };
}
