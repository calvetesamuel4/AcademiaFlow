import { CalendarDays } from 'lucide-react';
import { EmptyState, PageHeader } from '../../components/ui.jsx';
import ScheduleGrid from '../../components/ScheduleGrid.jsx';
import Loading from '../../components/Loading.jsx';
import { useStudentData } from './StudentData.jsx';

export default function StudentSchedule() {
  const { data, loading, error } = useStudentData();
  return (
    <>
      <PageHeader title="Mi horario" description={data?.profile.courseCode ? `Horario semanal de ${data.profile.courseCode}` : undefined} />
      {loading && <Loading />}
      {error && <div className="alert alert-danger">{error}</div>}
      {data && (!data.timeline || !data.schedule.length
        ? <div className="card"><EmptyState icon={CalendarDays} title="Tu curso aún no tiene horario publicado" /></div>
        : <ScheduleGrid timeline={data.timeline} entries={data.schedule} />)}
    </>
  );
}
