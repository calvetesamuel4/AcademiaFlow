import { Router } from 'express';
import * as students from '../controllers/studentsController.js';
import * as teachers from '../controllers/teachersController.js';
import * as operators from '../controllers/operatorsController.js';
import { authenticateUser, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

export const studentRoutes = Router();
studentRoutes.use(authenticateUser);
studentRoutes.get('/', requireRole('operador', 'profesor'), h(students.list));
studentRoutes.get('/:id', h(students.get)); // el controlador valida alcance por rol
studentRoutes.get('/:id/academic', h(students.academic));
studentRoutes.post('/', requireRole('operador'), validate(students.createStudentSchema), h(students.create));
studentRoutes.put('/:id', requireRole('operador'), validate(students.updateStudentSchema), h(students.update));
studentRoutes.delete('/:id', requireRole('operador'), h(students.remove));

export const teacherRoutes = Router();
teacherRoutes.get('/public', h(teachers.listPublic));
teacherRoutes.use(authenticateUser);
teacherRoutes.get('/', requireRole('operador', 'profesor'), h(teachers.list));
teacherRoutes.get('/:id', requireRole('operador'), h(teachers.get));
teacherRoutes.post('/', requireRole('operador'), validate(teachers.createTeacherSchema), h(teachers.create));
teacherRoutes.put('/:id', requireRole('operador'), validate(teachers.updateTeacherSchema), h(teachers.update));
teacherRoutes.delete('/:id', requireRole('operador'), h(teachers.remove));

export const operatorRoutes = Router();
operatorRoutes.use(authenticateUser, requireRole('operador'));
operatorRoutes.get('/', h(operators.list));
operatorRoutes.post('/', validate(operators.createOperatorSchema), h(operators.create));
operatorRoutes.put('/:id', validate(operators.updateOperatorSchema), h(operators.update));
operatorRoutes.delete('/:id', h(operators.remove));
