# Arquitectura y roadmap técnico

## Principios

- Aplicaciones y despliegues independientes: React/Vite en Firebase Hosting y Express en Ubuntu.
- API REST versionada (`/api/v1`); PostgreSQL es la fuente persistente de datos.
- El navegador usa cookies HttpOnly; los secretos y tokens no se guardan en `localStorage`.
- Toda entidad privada tiene `userId`; el servidor deriva el propietario de la sesión autenticada y aplica ese filtro en cada acceso.
- Datos personales mínimos. No se crean directorios de miembros, registros oficiales ni historiales pastorales.

## Estructura inicial

```text
front/
  src/app/                 enrutamiento y proveedores
  src/features/auth/       formularios y cliente de autenticación
  src/lib/                 cliente HTTP
  src/pages/               páginas
backend/
  src/config/              entorno validado
  src/models/              modelos Sequelize y relaciones
  src/middleware/          autenticación, errores y origen
  src/modules/auth/        registro, login, refresh y logout
  src/modules/tasks/       ejemplo de recurso privado
  src/shared/              errores y utilidades de persistencia
  tests/                   integración de API y aislamiento
```

## Módulos y datos implementados en Fase 2

- **User**: identidad privada, correo, nombre y hash Argon2id.
- **Session**: sesiones revocables con hash del secreto de refresh; el refresh rota en cada uso.
- **PasswordResetToken**: token de un solo uso, caduca en una hora y se entrega por SMTP configurado.
- **UserPreferences, Task, Meeting, Agreement, CalendarEvent, PersonalGoal y Notification**: cada entidad privada incluye `userId` y relación con `User`.
- **Perfil y seguridad**: cambio de nombre y contraseña, consulta/revocación de sesiones y preferencias privadas.

La eliminación de un usuario elimina en cascada las sesiones, preferencias y datos privados.

## Convenciones

- TypeScript estricto; nombres de archivos en kebab-case y variables/funciones en camelCase.
- Prettier define el formato común; ESLint revisa frontend y backend.
- Zod valida entorno, cuerpo y parámetros de entrada.
- `AppError` centraliza errores conocidos; el middleware registra errores inesperados y responde sin filtrar detalles internos.
- Las rutas privadas requieren middleware de autenticación; las consultas y mutaciones filtran por `{ id, userId }` o `{ userId }`.
- Cookies HttpOnly, Secure en producción, SameSite configurable y CORS con lista explícita de orígenes. Rechazar solicitudes de escritura con origen no permitido.
- No guardar información sensible en logs.

## Roadmap

1. **Fase 1 — Fundamentos:** estructura y arquitectura aprobada.
2. **Fase 2 — Fundamentos Full Stack (implementada):** API, autenticación, sesiones, modelos privados, UI de acceso/perfil, configuración PWA y migración inicial ampliada. Las pruebas que conectan PostgreSQL quedan pendientes de ejecutarse cuando exista una base configurada.
3. **Fase 3 — Diseño UX/UI y navegación (implementada):** shell responsive, navegación completa, temas, búsqueda, notificaciones, perfil y dashboard conectado al resumen privado. Los módulos funcionales especializados permanecen preparados para fases posteriores.
4. **Fase 4 — Espacio personal:** metas, hábitos, estudio, diario y biblioteca; cada módulo tendrá propiedad y controles de privacidad explícitos.
5. **Fase 5 — PWA y operación:** modo offline selectivo con Dexie, sincronización/conflictos, observabilidad, copias de seguridad y endurecimiento de despliegue.
6. **Etapa transversal antes de producción:** pruebas de seguridad/CSRF, revisión de retención, política de privacidad y configuración de correo SMTP.

No iniciar la Fase 3 hasta recibir autorización explícita.

## Ampliación: llamamientos, actividades y agenda personal

La aplicación conserva el catálogo y el registro de llamamientos existentes y añade:

- Datos editoriales y de fuentes en `callings`; responsabilidades, actividades, recursos y cambios auditados en `calling_responsibilities`, `calling_activities`, `calling_resources` y `calling_content_history`.
- `member_callings` para distinguir `PERSONAL_SELECTION` de `FORMAL_ASSIGNMENT`. Las asignaciones existentes de miembros aprobados se migran de forma idempotente desde `users.calling`.
- Relaciones opcionales desde tareas, eventos, actividades y reuniones a un llamamiento/actividad; los vínculos se validan contra la selección o asignación del propietario.
- Pantallas responsive **Llamamientos** y administración de contenido/permisos, con catálogo, ficha personal, historial y sugerencias explicables.
- Permisos explícitos de líder por unidad para administrar contenido, asignar llamamientos y consultar miembros; las rutas validan el ámbito en el servidor.
- Tareas recurrentes, recordatorios procesados por un scheduler y notificaciones privadas dentro de la aplicación.
- Rutas del módulo documentadas en Swagger y migraciones aditivas e idempotentes para preservar datos.

El contenido verificado incluye responsabilidades específicas para seis puestos de barrio y referencias generales para el resto del catálogo. La cobertura de responsabilidades por puesto aún requiere revisión editorial basada en fuentes oficiales. No se asignan frecuencias oficiales automáticamente. El scheduler entrega notificaciones dentro de la aplicación; queda pendiente integrar un proveedor push. La integración con PostgreSQL debe validarse en una base aislada de pruebas antes del despliegue.

