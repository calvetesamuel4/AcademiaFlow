# Arquitectura y base de datos

## Arquitectura implementada

AcademiaFlow conserva una arquitectura por capas y la conexión existente con MySQL Workbench:

```mermaid
flowchart LR
  U[Operador / Profesor / Estudiante] --> W[Frontend React + Vite]
  W -->|HTTP + cookie JWT| A[API Express]
  A --> M[Middleware de autenticación, roles y validación]
  M --> S[Servicios y controladores]
  S --> D[(MySQL: ied_sanjose)]
  A --> F[Archivos de boletines]
```

El frontend no accede directamente a la base de datos. La API usa `mysql2`, consultas parametrizadas, sesiones JWT en cookies `httpOnly`, bcrypt, CORS y Helmet. La validación se realiza en el formulario, en la API y mediante restricciones de MySQL. Esto conserva el funcionamiento del proyecto base y evita introducir una segunda plataforma de datos.

## Flujo de autorización

1. El usuario inicia sesión en `/api/auth/login`.
2. La API compara el hash y emite una cookie JWT.
3. `authMiddleware` identifica al usuario y `roleMiddleware` limita cada operación.
4. Los controladores ejecutan SQL parametrizado y registran acciones en `logs`.
5. El cierre de sesión invalida la cookie.

Roles: `operador`, `profesor` y `estudiante`. El operador administra; el profesor gestiona sus cursos; el estudiante consulta su información académica.

## Modelo entidad-relación (MySQL)

```mermaid
erDiagram
  USERS ||--o| OPERATORS : tiene
  USERS ||--o| TEACHERS : tiene
  USERS ||--o| STUDENTS : tiene
  USERS ||--o{ LOGS : genera
  TEACHERS ||--o{ COURSES : dirige
  COURSES ||--o{ STUDENTS : matricula
  COURSES ||--o{ SCHEDULES : programa
  COURSES ||--o{ COURSE_SUBJECT_ASSIGNMENTS : incluye
  SUBJECTS ||--o{ COURSE_SUBJECT_ASSIGNMENTS : pertenece
  TEACHERS ||--o{ TEACHER_SUBJECTS : dicta
  SUBJECTS ||--o{ TEACHER_SUBJECTS : asigna
  STUDENTS ||--o{ ATTENDANCE : registra
  COURSES ||--o{ ATTENDANCE : corresponde
  STUDENTS ||--o{ GRADES : obtiene
  SUBJECTS ||--o{ GRADES : evalua
  STUDENTS ||--o{ OBSERVATIONS : recibe
  STUDENTS ||--o{ REPORT_CARDS : genera
  USERS ||--o{ CONTACT_MESSAGES : envia
```

## Diccionario resumido

| Grupo | Tablas | Propósito |
|---|---|---|
| Identidad | `users`, `operators`, `teachers`, `students` | Cuentas, roles y perfiles. |
| Académico | `courses`, `subjects`, `course_subject_assignments`, `teacher_subjects` | Cursos, asignaturas y asignaciones. |
| Seguimiento | `attendance`, `grades`, `observations`, `report_cards`, `report_card_files` | Asistencia, notas, observaciones y boletines. |
| Horarios | `schedules`, `breaks`, `break_courses`, `schedule_conflicts`, `schedule_exceptions`, `grade_subject_hours` | Bloques, descansos y conflictos. |
| Reglas | `course_rules`, `grade_rules`, `subject_rules`, `school_rules`, `validation_rules`, `rule_exceptions` | Reglas institucionales. |
| Comunicación | `news`, `notices`, `events`, `contact_messages` | Publicaciones, avisos, eventos y contacto. |
| Configuración | `settings`, `app_locks` | Parámetros y bloqueos. |
| Auditoría | `logs` | Trazabilidad de operaciones. |

El esquema MySQL existente y el dump de Workbench son la fuente de verdad. Las tablas heredadas que no se exponen en la interfaz no se eliminan para preservar información.

## Reglas técnicas y de negocio

- Consultas SQL parametrizadas; nunca se concatena entrada del usuario.
- Correo y documento únicos cuando la tabla los define así.
- No se repite una matrícula del mismo estudiante en el mismo curso.
- Se validan cupos y conflictos antes de guardar.
- Una asistencia solo puede existir una vez por estudiante, curso y fecha.
- Las notas respetan el rango del periodo.
- Toda operación protegida exige JWT válido y rol autorizado.

## Despliegue

1. Crear `ied_sanjose` desde el dump de MySQL Workbench.
2. Configurar `backend/.env` con host, puerto, usuario, contraseña y nombre de base.
3. Ejecutar `npm install` y `npm run dev:api` para la API.
4. Ejecutar `npm run dev:web` para el frontend.
5. En producción usar HTTPS, cookies seguras, secretos fuera del repositorio y copias de seguridad.
