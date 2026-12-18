import { useState } from 'react';
import { CalendarDays, Copy, History, Wand2 } from 'lucide-react';
import { PageHeader, Tabs } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';
import EditorTab from './schedules/EditorTab.jsx';
import GeneratorTab from './schedules/GeneratorTab.jsx';
import ToolsTab from './schedules/ToolsTab.jsx';
import ConflictLogTab from './schedules/ConflictLogTab.jsx';

const TABS = [
  { id: 'editor', label: 'Editor', icon: CalendarDays },
  { id: 'generador', label: 'Generador automático', icon: Wand2 },
  { id: 'herramientas', label: 'Duplicar e importar', icon: Copy },
  { id: 'conflictos', label: 'Registro de conflictos', icon: History },
];

/**
 * Administración de horarios. Todas las operaciones (crear, editar, generar,
 * duplicar, importar) pasan por el mismo servicio de validación del backend.
 */
export default function ScheduleManager() {
  const [tab, setTab] = useState('editor');
  const [courseId, setCourseId] = useState('');
  const courses = useApi('/courses', { initial: [] });
  const subjects = useApi('/subjects', { initial: [] });
  const teachers = useApi('/teachers', { initial: [] });
  const shared = { courses: courses.data, subjects: subjects.data, teachers: teachers.data, courseId, setCourseId, reloadCourses: courses.reload };

  return (
    <>
      <PageHeader title="Horarios" description="Cursos 6° a 11°. El servidor valida todas las reglas activas antes de guardar." />
      <div className="stack" style={{ gap: 20 }}>
        <Tabs tabs={TABS} active={tab} onChange={setTab} />
        {tab === 'editor' && <EditorTab {...shared} />}
        {tab === 'generador' && <GeneratorTab {...shared} />}
        {tab === 'herramientas' && <ToolsTab {...shared} />}
        {tab === 'conflictos' && <ConflictLogTab courses={courses.data} />}
      </div>
    </>
  );
}
