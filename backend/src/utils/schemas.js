import { z } from 'zod';
import { badRequest } from './httpError.js';

export const id = z.coerce.number().int().positive();
export const optionalId = z.union([id, z.null()]).optional();
export const email = z.string().trim().toLowerCase().email('Correo inválido').max(160);
export const password = z.string().min(8, 'Mínimo 8 caracteres').max(100);
export const text = (max = 200) => z.string().trim().max(max);
export const requiredText = (max = 200) => z.string().trim().min(1, 'Campo obligatorio').max(max);
/** Texto opcional: '' se convierte en null. */
export const nullableText = (max = 200) =>
  z.union([z.string().trim().max(max), z.null()]).optional().transform((v) => (v === '' ? null : v));
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha con formato AAAA-MM-DD');
export const nullableDate = z.union([date, z.literal(''), z.null()]).optional().transform((v) => (v === '' ? null : v));
export const time = z.string().regex(/^\d{1,2}:\d{2}(:\d{2})?$/, 'Hora con formato HH:MM');
export const nullableTime = z.union([time, z.literal(''), z.null()]).optional().transform((v) => (v === '' ? null : v));
export const day = z.coerce.number().int().min(1).max(7);
export const block = z.coerce.number().int().min(1).max(15);
export const bool = z.union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')]);

export function parseId(value, label = 'ID') {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw badRequest(`${label} inválido.`);
  return n;
}
