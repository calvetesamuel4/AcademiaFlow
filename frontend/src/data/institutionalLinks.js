/**
 * Enlaces institucionales (contenido estático de navegación, no datos
 * persistentes). Las URL externas son las que ya usa la institución.
 */
import { BookOpen, Compass, FileText, GraduationCap, Laptop, MessageCircle, Monitor, Newspaper, PlayCircle } from 'lucide-react';

export const institutionalLinks = [
  { id: 'gestiona', icon: Laptop, title: 'Plataforma Gestiona Web', description: 'Sistema académico institucional.', url: 'https://mievaluaciondatos.com/iedsj/gestiona/web/', type: 'external' },
  { id: 'inscripciones', icon: FileText, title: 'Inscripciones 2027', description: 'Proceso de inscripción en línea.', url: 'http://mievaluaciondatos.com/iedsj/inscripcion', type: 'external' },
  { id: 'convivencia', icon: BookOpen, title: 'Manual de Convivencia', description: 'Normas, derechos y deberes de la comunidad educativa.', url: 'https://app.box.com/s/sfj0c52p9uwizjxk0j598awctrq6l0aw', type: 'external' },
  { id: 'tictac', icon: Newspaper, title: 'El Tic Tac', description: 'Periódico digital escolar hecho por estudiantes.', url: 'https://tictacdigital.jimdofree.com/', type: 'external' },
  { id: 'boletines', icon: GraduationCap, title: 'Consulta de boletines', description: 'Ingresa con tu correo y contraseña para ver tus boletines.', url: '/boletines', type: 'internal' },
  { id: 'computadores', icon: Monitor, title: 'Computadores para Educar', description: 'Programa nacional de acceso a tecnología.', url: 'https://www.computadoresparaeducar.gov.co/', type: 'external' },
  { id: 'sena', icon: GraduationCap, title: 'SENA Sofía Plus', description: 'Oferta educativa complementaria y técnica.', url: 'https://oferta.senasofiaplus.edu.co/sofia-oferta/', type: 'external' },
  { id: 'horizonte', icon: Compass, title: 'Horizonte Institucional', description: 'Documento del área de Sociales sobre el horizonte institucional.', url: '/institucion', type: 'external' },
  { id: 'facebook', icon: MessageCircle, title: 'Facebook institucional', description: 'Noticias y actividades en redes sociales.', url: 'https://www.facebook.com/distrital.nuevohorizonte.54/', type: 'external' },
  { id: 'youtube', icon: PlayCircle, title: 'Canal de YouTube', description: 'Videos institucionales y actividades académicas.', url: 'https://www.youtube.com/channel/UCbirRs-V_nAX-8SuP3mVPVg?view_as=subscriber', type: 'external' },
];
