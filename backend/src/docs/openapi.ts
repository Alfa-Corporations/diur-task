import { env } from "node:process";

const schemas = {
  Error: {
    type: "object",
    required: ["error"],
    properties: {
      error: {
        type: "object",
        required: ["code", "message"],
        properties: {
          code: { type: "string", example: "VALIDATION_ERROR" },
          message: { type: "string", example: "Invalid request" },
          details: { type: "object", description: "Detalles de validación cuando aplican." },
        },
      },
    },
  },
  Credentials: {
    type: "object",
    required: ["email", "password"],
    properties: {
      email: { type: "string", format: "email", maxLength: 254 },
      password: { type: "string", minLength: 12, maxLength: 128 },
    },
  },
  Email: {
    type: "object",
    required: ["email"],
    properties: { email: { type: "string", format: "email", maxLength: 254 } },
  },
  ResetPassword: {
    type: "object",
    required: ["token", "password"],
    properties: {
      token: { type: "string", minLength: 32, maxLength: 256 },
      password: { type: "string", minLength: 12, maxLength: 128 },
    },
  },
  ChangePassword: {
    type: "object",
    required: ["currentPassword", "newPassword"],
    properties: {
      currentPassword: { type: "string", minLength: 1, maxLength: 128 },
      newPassword: { type: "string", minLength: 12, maxLength: 128 },
    },
  },
  Profile: {
    type: "object",
    required: ["displayName"],
    properties: { displayName: { type: "string", minLength: 1, maxLength: 80, nullable: true } },
  },
  ProfilePreferences: {
    type: "object",
    properties: {
      timezone: { type: "string", minLength: 1, maxLength: 80 },
      weekStartsOn: { type: "integer", minimum: 0, maximum: 6 },
      notificationsEnabled: { type: "boolean" },
    },
    minProperties: 1,
  },
  Task: {
    type: "object",
    required: ["title"],
    properties: {
      title: { type: "string", minLength: 1, maxLength: 160 },
      description: { type: "string", maxLength: 2000 },
      dueAt: { type: "string", format: "date-time" },
      priority: { type: "string", enum: ["LOW", "MEDIUM", "HIGH"] },
      category: { type: "string", maxLength: 80 },
      status: { type: "string", enum: ["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"] },
      reminderAt: { type: "string", format: "date-time", nullable: true },
      repeatRule: { type: "string", maxLength: 120, nullable: true },
      meetingId: { type: "string", nullable: true },
      agreementId: { type: "string", nullable: true },
      completed: { type: "boolean", description: "Admite actualizarse en PATCH." },
    },
  },
  Subtask: {
    type: "object",
    properties: {
      title: { type: "string", minLength: 1, maxLength: 160 },
      completed: { type: "boolean" },
    },
    minProperties: 1,
  },
  Meeting: {
    type: "object",
    required: ["title", "startsAt"],
    properties: {
      title: { type: "string", minLength: 1, maxLength: 160 },
      description: { type: "string", maxLength: 4000, nullable: true },
      location: { type: "string", maxLength: 240, nullable: true },
      startsAt: { type: "string", format: "date-time" },
      endsAt: { type: "string", format: "date-time", nullable: true },
      durationMinutes: { type: "integer", minimum: 5, maximum: 1440 },
      status: { type: "string", enum: ["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] },
      participants: {
        type: "array",
        maxItems: 30,
        items: {
          type: "object",
          required: ["name"],
          properties: {
            name: { type: "string", minLength: 1, maxLength: 100 },
            note: { type: "string", maxLength: 200 },
          },
        },
      },
    },
  },
  AgendaItem: {
    type: "object",
    required: ["title"],
    properties: {
      title: { type: "string", minLength: 1, maxLength: 240 },
      notes: { type: "string", maxLength: 4000, nullable: true },
      conclusion: { type: "string", maxLength: 4000, nullable: true },
      responsible: { type: "string", maxLength: 100, nullable: true },
      position: { type: "integer", minimum: 0 },
    },
  },
  Minutes: {
    type: "object",
    required: ["content"],
    properties: {
      title: { type: "string", maxLength: 160, nullable: true },
      content: { type: "string", minLength: 1, maxLength: 12000 },
    },
  },
  Agreement: {
    type: "object",
    required: ["title"],
    properties: {
      title: { type: "string", minLength: 1, maxLength: 160 },
      description: { type: "string", maxLength: 4000, nullable: true },
      responsible: { type: "string", maxLength: 100, nullable: true },
      observations: { type: "string", maxLength: 4000, nullable: true },
      dueAt: { type: "string", format: "date-time", nullable: true },
      meetingId: { type: "string", nullable: true },
      completed: { type: "boolean", description: "Admite actualizarse en PATCH." },
    },
  },
  Activity: {
    type: "object",
    required: ["title", "kind", "startsAt"],
    properties: {
      title: { type: "string", minLength: 1, maxLength: 160 },
      description: { type: "string", maxLength: 4000, nullable: true },
      kind: {
        type: "string",
        enum: ["SERVICE", "FELLOWSHIP", "MEETING_PREP", "ASSIGNMENT", "ADMINISTRATIVE"],
      },
      location: { type: "string", maxLength: 240, nullable: true },
      responsible: { type: "string", maxLength: 100, nullable: true },
      materials: {
        type: "array",
        maxItems: 50,
        items: { type: "string", minLength: 1, maxLength: 100 },
      },
      startsAt: { type: "string", format: "date-time" },
      endsAt: { type: "string", format: "date-time", nullable: true },
      status: { type: "string", enum: ["PLANNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] },
    },
  },
  CalendarEvent: {
    type: "object",
    required: ["title", "category", "startsAt"],
    properties: {
      title: { type: "string", minLength: 1, maxLength: 160 },
      description: { type: "string", maxLength: 4000, nullable: true },
      category: {
        type: "string",
        enum: ["SERVICE", "FAMILY", "WORK", "PERSONAL", "GOAL", "MEETING", "REMINDER"],
      },
      startsAt: { type: "string", format: "date-time" },
      endsAt: { type: "string", format: "date-time", nullable: true },
      repeatRule: { type: "string", maxLength: 120, nullable: true },
      reminderAt: { type: "string", format: "date-time", nullable: true },
      meetingId: { type: "string", nullable: true },
      taskId: { type: "string", nullable: true },
    },
  },
  Goal: {
    type: "object",
    required: ["title"],
    properties: {
      title: { type: "string", minLength: 1, maxLength: 160 },
      description: { type: "string", maxLength: 4000, nullable: true },
      category: { type: "string", maxLength: 80 },
      targetValue: { type: "number", minimum: 0, exclusiveMinimum: true, nullable: true },
      currentValue: { type: "number", minimum: 0 },
      targetAt: { type: "string", format: "date-time", nullable: true },
      completed: { type: "boolean", description: "Admite actualizarse en PATCH." },
    },
  },
  GoalProgress: {
    type: "object",
    required: ["value"],
    properties: {
      value: { type: "number", minimum: 0 },
      note: { type: "string", maxLength: 2000 },
    },
  },
  Habit: {
    type: "object",
    required: ["title", "repeatRule"],
    properties: {
      title: { type: "string", minLength: 1, maxLength: 160 },
      description: { type: "string", maxLength: 4000, nullable: true },
      repeatRule: { type: "string", enum: ["DAILY", "WEEKLY", "WEEKDAYS", "CUSTOM"] },
      targetCount: { type: "integer", minimum: 1, maximum: 100 },
      active: { type: "boolean", description: "Admite actualizarse en PATCH." },
    },
  },
  HabitLog: {
    type: "object",
    properties: { note: { type: "string", maxLength: 2000 } },
  },
  DiaryEntry: {
    type: "object",
    required: ["content"],
    properties: {
      title: { type: "string", maxLength: 160, nullable: true },
      content: { type: "string", minLength: 1, maxLength: 20000 },
      tags: { type: "array", maxItems: 30, items: { type: "string", minLength: 1, maxLength: 40 } },
      entryDate: { type: "string", format: "date-time" },
    },
  },
  LibraryItem: {
    type: "object",
    required: ["title"],
    properties: {
      title: { type: "string", minLength: 1, maxLength: 160 },
      itemType: { type: "string", enum: ["BOOK", "DOCUMENT", "RESOURCE", "LINK", "MEETING_NOTE"] },
      category: { type: "string", maxLength: 80, nullable: true },
      tags: { type: "array", maxItems: 30, items: { type: "string", minLength: 1, maxLength: 40 } },
      url: { type: "string", format: "uri", maxLength: 2000, nullable: true },
      author: { type: "string", maxLength: 160, nullable: true },
      notes: { type: "string", maxLength: 12000, nullable: true },
      favorite: { type: "boolean" },
    },
  },
  ScriptureStudy: {
    type: "object",
    required: ["reference"],
    properties: {
      reference: { type: "string", minLength: 1, maxLength: 240 },
      title: { type: "string", maxLength: 160, nullable: true },
      notes: { type: "string", maxLength: 12000, nullable: true },
      reflection: { type: "string", maxLength: 12000, nullable: true },
      theme: { type: "string", maxLength: 100, nullable: true },
      goal: { type: "string", maxLength: 240, nullable: true },
      studiedAt: { type: "string", format: "date-time" },
    },
  },
  Template: {
    type: "object",
    required: ["title", "category", "content"],
    properties: {
      title: { type: "string", minLength: 1, maxLength: 160 },
      category: {
        type: "string",
        enum: ["REMINDER", "INVITATION", "THANKS", "ACTIVITY", "FOLLOW_UP"],
      },
      content: { type: "string", minLength: 1, maxLength: 12000 },
    },
  },
  Message: {
    type: "object",
    required: ["content", "category"],
    properties: {
      templateId: { type: "string", nullable: true },
      subject: { type: "string", maxLength: 240, nullable: true },
      content: { type: "string", minLength: 1, maxLength: 12000 },
      recipient: { type: "string", maxLength: 240, nullable: true },
      category: {
        type: "string",
        enum: ["REMINDER", "INVITATION", "THANKS", "ACTIVITY", "FOLLOW_UP"],
      },
      status: { type: "string", enum: ["DRAFT", "READY", "COMPLETED"] },
      sourceType: {
        type: "string",
        enum: ["MEETING", "TASK", "ACTIVITY", "MANUAL"],
        nullable: true,
      },
      sourceId: { type: "string", nullable: true },
    },
  },
  NotificationPreferences: {
    type: "object",
    properties: {
      tasks: { type: "boolean" },
      deadlines: { type: "boolean" },
      meetings: { type: "boolean" },
      activities: { type: "boolean" },
      goals: { type: "boolean" },
      habits: { type: "boolean" },
      sync: { type: "boolean" },
      pushEnabled: { type: "boolean" },
    },
  },
  AiPreview: {
    type: "object",
    required: ["action", "content", "confirmExternalSharing"],
    properties: {
      action: {
        type: "string",
        enum: ["SUMMARY", "AGENDA", "NOTES", "MINUTES", "MESSAGE", "PRIORITIES", "DAILY", "GOAL"],
      },
      content: { type: "string", minLength: 1, maxLength: 12000 },
      sourceTypes: {
        type: "array",
        maxItems: 10,
        items: { type: "string", enum: ["TASK", "MEETING", "ACTIVITY", "GOAL", "NOTE"] },
      },
      confirmExternalSharing: { type: "boolean", description: "Debe ser true para continuar." },
    },
  },
  SyncOperation: {
    type: "object",
    required: ["operationId", "entityType", "entityId", "action", "payload"],
    properties: {
      operationId: { type: "string", minLength: 1, maxLength: 128 },
      entityType: {
        type: "string",
        enum: [
          "task",
          "meeting",
          "agreement",
          "activity",
          "calendar-event",
          "goal",
          "habit",
          "diary-entry",
          "scripture-study",
          "library-item",
        ],
      },
      entityId: { type: "string", minLength: 1, maxLength: 128 },
      action: { type: "string", enum: ["create", "update", "delete"] },
      payload: { type: "object", additionalProperties: true },
      baseVersion: { type: "integer", minimum: 1 },
    },
  },
  SyncResolution: {
    type: "object",
    required: ["resolution"],
    properties: { resolution: { type: "string", enum: ["LOCAL", "SERVER"] } },
  },
} as const;

type SchemaName = keyof typeof schemas;
type HttpMethod = "get" | "post" | "patch" | "put" | "delete";

interface QueryParameter {
  name: string;
  description: string;
  schema: Record<string, unknown>;
  required?: boolean;
}

interface Endpoint {
  method: HttpMethod;
  path: string;
  tag: string;
  summary: string;
  description: string;
  body?: SchemaName;
  query?: QueryParameter[];
  success?: 200 | 201 | 202 | 204;
  alternateSuccess?: (200 | 201 | 202 | 204)[];
  auth?: "access" | "refresh" | "either" | "public";
}

const endpointList: Endpoint[] = [
  {
    method: "post",
    path: "/auth/register",
    tag: "Autenticación",
    summary: "Crear cuenta",
    description:
      "Registra una cuenta con correo y contraseña. La contraseña debe tener entre 12 y 128 caracteres.",
    body: "Credentials",
    success: 201,
    auth: "public",
  },
  {
    method: "post",
    path: "/auth/login",
    tag: "Autenticación",
    summary: "Iniciar sesión",
    description: "Valida credenciales y establece cookies HttpOnly de acceso y renovación.",
    body: "Credentials",
    auth: "public",
  },
  {
    method: "post",
    path: "/auth/password/forgot",
    tag: "Autenticación",
    summary: "Solicitar recuperación",
    description:
      "Solicita un enlace de recuperación; requiere SMTP configurado. La respuesta no revela si el correo está registrado.",
    body: "Email",
    success: 202,
    auth: "public",
  },
  {
    method: "post",
    path: "/auth/password/reset",
    tag: "Autenticación",
    summary: "Restablecer contraseña",
    description:
      "Consume un token de recuperación válido, cambia la contraseña y revoca las sesiones activas.",
    body: "ResetPassword",
    success: 204,
    auth: "public",
  },
  {
    method: "post",
    path: "/auth/refresh",
    tag: "Autenticación",
    summary: "Renovar sesión",
    description: "Rota la cookie HttpOnly diur_refresh y emite cookies de sesión nuevas.",
    success: 200,
    auth: "refresh",
  },
  {
    method: "post",
    path: "/auth/logout",
    tag: "Autenticación",
    summary: "Cerrar sesión",
    description:
      "Revoca la sesión asociada a la cookie y elimina las cookies de acceso y renovación.",
    success: 204,
    auth: "either",
  },
  {
    method: "get",
    path: "/auth/me",
    tag: "Autenticación",
    summary: "Consultar usuario actual",
    description: "Devuelve el usuario asociado a la sesión autenticada.",
    auth: "access",
  },
  {
    method: "post",
    path: "/auth/password/change",
    tag: "Autenticación",
    summary: "Cambiar contraseña",
    description: "Cambia la contraseña actual y revoca las demás sesiones del usuario.",
    body: "ChangePassword",
    success: 204,
    auth: "access",
  },

  {
    method: "patch",
    path: "/profile",
    tag: "Perfil",
    summary: "Actualizar perfil",
    description: "Actualiza el nombre visible de la cuenta autenticada.",
    body: "Profile",
  },
  {
    method: "get",
    path: "/profile/preferences",
    tag: "Perfil",
    summary: "Consultar preferencias",
    description:
      "Devuelve las preferencias de perfil; si aún no existen, las crea con valores predeterminados.",
    auth: "access",
  },
  {
    method: "patch",
    path: "/profile/preferences",
    tag: "Perfil",
    summary: "Actualizar preferencias",
    description:
      "Actualiza una o más preferencias de zona horaria, inicio de semana y notificaciones. Envíe al menos un campo.",
    body: "ProfilePreferences",
  },
  {
    method: "get",
    path: "/profile/sessions",
    tag: "Perfil",
    summary: "Listar sesiones activas",
    description: "Devuelve las sesiones activas de la cuenta e indica cuál es la sesión actual.",
    auth: "access",
  },
  {
    method: "delete",
    path: "/profile/sessions/{id}",
    tag: "Perfil",
    summary: "Revocar sesión",
    description: "Revoca una sesión activa perteneciente al usuario.",
    success: 204,
    auth: "access",
  },

  {
    method: "get",
    path: "/tasks",
    tag: "Tareas",
    summary: "Listar tareas",
    description: "Lista las tareas del usuario autenticado ordenadas por fecha de creación.",
    auth: "access",
  },
  {
    method: "post",
    path: "/tasks",
    tag: "Tareas",
    summary: "Crear tarea",
    description: "Crea una tarea; las relaciones opcionales deben pertenecer al mismo usuario.",
    body: "Task",
    success: 201,
  },
  {
    method: "patch",
    path: "/tasks/{id}",
    tag: "Tareas",
    summary: "Actualizar tarea",
    description: "Actualiza parcialmente una tarea y, opcionalmente, su estado de finalización.",
    body: "Task",
  },
  {
    method: "delete",
    path: "/tasks/{id}",
    tag: "Tareas",
    summary: "Eliminar tarea",
    description: "Elimina una tarea del usuario autenticado.",
    success: 204,
  },
  {
    method: "get",
    path: "/tasks/{id}/subtasks",
    tag: "Tareas",
    summary: "Listar subtareas",
    description: "Lista las subtareas de una tarea propia.",
    auth: "access",
  },
  {
    method: "post",
    path: "/tasks/{id}/subtasks",
    tag: "Tareas",
    summary: "Crear subtarea",
    description: "Crea una subtarea para una tarea propia.",
    body: "Subtask",
    success: 201,
  },
  {
    method: "patch",
    path: "/tasks/{id}/subtasks/{subtaskId}",
    tag: "Tareas",
    summary: "Actualizar subtarea",
    description: "Actualiza el título o estado de finalización de una subtarea propia.",
    body: "Subtask",
  },
  {
    method: "delete",
    path: "/tasks/{id}/subtasks/{subtaskId}",
    tag: "Tareas",
    summary: "Eliminar subtarea",
    description: "Elimina una subtarea propia.",
    success: 204,
  },
  {
    method: "get",
    path: "/dashboard/summary",
    tag: "Panel",
    summary: "Consultar resumen del panel",
    description:
      "Devuelve tareas pendientes y vencidas, reuniones, acuerdos, eventos, actividades, notificaciones y resumen semanal.",
    auth: "access",
  },

  {
    method: "get",
    path: "/meetings",
    tag: "Reuniones",
    summary: "Listar reuniones",
    description: "Lista reuniones propias con agenda y acta asociadas.",
    auth: "access",
  },
  {
    method: "post",
    path: "/meetings",
    tag: "Reuniones",
    summary: "Crear reunión",
    description: "Crea una reunión con fecha, duración, participantes y estado opcionales.",
    body: "Meeting",
    success: 201,
  },
  {
    method: "patch",
    path: "/meetings/{id}",
    tag: "Reuniones",
    summary: "Actualizar reunión",
    description: "Actualiza parcialmente una reunión propia.",
    body: "Meeting",
  },
  {
    method: "delete",
    path: "/meetings/{id}",
    tag: "Reuniones",
    summary: "Eliminar reunión",
    description: "Elimina una reunión propia.",
    success: 204,
  },
  {
    method: "get",
    path: "/meetings/{meetingId}/items",
    tag: "Agenda y actas",
    summary: "Listar puntos de agenda",
    description: "Lista los puntos de agenda de una reunión propia.",
    auth: "access",
  },
  {
    method: "post",
    path: "/meetings/{meetingId}/items",
    tag: "Agenda y actas",
    summary: "Crear punto de agenda",
    description: "Añade un punto a la agenda de una reunión propia.",
    body: "AgendaItem",
    success: 201,
  },
  {
    method: "patch",
    path: "/meetings/{meetingId}/items/{itemId}",
    tag: "Agenda y actas",
    summary: "Actualizar punto de agenda",
    description: "Actualiza parcialmente un punto de agenda.",
    body: "AgendaItem",
  },
  {
    method: "delete",
    path: "/meetings/{meetingId}/items/{itemId}",
    tag: "Agenda y actas",
    summary: "Eliminar punto de agenda",
    description: "Elimina un punto de agenda.",
    success: 204,
  },
  {
    method: "put",
    path: "/meetings/{meetingId}/minutes",
    tag: "Agenda y actas",
    summary: "Guardar acta",
    description: "Crea o reemplaza el acta de la reunión (operación idempotente por reunión).",
    body: "Minutes",
  },

  {
    method: "get",
    path: "/agreements",
    tag: "Acuerdos",
    summary: "Listar acuerdos",
    description: "Lista acuerdos propios junto con reunión y tareas relacionadas.",
    auth: "access",
  },
  {
    method: "post",
    path: "/agreements",
    tag: "Acuerdos",
    summary: "Crear acuerdo",
    description: "Crea un acuerdo asociado opcionalmente a una reunión propia.",
    body: "Agreement",
    success: 201,
  },
  {
    method: "patch",
    path: "/agreements/{id}",
    tag: "Acuerdos",
    summary: "Actualizar acuerdo",
    description: "Actualiza parcialmente un acuerdo y permite cambiar su estado de finalización.",
    body: "Agreement",
  },
  {
    method: "delete",
    path: "/agreements/{id}",
    tag: "Acuerdos",
    summary: "Eliminar acuerdo",
    description: "Elimina un acuerdo propio.",
    success: 204,
  },
  {
    method: "get",
    path: "/activities",
    tag: "Actividades",
    summary: "Listar actividades",
    description: "Lista las actividades propias ordenadas por inicio.",
    auth: "access",
  },
  {
    method: "post",
    path: "/activities",
    tag: "Actividades",
    summary: "Crear actividad",
    description: "Crea una actividad de servicio.",
    body: "Activity",
    success: 201,
  },
  {
    method: "patch",
    path: "/activities/{id}",
    tag: "Actividades",
    summary: "Actualizar actividad",
    description: "Actualiza parcialmente una actividad propia.",
    body: "Activity",
  },
  {
    method: "delete",
    path: "/activities/{id}",
    tag: "Actividades",
    summary: "Eliminar actividad",
    description: "Elimina una actividad propia.",
    success: 204,
  },

  {
    method: "get",
    path: "/calendar/events",
    tag: "Calendario",
    summary: "Listar eventos",
    description:
      "Lista eventos propios filtrados opcionalmente por fecha inicial/final y categoría.",
    query: [
      {
        name: "from",
        description: "Fecha/hora mínima ISO 8601 (incluida).",
        schema: { type: "string", format: "date-time" },
      },
      {
        name: "to",
        description: "Fecha/hora máxima ISO 8601 (incluida).",
        schema: { type: "string", format: "date-time" },
      },
      {
        name: "category",
        description: "Categoría exacta del evento.",
        schema: {
          type: "string",
          enum: ["SERVICE", "FAMILY", "WORK", "PERSONAL", "GOAL", "MEETING", "REMINDER"],
        },
      },
    ],
    auth: "access",
  },
  {
    method: "post",
    path: "/calendar/events",
    tag: "Calendario",
    summary: "Crear evento",
    description:
      "Crea un evento; las referencias opcionales a reunión o tarea deben pertenecer al usuario.",
    body: "CalendarEvent",
    success: 201,
  },
  {
    method: "patch",
    path: "/calendar/events/{id}",
    tag: "Calendario",
    summary: "Actualizar evento",
    description: "Actualiza parcialmente un evento propio.",
    body: "CalendarEvent",
  },
  {
    method: "delete",
    path: "/calendar/events/{id}",
    tag: "Calendario",
    summary: "Eliminar evento",
    description: "Elimina lógicamente un evento propio.",
    success: 204,
  },

  {
    method: "get",
    path: "/goals",
    tag: "Metas",
    summary: "Listar metas",
    description: "Lista metas activas con pasos y registros de progreso.",
    auth: "access",
  },
  {
    method: "post",
    path: "/goals",
    tag: "Metas",
    summary: "Crear meta",
    description: "Crea una meta personal.",
    body: "Goal",
    success: 201,
  },
  {
    method: "patch",
    path: "/goals/{id}",
    tag: "Metas",
    summary: "Actualizar meta",
    description: "Actualiza parcialmente una meta, incluido su estado de finalización.",
    body: "Goal",
  },
  {
    method: "delete",
    path: "/goals/{id}",
    tag: "Metas",
    summary: "Eliminar meta",
    description: "Elimina lógicamente una meta propia.",
    success: 204,
  },
  {
    method: "post",
    path: "/goals/{id}/progress",
    tag: "Metas",
    summary: "Registrar progreso",
    description: "Registra un valor de progreso y actualiza el valor actual de la meta.",
    body: "GoalProgress",
    success: 201,
  },
  {
    method: "get",
    path: "/habits",
    tag: "Hábitos",
    summary: "Listar hábitos",
    description: "Lista hábitos activos y sus registros recientes.",
    auth: "access",
  },
  {
    method: "post",
    path: "/habits",
    tag: "Hábitos",
    summary: "Crear hábito",
    description: "Crea un hábito personal.",
    body: "Habit",
    success: 201,
  },
  {
    method: "patch",
    path: "/habits/{id}",
    tag: "Hábitos",
    summary: "Actualizar hábito",
    description: "Actualiza campos del hábito o lo activa/desactiva.",
    body: "Habit",
  },
  {
    method: "delete",
    path: "/habits/{id}",
    tag: "Hábitos",
    summary: "Eliminar hábito",
    description: "Elimina lógicamente y desactiva un hábito propio.",
    success: 204,
  },
  {
    method: "post",
    path: "/habits/{id}/log",
    tag: "Hábitos",
    summary: "Registrar cumplimiento",
    description: "Registra un cumplimiento del hábito.",
    body: "HabitLog",
    success: 201,
  },

  {
    method: "get",
    path: "/personal/diary",
    tag: "Contenido personal",
    summary: "Buscar entradas del diario",
    description: "Lista entradas propias; admite búsqueda en título, contenido y etiquetas.",
    query: [
      {
        name: "search",
        description: "Texto de búsqueda (máximo 200 caracteres).",
        schema: { type: "string", maxLength: 200 },
      },
    ],
    auth: "access",
  },
  {
    method: "post",
    path: "/personal/diary",
    tag: "Contenido personal",
    summary: "Crear entrada del diario",
    description: "Crea una entrada privada del diario.",
    body: "DiaryEntry",
    success: 201,
  },
  {
    method: "patch",
    path: "/personal/diary/{id}",
    tag: "Contenido personal",
    summary: "Actualizar entrada del diario",
    description: "Actualiza parcialmente una entrada propia.",
    body: "DiaryEntry",
  },
  {
    method: "delete",
    path: "/personal/diary/{id}",
    tag: "Contenido personal",
    summary: "Eliminar entrada del diario",
    description: "Elimina lógicamente una entrada propia.",
    success: 204,
  },
  {
    method: "get",
    path: "/personal/library",
    tag: "Contenido personal",
    summary: "Buscar recursos de biblioteca",
    description: "Lista recursos con filtros opcionales por categoría, favorito y búsqueda.",
    query: [
      {
        name: "search",
        description: "Busca en título, autor, categoría y etiquetas.",
        schema: { type: "string", maxLength: 200 },
      },
      {
        name: "category",
        description: "Filtra por categoría.",
        schema: { type: "string", maxLength: 80 },
      },
      {
        name: "favorite",
        description: "Filtra favoritos.",
        schema: { type: "string", enum: ["true", "false"] },
      },
    ],
    auth: "access",
  },
  {
    method: "post",
    path: "/personal/library",
    tag: "Contenido personal",
    summary: "Crear recurso de biblioteca",
    description: "Crea un recurso personal.",
    body: "LibraryItem",
    success: 201,
  },
  {
    method: "patch",
    path: "/personal/library/{id}",
    tag: "Contenido personal",
    summary: "Actualizar recurso de biblioteca",
    description: "Actualiza parcialmente un recurso propio.",
    body: "LibraryItem",
  },
  {
    method: "delete",
    path: "/personal/library/{id}",
    tag: "Contenido personal",
    summary: "Eliminar recurso de biblioteca",
    description: "Elimina lógicamente un recurso propio.",
    success: 204,
  },
  {
    method: "get",
    path: "/personal/scripture",
    tag: "Contenido personal",
    summary: "Buscar estudios de escrituras",
    description: "Lista estudios propios; admite búsqueda por referencia, título, tema y notas.",
    query: [
      {
        name: "search",
        description: "Texto de búsqueda (máximo 200 caracteres).",
        schema: { type: "string", maxLength: 200 },
      },
    ],
    auth: "access",
  },
  {
    method: "post",
    path: "/personal/scripture",
    tag: "Contenido personal",
    summary: "Crear estudio de escrituras",
    description: "Crea un registro personal de estudio.",
    body: "ScriptureStudy",
    success: 201,
  },
  {
    method: "patch",
    path: "/personal/scripture/{id}",
    tag: "Contenido personal",
    summary: "Actualizar estudio de escrituras",
    description: "Actualiza parcialmente un estudio propio.",
    body: "ScriptureStudy",
  },
  {
    method: "delete",
    path: "/personal/scripture/{id}",
    tag: "Contenido personal",
    summary: "Eliminar estudio de escrituras",
    description: "Elimina lógicamente un estudio propio.",
    success: 204,
  },

  {
    method: "get",
    path: "/communications/templates",
    tag: "Comunicaciones",
    summary: "Listar plantillas",
    description: "Lista las plantillas personales.",
    auth: "access",
  },
  {
    method: "post",
    path: "/communications/templates",
    tag: "Comunicaciones",
    summary: "Crear plantilla",
    description: "Crea una plantilla reutilizable; no envía mensajes.",
    body: "Template",
    success: 201,
  },
  {
    method: "patch",
    path: "/communications/templates/{id}",
    tag: "Comunicaciones",
    summary: "Actualizar plantilla",
    description: "Actualiza parcialmente una plantilla propia.",
    body: "Template",
  },
  {
    method: "delete",
    path: "/communications/templates/{id}",
    tag: "Comunicaciones",
    summary: "Eliminar plantilla",
    description: "Elimina una plantilla propia.",
    success: 204,
  },
  {
    method: "get",
    path: "/communications/messages",
    tag: "Comunicaciones",
    summary: "Listar borradores",
    description: "Lista los mensajes personales. Los mensajes no se envían automáticamente.",
    auth: "access",
  },
  {
    method: "post",
    path: "/communications/messages",
    tag: "Comunicaciones",
    summary: "Crear borrador",
    description: "Crea un mensaje personal; no envía correo ni comunicación externa.",
    body: "Message",
    success: 201,
  },
  {
    method: "patch",
    path: "/communications/messages/{id}",
    tag: "Comunicaciones",
    summary: "Actualizar borrador",
    description: "Actualiza parcialmente un mensaje personal.",
    body: "Message",
  },
  {
    method: "delete",
    path: "/communications/messages/{id}",
    tag: "Comunicaciones",
    summary: "Eliminar borrador",
    description: "Elimina un mensaje personal.",
    success: 204,
  },
  {
    method: "get",
    path: "/notifications/preferences",
    tag: "Notificaciones",
    summary: "Consultar preferencias de notificación",
    description: "Devuelve las preferencias de notificación; las crea si no existen.",
    auth: "access",
  },
  {
    method: "patch",
    path: "/notifications/preferences",
    tag: "Notificaciones",
    summary: "Actualizar preferencias de notificación",
    description: "Actualiza los canales y categorías de notificación indicados.",
    body: "NotificationPreferences",
  },
  {
    method: "get",
    path: "/reports/summary",
    tag: "Informes",
    summary: "Consultar resumen de informes",
    description:
      "Devuelve contadores de tareas, acuerdos, reuniones, actividades, metas y hábitos.",
    query: [
      {
        name: "from",
        description: "Filtra desde la fecha ISO 8601 indicada.",
        schema: { type: "string", format: "date-time" },
      },
      {
        name: "to",
        description: "Filtra hasta la fecha ISO 8601 indicada.",
        schema: { type: "string", format: "date-time" },
      },
    ],
    auth: "access",
  },
  {
    method: "get",
    path: "/reports/export",
    tag: "Informes",
    summary: "Exportar datos",
    description:
      "Descarga datos propios en CSV o JSON. Los tipos admitidos son tasks, meetings, agreements, activities, goals y habits.",
    query: [
      {
        name: "format",
        description: "Formato de descarga (por defecto csv).",
        schema: { type: "string", enum: ["csv", "json"], default: "csv" },
      },
      {
        name: "types",
        description: "Tipos separados por comas; por defecto tasks.",
        schema: { type: "string", example: "tasks,meetings,goals" },
      },
    ],
    auth: "access",
  },
  {
    method: "get",
    path: "/ai/status",
    tag: "Asistente",
    summary: "Consultar disponibilidad de IA",
    description:
      "Indica si el proveedor está configurado. La disponibilidad no implica que la integración de generación esté instalada.",
    auth: "access",
  },
  {
    method: "post",
    path: "/ai/preview",
    tag: "Asistente",
    summary: "Preparar solicitud para revisión",
    description:
      "Valida una solicitud de IA. Requiere confirmación explícita de uso compartido; el proveedor actual aún puede devolver 501.",
    body: "AiPreview",
    success: 202,
  },
  {
    method: "post",
    path: "/sync/operations",
    tag: "Sincronización",
    summary: "Registrar operación de sincronización",
    description:
      "Registra de forma idempotente una operación local pendiente. La aplicación final a entidades remotas no está implementada.",
    body: "SyncOperation",
    success: 202,
    alternateSuccess: [200],
  },
  {
    method: "get",
    path: "/sync/conflicts",
    tag: "Sincronización",
    summary: "Listar conflictos",
    description: "Lista operaciones de sincronización en conflicto de la cuenta.",
    auth: "access",
  },
  {
    method: "post",
    path: "/sync/conflicts/{operationId}/resolution",
    tag: "Sincronización",
    summary: "Resolver conflicto",
    description: "Registra si prevalece la versión local o la versión del servidor.",
    body: "SyncResolution",
    success: 204,
  },
];

const responseContent = (description: string) => ({
  description,
  content: {
    "application/json": {
      schema: {
        type: "object",
        properties: {
          data: { type: "object", additionalProperties: true, description },
        },
      },
    },
  },
});

const errorResponse = {
  description: "Error de solicitud, autenticación, recurso inexistente o error interno.",
  content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
};

const makeEndpoint = (definition: Endpoint) => {
  const success = definition.success ?? 200;
  const responses: Record<string, unknown> = {
    [success]:
      success === 204
        ? { description: "Operación completada sin contenido." }
        : responseContent(definition.description),
    400: errorResponse,
    500: errorResponse,
  };
  for (const alternateSuccess of definition.alternateSuccess ?? []) {
    responses[alternateSuccess] = responseContent(
      alternateSuccess === 200
        ? "La operación ya había sido registrada; se devuelve el resultado previo."
        : definition.description,
    );
  }
  if (definition.auth !== "public") responses[401] = errorResponse;
  if (["post", "patch", "put", "delete"].includes(definition.method)) {
    responses[404] = errorResponse;
  }
  if (definition.path === "/auth/register") responses[409] = errorResponse;
  if (definition.path === "/auth/password/forgot") responses[503] = errorResponse;
  if (
    [
      "/auth/register",
      "/auth/login",
      "/auth/password/forgot",
      "/auth/password/reset",
      "/auth/refresh",
    ].includes(definition.path)
  ) {
    responses[429] = errorResponse;
  }
  if (definition.path === "/ai/preview") responses[501] = errorResponse;
  if (definition.path === "/reports/export") {
    responses[success] = {
      description: "Archivo exportado en el formato solicitado.",
      content: {
        "text/csv": { schema: { type: "string" } },
        "application/json": { schema: { type: "object", additionalProperties: true } },
      },
    };
  }

  const pathParameters = [...definition.path.matchAll(/\{([^}]+)\}/g)].map(([, name]) => ({
    name,
    in: "path",
    required: true,
    description: `Identificador de ${name}.`,
    schema: { type: "string", minLength: 1 },
  }));
  const parameters = [
    ...pathParameters,
    ...(definition.query ?? []).map((parameter) => ({
      name: parameter.name,
      in: "query",
      required: parameter.required ?? false,
      description: parameter.description,
      schema: parameter.schema,
    })),
  ];
  const security =
    definition.auth === "public"
      ? []
      : definition.auth === "refresh"
        ? [{ refreshCookie: [] }]
        : definition.auth === "either"
          ? [{ accessCookie: [] }, { refreshCookie: [] }]
          : [{ accessCookie: [] }];
  const requestSchema: Record<string, unknown> | undefined = definition.body
    ? { ...schemas[definition.body] }
    : undefined;
  const isPartialBody =
    definition.method === "patch" &&
    definition.path !== "/profile" &&
    definition.path !== "/notifications/preferences";
  if (requestSchema && isPartialBody) {
    delete requestSchema.required;
    requestSchema.minProperties = 1;
  }

  return {
    tags: [definition.tag],
    summary: definition.summary,
    description: definition.description,
    operationId: `${definition.method}_${definition.path.replace(/[{}]/g, "").replaceAll("/", "_")}`,
    ...(parameters.length ? { parameters } : {}),
    security,
    ...(definition.body && requestSchema
      ? {
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: requestSchema,
              },
            },
          },
        }
      : {}),
    responses,
  };
};

const paths: Record<string, Record<string, unknown>> = {
  "/health": {
    get: {
      tags: ["Sistema"],
      summary: "Comprobar estado del servicio",
      description: "Endpoint de disponibilidad; no requiere autenticación.",
      operationId: "get_health",
      security: [],
      responses: {
        200: {
          description: "Servicio disponible.",
          content: {
            "application/json": {
              schema: { type: "object", properties: { status: { type: "string", example: "ok" } } },
            },
          },
        },
      },
    },
  },
};

for (const definition of endpointList) {
  const path = `/api/v1${definition.path}`;
  paths[path] ??= {};
  paths[path]![definition.method] = makeEndpoint(definition);
}

export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "DIUR TASK API",
    version: "1.0.0",
    description:
      "API REST de DIUR TASK. Las respuestas exitosas usan el envoltorio { data }, salvo respuestas 204. Los errores usan { error: { code, message, details? } }. Las sesiones se autentican mediante cookies HttpOnly; los datos privados se limitan a la cuenta autenticada.",
  },
  servers: [
    ...(process.env.NODE_ENV === "production"
      ? [
          { url: "https://diurtask.alfauzcat.com", description: "Producción" },
          { url: `http://localhost:${env.PORT ?? 3004}`, description: "Backend local" },
        ]
      : [
          { url: `http://localhost:${env.PORT ?? 3004}`, description: "Backend local" },
          { url: "https://diurtask.alfauzcat.com", description: "Producción" },
        ]),
  ],
  tags: [
    { name: "Sistema", description: "Disponibilidad del servidor." },
    {
      name: "Autenticación",
      description:
        "Registro, inicio de sesión, sesiones y contraseñas. Registro, login, recuperación y renovación están limitados a 10 solicitudes por 15 minutos.",
    },
    { name: "Perfil", description: "Perfil, preferencias y sesiones activas." },
    { name: "Tareas", description: "Tareas y subtareas personales." },
    { name: "Panel", description: "Resumen de actividad personal." },
    { name: "Reuniones", description: "Reuniones personales." },
    { name: "Agenda y actas", description: "Agenda y actas asociadas a reuniones." },
    { name: "Acuerdos", description: "Compromisos personales." },
    { name: "Actividades", description: "Actividades de servicio." },
    { name: "Calendario", description: "Eventos personales del calendario." },
    { name: "Metas", description: "Metas y registros de progreso." },
    { name: "Hábitos", description: "Hábitos y registros de cumplimiento." },
    { name: "Contenido personal", description: "Diario, biblioteca y estudios de escrituras." },
    { name: "Comunicaciones", description: "Plantillas y borradores privados; no envía mensajes." },
    { name: "Notificaciones", description: "Preferencias de notificación." },
    { name: "Informes", description: "Resumen y exportación de los datos propios." },
    { name: "Asistente", description: "Estado y preparación de solicitudes de IA para revisión." },
    { name: "Sincronización", description: "Registro de operaciones y resolución de conflictos." },
  ],
  paths,
  components: {
    securitySchemes: {
      accessCookie: {
        type: "apiKey",
        in: "cookie",
        name: "diur_access",
        description: "Cookie HttpOnly establecida por /api/v1/auth/login.",
      },
      refreshCookie: {
        type: "apiKey",
        in: "cookie",
        name: "diur_refresh",
        description: "Cookie HttpOnly establecida por /api/v1/auth/login o /api/v1/auth/refresh.",
      },
    },
    schemas,
  },
};