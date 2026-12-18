import { query } from '../config/db.js';

/**
 * Registra una acción importante en la tabla logs. Nunca rompe la operación
 * principal: si el registro falla, solo se informa por consola.
 */
export async function logAction(req, action, { entity = null, entityId = null, description = null, user = null } = {}) {
  const actor = user || req?.user || null;
  try {
    await query(
      `INSERT INTO logs (user_id, user_email, role, action, entity, entity_id, description, ip)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        actor?.id ?? null,
        actor?.email ?? null,
        actor?.role ?? null,
        action,
        entity,
        entityId === null || entityId === undefined ? null : String(entityId),
        description,
        req?.ip ?? null,
      ],
    );
  } catch (err) {
    console.error('[logs] No se pudo registrar la acción', action, err.message);
  }
}
