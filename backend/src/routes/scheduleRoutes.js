import { Router } from 'express';
import * as c from '../controllers/schedulesController.js';
import { authenticateUser, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const router = Router();

// Consulta pública del horario por curso (página /horarios).
router.get('/', h(c.list));
router.get('/timeline/:courseId', h(c.timeline));

// Administración: solo operador. La validación SIEMPRE ocurre en el backend.
const admin = [authenticateUser, requireRole('operador')];
router.get('/conflicts', ...admin, h(c.conflicts));
router.patch('/conflicts/:id', ...admin, h(c.resolveConflict));
router.get('/validate-course/:courseId', ...admin, h(c.validateCourse));
router.post('/validate', ...admin, validate(c.validateSchema), h(c.validate));
router.post('/generate', ...admin, validate(c.generateSchema), h(c.generate));
router.post('/duplicate', ...admin, validate(c.duplicateSchema), h(c.duplicate));
router.post('/import', ...admin, validate(c.importSchema), h(c.importRows));
router.put('/course/:courseId', ...admin, validate(c.replaceSchema), h(c.replaceCourse));
router.post('/', ...admin, validate(c.createSchema), h(c.create));
router.put('/:id', ...admin, validate(c.updateSchema), h(c.update));
router.delete('/:id', ...admin, h(c.remove));

export default router;
