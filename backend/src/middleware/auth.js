import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../config/db.js';
import { forbidden, unauthorized } from '../utils/httpError.js';

export const AUTH_COOKIE = 'academiaflow_token';

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

export function authCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    path: '/',
    maxAge: 8 * 60 * 60 * 1000,
  };
}

function readToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7);
  return req.cookies?.[AUTH_COOKIE] || null;
}

/** Carga el usuario actual (con sus IDs de perfil) desde MySQL. */
export async function loadSessionUser(userId) {
  const { rows } = await query(
    `SELECT u.id, u.email, u.role, u.full_name, u.active,
            s.id AS student_id, s.course_id, t.id AS teacher_id, o.id AS operator_id
       FROM users u
       LEFT JOIN students  s ON s.user_id = u.id
       LEFT JOIN teachers  t ON t.user_id = u.id
       LEFT JOIN operators o ON o.user_id = u.id
      WHERE u.id = $1`,
    [userId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    fullName: row.full_name,
    active: row.active,
    studentId: row.student_id,
    courseId: row.course_id,
    teacherId: row.teacher_id,
    operatorId: row.operator_id,
  };
}

/**
 * Verifica el JWT (cookie httpOnly o encabezado Bearer) y vuelve a consultar
 * el usuario en la base de datos: si fue desactivado o eliminado, se rechaza.
 */
export async function authenticateUser(req, _res, next) {
  try {
    const token = readToken(req);
    if (!token) throw unauthorized();
    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      throw unauthorized('La sesión expiró o no es válida. Inicie sesión nuevamente.');
    }
    const user = await loadSessionUser(payload.sub);
    if (!user || !user.active) throw unauthorized('El usuario no existe o está inactivo.');
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/** Igual que authenticateUser pero sin exigir sesión (rutas públicas con vista ampliada para operadores). */
export async function optionalAuth(req, _res, next) {
  try {
    const token = readToken(req);
    if (token) {
      const payload = jwt.verify(token, env.jwtSecret);
      const user = await loadSessionUser(payload.sub);
      if (user?.active) req.user = user;
    }
  } catch {
    // token inválido: se continúa como visitante
  }
  next();
}

/** Permite el paso solo a los roles indicados. Debe ir después de authenticateUser. */
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    next();
  };
}
