export default function Loading({ label = 'Cargando...', full = false }) {
  return (
    <div className="loading" style={full ? { minHeight: '60vh' } : undefined} role="status">
      <span className="spinner" aria-hidden="true" /> {label}
    </div>
  );
}
