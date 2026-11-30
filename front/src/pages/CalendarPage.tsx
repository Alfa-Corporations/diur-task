import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Form, Modal } from "react-bootstrap";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../lib/api";
import { queueLocalMutation } from "../lib/offline-store";
import { ConfirmModal } from "../components/ConfirmModal";
import { getCurrentUser } from "../features/auth/auth.api";
import { currentUserQueryKey } from "../features/auth/auth.keys";

interface CalendarRecord {
  id: string;
  title: string;
  description?: string;
  category: "SERVICE" | "FAMILY" | "WORK" | "PERSONAL" | "GOAL" | "MEETING" | "REMINDER";
  startsAt: string;
  endsAt?: string;
  repeatRule?: string;
  reminderAt?: string;
}

const categoryLabels: Record<CalendarRecord["category"], string> = {
  SERVICE: "Servicio",
  FAMILY: "Familia",
  WORK: "Trabajo",
  PERSONAL: "Personal",
  GOAL: "Meta",
  MEETING: "Reunión",
  REMINDER: "Recordatorio",
};

const eventSchema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio").max(160),
  description: z.string().trim().max(4000).optional(),
  category: z.enum(["SERVICE", "FAMILY", "WORK", "PERSONAL", "GOAL", "MEETING", "REMINDER"]),
  startsAt: z.string().min(1, "Selecciona fecha y hora"),
  endsAt: z.string().optional(),
  repeatRule: z.string().trim().max(120).optional(),
  reminderAt: z.string().optional(),
});

type EventInput = z.infer<typeof eventSchema>;

/** Renderiza la página Calendar. */
export function CalendarPage() {
  const userQuery = useQuery({
    queryKey: currentUserQueryKey,
    queryFn: getCurrentUser,
  });
  const [view, setView] = useState<"month" | "week" | "day">("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [category, setCategory] = useState("ALL");
  const [editing, setEditing] = useState<CalendarRecord | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<CalendarRecord | null>(null);
  const queryClient = useQueryClient();
  /** Ejecuta una consulta PostgreSQL sobre el pool compartido. */
  const query = useQuery({
    queryKey: ["calendar", category],
    queryFn: async () => {
      const response = await api.get<{ data: { events: CalendarRecord[] } }>(
        `/calendar/events${category === "ALL" ? "" : `?category=${category}`}`,
      );
      return response.data.data.events;
    },
  });
  const removeMutation = useMutation({
    mutationFn: async (event: CalendarRecord) => {
      if (!navigator.onLine) {
        if (!userQuery.data) throw new Error("No se pudo identificar la cuenta local");
        await queueLocalMutation(userQuery.data.id, "calendar-event", event.id, "delete", {});
      } else {
        await api.delete(`/calendar/events/${event.id}`);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar"] });
      setDeleting(null);
    },
  });
  /** Implementa la operación local denominada filtered. */
  const filtered = useMemo(() => {
    const start = startForView(view, cursor);
    const end = endForView(view, cursor);
    return (query.data ?? []).filter((event) => {
      const date = new Date(event.startsAt);
      return date >= start && date <= end;
    });
  }, [cursor, query.data, view]);

  /** Implementa la operación local denominada shift. */
  const shift = (direction: number) => {
    const next = new Date(cursor);
    if (view === "month") next.setMonth(next.getMonth() + direction);
    if (view === "week") next.setDate(next.getDate() + direction * 7);
    if (view === "day") next.setDate(next.getDate() + direction);
    setCursor(next);
  };

  return (
    <div className="content-page calendar-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Planificación integrada</p>
          <h1>Calendario</h1>
        </div>
        <Button className="quick-add-button" onClick={() => setEditing(null)}>
          Nuevo evento
        </Button>
      </div>

      <div className="calendar-toolbar">
        <div className="calendar-nav">
          <button type="button" onClick={() => shift(-1)} aria-label="Anterior">
            <ChevronLeft size={17} />
          </button>
          <strong>{titleForView(view, cursor)}</strong>
          <button type="button" onClick={() => shift(1)} aria-label="Siguiente">
            <ChevronRight size={17} />
          </button>
        </div>
        <div className="calendar-controls">
          <Form.Select
            value={view}
            onChange={(event) => setView(event.target.value as "month" | "week" | "day")}
            aria-label="Vista del calendario"
          >
            <option value="month">Mes</option>
            <option value="week">Semana</option>
            <option value="day">Día</option>
          </Form.Select>
          <Form.Select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            aria-label="Filtrar categoría"
          >
            <option value="ALL">Todas las categorías</option>
            {Object.entries(categoryLabels).map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </Form.Select>
        </div>
      </div>

      {query.isError && <Alert variant="danger">No se pudo cargar el calendario.</Alert>}
      {query.isPending ? (
        <div className="calendar-skeleton" aria-busy="true">
          Cargando calendario...
        </div>
      ) : (
        <div className={`calendar-grid view-${view}`}>
          {view === "month"
            ? buildMonthDays(cursor).map((date) => (
                <div
                  className={`calendar-day${date.getMonth() !== cursor.getMonth() ? " muted" : ""}`}
                  key={date.toISOString()}
                >
                  <span>{date.getDate()}</span>
                  {filtered
                    .filter((event) => sameDay(new Date(event.startsAt), date))
                    .map((event) => (
                      <button
                        type="button"
                        className={`calendar-event category-${event.category.toLowerCase()}`}
                        key={event.id}
                        onClick={() => setEditing(event)}
                      >
                        {event.title}
                      </button>
                    ))}
                </div>
              ))
            : filtered.map((event) => (
                <button
                  type="button"
                  className={`calendar-list-event category-${event.category.toLowerCase()}`}
                  key={event.id}
                  onClick={() => setEditing(event)}
                >
                  <strong>{event.title}</strong>
                  <span>{categoryLabels[event.category]}</span>
                  <time>
                    {new Intl.DateTimeFormat("es", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(event.startsAt))}
                  </time>
                </button>
              ))}
          {!filtered.length && (
            <div className="calendar-empty">
              <CalendarDays size={24} />
              <span>No hay eventos en este período</span>
            </div>
          )}
        </div>
      )}

      <Modal show={editing !== undefined} onHide={() => setEditing(undefined)} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title className="h5">{editing ? "Editar evento" : "Crear evento"}</Modal.Title>
        </Modal.Header>
        {editing !== undefined && (
          <Modal.Body>
            <EventForm event={editing} close={() => setEditing(undefined)} />
          </Modal.Body>
        )}
      </Modal>
      <ConfirmModal
        show={Boolean(deleting)}
        title="Eliminar evento"
        message={`¿Eliminar "${deleting?.title ?? ""}"?`}
        busy={removeMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && removeMutation.mutate(deleting)}
      />
      {filtered.length > 0 && (
        <button
          type="button"
          className="d-none"
          onClick={() => setDeleting(filtered[0])}
          aria-label="Acción auxiliar"
        />
      )}
    </div>
  );
}

/** Renderiza el componente EventForm. */
function EventForm({ event, close }: { event: CalendarRecord | null; close: () => void }) {
  const userQuery = useQuery({
    queryKey: currentUserQueryKey,
    queryFn: getCurrentUser,
  });
  const queryClient = useQueryClient();
  const form = useForm<EventInput>({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      title: event?.title ?? "",
      description: event?.description ?? "",
      category: event?.category ?? "PERSONAL",
      startsAt: event?.startsAt ? event.startsAt.slice(0, 16) : "",
      endsAt: event?.endsAt ? event.endsAt.slice(0, 16) : "",
      repeatRule: event?.repeatRule ?? "",
      reminderAt: event?.reminderAt ? event.reminderAt.slice(0, 16) : "",
    },
  });
  const mutation = useMutation({
    mutationFn: async (input: EventInput) => {
      const payload = {
        ...input,
        startsAt: new Date(input.startsAt).toISOString(),
        endsAt: input.endsAt ? new Date(input.endsAt).toISOString() : null,
        reminderAt: input.reminderAt ? new Date(input.reminderAt).toISOString() : null,
      };
      if (!navigator.onLine) {
        if (!userQuery.data) throw new Error("No se pudo identificar la cuenta local");
        await queueLocalMutation(
          userQuery.data.id,
          "calendar-event",
          event?.id ?? crypto.randomUUID(),
          event ? "update" : "create",
          payload,
          1,
        );
        return;
      }
      if (event) await api.patch(`/calendar/events/${event.id}`, payload);
      else await api.post("/calendar/events", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar"] });
      close();
    },
  });
  return (
    <Form onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
      {mutation.isError && <Alert variant="danger">No se pudo guardar el evento.</Alert>}
      <Form.Group className="mb-3">
        <Form.Label>Título</Form.Label>
        <Form.Control
          {...form.register("title")}
          isInvalid={Boolean(form.formState.errors.title)}
        />
        <Form.Control.Feedback type="invalid">
          {form.formState.errors.title?.message}
        </Form.Control.Feedback>
      </Form.Group>
      <Form.Group className="mb-3">
        <Form.Label>Categoría</Form.Label>
        <Form.Select {...form.register("category")}>
          {Object.entries(categoryLabels).map(([value, label]) => (
            <option value={value} key={value}>
              {label}
            </option>
          ))}
        </Form.Select>
      </Form.Group>
      <div className="row">
        <div className="col-12 col-md-6">
          <Form.Group className="mb-3">
            <Form.Label>Inicio</Form.Label>
            <Form.Control type="datetime-local" {...form.register("startsAt")} />
          </Form.Group>
        </div>
        <div className="col-12 col-md-6">
          <Form.Group className="mb-3">
            <Form.Label>Fin</Form.Label>
            <Form.Control type="datetime-local" {...form.register("endsAt")} />
          </Form.Group>
        </div>
      </div>
      <Form.Group className="mb-3">
        <Form.Label>Recordatorio</Form.Label>
        <Form.Control type="datetime-local" {...form.register("reminderAt")} />
      </Form.Group>
      <Form.Group className="mb-3">
        <Form.Label>Repetición</Form.Label>
        <Form.Control
          placeholder="Ej.: semanal, mensual o una regla personalizada"
          {...form.register("repeatRule")}
        />
      </Form.Group>
      <Form.Group className="mb-3">
        <Form.Label>Descripción</Form.Label>
        <Form.Control as="textarea" rows={3} {...form.register("description")} />
      </Form.Group>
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

/** Calcula el límite temporal usado por la vista del calendario. */
function startForView(view: "month" | "week" | "day", cursor: Date) {
  const date = new Date(cursor);
  if (view === "day") date.setHours(0, 0, 0, 0);
  if (view === "week") {
    const diff = date.getDay() === 0 ? -6 : 1 - date.getDay();
    date.setDate(date.getDate() + diff);
    date.setHours(0, 0, 0, 0);
  }
  if (view === "month") {
    date.setDate(1);
    date.setHours(0, 0, 0, 0);
  }
  return date;
}

/** Calcula el límite temporal usado por la vista del calendario. */
function endForView(view: "month" | "week" | "day", cursor: Date) {
  const date = new Date(cursor);
  if (view === "day") date.setHours(23, 59, 59, 999);
  if (view === "week") {
    const diff = date.getDay() === 0 ? 0 : 7 - date.getDay();
    date.setDate(date.getDate() + diff);
    date.setHours(23, 59, 59, 999);
  }
  if (view === "month") {
    date.setMonth(date.getMonth() + 1, 0);
    date.setHours(23, 59, 59, 999);
  }
  return date;
}

/** Implementa la operación local denominada titleForView. */
function titleForView(view: "month" | "week" | "day", cursor: Date) {
  if (view === "day") return new Intl.DateTimeFormat("es", { dateStyle: "full" }).format(cursor);
  if (view === "week")
    return `Semana del ${new Intl.DateTimeFormat("es", { day: "numeric", month: "long" }).format(startForView("week", cursor))}`;
  return new Intl.DateTimeFormat("es", { month: "long", year: "numeric" }).format(cursor);
}

/** Construye el valor o estructura asociado a monthdays. */
function buildMonthDays(cursor: Date) {
  const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

/** Compara los valores indicados y determina si representan lo mismo. */
function sameDay(left: Date, right: Date) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}
