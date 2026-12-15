const swaggerJSDoc = require("swagger-jsdoc");
const swaggerUi = require("swagger-ui-express");

/** Construye la especificacion OpenAPI que documenta toda la API publica. */
const swaggerSpec = swaggerJSDoc({
  definition: {
    openapi: "3.0.3",
    info: {
      title: "DIUR Task API",
      version: "1.0.0",
      description:
        "API REST y comunicacion en tiempo real de DIUR Task. Las sesiones autenticadas utilizan cookies HTTP-only y tambien se admite un bearer token.",
    },
    servers: [
      {
        url: "/api/v1",
        description: "API base",
      },
    ],
    tags: [
      { name: "Auth", description: "Registro, inicio de sesion y recuperacion de cuenta" },
      { name: "Users", description: "Administracion de usuarios" },
      { name: "Tasks", description: "Gestion de tareas" },
      { name: "Meetings", description: "Gestion de reuniones" },
      { name: "Agreements", description: "Gestion de acuerdos" },
      { name: "Activities", description: "Gestion de actividades" },
      { name: "Calendar", description: "Eventos del calendario" },
      { name: "Communications", description: "Plantillas y mensajes" },
      { name: "Personal", description: "Metas, habitos y contenido personal" },
      { name: "Dashboard", description: "Resumen principal" },
      { name: "Profile", description: "Perfil y sesiones" },
      { name: "Notifications", description: "Preferencias de notificaciones" },
      { name: "Reports", description: "Informes y exportaciones" },
      { name: "AI", description: "Asistente externo con revision humana" },
      { name: "Sync", description: "Sincronizacion fuera de linea" },
      { name: "Attendance", description: "Conteo de asistencia" },
      { name: "Organization", description: "Unidades organizativas disponibles" },
      { name: "PlatformAdmin", description: "Administracion de miembros y unidades" },
      { name: "Callings", description: "Catálogo de llamamientos eclesiásticos" },
      { name: "LeaderCallingAdmin", description: "Administración de llamamientos limitada por unidad organizativa" },
      { name: "CallingModule", description: "Catálogo ampliado, llamamientos personales, actividades y asignaciones administrativas" },
    ],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
        cookieAuth: { type: "apiKey", in: "cookie", name: "diur_access" },
      },
      schemas: {
        Error: {
          type: "object",
          properties: {
            status: { type: "integer" },
            message: { type: "string" },
            error: { type: "object", nullable: true },
          },
        },
        User: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            email: { type: "string", format: "email" },
            displayName: { type: "string", nullable: true },
            calling: { type: "string", nullable: true },
            unitId: { type: "string", format: "uuid", nullable: true },
            isPlatformAdmin: { type: "boolean" },
            membershipStatus: { type: "string", enum: ["PENDING", "APPROVED", "REJECTED"] },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        OrganizationUnit: {
          type: "object",
          required: ["name", "type"],
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string", maxLength: 160 },
            type: { type: "string", enum: ["STAKE", "DISTRICT", "WARD", "BRANCH"] },
            parentId: { type: "string", format: "uuid", nullable: true },
            isActive: { type: "boolean" },
          },
        },
        Calling: {
          type: "object",
          required: ["name", "level"],
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string", maxLength: 120 },
            level: { type: "string", enum: ["GENERAL", "AREA", "STAKE", "DISTRICT", "WARD", "BRANCH", "MISSION", "TEMPLE"] },
            isActive: { type: "boolean" },
          },
        },
        CallingResponsibility: {
          type: "object",
          required: ["title"],
          properties: {
            id: { type: "string", format: "uuid" },
            callingId: { type: "string", format: "uuid" },
            organizationUnitId: { type: "string", format: "uuid", nullable: true },
            title: { type: "string", maxLength: 160, example: "Responsabilidad documentada" },
            description: { type: "string", nullable: true },
            contentStatus: { type: "string", enum: ["VERIFIED_OFFICIAL", "PRACTICAL_GUIDE", "ORGANIZATIONAL_SUGGESTION", "PENDING_REVIEW"] },
            sourceName: { type: "string", nullable: true },
            sourceUrl: { type: "string", format: "uri", nullable: true },
            sourceSection: { type: "string", nullable: true },
            verifiedAt: { type: "string", format: "date-time", nullable: true },
            isActive: { type: "boolean" },
          },
        },
        CallingActivity: {
          type: "object",
          required: ["title"],
          properties: {
            id: { type: "string", format: "uuid" },
            callingId: { type: "string", format: "uuid" },
            organizationUnitId: { type: "string", format: "uuid", nullable: true },
            responsibilityId: { type: "string", format: "uuid", nullable: true },
            title: { type: "string", maxLength: 160, example: "Preparar materiales para una próxima actividad" },
            description: { type: "string", nullable: true },
            activityType: { type: "string", enum: ["DOCUMENTED_RESPONSIBILITY", "USUAL_GUIDE", "ORGANIZATION_SUGGESTION"] },
            frequency: { type: "string", enum: ["DAILY", "WEEKLY", "BIWEEKLY", "MONTHLY", "QUARTERLY", "YEARLY", "CUSTOM", "NONE"], default: "NONE" },
            customFrequency: { type: "string", nullable: true },
            sourceUrl: { type: "string", format: "uri", nullable: true },
            isActive: { type: "boolean" },
          },
        },
        CallingResource: {
          type: "object",
          required: ["title", "url"],
          properties: {
            id: { type: "string", format: "uuid" },
            callingId: { type: "string", format: "uuid" },
            organizationUnitId: { type: "string", format: "uuid", nullable: true },
            title: { type: "string", maxLength: 160 },
            description: { type: "string", nullable: true },
            url: { type: "string", format: "uri", example: "https://www.churchofjesuschrist.org/study/manual/general-handbook/30-callings-in-the-church?lang=spa" },
            resourceType: { type: "string", enum: ["TRAINING", "OFFICIAL_REFERENCE", "SUPPLEMENTAL"] },
            contentStatus: { type: "string", enum: ["VERIFIED_OFFICIAL", "PRACTICAL_GUIDE", "ORGANIZATIONAL_SUGGESTION", "PENDING_REVIEW"] },
            verifiedAt: { type: "string", format: "date-time", nullable: true },
            isActive: { type: "boolean" },
          },
        },
        CallingPermissionGrant: {
          type: "object",
          required: ["userId", "organizationUnitId"],
          properties: {
            userId: { type: "string", format: "uuid" },
            organizationUnitId: { type: "string", format: "uuid" },
            canManageContent: { type: "boolean", default: false },
            canAssignCallings: { type: "boolean", default: false },
            canViewMembers: { type: "boolean", default: false },
          },
        },
        MemberCalling: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            userId: { type: "string", format: "uuid" },
            callingId: { type: "string", format: "uuid" },
            assignmentType: { type: "string", enum: ["PERSONAL_SELECTION", "FORMAL_ASSIGNMENT"] },
            startedAt: { type: "string", format: "date", nullable: true },
            assignedBy: { type: "string", format: "uuid", nullable: true },
            organizationUnitId: { type: "string", format: "uuid", nullable: true },
          },
        },
        Task: {
          type: "object",
          required: ["title"],
          properties: {
            id: { type: "string", format: "uuid" },
            title: { type: "string", maxLength: 160 },
            description: { type: "string", nullable: true },
            priority: { type: "string", enum: ["LOW", "MEDIUM", "HIGH"] },
            category: { type: "string", nullable: true },
            status: { type: "string", enum: ["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"] },
            dueAt: { type: "string", format: "date-time", nullable: true },
            reminderAt: { type: "string", format: "date-time", nullable: true },
            repeatRule: { type: "string", nullable: true },
            completedAt: { type: "string", format: "date-time", nullable: true },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
            version: { type: "integer" },
          },
        },
        Meeting: {
          type: "object",
          required: ["title", "startsAt"],
          properties: {
            id: { type: "string", format: "uuid" },
            category: { type: "string", enum: ["WARD_COUNCIL", "BISHOPRIC", "OTHER"], default: "OTHER" },
            title: { type: "string" },
            description: { type: "string", nullable: true },
            location: { type: "string", nullable: true },
            startsAt: { type: "string", format: "date-time" },
            endsAt: { type: "string", format: "date-time", nullable: true },
            durationMinutes: { type: "integer", minimum: 5 },
            status: { type: "string", enum: ["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] },
            participants: { type: "array", items: { type: "object" } },
            agenda: {
              type: "object",
              properties: {
                councilPoints: { type: "array", items: { type: "string" } },
                wardMatters: { type: "array", items: { type: "string" } },
                sacramentMeeting: {
                  type: "object",
                  description: "Planificacion de la reunion sacramental de la semana siguiente para la reunion de obispado.",
                  properties: {
                    wardName: { type: "string" },
                    date: { type: "string", format: "date" },
                    time: { type: "string", example: "10:00" },
                    presiding: { type: "string" },
                    conducting: { type: "string" },
                    welcome: { type: "string" },
                    openingHymn: { type: "string" },
                    openingPrayer: { type: "string" },
                    announcements: { type: "array", items: { type: "string" } },
                    wardBusiness: { type: "array", items: { type: "string" } },
                    newMemberConfirmations: { type: "string" },
                    sacramentHymn: { type: "string" },
                    sacramentBlessing: { type: "string" },
                    sacramentDistribution: { type: "string" },
                    speakers: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          name: { type: "string" },
                          topic: { type: "string" },
                          minutes: { type: "string" },
                        },
                      },
                    },
                    specialHymn: { type: "string" },
                    acknowledgments: { type: "array", items: { type: "string" } },
                    closingHymn: { type: "string" },
                    closingPrayer: { type: "string" },
                    postlude: { type: "string" },
                    attendance: { type: "string" },
                    endedAt: { type: "string", example: "11:30" },
                    absentFamilies: { type: "array", items: { type: "string" } },
                    observations: { type: "string" },
                  },
                },
              },
            },
          },
        },
        Agreement: {
          type: "object",
          required: ["title"],
          properties: {
            id: { type: "string", format: "uuid" },
            title: { type: "string" },
            description: { type: "string", nullable: true },
            responsible: { type: "string", nullable: true },
            observations: { type: "string", nullable: true },
            dueAt: { type: "string", format: "date-time", nullable: true },
            meetingId: { type: "string", format: "uuid", nullable: true },
            completedAt: { type: "string", format: "date-time", nullable: true },
          },
        },
        Activity: {
          type: "object",
          required: ["title", "kind", "startsAt"],
          properties: {
            id: { type: "string", format: "uuid" },
            title: { type: "string" },
            description: { type: "string", nullable: true },
            kind: { type: "string", enum: ["SERVICE", "FELLOWSHIP", "MEETING_PREP", "ASSIGNMENT", "ADMINISTRATIVE"] },
            location: { type: "string", nullable: true },
            responsible: { type: "string", nullable: true },
            materials: { type: "array", items: { type: "string" } },
            startsAt: { type: "string", format: "date-time" },
            endsAt: { type: "string", format: "date-time", nullable: true },
            status: { type: "string", enum: ["PLANNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] },
          },
        },
        CalendarEvent: {
          type: "object",
          required: ["title", "startsAt"],
          properties: {
            id: { type: "string", format: "uuid" },
            title: { type: "string" },
            description: { type: "string", nullable: true },
            category: { type: "string", enum: ["SERVICE", "FAMILY", "WORK", "PERSONAL", "GOAL", "MEETING", "REMINDER"] },
            startsAt: { type: "string", format: "date-time" },
            endsAt: { type: "string", format: "date-time", nullable: true },
            repeatRule: { type: "string", nullable: true },
            reminderAt: { type: "string", format: "date-time", nullable: true },
          },
        },
        CommunicationTemplate: {
          type: "object",
          required: ["title", "category", "content"],
          properties: {
            id: { type: "string", format: "uuid" },
            title: { type: "string" },
            category: { type: "string" },
            content: { type: "string" },
          },
        },
        CommunicationMessage: {
          type: "object",
          required: ["content"],
          properties: {
            id: { type: "string", format: "uuid" },
            subject: { type: "string", nullable: true },
            recipient: { type: "string", nullable: true },
            category: { type: "string" },
            content: { type: "string" },
            status: { type: "string", enum: ["DRAFT", "READY", "COMPLETED"] },
            sentAt: { type: "string", format: "date-time", nullable: true },
            templateId: { type: "string", format: "uuid", nullable: true },
          },
        },
      },
    },
    security: [{ cookieAuth: [] }, { bearerAuth: [] }],
    paths: {
      "/auth/register": {
        post: {
          tags: ["Auth"],
          summary: "Registrar una cuenta, pendiente de aprobación administrativa",
          security: [],
          requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["email", "password", "calling", "unitId"], properties: { email: { type: "string", format: "email" }, password: { type: "string", minLength: 12 }, displayName: { type: "string" }, calling: { type: "string", maxLength: 120 }, unitId: { type: "string", format: "uuid" } } } } } },
          responses: { 201: { description: "Solicitud creada y pendiente de aprobación", content: { "application/json": { schema: { type: "object", properties: { data: { type: "object", properties: { user: { $ref: "#/components/schemas/User" } } } } } } } }, 409: { description: "Correo existente", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } } },
        },
      },
      "/auth/login": {
        post: {
          tags: ["Auth"],
          summary: "Iniciar sesion",
          security: [],
          requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["email", "password"], properties: { email: { type: "string", format: "email" }, password: { type: "string" } } } } } },
          responses: { 200: { description: "Sesion iniciada" }, 401: { description: "Credenciales invalidas" } },
        },
      },
      "/auth/logout": { post: { tags: ["Auth"], summary: "Cerrar sesion", responses: { 204: { description: "Sesion cerrada" } } } },
      "/auth/refresh": { post: { tags: ["Auth"], summary: "Renovar el access token", security: [], responses: { 200: { description: "Token renovado" }, 401: { description: "Sesion expirada" } } } },
      "/auth/me": { get: { tags: ["Auth"], summary: "Obtener el usuario autenticado", responses: { 200: { description: "Usuario actual" } } } },
      "/auth/password/forgot": { post: { tags: ["Auth"], summary: "Solicitar restablecimiento", security: [], responses: { 202: { description: "Solicitud registrada" } } } },
      "/auth/password/reset": { post: { tags: ["Auth"], summary: "Restablecer una contrasena", security: [], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["token", "password"], properties: { token: { type: "string" }, password: { type: "string", minLength: 12 } } } } } }, responses: { 200: { description: "Contrasena restablecida" } } } },
      "/auth/password/change": { post: { tags: ["Auth"], summary: "Cambiar la contrasena actual", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["currentPassword", "newPassword"], properties: { currentPassword: { type: "string" }, newPassword: { type: "string", minLength: 12 } } } } } }, responses: { 200: { description: "Contrasena cambiada" } } } },
      "/users": { get: { tags: ["Users"], summary: "Listar usuarios", responses: { 200: { description: "Usuarios encontrados" } } }, post: { tags: ["Users"], summary: "Crear usuario", responses: { 201: { description: "Usuario creado" } } } },
      "/users/{id}": {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        get: { tags: ["Users"], summary: "Obtener usuario", responses: { 200: { description: "Usuario encontrado" }, 404: { description: "No encontrado" } } },
        put: { tags: ["Users"], summary: "Actualizar usuario", responses: { 200: { description: "Usuario actualizado" } } },
        delete: { tags: ["Users"], summary: "Eliminar usuario", responses: { 204: { description: "Usuario eliminado" } } },
      },
      "/tasks": {
        get: { tags: ["Tasks"], summary: "Listar tareas", responses: { 200: { description: "Tareas encontradas", content: { "application/json": { schema: { type: "object", properties: { data: { type: "object", properties: { tasks: { type: "array", items: { $ref: "#/components/schemas/Task" } } } } } } } } } } },
        post: { tags: ["Tasks"], summary: "Crear tarea", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/Task" } } } }, responses: { 201: { description: "Tarea creada" } } },
      },
      "/tasks/{id}": crudPaths("Tasks", "Task", "task"),
      "/meetings": crudCollection("Meetings", "Meeting", "meetings"),
      "/meetings/{id}": crudPaths("Meetings", "Meeting", "meeting"),
      "/meetings/{id}/shareable-users": {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        get: { tags: ["Meetings"], summary: "Buscar miembros del mismo barrio o estaca", parameters: [{ name: "search", in: "query", schema: { type: "string" } }], responses: { 200: { description: "Miembros elegibles" }, 403: { description: "Unidad no autorizada" } } },
      },
      "/meetings/{id}/shares": {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        get: { tags: ["Meetings"], summary: "Listar permisos de uso compartido", responses: { 200: { description: "Permisos activos" } } },
        post: { tags: ["Meetings"], summary: "Compartir reunión o cambiar el permiso", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["userId", "permission"], properties: { userId: { type: "string", format: "uuid" }, permission: { type: "string", enum: ["VIEW", "EDIT"] } } } } } }, responses: { 200: { description: "Acceso guardado" }, 403: { description: "El usuario no pertenece al mismo barrio/estaca" } } },
      },
      "/meetings/{id}/shares/{userId}": {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        delete: { tags: ["Meetings"], summary: "Revocar acceso compartido", responses: { 204: { description: "Acceso revocado" } } },
      },
      "/agreements": crudCollection("Agreements", "Agreement", "agreements"),
      "/agreements/{id}": crudPaths("Agreements", "Agreement", "agreement"),
      "/activities": crudCollection("Activities", "Activity", "activities"),
      "/activities/{id}": crudPaths("Activities", "Activity", "activity"),
      "/calendar/events": crudCollection("Calendar", "CalendarEvent", "events"),
      "/calendar/events/{id}": crudPaths("Calendar", "CalendarEvent", "event"),
      "/communications/templates": crudCollection("Communications", "CommunicationTemplate", "templates"),
      "/communications/templates/{id}": crudPaths("Communications", "CommunicationTemplate", "template"),
      "/communications/messages": crudCollection("Communications", "CommunicationMessage", "messages"),
      "/communications/messages/{id}": crudPaths("Communications", "CommunicationMessage", "message"),
      "/goals": crudCollection("Personal", "object", "goals"),
      "/goals/{id}": crudPaths("Personal", "object", "goal"),
      "/habits": crudCollection("Personal", "object", "habits"),
      "/habits/{id}": crudPaths("Personal", "object", "habit"),
      "/personal/diary": crudCollection("Personal", "object", "entries"),
      "/personal/diary/{id}": crudPaths("Personal", "object", "entry"),
      "/personal/scripture": crudCollection("Personal", "object", "entries"),
      "/personal/scripture/{id}": crudPaths("Personal", "object", "entry"),
      "/personal/library": crudCollection("Personal", "object", "items"),
      "/personal/library/{id}": crudPaths("Personal", "object", "item"),
      "/dashboard/summary": { get: { tags: ["Dashboard"], summary: "Obtener el resumen del dashboard", responses: { 200: { description: "Resumen generado" } } } },
      "/profile": { patch: { tags: ["Profile"], summary: "Actualizar el perfil", responses: { 200: { description: "Perfil actualizado" } } } },
      "/profile/sessions": { get: { tags: ["Profile"], summary: "Listar sesiones activas", responses: { 200: { description: "Sesiones encontradas" } } } },
      "/profile/sessions/{id}": { parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], delete: { tags: ["Profile"], summary: "Revocar una sesion", responses: { 204: { description: "Sesion revocada" } } } },
      "/notifications/preferences": {
        get: { tags: ["Notifications"], summary: "Obtener preferencias", responses: { 200: { description: "Preferencias obtenidas" } } },
        patch: { tags: ["Notifications"], summary: "Actualizar preferencias, horario permitido y zona horaria", requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { tasks: { type: "boolean" }, deadlines: { type: "boolean" }, meetings: { type: "boolean" }, activities: { type: "boolean" }, remindersEnabled: { type: "boolean" }, allowedStartHour: { type: "integer", minimum: 0, maximum: 23 }, allowedEndHour: { type: "integer", minimum: 0, maximum: 23 }, timeZone: { type: "string", example: "America/Mexico_City" } } } } } }, responses: { 200: { description: "Preferencias actualizadas" }, 400: { description: "Preferencia u horario inválido" } } },
      },
      "/reports/summary": { get: { tags: ["Reports"], summary: "Obtener resumen estadistico", responses: { 200: { description: "Resumen obtenido" } } } },
      "/reports/export": { get: { tags: ["Reports"], summary: "Exportar datos", parameters: [{ name: "format", in: "query", schema: { type: "string", enum: ["csv", "json"] } }, { name: "types", in: "query", schema: { type: "string" } }], responses: { 200: { description: "Archivo exportado", content: { "text/csv": {}, "application/json": {} } } } } },
      "/ai/status": { get: { tags: ["AI"], summary: "Consultar disponibilidad del proveedor", responses: { 200: { description: "Estado obtenido" } } } },
      "/ai/preview": { post: { tags: ["AI"], summary: "Enviar una vista previa con confirmacion explicita", responses: { 200: { description: "Vista previa procesada" }, 400: { description: "Falta confirmacion" } } } },
      "/sync/operations": { post: { tags: ["Sync"], summary: "Sincronizar una operacion local", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["operationId", "entityType", "entityId", "action"], properties: { operationId: { type: "string" }, entityType: { type: "string" }, entityId: { type: "string" }, action: { type: "string", enum: ["create", "update", "delete"] }, payload: { type: "object" }, baseVersion: { type: "integer" } } } } } }, responses: { 200: { description: "Operacion aplicada" }, 409: { description: "Conflicto de version" } } } },
      "/attendance/count": {
        get: { tags: ["Attendance"], summary: "Obtener conteo actual", responses: { 200: { description: "Conteo obtenido" } } },
        put: { tags: ["Attendance"], summary: "Actualizar conteo", requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { count: { type: "integer", minimum: 0 } } } } } }, responses: { 200: { description: "Conteo actualizado" } } },
      },
      "/units/active": {
        get: {
          tags: ["Organization"],
          summary: "Listar unidades disponibles para registro",
          security: [],
          responses: { 200: { description: "Unidades activas", content: { "application/json": { schema: { type: "object", properties: { data: { type: "object", properties: { units: { type: "array", items: { $ref: "#/components/schemas/OrganizationUnit" } } } } } } } } } },
        },
      },
      "/callings/active": {
        get: {
          tags: ["Callings"],
          summary: "Listar llamamientos activos para el registro",
          security: [],
          responses: { 200: { description: "Llamamientos activos" } },
        },
      },
      "/callings": {
        get: {
          tags: ["CallingModule"],
          summary: "Buscar llamamientos activos con responsabilidades, actividades y recursos oficiales",
          security: [],
          parameters: [
            { name: "search", in: "query", schema: { type: "string", maxLength: 120 } },
            { name: "level", in: "query", schema: { type: "string", enum: ["GENERAL", "AREA", "STAKE", "DISTRICT", "WARD", "BRANCH", "MISSION", "TEMPLE"] } },
          ],
          responses: { 200: { description: "Catálogo activo" }, 400: { description: "Filtro inválido" } },
        },
      },
      "/callings/{id}": {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        get: { tags: ["CallingModule"],         summary: "Consultar ficha de catálogo, fuentes y recursos", security: [], responses: { 200: { description: "Ficha de llamamiento" }, 404: { description: "No encontrado" } } },
      },
      "/my/callings": {
        get: { tags: ["CallingModule"], summary: "Listar selecciones personales y asignaciones formales propias", responses: { 200: { description: "Registros del usuario autenticado" }, 401: { description: "Autenticación requerida" } } },
        post: { tags: ["CallingModule"], summary: "Seleccionar un llamamiento para organización personal; no crea una asignación formal", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["callingId"], properties: { callingId: { type: "string", format: "uuid" } } }, example: { callingId: "2f7bc5b3-2b4d-45d2-8d2a-559f0bd11041" } } } }, responses: { 201: { description: "Selección personal creada o existente" }, 400: { description: "Llamamiento inactivo o inválido" } } },
      },
      "/my/callings/{memberCallingId}": {
        parameters: [{ name: "memberCallingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        delete: { tags: ["CallingModule"], summary: "Eliminar solo una selección personal propia", responses: { 204: { description: "Selección eliminada" }, 404: { description: "Selección propia no encontrada" } } },
      },
      "/my/callings/{memberCallingId}/activities/{activityId}/tasks": {
        parameters: [
          { name: "memberCallingId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          { name: "activityId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
        post: {
          tags: ["CallingModule"],
          summary: "Aceptar una actividad y crear una tarea; opcionalmente programarla en el calendario y vincular una reunión propia",
          requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { title: { type: "string", maxLength: 160 }, description: { type: "string", maxLength: 2000 }, dueAt: { type: "string", format: "date-time" }, reminderAt: { type: "string", format: "date-time" }, priority: { type: "string", enum: ["LOW", "MEDIUM", "HIGH"] }, frequency: { type: "string", enum: ["DAILY", "WEEKLY", "BIWEEKLY", "MONTHLY", "QUARTERLY", "YEARLY", "CUSTOM", "NONE"], default: "NONE" }, customIntervalDays: { type: "integer", minimum: 1, maximum: 365 }, calendarStartsAt: { type: "string", format: "date-time" }, calendarEndsAt: { type: "string", format: "date-time" }, calendarReminderAt: { type: "string", format: "date-time" }, meetingId: { type: "string", format: "uuid" } }, example: { title: "Preparar materiales", priority: "MEDIUM", frequency: "WEEKLY", dueAt: "2026-03-27T18:00:00Z", calendarStartsAt: "2026-03-27T18:00:00Z" } } } } },
          responses: { 201: { description: "Tarea personal y evento de calendario opcional creados" }, 400: { description: "Datos de tarea o recurrencia inválidos" }, 403: { description: "Llamamiento o reunión no accesible" }, 404: { description: "Llamamiento o actividad no accesible" } },
        },
      },
      "/my/callings/admin-scopes": {
        get: { tags: ["LeaderCallingAdmin"], summary: "Consultar los ámbitos de administración concedidos al usuario actual", responses: { 200: { description: "Ámbitos autorizados, sin incluir unidades ajenas" }, 401: { description: "Autenticación requerida" } } },
      },
      "/my/callings/history": {
        get: { tags: ["CallingModule"], summary: "Consultar el historial personal de tareas de llamamiento", parameters: [{ name: "callingId", in: "query", schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Hasta 100 eventos privados del miembro" }, 401: { description: "Autenticación requerida" } } },
      },
      "/my/callings/next-suggestion": {
        get: { tags: ["CallingModule"], summary: "Obtener una sugerencia explicable basada en tareas y agenda propios", responses: { 200: { description: "Sugerencia contextual o null cuando no hay un siguiente paso" }, 401: { description: "Autenticación requerida" } } },
      },
      "/admin/callings/permissions": {
        get: { tags: ["LeaderCallingAdmin"], summary: "Listar permisos de líderes activos (solo administrador de plataforma)", security: [{ bearerAuth: [] }], responses: { 200: { description: "Permisos activos con nombres de líderes y unidades" }, 403: { description: "Se requiere administrador de plataforma" } } },
        post: { tags: ["LeaderCallingAdmin"], summary: "Conceder permisos de líder explícitos sobre una unidad (solo administrador de plataforma)", security: [{ bearerAuth: [] }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CallingPermissionGrant" } } } }, responses: { 201: { description: "Permiso concedido o actualizado" }, 400: { description: "Debe concederse al menos una capacidad" }, 403: { description: "Se requiere administrador de plataforma" }, 404: { description: "Miembro o unidad no encontrados" } } },
      },
      "/admin/callings/permissions/{permissionId}": {
        parameters: [{ name: "permissionId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        delete: { tags: ["LeaderCallingAdmin"], summary: "Revocar permiso de líder conservando su auditoría (solo administrador de plataforma)", responses: { 200: { description: "Permiso revocado" }, 403: { description: "Se requiere administrador de plataforma" }, 404: { description: "Permiso activo no encontrado" } } },
      },
      "/leader/organizations/{organizationUnitId}/members": {
        parameters: [{ name: "organizationUnitId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        get: { tags: ["LeaderCallingAdmin"], summary: "Listar miembros aprobados solo con permiso canViewMembers en la unidad", responses: { 200: { description: "Miembros dentro del ámbito autorizado" }, 403: { description: "Permiso de consulta de miembros requerido" }, 404: { description: "Unidad no encontrada" } } },
      },
      "/leader/organizations/{organizationUnitId}/users/{userId}/callings": {
        parameters: [{ name: "organizationUnitId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        post: { tags: ["LeaderCallingAdmin"], summary: "Asignar formalmente un llamamiento en la unidad autorizada", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["callingId"], properties: { callingId: { type: "string", format: "uuid" }, startedAt: { type: "string", format: "date" } } } } } }, responses: { 201: { description: "Asignación formal creada" }, 403: { description: "Permiso de asignación requerido" }, 404: { description: "Miembro fuera de la unidad o no encontrado" }, 409: { description: "Asignación existente" } } },
      },
      "/leader/organizations/{organizationUnitId}/users/{userId}/callings/{memberCallingId}": {
        parameters: [{ name: "organizationUnitId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "memberCallingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        delete: { tags: ["LeaderCallingAdmin"], summary: "Revocar asignación formal dentro de la organización autorizada", responses: { 204: { description: "Asignación revocada" }, 403: { description: "Permiso de asignación requerido" }, 404: { description: "Asignación fuera del ámbito" } } },
      },
      "/leader/organizations/{organizationUnitId}/callings/{callingId}/content": {
        parameters: [{ name: "organizationUnitId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        get: { tags: ["LeaderCallingAdmin"], summary: "Consultar contenido editorial local para un llamamiento", responses: { 200: { description: "Responsabilidades, actividades y recursos locales" }, 403: { description: "Permiso de administración de contenido requerido" }, 404: { description: "Unidad o llamamiento no encontrado" } } },
      },
      "/leader/organizations/{organizationUnitId}/callings/{callingId}/history": {
        parameters: [{ name: "organizationUnitId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        get: { tags: ["LeaderCallingAdmin"], summary: "Consultar auditoría editorial de contenido local dentro de la organización autorizada", responses: { 200: { description: "Historial de modificaciones de contenido local" }, 403: { description: "Permiso de administración de contenido requerido" }, 404: { description: "Unidad o llamamiento no encontrado" } } },
      },
      "/leader/organizations/{organizationUnitId}/callings/{callingId}/responsibilities": {
        parameters: [{ name: "organizationUnitId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        post: { tags: ["LeaderCallingAdmin"], summary: "Crear responsabilidad local sin modificar el catálogo global", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CallingResponsibility" } } } }, responses: { 201: { description: "Responsabilidad local creada y auditada" }, 403: { description: "Permiso de contenido requerido" }, 400: { description: "Datos inválidos" } } },
      },
      "/leader/organizations/{organizationUnitId}/callings/{callingId}/responsibilities/{responsibilityId}": {
        parameters: [{ name: "organizationUnitId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "responsibilityId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        patch: { tags: ["LeaderCallingAdmin"], summary: "Actualizar o archivar responsabilidad local", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CallingResponsibility" } } } }, responses: { 200: { description: "Responsabilidad local actualizada y auditada" }, 403: { description: "Permiso de contenido requerido" }, 404: { description: "Responsabilidad fuera del ámbito" } } },
      },
      "/leader/organizations/{organizationUnitId}/callings/{callingId}/activities": {
        parameters: [{ name: "organizationUnitId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        post: { tags: ["LeaderCallingAdmin"], summary: "Crear actividad o sugerencia local con frecuencia editable", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CallingActivity" } } } }, responses: { 201: { description: "Actividad local creada y auditada" }, 403: { description: "Permiso de contenido requerido" }, 400: { description: "Datos inválidos" } } },
      },
      "/leader/organizations/{organizationUnitId}/callings/{callingId}/activities/{activityId}": {
        parameters: [{ name: "organizationUnitId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "activityId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        patch: { tags: ["LeaderCallingAdmin"], summary: "Actualizar o archivar actividad local", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CallingActivity" } } } }, responses: { 200: { description: "Actividad local actualizada y auditada" }, 403: { description: "Permiso de contenido requerido" }, 404: { description: "Actividad fuera del ámbito" } } },
      },
      "/leader/organizations/{organizationUnitId}/callings/{callingId}/resources": {
        parameters: [{ name: "organizationUnitId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        post: { tags: ["LeaderCallingAdmin"], summary: "Crear recurso formativo local con referencia HTTPS", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CallingResource" } } } }, responses: { 201: { description: "Recurso local creado y auditado" }, 403: { description: "Permiso de contenido requerido" }, 400: { description: "URL o contenido inválido" } } },
      },
      "/leader/organizations/{organizationUnitId}/callings/{callingId}/resources/{resourceId}": {
        parameters: [{ name: "organizationUnitId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "resourceId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        patch: { tags: ["LeaderCallingAdmin"], summary: "Actualizar o archivar recurso local", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CallingResource" } } } }, responses: { 200: { description: "Recurso local actualizado y auditado" }, 403: { description: "Permiso de contenido requerido" }, 404: { description: "Recurso fuera del ámbito" } } },
      },
      "/admin/callings/{callingId}/resources": {
        parameters: [{ name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        post: { tags: ["LeaderCallingAdmin"], summary: "Crear recurso global oficial o complementario", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CallingResource" } } } }, responses: { 201: { description: "Recurso global creado" }, 403: { description: "Se requiere administrador de plataforma" }, 400: { description: "URL o contenido inválido" } } },
      },
      "/admin/callings/{callingId}/resources/{resourceId}": {
        parameters: [{ name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "resourceId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        patch: { tags: ["LeaderCallingAdmin"], summary: "Actualizar o archivar recurso global", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CallingResource" } } } }, responses: { 200: { description: "Recurso global actualizado" }, 403: { description: "Se requiere administrador de plataforma" }, 404: { description: "Recurso no encontrado" } } },
      },
      "/admin/users/{userId}/callings": {
        parameters: [{ name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        post: { tags: ["CallingModule"], summary: "Registrar asignación formal a un miembro aprobado (solo administrador de plataforma)", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["callingId"], properties: { callingId: { type: "string", format: "uuid" }, startedAt: { type: "string", format: "date" }, organizationUnitId: { type: "string", format: "uuid" } } }, example: { callingId: "2f7bc5b3-2b4d-45d2-8d2a-559f0bd11041", startedAt: "2026-01-15" } } } }, responses: { 201: { description: "Asignación formal registrada" }, 403: { description: "Se requiere administrador de plataforma" }, 409: { description: "Asignación ya existente" } } },
      },
      "/admin/users/{userId}/callings/{memberCallingId}": {
        parameters: [
          { name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          { name: "memberCallingId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
        delete: { tags: ["CallingModule"], summary: "Revocar una asignación formal (solo administrador de plataforma)", responses: { 204: { description: "Asignación revocada" }, 403: { description: "Se requiere administrador de plataforma" }, 404: { description: "Asignación no encontrada" } } },
      },
      "/admin/callings/{callingId}/content": {
        parameters: [{ name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        get: { tags: ["LeaderCallingAdmin"], summary: "Consultar contenido global editable por administradores", responses: { 200: { description: "Responsabilidades, actividades y recursos globales" }, 403: { description: "Se requiere administrador de plataforma" } } },
        patch: { tags: ["CallingModule"], summary: "Actualizar contenido, fuentes y estado editorial del catálogo; registra auditoría", requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { description: { type: "string", nullable: true }, purpose: { type: "string", nullable: true }, sourceName: { type: "string", nullable: true }, sourceUrl: { type: "string", format: "uri", nullable: true }, sourceSection: { type: "string", nullable: true }, contentStatus: { type: "string", enum: ["VERIFIED_OFFICIAL", "PRACTICAL_GUIDE", "ORGANIZATIONAL_SUGGESTION", "PENDING_REVIEW"] }, lastVerifiedAt: { type: "string", format: "date-time", nullable: true } } } } } }, responses: { 200: { description: "Contenido actualizado" }, 400: { description: "Contenido oficial sin URL/fecha o datos inválidos" }, 403: { description: "Se requiere administrador de plataforma" } } },
      },
      "/admin/callings/{callingId}/responsibilities": {
        parameters: [{ name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        post: { tags: ["CallingModule"], summary: "Crear responsabilidad con fuente y estado editorial", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CallingResponsibility" } } } }, responses: { 201: { description: "Responsabilidad creada" }, 403: { description: "Se requiere administrador de plataforma" } } },
      },
      "/admin/callings/{callingId}/responsibilities/{responsibilityId}": {
        parameters: [
          { name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          { name: "responsibilityId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
        patch: { tags: ["CallingModule"], summary: "Editar o archivar responsabilidad y guardar auditoría", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CallingResponsibility" } } } }, responses: { 200: { description: "Responsabilidad actualizada" }, 404: { description: "Responsabilidad no encontrada" } } },
      },
      "/admin/callings/{callingId}/activities": {
        parameters: [{ name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        post: { tags: ["CallingModule"], summary: "Crear actividad orientativa; la frecuencia no se considera obligatoria", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CallingActivity" } } } }, responses: { 201: { description: "Actividad creada" }, 400: { description: "Datos o responsabilidad relacionados inválidos" } } },
      },
      "/admin/callings/{callingId}/activities/{activityId}": {
        parameters: [
          { name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          { name: "activityId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
        patch: { tags: ["CallingModule"], summary: "Editar o archivar actividad y guardar auditoría", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CallingActivity" } } } }, responses: { 200: { description: "Actividad actualizada" }, 404: { description: "Actividad no encontrada" } } },
      },
      "/admin/callings/{callingId}/history": {
        parameters: [{ name: "callingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        get: { tags: ["CallingModule"], summary: "Consultar hasta 100 cambios editoriales de un llamamiento", responses: { 200: { description: "Historial de auditoría" }, 403: { description: "Se requiere administrador de plataforma" } } },
      },
      "/admin/callings": {
        get: { tags: ["PlatformAdmin"], summary: "Listar el catálogo de llamamientos", responses: { 200: { description: "Catálogo completo" } } },
        post: { tags: ["PlatformAdmin"], summary: "Agregar un llamamiento", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/Calling" } } } }, responses: { 201: { description: "Llamamiento creado" }, 409: { description: "Nombre duplicado" } } },
      },
      "/admin/callings/{id}": {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        patch: { tags: ["PlatformAdmin"], summary: "Editar o activar/desactivar un llamamiento", requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { name: { type: "string", maxLength: 120 }, level: { type: "string", enum: ["GENERAL", "AREA", "STAKE", "DISTRICT", "WARD", "BRANCH", "MISSION", "TEMPLE"] }, isActive: { type: "boolean" } } } } } }, responses: { 200: { description: "Llamamiento actualizado" }, 404: { description: "Llamamiento no encontrado" } } },
        delete: { tags: ["PlatformAdmin"], summary: "Desactivar un llamamiento sin eliminar su historial", responses: { 200: { description: "Llamamiento desactivado" } } },
      },
      "/admin/units": {
        get: { tags: ["PlatformAdmin"], summary: "Listar catálogo de unidades", responses: { 200: { description: "Catálogo" }, 403: { description: "No autorizado" } } },
        post: { tags: ["PlatformAdmin"], summary: "Crear unidad organizativa", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/OrganizationUnit" } } } }, responses: { 201: { description: "Unidad creada" }, 409: { description: "Unidad duplicada" } } },
      },
      "/admin/units/{id}": {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        patch: { tags: ["PlatformAdmin"], summary: "Editar o activar/desactivar una unidad", responses: { 200: { description: "Unidad actualizada" } } },
        delete: { tags: ["PlatformAdmin"], summary: "Eliminar unidad no asignada", responses: { 204: { description: "Unidad eliminada" }, 409: { description: "Unidad asignada o con dependencias" } } },
      },
      "/admin/users": {
        get: { tags: ["PlatformAdmin"], summary: "Buscar miembros de la plataforma", parameters: [{ name: "search", in: "query", schema: { type: "string" } }], responses: { 200: { description: "Miembros encontrados" }, 403: { description: "No autorizado" } } },
      },
      "/admin/users/{id}": {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        patch: { tags: ["PlatformAdmin"], summary: "Editar llamamiento/unidad, aprobar/rechazar o revocar/restaurar acceso", requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { calling: { type: "string" }, unitId: { type: "string", format: "uuid" }, isActive: { type: "boolean" }, membershipStatus: { type: "string", enum: ["APPROVED", "REJECTED"] } } } } } }, responses: { 200: { description: "Miembro actualizado" }, 400: { description: "Para aprobar se requieren llamamiento y unidad activa" }, 403: { description: "No autorizado" } } },
      },
    },
  },
  apis: [],
});

/** Genera un bloque CRUD reutilizable para colecciones documentadas en Swagger. */
function crudCollection(tag, schemaName, key) {
  const schema = schemaName === "object" ? { type: "object" } : { $ref: `#/components/schemas/${schemaName}` };
  return {
    get: {
      tags: [tag],
      summary: `Listar ${key}`,
      responses: { 200: { description: "Registros encontrados", content: { "application/json": { schema: { type: "object", properties: { data: { type: "object", properties: { [key]: { type: "array", items: schema } } } } } } } } },
    },
    post: {
      tags: [tag],
      summary: `Crear ${key.replace(/s$/, "")}`,
      requestBody: { required: true, content: { "application/json": { schema } } },
      responses: { 201: { description: "Registro creado" } },
    },
  };
}

/** Genera las operaciones GET por ID, PATCH/PUT y DELETE para Swagger. */
function crudPaths(tag, schemaName, entityName) {
  const schema = schemaName === "object" ? { type: "object" } : { $ref: `#/components/schemas/${schemaName}` };
  return {
    parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
    get: { tags: [tag], summary: `Obtener ${entityName}`, responses: { 200: { description: "Registro encontrado" }, 404: { description: "No encontrado" } } },
    patch: { tags: [tag], summary: `Actualizar ${entityName}`, requestBody: { required: true, content: { "application/json": { schema } } }, responses: { 200: { description: "Registro actualizado" } } },
    put: { tags: [tag], summary: `Actualizar ${entityName}`, requestBody: { required: true, content: { "application/json": { schema } } }, responses: { 200: { description: "Registro actualizado" } } },
    delete: { tags: [tag], summary: `Eliminar ${entityName}`, responses: { 204: { description: "Registro eliminado" } } },
  };
}

/** Registra la interfaz Swagger y su exportacion JSON sobre la aplicacion Express. */
const swaggerDocs = (app) => {
  app.use("/api/v1/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customSiteTitle: "DIUR Task API - Documentacion",
  }));
  app.get("/api/v1/docs.json", (_req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.send(swaggerSpec);
  });
  console.log(`Documentacion disponible en ${process.env.HOST || "http://localhost:1811"}/api/v1/docs`);
};

module.exports = swaggerDocs;
module.exports.spec = swaggerSpec;
