import { createApp } from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';

const app = createApp();

try {
  await pool.query('SELECT 1');
  console.log('[db] Conexión con MySQL establecida.');
} catch (err) {
  console.error('[db] No se pudo conectar con MySQL:', err.message);
  console.error('     Revise las variables DB_* (o DATABASE_URL) en backend/.env');
}

const server = app.listen(env.port, () => {
  console.log(`[api] Instituto Educativo Nuevo Horizonte API escuchando en http://localhost:${env.port}`);
});

const shutdown = () => {
  server.close(() => pool.end().finally(() => process.exit(0)));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
