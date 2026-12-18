export const DAYS = [
  { value: 1, label: 'Lunes', short: 'Lun' },
  { value: 2, label: 'Martes', short: 'Mar' },
  { value: 3, label: 'Miércoles', short: 'Mié' },
  { value: 4, label: 'Jueves', short: 'Jue' },
  { value: 5, label: 'Viernes', short: 'Vie' },
  { value: 6, label: 'Sábado', short: 'Sáb' },
  { value: 7, label: 'Domingo', short: 'Dom' },
];

export const dayLabel = (d) => DAYS.find((x) => x.value === Number(d))?.label ?? `Día ${d}`;

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** 'YYYY-MM-DD' → '24 de agosto de 2026' (sin corrimientos de zona horaria). */
export function formatDate(value, opts = { day: 'numeric', month: 'long', year: 'numeric' }) {
  if (!value) return '—';
  const str = String(value);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(str) ? new Date(`${str}T12:00:00`) : new Date(str);
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleDateString('es-CO', opts);
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
}

export function dateParts(value) {
  const d = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return { day: d.getDate(), month: MONTHS[d.getMonth()] };
}

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Escala de desempeño (Decreto 1290). */
export function performance(score) {
  if (score === null || score === undefined || score === '') return { label: 'Sin nota', cls: '' };
  const n = Number(score);
  if (n >= 4.6) return { label: 'Superior', cls: 'score-superior' };
  if (n >= 4.0) return { label: 'Alto', cls: 'score-alto' };
  if (n >= 3.0) return { label: 'Básico', cls: 'score-basico' };
  return { label: 'Bajo', cls: 'score-bajo' };
}

export const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

export const ATTENDANCE_LABELS = { presente: 'Presente', ausente: 'Ausente', tarde: 'Tarde', excusa: 'Excusa' };
export const ATTENDANCE_BADGE = { presente: 'badge-green', ausente: 'badge-red', tarde: 'badge-orange', excusa: 'badge-blue' };
export const OBSERVATION_LABELS = { academica: 'Académica', convivencia: 'Convivencia', felicitacion: 'Felicitación', general: 'General' };

export const SEVERITY = {
  critical: { label: 'Crítico', badge: 'badge-red', level: 'Nivel 1' },
  mandatory: { label: 'Obligatoria', badge: 'badge-red', level: 'Nivel 2' },
  warning: { label: 'Advertencia', badge: 'badge-orange', level: 'Nivel 3' },
  info: { label: 'Información', badge: 'badge-blue', level: 'Nivel 4' },
};

export const RULE_CLASS = {
  obligatoria: { label: 'Obligatoria', badge: 'badge-red' },
  restrictiva: { label: 'Restrictiva', badge: 'badge-orange' },
  informativa: { label: 'Informativa', badge: 'badge-blue' },
};

export const EXCEPTION_TYPES = {
  dia_sin_clases: 'Día sin clases',
  profesor_no_disponible: 'Profesor no disponible',
  asignatura_suspendida: 'Asignatura suspendida',
  jornada_especial: 'Jornada especial',
  evento_institucional: 'Evento institucional',
  evaluacion: 'Evaluación',
  reunion_docente: 'Reunión docente',
  actividad_extracurricular: 'Actividad extracurricular',
};

/** Fondo suave a partir del color de la asignatura (#rrggbb). */
export function softColor(hex, alpha = 0.12) {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return `rgba(0, 113, 227, ${alpha})`;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export const fileSize = (bytes) => (bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
