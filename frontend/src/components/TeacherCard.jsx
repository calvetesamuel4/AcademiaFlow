import { initials } from '../utils/format.js';

export default function TeacherCard({ teacher }) {
  return (
    <article className="card teacher-card">
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <span className="avatar">{initials(teacher.fullName)}</span>
        <div style={{ minWidth: 0 }}>
          <h3 style={{ fontSize: 17 }}>{teacher.fullName}</h3>
          <div className="xs muted">{teacher.specialty || 'Docente'}</div>
        </div>
      </div>
      <div className="chip-group">
        {teacher.subjects.map((s) => <span key={s.id} className="badge badge-blue">{s.name}</span>)}
        {teacher.isTutor && <span className="badge badge-yellow">Director de grupo{teacher.tutorOf ? ` · ${teacher.tutorOf}` : ''}</span>}
      </div>
    </article>
  );
}
