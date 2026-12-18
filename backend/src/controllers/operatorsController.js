import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { logAction } from '../services/logService.js';
import { createUser, nextCode, updateUser } from '../services/userService.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { bool, email, nullableText, parseId, password, requiredText } from '../utils/schemas.js';

export const createOperatorSchema = z.object({
  fullName: requiredText(160),
  email,
  password,
  position: nullableText(120),
  phone: nullableText(40),
  active: bool.default(true),
});

export const updateOperatorSchema = createOperatorSchema.partial().extend({
  password: z.union([password, z.literal('')]).optional(),
});

const SELECT = `
  SELECT o.id, o.code, o.position, o.phone, u.id AS user_id, u.email, u.full_name, u.active, u.last_login_at
    FROM operators o JOIN users u ON u.id = o.user_id`;

const map = (r) => ({
  id: r.id, code: r.code, userId: r.user_id, fullName: r.full_name, email: r.email,
  position: r.position, phone: r.phone, active: r.active, lastLoginAt: r.last_login_at,
});

async function getById(operatorId) {
  const { rows } = await query(`${SELECT} WHERE o.id = $1`, [operatorId]);
  return rows[0] ? map(rows[0]) : null;
}

export async function list(_req, res) {
  const { rows } = await query(`${SELECT} ORDER BY u.full_name`);
  res.json(rows.map(map));
}

export async function create(req, res) {
  const b = req.body;
  const operatorId = await withTransaction(async (client) => {
    const userId = await createUser(client, { email: b.email, password: b.password, role: 'operador', fullName: b.fullName, active: b.active });
    const code = await nextCode(client, 'operators', 'OP', 3);
    const { insertId } = await client.query(
      'INSERT INTO operators (user_id, code, position, phone) VALUES ($1, $2, $3, $4)',
      [userId, code, b.position ?? null, b.phone ?? null],
    );
    return insertId;
  });
  const operator = await getById(operatorId);
  await logAction(req, 'OPERATOR_CREATE', { entity: 'operator', entityId: operatorId, description: `Operador creado: ${operator.fullName}` });
  res.status(201).json(operator);
}

export async function update(req, res) {
  const operatorId = parseId(req.params.id);
  const current = await getById(operatorId);
  if (!current) throw notFound('Operador no encontrado.');
  const b = req.body;
  if (current.userId === req.user.id && b.active === false) throw badRequest('No puede desactivar su propia cuenta.');
  await withTransaction(async (client) => {
    await updateUser(client, current.userId, { email: b.email, fullName: b.fullName, password: b.password || undefined, active: b.active });
    if (b.position !== undefined || b.phone !== undefined) {
      await client.query('UPDATE operators SET position = COALESCE($1, position), phone = COALESCE($2, phone) WHERE id = $3', [b.position ?? null, b.phone ?? null, operatorId]);
    }
  });
  const operator = await getById(operatorId);
  await logAction(req, 'OPERATOR_UPDATE', { entity: 'operator', entityId: operatorId, description: `Operador editado: ${operator.fullName}` });
  res.json(operator);
}

export async function remove(req, res) {
  const operatorId = parseId(req.params.id);
  const current = await getById(operatorId);
  if (!current) throw notFound('Operador no encontrado.');
  if (current.userId === req.user.id) throw badRequest('No puede eliminar su propia cuenta.');
  const { rows } = await query(`SELECT COUNT(*) AS n FROM users WHERE role = 'operador' AND active = TRUE`);
  if (rows[0].n <= 1) throw badRequest('Debe existir al menos un operador activo.');
  await query('DELETE FROM users WHERE id = $1', [current.userId]);
  await logAction(req, 'OPERATOR_DELETE', { entity: 'operator', entityId: operatorId, description: `Operador eliminado: ${current.fullName}` });
  res.json({ ok: true });
}
