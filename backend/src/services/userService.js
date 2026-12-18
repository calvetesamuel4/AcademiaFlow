import bcrypt from 'bcryptjs';
import { badRequest } from '../utils/httpError.js';

const ROUNDS = 10;

export const hashPassword = (plain) => bcrypt.hash(plain, ROUNDS);
export const verifyPassword = (plain, hash) => bcrypt.compare(plain, hash);

export function assertPasswordPolicy(password) {
  if (!password || password.length < 8) throw badRequest('La contraseña debe tener al menos 8 caracteres.');
}

/** Crea el registro en users. Debe ejecutarse dentro de una transacción (client). */
export async function createUser(client, { email, password, role, fullName, active = true }) {
  assertPasswordPolicy(password);
  const hash = await hashPassword(password);
  const { insertId } = await client.query(
    `INSERT INTO users (email, password_hash, role, full_name, active)
     VALUES (LOWER($1), $2, $3, $4, $5)`,
    [email.trim(), hash, role, fullName.trim(), active],
  );
  return insertId;
}

/** Actualiza datos de users; la contraseña solo cambia si se envía. */
export async function updateUser(client, userId, { email, password, fullName, active }) {
  const sets = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    sets.push(sql.replace('?', `$${params.length}`));
  };
  if (email !== undefined) add('email = LOWER(?)', email.trim());
  if (fullName !== undefined) add('full_name = ?', fullName.trim());
  if (active !== undefined) add('active = ?', active);
  if (password) {
    assertPasswordPolicy(password);
    add('password_hash = ?', await hashPassword(password));
  }
  if (!sets.length) return;
  params.push(userId);
  await client.query(`UPDATE users SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${params.length}`, params);
}

/** Genera el siguiente código legible (EST006, P016, OP002...). */
export async function nextCode(client, table, prefix, width) {
  const { rows } = await client.query(
    `SELECT COALESCE(MAX(CAST(NULLIF(REGEXP_REPLACE(code, '[^0-9]', ''), '') AS UNSIGNED)), 0) + 1 AS n FROM ${table}`,
  );
  return `${prefix}${String(rows[0].n).padStart(width, '0')}`;
}
