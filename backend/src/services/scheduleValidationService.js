/**
 * scheduleValidationService — servicio central de validación de horarios
 * (sección 44.18). Lo utilizan la creación manual, la edición, la duplicación,
 * la importación y la generación automática: no existe otro sistema de reglas.
 *
 * Flujo (sección 44.19):
 *   solicitud → leer reglas activas en MySQL → validar →
 *   ¿errores críticos/obligatorios? → rechazar (y registrar conflictos)
 *   ¿advertencias? → guardar si la configuración lo permite → registrar operación
 */
import { pool, withTransaction } from '../config/db.js';
import { formatClock, dayName, fromMinutes } from '../utils/time.js';
import { loadRuleset } from './rulesService.js';
import { buildTimeline, effectiveCourseConfig } from './scheduling/ruleResolver.js';
import { validateEntries } from './scheduling/validationEngine.js';

export async function loadEntries(db = pool, { excludeIds = [], excludeCourseIds = [] } = {}) {
  const { rows } = await db.query(
    `SELECT id, course_id, day_of_week, block_number, subject_id, teacher_id, room
       FROM schedules
      WHERE id NOT IN ($1) AND course_id NOT IN ($2)`,
    [excludeIds, excludeCourseIds],
  );
  return rows.map((r) => ({
    id: r.id,
    courseId: r.course_id,
    day: r.day_of_week,
    block: r.block_number,
    subjectId: r.subject_id,
    teacherId: r.teacher_id,
    room: r.room,
  }));
}

/**
 * Valida sin guardar.
 * @param candidates       bloques propuestos {courseId, day, block, subjectId, teacherId, room, id?, ref?}
 * @param excludeIds       IDs de bloques existentes que se están editando (44.10: no chocan consigo mismos)
 * @param replaceCourseIds cursos cuyo horario se reemplaza completo (generación, importación, duplicación)
 */
export async function validateOperation(db, { candidates, excludeIds = [], replaceCourseIds = [], scope = 'entry', acknowledgeWarnings = false }) {
  const ruleset = await loadRuleset(db);
  const base = await loadEntries(db, { excludeIds, excludeCourseIds: replaceCourseIds });
  const { result } = validateEntries(ruleset, base, candidates, { scope, acknowledgeWarnings });
  return { result, ruleset, base };
}

async function recordConflicts(client, { user, operation, issues, blocked }) {
  for (const i of issues) {
    await client.query(
      `INSERT INTO schedule_conflicts (conflict_type, severity, operation, user_id, course_id, teacher_id, subject_id,
                                       day_of_week, block_number, description, blocked, exception_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [i.type, i.severity, operation, user?.id ?? null, i.courseId, i.teacherId, i.subjectId, i.day, i.block, i.message, blocked && i.blocking, i.exceptionId ?? null],
    );
  }
}

/** Marca como solucionados los conflictos bloqueantes previos de los bloques que ahora se guardaron. */
async function resolveConflicts(client, candidates) {
  for (const c of candidates) {
    await client.query(
      `UPDATE schedule_conflicts SET resolved = TRUE, resolved_at = NOW()
        WHERE resolved = FALSE AND blocked = TRUE AND course_id = $1 AND day_of_week = $2 AND block_number = $3`,
      [c.courseId, c.day, c.block],
    );
  }
}

/**
 * Ejecuta una operación de escritura de horarios con validación obligatoria.
 * `apply(client)` solo se invoca si la validación lo permite.
 * @returns {{ saved: boolean, result: object, data?: any }}
 */
export async function commitScheduleOperation({
  user, operation, candidates, excludeIds = [], replaceCourseIds = [], scope = 'entry',
  acknowledgeWarnings = false, dryRun = false, apply,
}) {
  return withTransaction(async (client) => {
    // Serializa las escrituras de horarios (evita condiciones de carrera entre
    // dos operadores que guardan a la vez); el bloqueo se libera al terminar la transacción.
    await client.query(`SELECT name FROM app_locks WHERE name = 'schedules' FOR UPDATE`);
    const { result } = await validateOperation(client, { candidates, excludeIds, replaceCourseIds, scope, acknowledgeWarnings });

    if (dryRun) return { saved: false, dryRun: true, result };

    if (!result.canSave) {
      // Se registra el intento rechazado; no se escribe ningún horario.
      await recordConflicts(client, { user, operation, issues: result.errors, blocked: true });
      return { saved: false, result };
    }

    const data = await apply(client);
    await resolveConflicts(client, candidates);
    await recordConflicts(client, { user, operation, issues: [...result.warnings, ...result.authorized], blocked: false });
    return { saved: true, result, data };
  });
}

/** Estructura de la jornada de un curso para dibujar la tabla del horario. */
export function courseTimeline(ruleset, courseId) {
  const cfg = effectiveCourseConfig(ruleset, courseId);
  const days = ruleset.school.schoolDays.map((day) => {
    const tl = buildTimeline(ruleset, courseId, day);
    return {
      day,
      dayName: dayName(day),
      blocks: tl.blocks.slice(0, cfg.blocksPerDay).map((b) => ({
        block: b.block,
        start: fromMinutes(b.start),
        end: fromMinutes(b.end),
        label: `${formatClock(b.start)} – ${formatClock(b.end)}`,
        afterDayEnd: b.end > ruleset.school.dayEnd,
        special: b.specialBreak ? { name: b.specialBreak.name, kind: b.specialBreak.kind } : null,
      })),
      breaks: tl.intervalBreaks.map((b) => ({
        name: b.name,
        kind: b.kind,
        start: fromMinutes(b.start),
        end: fromMinutes(b.end),
        label: `${formatClock(b.start)} – ${formatClock(b.end)}`,
      })),
    };
  });
  return {
    courseId,
    blocksPerDay: cfg.blocksPerDay,
    maxDaily: cfg.maxDaily,
    minDaily: cfg.minDaily,
    source: cfg.source,
    dayEnd: fromMinutes(ruleset.school.dayEnd),
    days,
  };
}
