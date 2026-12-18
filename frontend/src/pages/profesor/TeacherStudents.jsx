import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '../../components/ui.jsx';
import SearchBar from '../../components/SearchBar.jsx';
import FilterBar from '../../components/FilterBar.jsx';
import StudentTable from '../../components/StudentTable.jsx';
import Loading from '../../components/Loading.jsx';
import { useApi, useDebounce } from '../../hooks/useApi.js';
import { qs } from '../../services/api.js';

/** Estudiantes de los cursos del profesor (el backend filtra por sus cursos). */
export default function TeacherStudents() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const courseId = params.get('curso') || '';
  const teacher = useApi('/me/teacher');
  const students = useApi(`/students${qs({ search: debounced, courseId })}`, { initial: [] });

  return (
    <>
      <PageHeader title="Mis estudiantes" description="Consulte la información académica y registre calificaciones, asistencia y observaciones." />
      <FilterBar>
        <SearchBar value={search} onChange={setSearch} placeholder="Buscar estudiante" />
        <select className="select" style={{ width: 180 }} value={courseId} onChange={(e) => setParams(e.target.value ? { curso: e.target.value } : {})} aria-label="Curso">
          <option value="">Todos mis cursos</option>
          {(teacher.data?.courses || []).map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
        </select>
      </FilterBar>
      {students.loading ? <Loading /> : <StudentTable students={students.data} detailBase="/profesor/estudiantes" />}
    </>
  );
}
