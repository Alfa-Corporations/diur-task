# DIUR TASK

DIUR TASK es una aplicación privada de organización personal para ayudar a organizar responsabilidades, reuniones y vida personal. No es un sistema de administración de miembros ni sustituye herramientas oficiales de la Iglesia.

**Eslogan:** Organiza tu servicio. Protege tu tiempo.

## Arquitectura

El repositorio contiene dos aplicaciones desplegables por separado:

- [`front/`](./front/): React, TypeScript y Vite. Se publica manualmente en Firebase Hosting. La URL de la API se configura con `VITE_API_URL`.
- [`backend/`](./backend/): API REST Express + TypeScript + `pg`. Se ejecuta en Ubuntu con el gestor de procesos que elijas (por ejemplo PM2) y se conecta a PostgreSQL.
- [`docker-compose.yml`](./docker-compose.yml): alternativa opcional para desarrollo local; Docker no es requisito para compilar ni para ejecutar el backend en Ubuntu.
- Swagger UI está disponible en `/api/docs` y el documento OpenAPI en `/api/openapi.json`.

El frontend nunca recibe credenciales de base de datos ni tokens permanentes. La API autentica con cookies HttpOnly y restringe las consultas privadas al usuario extraído de la sesión. Configure dominios propios relacionados (por ejemplo, `app.ejemplo.com` y `api.ejemplo.com`) para que las cookies de sesión funcionen de forma fiable entre Firebase y la API.

Consulte [`ROADMAP.md`](./ROADMAP.md) para el diseño, los módulos, las convenciones y las etapas siguientes.

## Requisitos

- Node.js 20.19+ (Node 22+ recomendado) y npm.
- Una base de datos PostgreSQL accesible al backend para ejecutar la API, migraciones y pruebas de integración.

## Base de datos y desarrollo

El backend consulta PostgreSQL directamente con `pg`. Las migraciones SQL versionadas están en [`backend/migrations/`](./backend/migrations/). No hace falta tener una base local si todavía no vas a probar las rutas que acceden a datos.

Cuando tengas disponible una base de datos:

1. Copia `backend/.env.example` a `backend/.env` y configura `DB_NAME`, `DB_HOST`, `DB_PASSWORD`, `DB_PORT`, `DB_USER`, `PORT`, `HOST` y un `SECRET_KEY` aleatorio y robusto.
2. Desde `backend/`, ejecuta `npm ci`, `npm run db:migrate:dev` y `npm run dev`. Para despliegues con migraciones ya construidas, usa `npm run db:migrate:deploy`.
3. Desde `front/`, ejecuta `npm ci` y `npm run dev`. En desarrollo, Vite envía automáticamente las solicitudes `/api/v1` al backend local en el puerto `8003`; no configures una URL `localhost` en el navegador.

El servidor de PostgreSQL puede ser local, remoto o administrado por un proveedor. Docker Compose es solo una alternativa si quieres levantar servicios localmente; no se ha creado una base de datos ni es necesario instalar Docker para seguir.

El frontend de Vite estará en `http://localhost:5173`; la API en `http://localhost:8003`. El proxy de desarrollo permite usar la misma API desde un navegador que accede al frontend mediante un túnel. `HOST` configura el origen adicional permitido por CORS; también se admite el origen local de Vite.

El archivo `front/.env` usa `/api/v1` en desarrollo y el proxy de Vite lo envía a `http://localhost:8003`. La compilación de producción usa `front/.env.production`, que define `https://diurtask.alfauzcat.com/api/v1`; Vite selecciona automáticamente el archivo según el modo de compilación.

## Ejecución en tus servidores

El proyecto no inicia servicios, crea recursos en Firebase ni configura PM2. Para preparar el backend para tu proceso de despliegue, en Ubuntu instala dependencias, configura sus variables de entorno, compila con `npm run build` y aplica las migraciones con `npm run db:migrate:deploy`. El punto de entrada compilado es `backend/dist/server.js`, que puedes iniciar con PM2 según la configuración que tú elijas.

El frontend produce sus archivos estáticos con `npm run build` en `front/` (salida en `front/dist`). La publicación en Firebase y sus ajustes quedan a tu cargo. La API necesita la URL pública final del frontend en `CORS_ORIGINS`; usa cookies seguras y HTTPS en producción. La documentación interactiva de la API está en `https://diurtask.alfauzcat.com/api/docs`.

La recuperación de contraseña envía un enlace por SMTP. Configura `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM` y, si el servidor requiere autenticación, `SMTP_USER` y `SMTP_PASSWORD`; si no se configuran, la API responde explícitamente que la función no está habilitada.

## Interfaz principal

La aplicación tiene navegación lateral expandible (en móvil, menú desplegable), búsqueda de secciones, temas claro/oscuro/automático, estado de conexión y sincronización, centro de notificaciones y menú de cuenta.

## Manual de uso

### Acceso a la aplicación

1. Abre la dirección web que te proporcionó quien administra la aplicación.
2. Si aún no tienes cuenta, selecciona **Regístrate** y crea una con tu correo y una contraseña de al menos 12 caracteres.
3. En los siguientes ingresos, usa **Iniciar sesión**. Si olvidaste tu contraseña, selecciona **¿Olvidaste tu contraseña?**; la recuperación requiere que el servidor tenga el correo saliente configurado.
4. Para salir, abre el menú de tu perfil en la parte superior y selecciona **Cerrar sesión**.

Las secciones privadas requieren iniciar sesión. Tus registros pertenecen a tu cuenta.

### Navegación y controles generales

- Usa el menú lateral para abrir una sección. En escritorio puedes contraerlo con la flecha.
- Escribe en **Buscar en DIUR TASK** para encontrar y abrir una sección por su nombre.
- Cambia entre tema claro, oscuro o automático desde los controles de la parte superior.
- El indicador superior muestra el estado de conexión y sincronización. En el teléfono, abre el menú con el botón de navegación.
- En las pantallas de listas, usa el campo de búsqueda local para filtrar los registros. **Agregar/Nuevo** crea un registro; **Editar** abre sus datos y el botón de papelera solicita confirmación antes de eliminarlo. Pulsa **Guardar** para confirmar cambios o **Cancelar** para salir sin guardarlos.

### Inicio y organización del día

- **Inicio** muestra tareas pendientes, vencidas, reuniones de hoy, acuerdos activos y eventos próximos. Selecciona una tarjeta o **Ver todas** para ir a la sección correspondiente. El botón de marca en una tarea la completa.
- **Mi día**, **Pendientes** y **Tareas** abren la gestión de tareas. Desde **Tareas** puedes cambiar entre lista y tablero y filtrar tareas pendientes, vencidas o completadas. Al crear una tarea puedes indicar título, descripción, fecha, prioridad y categoría; también puedes vincularla a una reunión o acuerdo.
- **Calendario** permite cambiar entre vistas de mes, semana y día, avanzar o retroceder en el calendario y filtrar por categoría. Usa **Nuevo evento** para agregar un evento, su fecha y, si corresponde, descripción, repetición o recordatorio. Selecciona un evento existente para editarlo o eliminarlo.

### Servicio y reuniones

- **Reuniones** permite crear, buscar, editar y eliminar reuniones, con fecha, duración, estado, ubicación, descripción y participantes.
- **Asistencia** es un contador temporal para llevar la cuenta durante una reunión: **Sumar 1** incrementa el total, **Disminuir 1** lo reduce (sin bajar de cero) y **Reiniciar contador** vuelve a cero. El conteo no se guarda; al salir o actualizar la página empieza nuevamente en cero.
- **Acuerdos** permite registrar compromisos, responsable, fecha límite, observaciones y reunión relacionada. Al editar, puedes marcar un acuerdo como completado.
- **Actividades** sirve para registrar actividades de servicio, tipo, fecha, ubicación, responsable, materiales y estado.
- **Actas** actualmente abre la misma vista de reuniones; no ofrece una pantalla independiente de actas.
- **Comunicaciones** tiene dos pestañas: **Borradores** para crear y organizar mensajes personales y **Plantillas** para crear plantillas reutilizables. Pulsa **Usar** en una plantilla para iniciar un borrador con su contenido. Los mensajes se guardan como borradores o estados personales: la aplicación no los envía.

### Vida personal y herramientas

- **Familia** y **Trabajo** permiten organizar eventos en el calendario filtrados por esa categoría.
- **Metas** permite crear, buscar, editar y eliminar objetivos personales, con categoría, valor objetivo y fecha. El registro de avances aún no tiene una acción disponible en la interfaz.
- **Hábitos** permite crear, buscar, editar y eliminar hábitos, con descripción, frecuencia y objetivo diario. El registro de cumplimientos aún no tiene una acción disponible en la interfaz.
- **Diario** permite guardar entradas personales y etiquetas; **Escrituras** permite registrar referencias, notas y reflexiones; **Biblioteca** permite organizar recursos, enlaces y favoritos. Usa la búsqueda de cada sección para encontrar registros.
- **Informes** resume el progreso de tareas, acuerdos, reuniones, actividades, metas y hábitos. Puedes imprimir el informe o descargar datos en CSV o JSON; en **Tipos de información**, separa con comas los tipos que quieras exportar (`tasks`, `meetings`, `agreements`, `activities`, `goals`, `habits`).
- **Asistente** permite preparar una solicitud de IA y requiere marcar la casilla de autorización antes de revisarla. No compartas información sensible. La conexión con un proveedor no está implementada por defecto, por lo que la solicitud puede indicar que el servicio no está configurado o disponible.

### Cuenta, preferencias y sincronización

- En **Perfil**, actualiza tu nombre, cambia la contraseña y revisa las sesiones activas. Puedes cerrar otras sesiones desde esa lista.
- **Configuración** permite activar o desactivar preferencias de notificación y solicitar una sincronización manual cuando hay conexión.
- **Sincronización** conserva actualmente una pantalla informativa; para ver el estado y usar la sincronización manual, abre **Configuración**.
- Algunas operaciones compatibles pueden guardarse localmente si se pierde la conexión y quedar pendientes. Cuando vuelva la conexión, revisa el indicador y usa **Sincronizar ahora** si hace falta. La sincronización no aplica todavía todas las modificaciones offline a los registros remotos; no la uses como sustituto de una copia de seguridad.
- En **Perfil**, la opción **Limpiar datos locales de esta cuenta** elimina los datos locales de este dispositivo. Si hay cambios pendientes, primero sincronízalos o confirma que aceptas perderlos.

## Comprobaciones

- `cd backend; npm run build`
- `cd backend; npm run format:check`
- `cd backend; npm run test:typecheck`
- `cd backend; npm test` (las pruebas de integración requieren PostgreSQL accesible, migraciones aplicadas y variables de `backend/.env` configuradas).
- `cd front; npm run build`
- `cd front; npm run format:check`

## Fase 4

La aplicación incluye comunicaciones personales, plantillas, borradores, preferencias de notificación, informes, exportación CSV/JSON e impresión. Los mensajes no se envían automáticamente.

El asistente IA permanece deshabilitado hasta configurar `AI_PROVIDER` y `AI_API_KEY`. El proveedor externo solo debe recibir contenido revisado y confirmado por el usuario.

### Copias de seguridad

Realice respaldos fuera del servidor:

```bash
pg_dump --format=custom --no-owner "postgresql://USUARIO:PASSWORD@HOST:5432/diur_task" > diur_task_$(date +%Y%m%d).dump
```

Restauración en una base vacía:

```bash
pg_restore --clean --if-exists --no-owner --dbname="postgresql://USUARIO:PASSWORD@HOST:5432/diur_task" diur_task_20261124.dump
```

Pruebe restauraciones periódicamente y restrinja permisos de archivo. No guarde secretos reales en el repositorio.

### Preparación de producción

1. Configure `backend/.env` con PostgreSQL real, secretos únicos, HTTPS, CORS exacto y `NODE_ENV=production`.
2. Aplique `cd backend && npm ci && npm run build && npm run db:migrate:deploy`.
3. Inicie `cd backend && pm2 start dist/server.js --name diur-task-api`.
4. Termine TLS en el proxy inverso y configure `TRUST_PROXY_HOPS`.
5. Compile `cd front && npm ci && npm run build` y publique `front/dist` en Firebase Hosting.

Docker Compose es opcional y no ha sido iniciado ni desplegado por el asistente.

## Estado final

Estado implementado:

- Backend Express/pg con autenticación, sesiones, mensajes, preferencias, informes y sincronización registrada.
- Frontend React/Vite con navegación, PWA, Dexie, comunicaciones, informes, exportación y asistente IA preparado.
- Exportación CSV/JSON y impresión/PDF mediante el navegador.
- Docker Compose preparado pero no ejecutado porque Docker no está instalado en el entorno actual.
- PostgreSQL no fue creado ni desplegado; las migraciones no fueron aplicadas contra una base real.
- El proveedor IA no está configurado y no se efectuaron llamadas externas.
- La sincronización offline registra operaciones y conflictos; la aplicación completa de cambios locales en entidades reales requiere PostgreSQL y una pasada final de integración.


# diur-task

## Guía de desarrollo y documentación del código

La aplicación usa documentación en el código para describir componentes, servicios,
controladores y operaciones que no resultan evidentes a partir de sus nombres.

- Los componentes React documentan su propósito, estado visual y efectos de uso.
- Los servicios de API describen qué ruta consume, qué datos recibe y qué devuelve.
- Los controladores y servicios del backend explican autorización, persistencia y
  consecuencias sobre sesiones o registros.
- Las funciones auxiliares indican entradas, restricciones y resultado esperado.

### Archivo documentado como ejemplo completo

[`front/src/pages/AsistentCount.tsx`](./front/src/pages/AsistentCount.tsx) contiene
la documentación detallada del contador temporal de asistencia:

- `AsistentCount`: monta la pantalla y mantiene el contador en memoria.
- `increaseCount`: suma una unidad al número actual.
- `decreaseCount`: resta una unidad sin permitir valores inferiores a cero.
- `resetCount`: restablece el contador a cero.

Este contador no guarda datos en PostgreSQL, Dexie ni caché del navegador. Su estado
se pierde al salir de la página o recargarla.
