import { z } from 'zod';
import { query } from '../config/db.js';
import { AUTH_COOKIE, authCookieOptions, loadSessionUser, signToken } from '../middleware/auth.js';
import { logAction } from '../services/logService.js';
import { verifyPassword } from '../services/userService.js';
import { unauthorized } from '../utils/httpError.js';
import { email } from '../utils/schemas.js';

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Ingrese la contraseña'),
  role: z.enum(['operador', 'profesor', 'estudiante']),
});

const publicUser = (u) => ({
  id: u.id,
  email: u.email,
  role: u.role,
  fullName: u.fullName,
  studentId: u.studentId,
  teacherId: u.teacherId,
  operatorId: u.operatorId,
  courseId: u.courseId,
});

export async function login(req, res) {
  const { email: mail, password, role } = req.body;
  const { rows } = await query('SELECT id, password_hash, role, active FROM users WHERE email = $1', [mail]);
  const row = rows[0];
  // Mensaje genérico: no revela si el correo existe.
  const fail = () => unauthorized('Credenciales incorrectas o tipo de usuario no coincide.');
  if (!row || !row.active) throw fail();
  const ok = await verifyPassword(password, row.password_hash);
  if (!ok || row.role !== role) {
    await logAction(req, 'LOGIN_FAILED', { entity: 'user', entityId: row.id, description: `Intento fallido para ${mail}`, user: { id: row.id, email: mail, role: row.role } });
    throw fail();
  }
  await query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [row.id]);
  const user = await loadSessionUser(row.id);
  const token = signToken(user);
  res.cookie(AUTH_COOKIE, token, authCookieOptions());
  await logAction(req, 'LOGIN', { entity: 'user', entityId: user.id, description: `Inicio de sesión (${user.role})`, user });
  res.json({ user: publicUser(user) });
}

export async function logout(req, res) {
  await logAction(req, 'LOGOUT', { entity: 'user', entityId: req.user.id, description: 'Cierre de sesión' });
  res.clearCookie(AUTH_COOKIE, { ...authCookieOptions(), maxAge: undefined });
  res.json({ ok: true });
}

export async function me(req, res) {
  res.json({ user: req.user ? publicUser(req.user) : null });
}
