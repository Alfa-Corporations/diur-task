import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Col, Form, Row } from "react-bootstrap";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CalendarDays, CheckSquare2, Columns3 } from "lucide-react";
import { ConfirmModal } from "../components/ConfirmModal";
import { ServicePage } from "../components/ServicePage";
import { serviceApi, type TaskRecord } from "../features/service/service.api";

const taskSchema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio").max(160),
  description: z.string().trim().max(2000).optional(),
  dueAt: z.string().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
  category: z.string().trim().max(80).optional(),
});

type TaskInput = z.infer<typeof taskSchema>;

/** Renderiza la página Tasks. */
export function TasksPage() {
  const [view, setView] = useState<"list" | "board">("list");
  const [filter, setFilter] = useState("ALL");
  const [deleting, setDeleting] = useState<TaskRecord | null>(null);
  const queryClient = useQueryClient();
  /** Ejecuta una consulta PostgreSQL sobre el pool compartido. */
  const query = useQuery({ queryKey: ["tasks"], queryFn: serviceApi.tasks.list });
  const removeMutation = useMutation({
    mutationFn: (id: string) => serviceApi.tasks.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", "summary"] });
      setDeleting(null);
    },
  });
  /** Implementa la operación local denominada items. */
  const items = useMemo(() => {
    const all = query.data ?? [];
    return all.filter((task) =>
      filter === "ALL"
        ? true
        : filter === "COMPLETED"
          ? Boolean(task.completedAt)
          : filter === "OVERDUE"
            ? !task.completedAt &&
              Boolean(task.dueAt && new Date(task.dueAt).getTime() < Date.now())
            : !task.completedAt,
    );
  }, [filter, query.data]);

  /** Renderiza el componente renderTaskForm. */
  const renderTaskForm = (task: TaskRecord | null, close: () => void) => (
    <TaskForm task={task} close={close} />
  );

  return (
    <div>
      <div className="task-view-controls">
        <Form.Select
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          aria-label="Filtrar tareas"
        >
          <option value="ALL">Todas</option>
          <option value="PENDING">Pendientes</option>
          <option value="OVERDUE">Vencidas</option>
          <option value="COMPLETED">Completadas</option>
        </Form.Select>
        <div className="view-switch" aria-label="Tipo de vista">
          <button
            type="button"
            className={view === "list" ? "active" : ""}
            onClick={() => setView("list")}
            aria-label="Vista de lista"
          >
            <CheckSquare2 size={16} />
          </button>
          <button
            type="button"
            className={view === "board" ? "active" : ""}
            onClick={() => setView("board")}
            aria-label="Vista de tablero"
          >
            <Columns3 size={16} />
          </button>
        </div>
      </div>
      {view === "board" ? (
        <div className="task-board">
          {(["PENDING", "IN_PROGRESS", "COMPLETED"] as const).map((status) => (
            <section className="task-column" key={status}>
              <h2>
                {status === "PENDING"
                  ? "Pendientes"
                  : status === "IN_PROGRESS"
                    ? "En proceso"
                    : "Completadas"}
              </h2>
              {items
                .filter((task) =>
                  status === "COMPLETED"
                    ? Boolean(task.completedAt)
                    : status === "IN_PROGRESS"
                      ? task.status === "IN_PROGRESS" && !task.completedAt
                      : !task.completedAt && task.status !== "IN_PROGRESS",
                )
                .map((task) => (
                  <TaskCard task={task} key={task.id} onDelete={() => setDeleting(task)} />
                ))}
            </section>
          ))}
        </div>
      ) : (
        <ServicePage
          title="Tareas"
          eyebrow="Organización personal"
          items={items}
          loading={query.isPending}
          error={query.isError}
          searchLabel="Buscar tareas"
          getSearchText={(task) => `${task.title} ${task.description ?? ""} ${task.category ?? ""}`}
          renderItem={(task) => <TaskCard task={task} onDelete={() => setDeleting(task)} />}
          renderForm={renderTaskForm}
          onDelete={setDeleting}
          getDeleteLabel={(task) => task.title}
          emptyText="No hay tareas"
          addLabel="Nueva tarea"
        />
      )}
      {removeMutation.isError && <Alert variant="danger">No se pudo eliminar la tarea.</Alert>}
      <ConfirmModal
        show={Boolean(deleting)}
        title="Eliminar tarea"
        message={`¿Eliminar "${deleting?.title ?? ""}"? Esta acción no se puede deshacer.`}
        busy={removeMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && removeMutation.mutate(deleting.id)}
      />
    </div>
  );
}

/** Renderiza el componente TaskCard. */
function TaskCard({ task, onDelete }: { task: TaskRecord; onDelete: () => void }) {
  const queryClient = useQueryClient();
  const toggle = useMutation({
    mutationFn: () =>
      serviceApi.tasks.update(task.id, {
        completed: !task.completedAt,
      } as Partial<TaskRecord>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", "summary"] });
    },
  });
  return (
    <div className="task-card-content">
      <button
        type="button"
        className={`task-checkbox${task.completedAt ? " checked" : ""}`}
        onClick={() => toggle.mutate()}
        aria-label={task.completedAt ? "Marcar como pendiente" : "Completar tarea"}
      >
        {task.completedAt ? "✓" : ""}
      </button>
      <div>
        <strong>{task.title}</strong>
        {task.description && <p>{task.description}</p>}
        <div className="record-meta">
          {task.priority && (
            <span className={`priority ${task.priority.toLowerCase()}`}>{task.priority}</span>
          )}
          {task.category && <span>{task.category}</span>}
          {task.dueAt && (
            <span>
              <CalendarDays size={13} />
              {new Intl.DateTimeFormat("es").format(new Date(task.dueAt))}
            </span>
          )}
        </div>
      </div>
      <Button
        variant="link"
        className="card-delete"
        onClick={onDelete}
        aria-label={`Eliminar ${task.title}`}
      >
        ×
      </Button>
    </div>
  );
}

/** Renderiza el componente TaskForm. */
function TaskForm({ task, close }: { task: TaskRecord | null; close: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<TaskInput>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: task?.title ?? "",
      description: task?.description ?? "",
      dueAt: task?.dueAt ? task.dueAt.slice(0, 16) : "",
      priority: task?.priority ?? "MEDIUM",
      category: task?.category ?? "",
    },
  });
  const mutation = useMutation({
    mutationFn: (input: TaskInput) => {
      const payload = {
        ...input,
        dueAt: input.dueAt ? new Date(input.dueAt).toISOString() : null,
      };
      return task ? serviceApi.tasks.update(task.id, payload) : serviceApi.tasks.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", "summary"] });
      close();
    },
  });
  return (
    <Form onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
      {mutation.isError && <Alert variant="danger">No se pudo guardar la tarea.</Alert>}
      <Row>
        <Col xs={12}>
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
        </Col>
        <Col xs={12}>
          <Form.Group className="mb-3">
            <Form.Label>Descripción</Form.Label>
            <Form.Control as="textarea" rows={3} {...form.register("description")} />
          </Form.Group>
        </Col>
        <Col xs={12} md={6}>
          <Form.Group className="mb-3">
            <Form.Label>Fecha de vencimiento</Form.Label>
            <Form.Control type="datetime-local" {...form.register("dueAt")} />
          </Form.Group>
        </Col>
        <Col xs={12} md={6}>
          <Form.Group className="mb-3">
            <Form.Label>Prioridad</Form.Label>
            <Form.Select {...form.register("priority")}>
              <option value="LOW">Baja</option>
              <option value="MEDIUM">Media</option>
              <option value="HIGH">Alta</option>
            </Form.Select>
          </Form.Group>
        </Col>
        <Col xs={12}>
          <Form.Group className="mb-3">
            <Form.Label>Categoría</Form.Label>
            <Form.Control {...form.register("category")} />
          </Form.Group>
        </Col>
      </Row>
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
