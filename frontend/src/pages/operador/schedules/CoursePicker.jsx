/** Selector de curso agrupado por grado. */
export default function CoursePicker({ courses, value, onChange, label = 'Curso' }) {
  const grades = [...new Set(courses.map((c) => c.grade))];
  return (
    <div className="field" style={{ minWidth: 180 }}>
      <label>{label}</label>
      <select className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Seleccione un curso...</option>
        {grades.map((g) => (
          <optgroup key={g} label={`Grado ${g}°`}>
            {courses.filter((c) => c.grade === g).map((c) => (
              <option key={c.id} value={c.id}>{c.code}{c.scheduleBlocks ? ` · ${c.scheduleBlocks} bloques` : ' · sin horario'}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
