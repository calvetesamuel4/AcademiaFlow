import { Navigate, Route, Routes } from 'react-router-dom';
import PublicLayout from './components/PublicLayout.jsx';
import DashboardLayout from './components/DashboardLayout.jsx';
import RoleRoute from './components/RoleRoute.jsx';
import { operatorNav, studentNav, teacherNav } from './data/navigation.js';

import Home from './pages/public/Home.jsx';
import NewsPage from './pages/public/NewsPage.jsx';
import EventsPage from './pages/public/EventsPage.jsx';
import SchedulesPage from './pages/public/SchedulesPage.jsx';
import TeachersPage from './pages/public/TeachersPage.jsx';
import InstitutionPage from './pages/public/InstitutionPage.jsx';
import ContactPage from './pages/public/ContactPage.jsx';
import LoginPage from './pages/public/LoginPage.jsx';
import ReportCardsPortal from './pages/public/ReportCardsPortal.jsx';
import NotFound from './pages/public/NotFound.jsx';

import OperatorDashboard from './pages/operador/OperatorDashboard.jsx';
import StudentsManager from './pages/operador/StudentsManager.jsx';
import TeachersManager from './pages/operador/TeachersManager.jsx';
import OperatorsManager from './pages/operador/OperatorsManager.jsx';
import CoursesManager from './pages/operador/CoursesManager.jsx';
import ScheduleManager from './pages/operador/ScheduleManager.jsx';
import ReportCardsManager from './pages/operador/ReportCardsManager.jsx';
import NewsManager from './pages/operador/NewsManager.jsx';
import EventsManager from './pages/operador/EventsManager.jsx';
import SettingsPage from './pages/operador/SettingsPage.jsx';
import RulesPage from './pages/operador/rules/RulesPage.jsx';
import LogsPage from './pages/operador/LogsPage.jsx';

import StudentDetail from './pages/shared/StudentDetail.jsx';
import AcademicWorkspace from './pages/shared/AcademicWorkspace.jsx';

import TeacherDashboard from './pages/profesor/TeacherDashboard.jsx';
import TeacherStudents from './pages/profesor/TeacherStudents.jsx';
import TeacherSchedule from './pages/profesor/TeacherSchedule.jsx';

import StudentDashboard from './pages/estudiante/StudentDashboard.jsx';
import { StudentAttendance, StudentGrades, StudentObservations } from './pages/estudiante/StudentAcademic.jsx';
import StudentSchedule from './pages/estudiante/StudentSchedule.jsx';
import StudentTeachers from './pages/estudiante/StudentTeachers.jsx';
import StudentReportCards from './pages/estudiante/StudentReportCards.jsx';
import { StudentDataProvider } from './pages/estudiante/StudentData.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="inicio" element={<Navigate to="/" replace />} />
        <Route path="noticias" element={<NewsPage />} />
        <Route path="eventos" element={<EventsPage />} />
        <Route path="horarios" element={<SchedulesPage />} />
        <Route path="docentes" element={<TeachersPage />} />
        <Route path="institucion" element={<InstitutionPage />} />
        <Route path="contacto" element={<ContactPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="boletines" element={<ReportCardsPortal />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route path="/operador" element={<RoleRoute role="operador"><DashboardLayout items={operatorNav} /></RoleRoute>}>
        <Route index element={<OperatorDashboard />} />
        <Route path="estudiantes" element={<StudentsManager />} />
        <Route path="estudiantes/:id" element={<StudentDetail base="/operador/estudiantes" />} />
        <Route path="profesores" element={<TeachersManager />} />
        <Route path="operadores" element={<OperatorsManager />} />
        <Route path="cursos" element={<CoursesManager />} />
        <Route path="horarios" element={<ScheduleManager />} />
        <Route path="academico" element={<AcademicWorkspace />} />
        <Route path="boletines" element={<ReportCardsManager />} />
        <Route path="noticias" element={<NewsManager />} />
        <Route path="eventos" element={<EventsManager />} />
        <Route path="configuracion" element={<SettingsPage />} />
        <Route path="configuracion/reglas" element={<RulesPage />} />
        <Route path="registros" element={<LogsPage />} />
        <Route path="*" element={<Navigate to="/operador" replace />} />
      </Route>

      <Route path="/profesor" element={<RoleRoute role="profesor"><DashboardLayout items={teacherNav} /></RoleRoute>}>
        <Route index element={<TeacherDashboard />} />
        <Route path="estudiantes" element={<TeacherStudents />} />
        <Route path="estudiantes/:id" element={<StudentDetail base="/profesor/estudiantes" />} />
        <Route path="academico" element={<AcademicWorkspace />} />
        <Route path="horario" element={<TeacherSchedule />} />
        <Route path="*" element={<Navigate to="/profesor" replace />} />
      </Route>

      <Route path="/estudiante" element={<RoleRoute role="estudiante"><StudentDataProvider><DashboardLayout items={studentNav} /></StudentDataProvider></RoleRoute>}>
        <Route index element={<StudentDashboard />} />
        <Route path="calificaciones" element={<StudentGrades />} />
        <Route path="asistencia" element={<StudentAttendance />} />
        <Route path="observaciones" element={<StudentObservations />} />
        <Route path="horario" element={<StudentSchedule />} />
        <Route path="profesores" element={<StudentTeachers />} />
        <Route path="boletines" element={<StudentReportCards />} />
        <Route path="*" element={<Navigate to="/estudiante" replace />} />
      </Route>
    </Routes>
  );
}
