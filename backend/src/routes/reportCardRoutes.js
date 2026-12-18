import { Router } from 'express';
import * as c from '../controllers/reportCardsController.js';
import { authenticateUser, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const router = Router();
router.use(authenticateUser);

// Consulta: el controlador limita al estudiante a sus propios boletines publicados.
router.get('/', h(c.list));
router.get('/:id', h(c.get));
router.get('/:id/file', h(c.file));

// Gestión: solo operador.
const op = requireRole('operador');
router.post('/generate', op, validate(c.generateSchema), h(c.generate));
router.post('/upload', op, c.upload.single('file'), h(c.uploadCard));
router.put('/:id', op, validate(c.updateSchema), h(c.update));
router.put('/:id/file', op, c.upload.single('file'), h(c.replaceFile));
router.delete('/:id', op, h(c.remove));

export default router;
