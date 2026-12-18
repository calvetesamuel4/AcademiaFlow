import { createContext, useContext } from 'react';
import { useApi } from '../../hooks/useApi.js';

const StudentDataContext = createContext(null);

/** Carga una sola vez el resumen del estudiante (GET /me/student usa el ID de la sesión). */
export function StudentDataProvider({ children }) {
  const overview = useApi('/me/student');
  return <StudentDataContext.Provider value={overview}>{children}</StudentDataContext.Provider>;
}

export const useStudentData = () => useContext(StudentDataContext);
