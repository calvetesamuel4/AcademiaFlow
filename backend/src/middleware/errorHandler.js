import { ZodError } from 'zod';
import multer from 'multer';
import { HttpError } from '../utils/httpError.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ message: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message, details: err.details });
  }
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return res.status(400).json({
      message: `Datos inválidos: ${details.map((d) => `${d.field || 'dato'} — ${d.message}`).join('; ')}`,
      details,
    });
  }
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ message: `Error al cargar el archivo: ${err.message}` });
  }
  // Errores de MySQL
  if (err.code === 'ER_DUP_ENTRY') {
    const sqlMessage = err.sqlMessage || '';
    let message = 'Ya existe un registro con esos datos.';
    if (/users\.email|for key ['`]?email/i.test(sqlMessage)) message = 'Ya existe un usuario con ese correo electrónico.';
    else if (/students\.identification|for key ['`]?identification/i.test(sqlMessage)) message = 'Ya existe un estudiante con esa identificación.';
    else if (/teachers\.code|for key ['`]?code/i.test(sqlMessage)) message = 'Ya existe un profesor con ese código.';
    else if (/courses\.code/i.test(sqlMessage)) message = 'Ya existe un curso con ese código.';
    return res.status(409).json({ message, details: sqlMessage });
  }
  if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(409).json({
      message: 'La operación no es posible porque el registro está relacionado con otros datos.',
      details: err.sqlMessage,
    });
  }
  if (['ER_CHECK_CONSTRAINT_VIOLATED', 'ER_TRUNCATED_WRONG_VALUE', 'ER_WRONG_VALUE', 'ER_DATA_TOO_LONG',
    'ER_WARN_DATA_OUT_OF_RANGE', 'ER_BAD_NULL_ERROR', 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD'].includes(err.code)) {
    return res.status(400).json({ message: 'Uno de los valores enviados no es válido.', details: err.sqlMessage });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'El cuerpo de la solicitud no es JSON válido.' });
  }
  console.error('[error]', err);
  res.status(500).json({ message: 'Error interno del servidor.' });
}
