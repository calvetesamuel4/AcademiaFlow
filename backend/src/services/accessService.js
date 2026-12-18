import { query } from '../config/db.js';
import { forbidden, notFound } from '../utils/httpError.js';

/** Cursos en los que participa un profesor (horario, asignación o dirección de grupo). */
export async function teacherCourseIds(teacherId) {
  const { rows } = await query(
    `SELECT course_id AS id FROM schedules WHERE teacher_id = $1
     UNION SELECT course_id FROM course_subject_assignments WHERE teacher_id = $1
     UNION SELECT id FROM courses WHERE tutor_teacher_id = $1`, // $1 se repite: toMysql duplica el parámetro

    [teacherId],
  );
  return rows.map((r) => r.id);
}

export async function teacherSubjectIds(teacherId) {
  const { rows } = await query('SELECT subject_id FROM teacher_subjects WHERE teacher_id = $1', [teacherId]);
  return rows.map((r) => r.subject_id);
}

async function studentCourse(studentId) {
  const { rows } = await query('SELECT id, course_id FROM students WHERE id = $1', [studentId]);
  if (!rows[0]) throw notFound('Estudiante no encontrado.');
  return rows[0].course_id;
}

/**
 * Valida en el backend que el usuario pueda consultar un estudiante:
 *  - operador: todos
 *  - profesor: estudiantes de sus cursos
 *  - estudiante: solo él mismo (no sirve cambiar el ID en la URL)
 */
export async function assertCanViewStudent(user, studentId) {
  const courseId = await studentCourse(studentId);
  if (user.role === 'operador') return;
  if (user.role === 'estudiante') {
    if (user.studentId !== studentId) throw forbidden('Solo puede consultar su propia información.');
    return;
  }
  if (user.role === 'profesor') {
    const courses = await teacherCourseIds(user.teacherId);
    if (!courses.includes(courseId)) throw forbidden('El estudiante no pertenece a sus cursos.');
    return;
  }
  throw forbidden();
}

/** Profesores: solo registran información académica de sus estudiantes y, para notas, de sus asignaturas. */
export async function assertCanEditAcademic(user, studentId, subjectId = null) {
  if (user.role === 'operador') {
    await studentCourse(studentId);
    return;
  }
  if (user.role !== 'profesor') throw forbidden('Solo profesores y operadores pueden modificar información académica.');
  await assertCanViewStudent(user, studentId);
  if (subjectId) {
    const subjects = await teacherSubjectIds(user.teacherId);
    if (!subjects.includes(subjectId)) throw forbidden('Solo puede registrar calificaciones de las asignaturas que dicta.');
  }
}
