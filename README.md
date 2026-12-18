## AcademiaFlow

Plataforma web para centralizar la gestión académica y la comunicación institucional del Instituto Educativo Nuevo Horizonte.

AcademiaFlow reemplaza hojas de cálculo y procesos dispersos por un sistema seguro, organizado y trazable para administradores, docentes y estudiantes.

## Funcionalidades

- Autenticación segura y acceso según rol: administrador, docente y estudiante.
- Gestión de estudiantes, docentes, operadores, cursos y asignaturas.
- Matrículas con validación de duplicados y cupos disponibles.
- Registro de asistencia, calificaciones y observaciones académicas.
- Consulta y generación de boletines en formato PDF.
- Creación de horarios con reglas y detección de conflictos.
- Publicación de noticias, avisos y eventos institucionales.
- Panel operativo con indicadores, reportes y auditoría.
- Portal público con información institucional, docentes, horarios y contacto.

## Tecnologías

- **Frontend:** React 18, Vite, React Router y Lucide React.
- **Backend:** Node.js, Express y API REST.
- **Base de datos:** MySQL 8.
- **Seguridad:** JWT en cookies `httpOnly`, bcrypt, CORS, Helmet y validación con Zod.

## Estructura

```text
frontend/   Aplicación React
backend/    API Express, servicios y conexión MySQL
docs/       Planificación, pruebas y documentación
```

## Requisitos

- Node.js 20 o superior
- MySQL 8
- npm

## Instalación

1. Crea una base de datos MySQL e importa el script SQL disponible en el proyecto.
2. Configura las variables de entorno del backend a partir de `.env.example`.
3. Instala las dependencias:

```bash
npm run install:all
```

Variables principales:

```env
DB_HOST=localhost
DB_PORT=3306
DB_NAME=academiaflow
DB_USER=root
DB_PASSWORD=tu_password
JWT_SECRET=una_clave_segura
CORS_ORIGIN=http://localhost:5173
```

## Ejecución

En terminales separadas:

```bash
npm run dev:api
npm run dev:web
```

La aplicación web estará disponible en `http://localhost:5173` y la API en el puerto configurado para el backend.

## Pruebas y compilación

```bash
npm test
npm run build
```

## Seguridad

El sistema aplica autorización por roles, sesiones mediante cookies `httpOnly`, contraseñas cifradas, consultas parametrizadas, validación de datos y auditoría de operaciones importantes.

## Documentación

La planificación, las pruebas, las evidencias y el guion de presentación se encuentran en la carpeta `docs/`.
