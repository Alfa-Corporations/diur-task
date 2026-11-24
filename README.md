# DIUR TASK

DIUR TASK es una aplicación privada de organización personal para ayudar a organizar responsabilidades, reuniones y vida personal. No es un sistema de administración de miembros ni sustituye herramientas oficiales de la Iglesia.

**Eslogan:** Organiza tu servicio. Protege tu tiempo.

## Arquitectura

El repositorio contiene dos aplicaciones desplegables por separado:

- [`front/`](./front/): React, TypeScript y Vite. Se publica manualmente en Firebase Hosting. La URL de la API se configura con `VITE_API_URL`.
- [`backend/`](./backend/): API REST Express + TypeScript + Prisma. Se ejecuta en Ubuntu con el gestor de procesos que elijas (por ejemplo PM2) y se conecta a PostgreSQL.
- [`docker-compose.yml`](./docker-compose.yml): alternativa opcional para desarrollo local; Docker no es requisito para compilar ni para ejecutar el backend en Ubuntu.

El frontend nunca recibe credenciales de base de datos ni tokens permanentes. La API autentica con cookies HttpOnly y restringe las consultas privadas al usuario extraído de la sesión. Configure dominios propios relacionados (por ejemplo, `app.ejemplo.com` y `api.ejemplo.com`) para que las cookies de sesión funcionen de forma fiable entre Firebase y la API.

Consulte [`ROADMAP.md`](./ROADMAP.md) para el diseño, los módulos, las convenciones y las etapas siguientes.

## Requisitos

- Node.js 20.19+ (Node 22+ recomendado) y npm.
- Una base de datos PostgreSQL accesible al backend para ejecutar la API, migraciones y pruebas de integración.

## Base de datos y desarrollo

Prisma es el ORM del backend: genera el cliente tipado para consultar PostgreSQL y administra las migraciones versionadas de [`backend/prisma/`](./backend/prisma/). Prisma no crea ni ejecuta por sí solo un servidor PostgreSQL. No hace falta tener una base local si todavía no vas a probar las rutas que acceden a datos.

Cuando tengas disponible una base de datos:

1. Copia `backend/.env.example` a `backend/.env`, configura `DATABASE_URL` con la conexión real y establece secretos aleatorios en `JWT_ACCESS_SECRET` y `JWT_REFRESH_SECRET` (mínimo 32 caracteres cada uno).
2. Desde `backend/`, ejecuta `npm ci`, `npm run db:migrate:deploy` y `npm run dev`.
3. Copia `front/.env.example` a `front/.env.local`, establece `VITE_API_URL=http://localhost:3000/api/v1` y desde `front/` ejecuta `npm ci` y `npm run dev`.

El servidor de PostgreSQL puede ser local, remoto o administrado por un proveedor. Docker Compose es solo una alternativa si quieres levantar servicios localmente; no se ha creado una base de datos ni es necesario instalar Docker para seguir.

El frontend de Vite estará en `http://localhost:5173`; la API en `http://localhost:3000`. `CORS_ORIGINS` debe incluir el origen exacto del frontend.

## Ejecución en tus servidores

El proyecto no inicia servicios, crea recursos en Firebase ni configura PM2. Para preparar el backend para tu proceso de despliegue, en Ubuntu instala dependencias, configura sus variables de entorno, compila con `npm run build` y aplica las migraciones con `npm run db:migrate:deploy`. El punto de entrada compilado es `backend/dist/server.js`, que puedes iniciar con PM2 según la configuración que tú elijas.

El frontend produce sus archivos estáticos con `npm run build` en `front/` (salida en `front/dist`). La publicación en Firebase y sus ajustes quedan a tu cargo. La API necesita la URL pública final del frontend en `CORS_ORIGINS`; usa cookies seguras y HTTPS en producción.

La recuperación de contraseña envía un enlace por SMTP. Configura `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM` y, si el servidor requiere autenticación, `SMTP_USER` y `SMTP_PASSWORD`; si no se configuran, la API responde explícitamente que la función no está habilitada.

## Interfaz principal

El frontend incluye el shell profesional de DIUR TASK: navegación lateral expandible, navegación móvil mediante drawer, búsqueda, temas claro/oscuro/automático, centro de notificaciones, menú de perfil y dashboard conectado a datos privados. Las secciones avanzadas conservan una ruta funcional y un estado preparado hasta que sean implementadas en una fase autorizada.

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

- Backend Express/Prisma con autenticación, sesiones, mensajes, preferencias, informes y sincronización registrada.
- Frontend React/Vite con navegación, PWA, Dexie, comunicaciones, informes, exportación y asistente IA preparado.
- Exportación CSV/JSON y impresión/PDF mediante el navegador.
- Docker Compose preparado pero no ejecutado porque Docker no está instalado en el entorno actual.
- PostgreSQL no fue creado ni desplegado; las migraciones no fueron aplicadas contra una base real.
- El proveedor IA no está configurado y no se efectuaron llamadas externas.
- La sincronización offline registra operaciones y conflictos; la aplicación completa de cambios locales en entidades reales requiere PostgreSQL y una pasada final de integración.


# diur-task
