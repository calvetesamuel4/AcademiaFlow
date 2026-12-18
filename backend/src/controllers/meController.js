import { query } from '../config/db.js';
import { teacherCourseIds } from '../services/accessService.js';
import { listSchedules } from '../services/scheduleService.js';
import { getCourseTimeline } from '../services/scheduleService.js';
import { forbidden } from '../utils/httpError.js';
import { academicSummary, getStudentById } from './studentsController.js';

/** Panel del estudiante: SIEMPRE usa el ID de la sesión, nunca uno enviado por el cliente. */
export async function studentOverview(req, res) {
  if (req.user.role !== 'estudiante') throw forbidden();
  const studentId = req.user.studentId;
  const [profile, academic] = await Promise.all([getStudentById(studentId), academicSummary(studentId)]);
  let schedule = [];
  let timeline = null;
  let teachers = [];
  if (profile.courseId) {
    schedule = await listSchedules({ courseId: profile.courseId });
    timeline = await getCourseTimeline(profile.courseId);
    const { rows } = await query(
      `SELECT DISTINCT t.id, u.full_name, s.name AS subject_name, u.email
         FROM schedules sc JOIN teachers t ON t.id = sc.teacher_id JOIN users u ON u.id = t.user_id
         JOIN subjects s ON s.id = sc.subject_id
        WHERE sc.course_id = $1 ORDER BY s.name`,
      [profile.courseId],
    );
    teachers = rows.map((r) => ({ id: r.id, fullName: r.full_name, subjectName: r.subject_name, email: r.email }));
  }
  const { rows: cards } = await query(
    `SELECT COUNT(*) AS n FROM report_cards WHERE student_id = $1 AND status = 'publicado'`,
    [studentId],
  );
  res.json({ profile, ...academic, schedule, timeline, teachers, reportCardCount: cards[0].n });
}

/** Panel del profesor: cursos, asignaturas, horario y estudiantes asignados. */
export async function teacherOverview(req, res) {
  if (req.user.role !== 'profesor') throw forbidden();
  const teacherId = req.user.teacherId;
  const courseIds = await teacherCourseIds(teacherId);
  const [courses, subjects, schedule, students] = await Promise.all([
    query(
      `SELECT c.id, c.code, c.grade, c.section, (c.tutor_teacher_id = $2) AS is_tutor,
              (SELECT COUNT(*) FROM students s WHERE s.course_id = c.id) AS student_count
         FROM courses c WHERE c.id IN ($1) ORDER BY c.grade, c.section`,
      [courseIds, teacherId],
    ),
    query(
      `SELECT s.id, s.name, s.code FROM teacher_subjects ts JOIN subjects s ON s.id = ts.subject_id WHERE ts.teacher_id = $1 ORDER BY s.name`,
      [teacherId],
    ),
    listSchedules({ teacherId }),
    query(
      `SELECT COUNT(*) AS n FROM students WHERE course_id IN ($1)`,
      [courseIds],
    ),
  ]);
  res.json({
    courses: courses.rows.map((c) => ({ id: c.id, code: c.code, grade: c.grade, section: c.section, isTutor: Boolean(c.is_tutor), studentCount: c.student_count })),
    subjects: subjects.rows,
    schedule,
    studentCount: students.rows[0].n,
  });
}
