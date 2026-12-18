import {
  BookOpenCheck, CalendarDays, ClipboardList, FileText, GraduationCap, History, LayoutDashboard, Megaphone, Newspaper,
  School, Settings, SlidersHorizontal, UserCog, Users, UsersRound,
} from 'lucide-react';

/** Los elementos con `href` son enlaces externos (se abren en una pestaña nueva). */
export const publicNav = [
  { to: '/', label: 'Inicio', end: true },
  { to: '/noticias', label: 'Noticias' },
  { to: '/eventos', label: 'Eventos' },
  { to: '/horarios', label: 'Horarios' },
  { to: '/docentes', label: 'Docentes' },
  { to: '/boletines', label: 'Boletines' },
  { to: '/institucion', label: 'Institución' },
  { to: '/contacto', label: 'Contacto' },
];

export const operatorNav = [
  { section: 'General' },
  { to: '/operador', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { section: 'Comunidad' },
  { to: '/operador/estudiantes', label: 'Estudiantes', icon: GraduationCap },
  { to: '/operador/profesores', label: 'Profesores', icon: UsersRound },
  { to: '/operador/operadores', label: 'Operadores', icon: UserCog },
  { to: '/operador/cursos', label: 'Cursos', icon: School },
  { section: 'Académico' },
  { to: '/operador/horarios', label: 'Horarios', icon: CalendarDays },
  { to: '/operador/academico', label: 'Notas y asistencia', icon: ClipboardList },
  { to: '/operador/boletines', label: 'Boletines', icon: FileText },
  { section: 'Contenido' },
  { to: '/operador/noticias', label: 'Noticias y avisos', icon: Newspaper },
  { to: '/operador/eventos', label: 'Eventos', icon: Megaphone },
  { section: 'Sistema' },
  { to: '/operador/configuracion', label: 'Configuración', icon: Settings, end: true },
  { to: '/operador/configuracion/reglas', label: 'Reglas escolares', icon: SlidersHorizontal },
  { to: '/operador/registros', label: 'Registros', icon: History },
];

export const teacherNav = [
  { to: '/profesor', label: 'Inicio', icon: LayoutDashboard, end: true },
  { to: '/profesor/estudiantes', label: 'Mis estudiantes', icon: Users },
  { to: '/profesor/academico', label: 'Notas y asistencia', icon: ClipboardList },
  { to: '/profesor/horario', label: 'Mi horario', icon: CalendarDays },
];

export const studentNav = [
  { to: '/estudiante', label: 'Inicio', icon: LayoutDashboard, end: true },
  { to: '/estudiante/calificaciones', label: 'Calificaciones', icon: BookOpenCheck },
  { to: '/estudiante/asistencia', label: 'Asistencia', icon: ClipboardList },
  { to: '/estudiante/observaciones', label: 'Observaciones', icon: Megaphone },
  { to: '/estudiante/horario', label: 'Horario', icon: CalendarDays },
  { to: '/estudiante/profesores', label: 'Profesores', icon: UsersRound },
  { to: '/estudiante/boletines', label: 'Mis boletines', icon: FileText },
];
