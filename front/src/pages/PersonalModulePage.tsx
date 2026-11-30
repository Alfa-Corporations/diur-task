import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Form } from "react-bootstrap";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { api } from "../lib/api";
import { queueLocalMutation } from "../lib/offline-store";
import { ConfirmModal } from "../components/ConfirmModal";
import { ServicePage } from "../components/ServicePage";
import { getCurrentUser } from "../features/auth/auth.api";
import { currentUserQueryKey } from "../features/auth/auth.keys";

export type PersonalModuleKind =
  "family" | "work" | "goals" | "habits" | "diary" | "scripture" | "library";

interface PersonalRecord {
  id: string;
  title?: string;
  name?: string;
  content?: string;
  notes?: string;
  description?: string;
  category?: string;
  tags?: string[];
  reference?: string;
  theme?: string;
  favorite?: boolean;
  dueAt?: string;
  startsAt?: string;
  entryDate?: string;
  studiedAt?: string;
  createdAt?: string;
  targetCount?: number;
  repeatRule?: string;
  targetValue?: number;
  currentValue?: number;
  url?: string;
}

interface PersonalFormValues {
  [key: string]: string | number | boolean | undefined;
  title?: string;
  content?: string;
  reference?: string;
  itemType?: string;
  repeatRule?: string;
  targetCount?: number;
  targetValue?: number;
  favorite?: boolean;
}

const moduleCopy: Record<
  PersonalModuleKind,
  { title: string; endpoint: string; entityType: string; empty: string }
> = {
  family: {
    title: "Familia",
    endpoint: "/calendar/events",
    entityType: "calendar-event",
    empty: "No hay compromisos familiares",
  },
  work: {
    title: "Trabajo",
    endpoint: "/calendar/events",
    entityType: "calendar-event",
    empty: "No hay actividades laborales",
  },
  goals: {
    title: "Metas",
    endpoint: "/goals",
    entityType: "goal",
    empty: "No hay metas registradas",
  },
  habits: {
    title: "Hábitos",
    endpoint: "/habits",
    entityType: "habit",
    empty: "No hay hábitos registrados",
  },
  diary: {
    title: "Diario personal",
    endpoint: "/personal/diary",
    entityType: "diary-entry",
    empty: "No hay entradas",
  },
  scripture: {
    title: "Estudio de las Escrituras",
    endpoint: "/personal/scripture",
    entityType: "scripture-study",
    empty: "No hay registros de estudio",
  },
  library: {
    title: "Biblioteca",
    endpoint: "/personal/library",
    entityType: "library-item",
    empty: "No hay recursos",
  },
};

/** Renderiza la página PersonalModule. */
export function PersonalModulePage({ kind }: { kind: PersonalModuleKind }) {
  const copy = moduleCopy[kind];
  const userQuery = useQuery({
    queryKey: currentUserQueryKey,
    queryFn: getCurrentUser,
  });
  const [deleting, setDeleting] = useState<PersonalRecord | null>(null);
  const queryClient = useQueryClient();
  const queryKey = ["personal", kind];
  /** Ejecuta una consulta PostgreSQL sobre el pool compartido. */
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      if (kind === "family" || kind === "work") {
        const category = kind === "family" ? "FAMILY" : "WORK";
        const response = await api.get<{ data: { events: PersonalRecord[] } }>(
          `${copy.endpoint}?category=${category}`,
        );
        return response.data.data.events;
      }
      const response = await api.get<{ data: Record<string, PersonalRecord[]> }>(copy.endpoint);
      const key =
        kind === "goals"
          ? "goals"
          : kind === "habits"
            ? "habits"
            : kind === "diary"
              ? "entries"
              : kind === "scripture"
                ? "entries"
                : "items";
      return response.data.data[key];
    },
  });
  const removeMutation = useMutation({
    mutationFn: async (item: PersonalRecord) => {
      if (!navigator.onLine) {
        if (!userQuery.data) throw new Error("No se pudo identificar la cuenta local");
        await queueLocalMutation(userQuery.data.id, copy.entityType, item.id, "delete", {});
        return;
      }
      await api.delete(`${getItemEndpoint(kind, copy.endpoint, item.id)}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      setDeleting(null);
    },
  });

  const items = query.data ?? [];
  return (
    <>
      <ServicePage
        title={copy.title}
        eyebrow="Organización personal"
        items={items}
        loading={query.isPending}
        error={query.isError}
        searchLabel={`Buscar en ${copy.title}`}
        getSearchText={(item) =>
          [
            item.title,
            item.name,
            item.content,
            item.notes,
            item.description,
            item.reference,
            item.theme,
            item.category,
            ...(item.tags ?? []),
          ]
            .filter(Boolean)
            .join(" ")
        }
        renderItem={(item) => (
          <div className="personal-record">
            <strong>{item.title || item.name || item.reference || "Sin título"}</strong>
            {item.description && <p>{item.description}</p>}
            {item.content && <p>{item.content.slice(0, 240)}</p>}
            {item.notes && <p>{item.notes.slice(0, 240)}</p>}
            {item.category && <span className="record-tag">{item.category}</span>}
            {(item.tags ?? []).map((tag) => (
              <span className="record-tag" key={tag}>
                {tag}
              </span>
            ))}
            {item.favorite && <span className="record-tag">Favorito</span>}
          </div>
        )}
        renderForm={(item, close) => <PersonalForm kind={kind} item={item} close={close} />}
        onDelete={setDeleting}
        getDeleteLabel={(item) => item.title || item.reference || "registro"}
        emptyText={copy.empty}
        addLabel="Agregar"
      />
      {removeMutation.isError && <Alert variant="danger">No se pudo eliminar el registro.</Alert>}
      <ConfirmModal
        show={Boolean(deleting)}
        title={`Eliminar ${copy.title.toLowerCase()}`}
        message={`¿Eliminar "${deleting?.title || deleting?.reference || "este registro"}"?`}
        busy={removeMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && removeMutation.mutate(deleting)}
      />
    </>
  );
}

/** Renderiza el componente PersonalForm. */
function PersonalForm({
  kind,
  item,
  close,
}: {
  kind: PersonalModuleKind;
  item: PersonalRecord | null;
  close: () => void;
}) {
  const copy = moduleCopy[kind];
  const userQuery = useQuery({
    queryKey: currentUserQueryKey,
    queryFn: getCurrentUser,
  });
  const queryClient = useQueryClient();
  /** Implementa la operación local denominada schema. */
  const schema = useMemo(() => personalSchema(kind), [kind]);
  const form = useForm<PersonalFormValues>({
    defaultValues: buildDefaultValues(kind, item),
  });
  const mutation = useMutation({
    mutationFn: async (values: PersonalFormValues) => {
      const payload = buildPayload(kind, values);
      const isOffline = !navigator.onLine;
      if (isOffline) {
        if (!userQuery.data) throw new Error("No se pudo identificar la cuenta local");
        const id = item?.id ?? crypto.randomUUID();
        await queueLocalMutation(
          userQuery.data.id,
          copy.entityType,
          id,
          item ? "update" : "create",
          payload,
          1,
        );
        return;
      }
      const endpoint = item ? getItemEndpoint(kind, copy.endpoint, item.id) : copy.endpoint;
      if (item) {
        await api.patch(endpoint, payload);
      } else {
        await api.post(endpoint, payload);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["personal", kind] });
      close();
    },
  });

  /** Implementa la operación local denominada submit. */
  const submit = form.handleSubmit((values) => {
    const result = schema.safeParse(values);
    if (!result.success) {
      result.error.issues.forEach((issue) => {
        const field = typeof issue.path[0] === "string" ? issue.path[0] : "";
        if (field) form.setError(field, { message: issue.message });
      });
      return;
    }
    mutation.mutate(result.data as PersonalFormValues);
  });

  return (
    <Form onSubmit={submit}>
      {mutation.isError && <Alert variant="danger">No se pudo guardar el registro.</Alert>}
      {getFields(kind).map((field) => (
        <Form.Group className="mb-3" key={field.name}>
          <Form.Label>{field.label}</Form.Label>
          {field.type === "textarea" ? (
            <Form.Control as="textarea" rows={4} {...form.register(field.name)} />
          ) : field.type === "select" ? (
            <Form.Select {...form.register(field.name)}>
              {field.options?.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Form.Select>
          ) : (
            <Form.Control
              type={field.type}
              {...form.register(field.name)}
              isInvalid={Boolean(form.formState.errors[field.name])}
            />
          )}
          {form.formState.errors[field.name] && (
            <Form.Control.Feedback type="invalid">
              {String(form.formState.errors[field.name]?.message ?? "")}
            </Form.Control.Feedback>
          )}
        </Form.Group>
      ))}
      <div className="form-actions">
        <Button variant="outline-secondary" type="button" onClick={close}>
          Cancelar
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "Guardando..." : "Guardar"}
        </Button>
      </div>
    </Form>
  );
}

/** Gestiona el comportamiento específico de personalschema. */
function personalSchema(kind: PersonalModuleKind) {
  if (kind === "diary") {
    return z.object({
      title: z.string().trim().max(160).optional(),
      content: z.string().trim().min(1, "Escribe el contenido"),
      tags: z.string().optional(),
      entryDate: z.string().optional(),
    });
  }
  if (kind === "scripture") {
    return z.object({
      reference: z.string().trim().min(1, "Indica una referencia"),
      title: z.string().trim().max(160).optional(),
      notes: z.string().trim().max(12000).optional(),
      reflection: z.string().trim().max(12000).optional(),
      theme: z.string().trim().max(100).optional(),
      studiedAt: z.string().optional(),
    });
  }
  if (kind === "library") {
    return z.object({
      title: z.string().trim().min(1, "El título es obligatorio").max(160),
      itemType: z.enum(["BOOK", "DOCUMENT", "RESOURCE", "LINK", "MEETING_NOTE"]),
      category: z.string().trim().max(80).optional(),
      tags: z.string().optional(),
      url: z.string().trim().optional(),
      author: z.string().trim().max(160).optional(),
      notes: z.string().trim().max(12000).optional(),
      favorite: z.boolean().optional(),
    });
  }
  if (kind === "habits") {
    return z.object({
      title: z.string().trim().min(1, "El título es obligatorio").max(160),
      description: z.string().trim().max(4000).optional(),
      repeatRule: z.enum(["DAILY", "WEEKLY", "WEEKDAYS", "CUSTOM"]),
      targetCount: z.coerce.number().int().min(1).max(100),
    });
  }
  if (kind === "goals") {
    return z.object({
      title: z.string().trim().min(1, "El título es obligatorio").max(160),
      description: z.string().trim().max(4000).optional(),
      category: z.string().trim().max(80).optional(),
      targetValue: z.coerce.number().finite().positive().optional(),
      targetAt: z.string().optional(),
    });
  }
  return z.object({
    title: z.string().trim().min(1, "El título es obligatorio").max(160),
    description: z.string().trim().max(4000).optional(),
    startsAt: z.string().min(1, "Selecciona una fecha"),
  });
}

interface FieldConfig {
  name: string;
  label: string;
  type: "text" | "textarea" | "date" | "datetime-local" | "number" | "select";
  options?: Array<{ value: string; label: string }>;
}

/** Obtiene o calcula el valor asociado a fields. */
function getFields(kind: PersonalModuleKind): FieldConfig[] {
  if (kind === "diary") {
    return [
      { name: "title", label: "Título", type: "text" },
      { name: "content", label: "Contenido", type: "textarea" },
      { name: "tags", label: "Etiquetas separadas por coma", type: "text" },
      { name: "entryDate", label: "Fecha", type: "datetime-local" },
    ];
  }
  if (kind === "scripture") {
    return [
      { name: "reference", label: "Referencia", type: "text" },
      { name: "title", label: "Título", type: "text" },
      { name: "theme", label: "Tema", type: "text" },
      { name: "notes", label: "Notas", type: "textarea" },
      { name: "reflection", label: "Reflexión", type: "textarea" },
      { name: "studiedAt", label: "Fecha de estudio", type: "datetime-local" },
    ];
  }
  if (kind === "library") {
    return [
      { name: "title", label: "Título", type: "text" },
      {
        name: "itemType",
        label: "Tipo",
        type: "select",
        options: [
          { value: "BOOK", label: "Libro" },
          { value: "DOCUMENT", label: "Documento" },
          { value: "RESOURCE", label: "Recurso" },
          { value: "LINK", label: "Enlace" },
          { value: "MEETING_NOTE", label: "Nota de reunión" },
        ],
      },
      { name: "category", label: "Categoría", type: "text" },
      { name: "tags", label: "Etiquetas separadas por coma", type: "text" },
      { name: "url", label: "Enlace", type: "text" },
      { name: "author", label: "Autor o fuente", type: "text" },
      { name: "notes", label: "Notas", type: "textarea" },
    ];
  }
  if (kind === "habits") {
    return [
      { name: "title", label: "Hábito", type: "text" },
      { name: "description", label: "Descripción", type: "textarea" },
      {
        name: "repeatRule",
        label: "Frecuencia",
        type: "select",
        options: [
          { value: "DAILY", label: "Diario" },
          { value: "WEEKLY", label: "Semanal" },
          { value: "WEEKDAYS", label: "Días laborables" },
          { value: "CUSTOM", label: "Personalizado" },
        ],
      },
      { name: "targetCount", label: "Objetivo diario", type: "number" },
    ];
  }
  if (kind === "goals") {
    return [
      { name: "title", label: "Meta", type: "text" },
      { name: "description", label: "Descripción", type: "textarea" },
      { name: "category", label: "Categoría", type: "text" },
      { name: "targetValue", label: "Objetivo", type: "number" },
      { name: "targetAt", label: "Fecha objetivo", type: "datetime-local" },
    ];
  }
  return [
    { name: "title", label: "Título", type: "text" },
    { name: "description", label: "Descripción", type: "textarea" },
    { name: "startsAt", label: "Fecha y hora", type: "datetime-local" },
  ];
}

/** Construye el valor o estructura asociado a defaultvalues. */
function buildDefaultValues(kind: PersonalModuleKind, item: PersonalRecord | null) {
  if (!item) {
    return kind === "habits"
      ? { repeatRule: "DAILY", targetCount: 1 }
      : kind === "library"
        ? { itemType: "LINK", favorite: false }
        : kind === "goals"
          ? { targetValue: 1 }
          : {};
  }
  return {
    ...item,
    tags: item.tags?.join(", "),
  };
}

/** Construye el valor o estructura asociado a payload. */
function buildPayload(kind: PersonalModuleKind, values: PersonalFormValues) {
  if (kind === "family" || kind === "work") {
    return {
      title: values.title,
      description: values.description,
      category: kind === "family" ? "FAMILY" : "WORK",
      startsAt: values.startsAt
        ? new Date(String(values.startsAt)).toISOString()
        : new Date().toISOString(),
    };
  }
  const tags =
    typeof values.tags === "string"
      ? values.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean)
      : undefined;
  return {
    ...values,
    ...(tags ? { tags } : {}),
  };
}

/** Obtiene o calcula el valor asociado a itemendpoint. */
function getItemEndpoint(kind: PersonalModuleKind, endpoint: string, id: string) {
  if (kind === "family" || kind === "work") return `${endpoint}/${id}`;
  if (kind === "diary") return `/personal/diary/${id}`;
  if (kind === "scripture") return `/personal/scripture/${id}`;
  if (kind === "library") return `/personal/library/${id}`;
  return `${endpoint}/${id}`;
}
