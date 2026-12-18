import mysql from 'mysql2/promise';
import { env } from './env.js';

/**
 * Conversión de tipos MySQL → JavaScript:
 *  - BOOLEAN (TINYINT(1)) → true/false
 *  - DECIMAL (notas)      → number
 *  - DATE                 → texto 'YYYY-MM-DD' (sin corrimientos de zona horaria)
 *  - JSON                 → objeto/arreglo (lo hace mysql2 por defecto)
 */
function typeCast(field, next) {
  if (field.type === 'TINY' && field.length === 1) {
    const v = field.string();
    return v === null ? null : v === '1';
  }
  if (field.type === 'NEWDECIMAL') {
    const v = field.string();
    return v === null ? null : Number(v);
  }
  if (field.type === 'DATE') return field.string();
  return next();
}

const baseConfig = {
  ...env.db,
  charset: 'utf8mb4',
  timezone: 'Z', // las fechas DATETIME se guardan y leen en UTC
  supportBigNumbers: true,
  typeCast,
};

const rawPool = mysql.createPool({
  ...baseConfig,
  waitForConnections: true,
  connectionLimit: env.poolMax,
});

// La sesión trabaja en UTC para que NOW() coincida con las fechas que envía Node.
rawPool.pool.on('connection', (conn) => {
  conn.query("SET time_zone = '+00:00'");
});

/**
 * Las consultas del proyecto usan marcadores numerados ($1, $2...). Esta
 * función los traduce a los marcadores ? de mysql2 respetando el orden y
 * las repeticiones. Un arreglo se expande para `IN (?)`; un arreglo vacío se
 * convierte en [0] (ningún ID es 0), así `IN` no coincide y `NOT IN` no excluye.
 */
export function toMysql(text, params = []) {
  const values = [];
  const sql = text.replace(/\$(\d+)/g, (_, n) => {
    const v = params[Number(n) - 1];
    values.push(Array.isArray(v) && v.length === 0 ? [0] : v);
    return '?';
  });
  return [sql, values];
}

async function run(executor, text, params) {
  const [sql, values] = toMysql(text, params);
  const [result] = await executor.query(sql, values);
  if (Array.isArray(result)) return { rows: result, rowCount: result.length };
  return { rows: [], rowCount: result.affectedRows, affectedRows: result.affectedRows, insertId: result.insertId };
}

/** Consulta parametrizada. Nunca concatene valores del usuario en el SQL. */
export function query(text, params = []) {
  return run(rawPool, text, params);
}

/** Interfaz común (query/end) usada por servicios y scripts. */
export const pool = {
  query,
  end: () => rawPool.end(),
};

/**
 * Ejecuta `fn(client)` dentro de una transacción. Hace ROLLBACK si `fn` lanza.
 */
export async function withTransaction(fn) {
  const conn = await rawPool.getConnection();
  const client = { query: (text, params) => run(conn, text, params) };
  try {
    await conn.beginTransaction();
    const result = await fn(client);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Ejecuta un archivo SQL completo (varias sentencias) en una conexión dedicada.
 * Se usa para instalar la base de datos y para restaurar las reglas por defecto.
 */
export async function runSqlScript(sql, { transaction = false } = {}) {
  const conn = await mysql.createConnection({ ...baseConfig, multipleStatements: true });
  try {
    await conn.query("SET time_zone = '+00:00'");
    if (transaction) await conn.beginTransaction();
    await conn.query(sql);
    if (transaction) await conn.commit();
  } catch (err) {
    if (transaction) await conn.rollback().catch(() => {});
    throw err;
  } finally {
    await conn.end();
  }
}
