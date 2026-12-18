# Planificación — AcademiaFlow

## Definición del proyecto

**Nombre:** AcademiaFlow.  
**Descripción:** plataforma web para centralizar la operación académica y la comunicación institucional del Instituto Educativo Nuevo Horizonte.  
**Problema:** la información de estudiantes, docentes, cursos, asistencia, calificaciones, horarios y boletines se encuentra dispersa y requiere procesos manuales.  
**Objetivo general:** ofrecer una plataforma segura y organizada para gestionar y consultar la información académica desde un único sistema.  
**Público objetivo:** operadores administrativos, docentes y estudiantes.  
**Alcance:** autenticación, gestión de personas, cursos, asignaturas, matrículas, asistencia, notas, observaciones, horarios, noticias, eventos, boletines, reportes y auditoría.  
**Fuera de alcance:** pagos, nómina, integración con entidades gubernamentales, mensajería masiva y aplicaciones móviles nativas.

### Objetivos específicos

1. Centralizar los datos académicos en MySQL.
2. Reducir errores mediante validaciones en frontend, API y base de datos.
3. Diferenciar permisos para operador, profesor y estudiante.
4. Facilitar el seguimiento de asistencia, calificaciones y observaciones.
5. Automatizar la validación de horarios y conflictos.
6. Proporcionar reportes, boletines y trazabilidad de operaciones.

## Requerimientos

### Requerimientos funcionales

| ID | Requerimiento |
|---|---|
| RF-01 | Iniciar y cerrar sesión con correo, contraseña y rol. |
| RF-02 | Proteger rutas y operaciones según el rol. |
| RF-03 | Crear, consultar, editar, buscar y desactivar estudiantes. |
| RF-04 | Gestionar docentes, especialidades, asignaturas y carga académica. |
| RF-05 | Gestionar operadores administrativos. |
| RF-06 | Crear cursos, grados, jornadas, cupos y docentes directores. |
| RF-07 | Matricular estudiantes sin duplicados ni sobrepasar cupos. |
| RF-08 | Registrar asistencia por lote con presente, ausente, tarde y excusa. |
| RF-09 | Registrar calificaciones por periodo y asignatura. |
| RF-10 | Gestionar observaciones académicas y de convivencia. |
| RF-11 | Crear y validar horarios, descansos, reglas y conflictos. |
| RF-12 | Publicar noticias, avisos y eventos institucionales. |
| RF-13 | Generar, publicar, consultar y descargar boletines PDF. |
| RF-14 | Consultar registros de auditoría y exportar información filtrada. |

### Requerimientos no funcionales

| ID | Requerimiento |
|---|---|
| RNF-01 | Interfaz responsive para escritorio, tablet y móvil. |
| RNF-02 | Contraseñas con hash bcrypt y sesiones JWT en cookies httpOnly. |
| RNF-03 | Consultas parametrizadas y validación con Zod en el servidor. |
| RNF-04 | Separación por capas: React, API Express, servicios y MySQL. |
| RNF-05 | Estados de carga, vacío, error y confirmación visibles. |
| RNF-06 | Auditoría de operaciones importantes. |
| RNF-07 | Código modular, legible y mantenible. |
| RNF-08 | La API debe responder con mensajes de error comprensibles. |

### Reglas de negocio

- El correo y el documento de estudiante son únicos.
- Un estudiante no puede tener dos matrículas activas para el mismo curso y periodo.
- Un curso no puede superar su cupo máximo.
- Una asistencia no se duplica para estudiante, asignatura y fecha.
- Las notas deben estar entre 1.0 y 5.0.
- El estudiante consulta únicamente su información.
- El profesor opera únicamente cursos y estudiantes autorizados.
- El operador administra la información institucional.

## Historias de usuario

| ID | Historia | Criterios de aceptación |
|---|---|---|
| US-01 | Como operador, quiero iniciar sesión para acceder al panel administrativo. | Credenciales y rol se validan; una cuenta inactiva no ingresa. |
| US-02 | Como operador, quiero crear estudiantes para mantener actualizado el registro. | Solicita datos obligatorios, evita correo/documento duplicados y confirma el resultado. |
| US-03 | Como operador, quiero crear cursos y definir cupos. | El curso queda disponible y muestra ocupación y cupos restantes. |
| US-04 | Como operador, quiero matricular estudiantes. | Rechaza duplicados y matrículas cuando el curso está lleno. |
| US-05 | Como operador, quiero gestionar docentes y asignaturas. | Permite editar datos, asignar materias y consultar carga. |
| US-06 | Como docente, quiero registrar asistencia por lote. | Solo muestra estudiantes autorizados y evita duplicados por fecha. |
| US-07 | Como docente, quiero registrar notas por periodo. | Valida rango, asignatura y curso; calcula el promedio. |
| US-08 | Como docente, quiero registrar observaciones. | Guarda tipo, descripción, estudiante, fecha y responsable. |
| US-09 | Como operador, quiero construir horarios. | Valida cruces de docentes, cursos, descansos y disponibilidad. |
| US-10 | Como operador, quiero publicar noticias, avisos y eventos. | El contenido aparece en el portal con fecha y estado. |
| US-11 | Como estudiante, quiero consultar mis notas y asistencia. | Solo devuelve la información asociada a su cuenta. |
| US-12 | Como estudiante, quiero descargar mi boletín. | Solo puede abrir boletines publicados de su expediente. |
| US-13 | Como operador, quiero revisar registros de auditoría. | Puede filtrar y navegar los registros paginados. |

## Product backlog

| ID | Funcionalidad | Prioridad | Estimación | Estado |
|---|---|---:|---:|---|
| PB-01 | Autenticación JWT y permisos por rol | Alta | 8 pts | Implementado |
| PB-02 | CRUD de estudiantes, docentes y operadores | Alta | 13 pts | Implementado |
| PB-03 | Cursos, asignaturas y matrículas | Alta | 13 pts | Implementado |
| PB-04 | Asistencia y observaciones | Alta | 13 pts | Implementado |
| PB-05 | Calificaciones y promedios | Alta | 13 pts | Implementado |
| PB-06 | Horarios y motor de validación | Alta | 21 pts | Implementado |
| PB-07 | Noticias, avisos y eventos | Media | 8 pts | Implementado |
| PB-08 | Boletines PDF y consulta estudiantil | Media | 13 pts | Implementado |
| PB-09 | Auditoría y paginación de registros | Media | 5 pts | Implementado |
| PB-10 | Evidencias, documentación y presentación | Alta | 8 pts | En cierre |

## Scrum y Definition of Done

| Sprint | Objetivo | Entregables |
|---|---|---|
| 1 | Modelo, MySQL y seguridad | Tablas, conexión, login y roles. |
| 2 | Gestión académica | Personas, cursos, asignaturas y matrículas. |
| 3 | Seguimiento | Asistencia, notas, observaciones y boletines. |
| 4 | Horarios y contenido | Reglas, conflictos, noticias y eventos. |
| 5 | Cierre | Pruebas, evidencias, documentación y presentación. |

Responsabilidades: producto prioriza necesidades; desarrollo implementa frontend/API/BD; QA ejecuta pruebas y registra evidencias; documentación consolida decisiones y resultados. Las ceremonias son planificación, seguimiento diario, revisión y retrospectiva.

Una historia está terminada cuando está implementada, validada en cliente y servidor, protegida por rol, cubierta por estados de carga/error, probada manualmente, documentada y sin credenciales expuestas.
