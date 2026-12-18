# Pruebas y evidencias

Este documento es la matriz de aceptación de la entrega. Las pruebas manuales deben ejecutarse con la base MySQL levantada y acompañarse de una captura donde se vea el resultado. No se incluyen contraseñas en el repositorio.

## Verificaciones automáticas

Desde la raíz del proyecto:

```powershell
npm test
npm run build
```

`npm test` comprueba el motor de validación y `npm run build` comprueba que el frontend compila para producción. Para una verificación de base de datos, ejecutar una consulta de lectura desde MySQL Workbench y conservar la captura, sin publicar credenciales.

## Matriz manual

| ID | Caso | Pasos resumidos | Resultado esperado | Evidencia |
|---|---|---|---|---|
| TC-01 | Login de operador | Ingresar correo y contraseña válidos. | Acceso al dashboard y menú de operador. | Pendiente de captura |
| TC-02 | Login inválido | Usar contraseña incorrecta. | Mensaje de error; no se crea sesión. | Pendiente de captura |
| TC-03 | Cierre de sesión | Pulsar “Cerrar sesión”. | Cookie eliminada y redirección al login. | Pendiente de captura |
| TC-04 | Ruta por rol | Intentar abrir una ruta de operador como estudiante. | Respuesta 403 o redirección; no se muestran datos. | Pendiente de captura |
| TC-05 | Crear estudiante | Completar formulario con datos válidos. | Registro creado y visible en el listado. | Pendiente de captura |
| TC-06 | Duplicado | Repetir correo o documento de estudiante. | Validación clara y ningún duplicado. | Pendiente de captura |
| TC-07 | CRUD docente | Crear, editar y consultar un docente. | Datos persistidos y carga académica visible. | Pendiente de captura |
| TC-08 | Cupo de curso | Matricular hasta el límite e intentar una matrícula adicional. | La última operación es rechazada con mensaje de cupo lleno. | Pendiente de captura |
| TC-09 | Matrícula duplicada | Matricular dos veces al mismo estudiante en el curso. | La segunda operación es rechazada. | Pendiente de captura |
| TC-10 | Asistencia por lote | Seleccionar curso y fecha, marcar estados y guardar. | Se guardan estudiantes matriculados; repetir fecha no duplica. | Pendiente de captura |
| TC-11 | Notas | Registrar una nota válida y otra fuera de rango. | La válida se guarda; la inválida se rechaza. | Pendiente de captura |
| TC-12 | Horario | Crear bloques en conflicto y luego un horario válido. | El conflicto se informa; el válido se guarda. | Pendiente de captura |
| TC-13 | Noticias y eventos | Crear/editar una publicación y consultar el sitio público. | La publicación aparece con contenido y fecha correctos. | Pendiente de captura |
| TC-14 | Boletín | Abrir un boletín y descargar PDF. | PDF legible con estudiante, curso y periodo. | Pendiente de captura |
| TC-15 | Reporte CSV | Aplicar filtro y exportar. | CSV descargado con las columnas y filas filtradas. | Pendiente de captura |
| TC-16 | Registros | Abrir registros y cambiar página. | Se muestran 10 filas por página y la navegación funciona. | Pendiente de captura |
| TC-17 | Contacto | Completar campos con placeholders y enviar. | Validación de campos y confirmación de envío. | Pendiente de captura |
| TC-18 | Responsive | Probar ancho móvil y escritorio. | Sin desbordamiento crítico; navegación usable. | Pendiente de captura |

## Evidencia mínima para la exposición

1. Login válido y dashboard.
2. Listado y creación/edición de un estudiante.
3. Asistencia o calificación guardada.
4. Horario o evento publicado.
5. Boletín PDF o CSV descargado.
6. Registro de auditoría y paginación de 10 filas.

Guardar las imágenes en `docs/evidencias/` con nombres `TC-01-login.png`, etc. No incluir contraseñas, tokens, cadenas de conexión ni datos personales reales.

## Criterio de aceptación

Una prueba se considera aprobada cuando el resultado observado coincide con el esperado, no aparecen errores 4xx/5xx inesperados y existe una captura o video breve que permita repetir la verificación.
