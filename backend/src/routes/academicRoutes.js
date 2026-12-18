import { Router } from 'express';
import * as courses from '../controllers/coursesController.js';
import * as subjects from '../controllers/subjectsController.js';
import * as a from '../controllers/academicController.js';
import { authenticateUser, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

export const courseRoutes = Router();
courseRoutes.get('/', h(courses.list)); // público: lo usan /horarios y los formularios
courseRoutes.post('/', authenticateUser, requireRole('operador'), validate(courses.courseSchema), h(courses.create));
courseRoutes.put('/:id', authenticateUser, requireRole('operador'), validate(courses.courseSchema), h(courses.update));
courseRoutes.delete('/:id', authenticateUser, requireRole('operador'), h(courses.remove));

export const subjectRoutes = Router();
subjectRoutes.get('/', h(subjects.list));
subjectRoutes.post('/', authenticateUser, requireRole('operador'), validate(subjects.subjectSchema), h(subjects.create));
subjectRoutes.put('/:id', authenticateUser, requireRole('operador'), validate(subjects.subjectSchema), h(subjects.update));
subjectRoutes.delete('/:id', authenticateUser, requireRole('operador'), h(subjects.remove));

const staff = requireRole('operador', 'profesor');

export const gradeRoutes = Router();
gradeRoutes.use(authenticateUser);
gradeRoutes.get('/', h(a.listGrades)); // el alcance por rol se aplica en el controlador
gradeRoutes.post('/', staff, validate(a.gradeSchema), h(a.createGrade));
gradeRoutes.post('/bulk', staff, validate(a.gradeBulkSchema), h(a.bulkGrades));
gradeRoutes.put('/:id', staff, validate(a.gradeUpdateSchema), h(a.updateGrade));
gradeRoutes.delete('/:id', staff, h(a.deleteGrade));

export const attendanceRoutes = Router();
attendanceRoutes.use(authenticateUser);
attendanceRoutes.get('/', h(a.listAttendance));
attendanceRoutes.post('/', staff, validate(a.attendanceBulkSchema), h(a.bulkAttendance));
attendanceRoutes.put('/:id', staff, validate(a.attendanceUpdateSchema), h(a.updateAttendance));
attendanceRoutes.delete('/:id', staff, h(a.deleteAttendance));

export const observationRoutes = Router();
observationRoutes.use(authenticateUser);
observationRoutes.get('/', h(a.listObservations));
observationRoutes.post('/', staff, validate(a.observationSchema), h(a.createObservation));
observationRoutes.put('/:id', staff, validate(a.observationUpdateSchema), h(a.updateObservation));
observationRoutes.delete('/:id', staff, h(a.deleteObservation));
