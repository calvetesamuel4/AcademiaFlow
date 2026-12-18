import { EmptyState, PageHeader } from '../../components/ui.jsx';
import Loading from '../../components/Loading.jsx';
import { useStudentData } from './StudentData.jsx';
import { initials } from '../../utils/format.js';

export default function StudentTeachers() {
  const { data, loading, error } = useStudentData();
  return (
    <>
      <PageHeader title="Mis profesores" description="Docentes que dictan clases en tu curso." />
      {loading && <Loading />}
      {error && <div className="alert alert-danger">{error}</div>}
      {data && (!data.teachers.length ? <EmptyState title="Sin profesores asignados" /> : (
        <div className="grid grid-3">
          {data.teachers.map((t) => (
            <div key={`${t.id}-${t.subjectName}`} className="card row" style={{ flexWrap: 'nowrap' }}>
              <span className="avatar">{initials(t.fullName)}</span>
              <div style={{ minWidth: 0 }}>
                <strong>{t.fullName}</strong>
                <div className="small muted">{t.subjectName}</div>
                <a className="xs" href={`mailto:${t.email}`}>{t.email}</a>
              </div>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
