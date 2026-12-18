import { useState } from 'react';
import { CalendarClock, CalendarX, Coffee, GraduationCap, ListChecks, RotateCcw, School, Settings2, BookOpen, UsersRound } from 'lucide-react';
import { PageHeader, Tabs } from '../../../components/ui.jsx';
import ConfirmDialog from '../../../components/ConfirmDialog.jsx';
import Loading from '../../../components/Loading.jsx';
import { useApi } from '../../../hooks/useApi.js';
import { api, errorMessage } from '../../../services/api.js';
import { useToast } from '../../../context/ToastContext.jsx';
import SchoolRulesTab from './SchoolRulesTab.jsx';
import GradesTab from './GradesTab.jsx';
import CoursesTab from './CoursesTab.jsx';
import SubjectsTab from './SubjectsTab.jsx';
import TeachersTab from './TeachersTab.jsx';
import BreaksTab from './BreaksTab.jsx';
import ExceptionsTab from './ExceptionsTab.jsx';
import ValidationsTab from './ValidationsTab.jsx';

const TABS = [
  { id: 'general', label: 'General', icon: Settings2 },
  { id: 'grados', label: 'Grados', icon: GraduationCap },
  { id: 'cursos', label: 'Cursos', icon: School },
  { id: 'asignaturas', label: 'Asignaturas', icon: BookOpen },
  { id: 'profesores', label: 'Profesores', icon: UsersRound },
  { id: 'horarios', label: 'Horarios', icon: CalendarClock },
  { id: 'descansos', label: 'Descansos', icon: Coffee },
  { id: 'excepciones', label: 'Excepciones', icon: CalendarX },
  { id: 'validaciones', label: 'Validaciones', icon: ListChecks },
];

/**
 * Reglas escolares configurables (sección 43). Todo se guarda en MySQL y
 * el backend lo consulta en cada validación y generación de horarios.
 */
export default function RulesPage() {
  const toast = useToast();
  const [tab, setTab] = useState('general');
  const [restoring, setRestoring] = useState(false);
  const rules = useApi('/rules');
  const courses = useApi('/courses', { initial: [] });
  const subjects = useApi('/subjects', { initial: [] });
  const teachers = useApi('/teachers', { initial: [] });

  async function restore() {
    try {
      await api.post('/rules/restore-defaults');
      toast.success('Reglas predeterminadas restauradas.');
      setRestoring(false);
      rules.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const props = {
    rules: rules.data,
    reload: rules.reload,
    courses: courses.data,
    subjects: subjects.data,
    teachers: teachers.data,
    reloadSubjects: subjects.reload,
  };

  return (
    <>
      <PageHeader
        breadcrumb={<>Configuración / Reglas escolares</>}
        title="Reglas escolares"
        description="Jornada, grados, cursos, asignaturas, disponibilidad docente, descansos, excepciones y validaciones. Los cambios tienen efecto inmediato en la validación y generación de horarios."
        actions={<button className="btn btn-secondary" onClick={() => setRestoring(true)}><RotateCcw /> Restaurar reglas predeterminadas</button>}
      />
      <div className="stack" style={{ gap: 20 }}>
        <Tabs tabs={TABS} active={tab} onChange={setTab} />
        {rules.loading && !rules.data && <Loading />}
        {rules.error && <div className="alert alert-danger">{rules.error}</div>}
        {rules.data && (
          <>
            {tab === 'general' && <SchoolRulesTab {...props} mode="general" />}
            {tab === 'grados' && <GradesTab {...props} />}
            {tab === 'cursos' && <CoursesTab {...props} />}
            {tab === 'asignaturas' && <SubjectsTab {...props} />}
            {tab === 'profesores' && <TeachersTab {...props} />}
            {tab === 'horarios' && <SchoolRulesTab {...props} mode="horarios" />}
            {tab === 'descansos' && <BreaksTab {...props} />}
            {tab === 'excepciones' && <ExceptionsTab {...props} />}
            {tab === 'validaciones' && <ValidationsTab {...props} />}
          </>
        )}
      </div>

      <ConfirmDialog open={restoring} title="Restaurar reglas predeterminadas" confirmLabel="Restaurar" danger onCancel={() => setRestoring(false)} onConfirm={restore}>
        <p>Se restaurarán los valores por defecto:</p>
        <ul className="small" style={{ paddingLeft: 18, margin: 0 }}>
          <li>6 horas diarias para grados 6–9 y 7 horas para grados 10–11.</li>
          <li>Máximo 2 horas consecutivas por asignatura.</li>
          <li>Evitar conflictos de profesores y de cursos.</li>
          <li>Evitar repeticiones con una hora intermedia.</li>
          <li>Respetar disponibilidad docente y descansos (recreo 9:00–9:30).</li>
        </ul>
        <p className="small muted">También se restauran las reglas por asignatura y las horas semanales por grado, y se eliminan las reglas específicas por curso. No se modifican horarios, disponibilidad docente, excepciones ni asignaciones de docentes.</p>
      </ConfirmDialog>
    </>
  );
}
