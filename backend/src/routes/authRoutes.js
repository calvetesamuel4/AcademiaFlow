import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as c from '../controllers/authController.js';
import { authenticateUser, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const router = Router();

// Limita intentos de inicio de sesión por IP (fuerza bruta).
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Demasiados intentos de inicio de sesión. Intente de nuevo en unos minutos.' },
});

router.post('/login', loginLimiter, validate(c.loginSchema), h(c.login));
router.post('/logout', authenticateUser, h(c.logout));
// Para visitantes responde { user: null } (sin error): el frontend la consulta al cargar.
router.get('/me', optionalAuth, h(c.me));

export default router;
