/**
 * Pruebas unitarias del motor de validación (no requieren base de datos).
 *   npm test
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateEntries } from '../src/services/scheduling/validationEngine.js';
import { generateCourseSchedule } from '../src/services/scheduling/generator.js';

function rule(key, severity, extra = {}) {
  return { key, name: key, enabled: true, severity, ruleClass: 'obligatoria', allowException: false, ...extra };
}

function makeRuleset(overrides = {}) {
  const subjects = [
    [1, 'ING', 'Inglés'], [2, 'MAT', 'Matemáticas'], [3, 'FIS', 'Física'],
  ];
  return {
    school: {
      dayStart: 7 * 60, dayEnd: 14 * 60 + 30, blockDuration: 60, defaultBlocksPerDay: 6, schoolDays: [1, 2, 3, 4, 5],
      defaultMaxConsecutive: 2, defaultMaxDaily: 2, repetitionForbiddenGap: 1, allowSaveWithWarnings: true, academicYear: 2026,
      ...overrides.school,
    },
    rules: {
      TEACHER_CONFLICT: rule('TEACHER_CONFLICT', 'critical'),
      COURSE_CONFLICT: rule('COURSE_CONFLICT', 'critical'),
      BREAK_CONFLICT: rule('BREAK_CONFLICT', 'critical'),
      TEACHER_AVAILABILITY: rule('TEACHER_AVAILABILITY', 'mandatory'),
      MAX_CONSECUTIVE: rule('MAX_CONSECUTIVE', 'mandatory'),
      SUBJECT_REPETITION: rule('SUBJECT_REPETITION', 'mandatory', { ruleClass: 'restrictiva', allowException: true }),
      MAX_DAILY_OCCURRENCES: rule('MAX_DAILY_OCCURRENCES', 'mandatory'),
      WEEKLY_HOURS: rule('WEEKLY_HOURS', 'warning', { ruleClass: 'informativa' }),
      DAILY_BLOCKS_LIMIT: rule('DAILY_BLOCKS_LIMIT', 'mandatory'),
      SUBJECT_PLACEMENT: rule('SUBJECT_PLACEMENT', 'mandatory'),
      ...overrides.rules,
    },
    gradeRules: new Map([[10, { blocksPerDay: 6, minDaily: 0, maxDaily: 6, startTime: null }]]),
    courseRules: new Map(),
    courses: new Map([[1, { id: 1, code: '10-A', grade: 10 }], [2, { id: 2, code: '9-B', grade: 10 }]]),
    subjects: new Map(subjects.map(([id, code, name]) => [id, { id, code, name, active: true }])),
    subjectRules: new Map(),
    gradeSubjectHours: new Map([['10:1', 4], ['10:2', 5], ['10:3', 3]]),
    courseAssignments: new Map(),
    teachers: new Map([[4, { id: 4, code: 'P004', name: 'Luz Flores' }], [5, { id: 5, code: 'P005', name: 'Isabel Pulido' }], [6, { id: 6, code: 'P001', name: 'Jorge Mendoza' }]]),
    teacherSubjects: new Map([[4, new Set([1])], [5, new Set([2])], [6, new Set([3])]]),
    availability: overrides.availability || new Map(),
    breaks: overrides.breaks || [],
    scheduleExceptions: [],
    ruleExceptions: overrides.ruleExceptions || [],
  };
}

const e = (courseId, day, block, subjectId, teacherId) => ({ courseId, day, block, subjectId, teacherId });
const types = (result) => result.errors.map((x) => x.type);

test('conflicto de profesor: mismo docente, mismo bloque, distinto curso', () => {
  const { result } = validateEntries(makeRuleset(), [e(1, 1, 1, 1, 4)], [e(2, 1, 1, 1, 4)]);
  assert.equal(result.valid, false);
  assert.ok(types(result).includes('TEACHER_CONFLICT'));
  assert.equal(result.errors[0].severity, 'critical');
});

test('conflicto de curso: dos asignaturas en el mismo bloque', () => {
  const { result } = validateEntries(makeRuleset(), [e(1, 1, 1, 2, 5)], [e(1, 1, 1, 1, 4)]);
  assert.ok(types(result).includes('COURSE_CONFLICT'));
});

test('repetición dejando una hora intermedia no se permite', () => {
  const base = [e(1, 1, 1, 1, 4), e(1, 1, 2, 2, 5)];
  const { result } = validateEntries(makeRuleset(), base, [e(1, 1, 3, 1, 4)]);
  assert.ok(types(result).includes('SUBJECT_REPETITION'));
});

test('dos bloques consecutivos sí se permiten; tres no', () => {
  const ok = validateEntries(makeRuleset(), [e(1, 1, 1, 1, 4)], [e(1, 1, 2, 1, 4)]).result;
  assert.equal(ok.valid, true);
  const bad = validateEntries(makeRuleset(), [e(1, 1, 1, 1, 4), e(1, 1, 2, 1, 4)], [e(1, 1, 3, 1, 4)]).result;
  assert.ok(types(bad).includes('MAX_CONSECUTIVE'));
});

test('el máximo consecutivo es configurable (3 permite tres bloques)', () => {
  const rs = makeRuleset({ school: { defaultMaxConsecutive: 3, defaultMaxDaily: 3 } });
  const { result } = validateEntries(rs, [e(1, 1, 1, 1, 4), e(1, 1, 2, 1, 4)], [e(1, 1, 3, 1, 4)]);
  assert.equal(result.valid, true);
});

test('regla desactivada no bloquea', () => {
  const rs = makeRuleset({ rules: { TEACHER_CONFLICT: rule('TEACHER_CONFLICT', 'critical', { enabled: false }) } });
  const { result } = validateEntries(rs, [e(1, 1, 1, 1, 4)], [e(2, 1, 1, 1, 4)]);
  assert.ok(!types(result).includes('TEACHER_CONFLICT'));
});

test('disponibilidad docente: fuera de la franja disponible', () => {
  const availability = new Map([[4, [{ day: 1, start: 7 * 60, end: 12 * 60, available: true }]]]);
  const { result } = validateEntries(makeRuleset({ availability }), [], [e(1, 1, 6, 1, 4)]);
  assert.ok(types(result).includes('TEACHER_AVAILABILITY'));
});

test('recreo por intervalo desplaza los bloques siguientes', () => {
  const breaks = [{ id: 1, name: 'Recreo', mode: 'intervalo', start: 9 * 60, end: 9 * 60 + 30, days: new Set([1]), appliesToAll: true, courseIds: new Set() }];
  const { added } = validateEntries(makeRuleset({ breaks }), [], [e(1, 1, 3, 1, 4)]);
  assert.equal(added[0].start, 9 * 60 + 30);
});

test('bloque especial bloquea la asignación', () => {
  const breaks = [{ id: 2, name: 'Dirección de grupo', mode: 'bloque', blockNumber: 4, days: new Set([2]), appliesToAll: true, courseIds: new Set() }];
  const { result } = validateEntries(makeRuleset({ breaks }), [], [e(1, 2, 4, 1, 4)]);
  assert.ok(types(result).includes('BREAK_CONFLICT'));
});

test('excepción autorizada convierte el error en autorizado sin desactivar la regla', () => {
  const ruleExceptions = [{ id: 9, ruleKey: 'SUBJECT_REPETITION', courseId: 1, day: 1, block: 3, subjectId: null, teacherId: null }];
  const base = [e(1, 1, 1, 1, 4), e(1, 1, 2, 2, 5)];
  const { result } = validateEntries(makeRuleset({ ruleExceptions }), base, [e(1, 1, 3, 1, 4)]);
  assert.equal(result.valid, true);
  assert.equal(result.authorized[0].exceptionId, 9);
  // otro día sigue bloqueado
  const other = validateEntries(makeRuleset({ ruleExceptions }), [e(1, 2, 1, 1, 4), e(1, 2, 2, 2, 5)], [e(1, 2, 3, 1, 4)]).result;
  assert.equal(other.valid, false);
});

test('horas semanales: advertencia con horas faltantes en validación de curso', () => {
  const { result } = validateEntries(makeRuleset(), [], [e(1, 1, 1, 2, 5)], { scope: 'course' });
  assert.equal(result.valid, true);
  assert.ok(result.warnings.some((w) => w.type === 'WEEKLY_HOURS' && /requiere 5 horas/.test(w.message)));
});

test('el generador produce un horario completo y válido', () => {
  const rs = makeRuleset();
  const out = generateCourseSchedule(rs, [], 1, { seed: 1 });
  assert.equal(out.success, true);
  assert.equal(out.entries.length, 12);
  assert.equal(out.validation.valid, true);
});

test('el generador informa cuando las reglas impiden completar el horario', () => {
  const rs = makeRuleset();
  rs.subjectRules.set(2, { allowedDays: [1] }); // Matemáticas solo lunes, 5 horas, máx. 2 por día
  const out = generateCourseSchedule(rs, [], 1, { seed: 1 });
  assert.equal(out.success, false);
  assert.ok(out.diagnostics.some((d) => d.type === 'RULES_CONFLICT'));
});
