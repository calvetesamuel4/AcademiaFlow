/**
 * Valida req[source] con un esquema zod y reemplaza el valor por el resultado
 * ya normalizado. Los errores los traduce el errorHandler a HTTP 400.
 */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  try {
    const parsed = schema.parse(req[source] ?? {});
    if (source === 'query') req.validQuery = parsed;
    else req[source] = parsed;
    next();
  } catch (err) {
    next(err);
  }
};
