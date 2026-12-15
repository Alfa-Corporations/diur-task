import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Badge, Button, Card, Col, Form, Modal, Row, Spinner } from "react-bootstrap";
import { BookOpenCheck, Plus, Search, Trash2 } from "lucide-react";
import { ConfirmModal } from "../components/ConfirmModal";
import { CallingAdminPanel } from "../components/CallingAdminPanel";
import { callingLevelLabels, type CallingLevel } from "../features/auth/auth.api";
import {
  serviceApi,
  type CallingActivityRecord,
  type CallingFrequency,
  type CallingHistoryRecord,
  type MemberCallingRecord,
} from "../features/service/service.api";

const LEVELS = Object.keys(callingLevelLabels) as CallingLevel[];

const contentStatusLabels: Record<string, string> = {
  VERIFIED_OFFICIAL: "Verificado con fuente oficial",
  PRACTICAL_GUIDE: "Guía práctica complementaria",
  ORGANIZATIONAL_SUGGESTION: "Sugerencia organizativa",
  PENDING_REVIEW: "Pendiente de revisión",
};

const activityTypeLabels: Record<CallingActivityRecord["activityType"], string> = {
  DOCUMENTED_RESPONSIBILITY: "Responsabilidad documentada",
  USUAL_GUIDE: "Actividad habitual orientativa",
  ORGANIZATION_SUGGESTION: "Sugerencia de organización",
};

const frequencyLabels: Record<CallingFrequency, string> = {
  DAILY: "Diaria",
  WEEKLY: "Semanal",
  BIWEEKLY: "Quincenal",
  MONTHLY: "Mensual",
  QUARTERLY: "Trimestral",
  YEARLY: "Anual",
  CUSTOM: "Personalizada",
  NONE: "Sin frecuencia fija",
};

type TaskDraft = {
  title: string;
  description: string;
  dueAt: string;
  reminderAt: string;
  calendarEnabled: boolean;
  calendarStartsAt: string;
  calendarEndsAt: string;
  calendarReminderAt: string;
  meetingId: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
  frequency: CallingFrequency;
  customIntervalDays: string;
};

const emptyDraft: TaskDraft = {
  title: "",
  description: "",
  dueAt: "",
  reminderAt: "",
  calendarEnabled: false,
  calendarStartsAt: "",
  calendarEndsAt: "",
  calendarReminderAt: "",
  meetingId: "",
  priority: "MEDIUM",
  frequency: "NONE",
  customIntervalDays: "",
};

/** Integra el catálogo, las selecciones personales y las sugerencias del llamamiento. */
export function CallingsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState<CallingLevel | "">("");
  const [showCatalog, setShowCatalog] = useState(false);
  const [pendingRemoval, setPendingRemoval] = useState<MemberCallingRecord | null>(null);
  const [taskSource, setTaskSource] = useState<{
    memberCallingId: string;
    activity: CallingActivityRecord;
  } | null>(null);
  const [draft, setDraft] = useState<TaskDraft>(emptyDraft);
  const catalogQuery = useQuery({
    queryKey: ["callings", "catalog", search, level],
    queryFn: () => serviceApi.callings.catalog({ search, level: level || undefined }),
  });
  const adminCatalogQuery = useQuery({
    queryKey: ["callings", "admin-catalog"],
    queryFn: () => serviceApi.callings.catalog(),
  });
  const memberCallingsQuery = useQuery({
    queryKey: ["callings", "mine"],
    queryFn: serviceApi.callings.mine,
  });
  const tasksQuery = useQuery({
    queryKey: ["tasks"],
    queryFn: serviceApi.tasks.list,
  });
  const meetingsQuery = useQuery({
    queryKey: ["meetings"],
    queryFn: serviceApi.meetings.list,
  });
  const suggestionQuery = useQuery({
    queryKey: ["callings", "next-suggestion"],
    queryFn: serviceApi.callings.nextSuggestion,
  });
  const historyQuery = useQuery({
    queryKey: ["callings", "history"],
    queryFn: () => serviceApi.callings.history(),
  });
  const refreshCallingData = () => {
    queryClient.invalidateQueries({ queryKey: ["callings"] });
    queryClient.invalidateQueries({ queryKey: ["tasks"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard", "summary"] });
    queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
    queryClient.invalidateQueries({ queryKey: ["meetings"] });
    queryClient.invalidateQueries({ queryKey: ["callings", "history"] });
    queryClient.invalidateQueries({ queryKey: ["callings", "next-suggestion"] });
  };
  const selectMutation = useMutation({
    mutationFn: serviceApi.callings.select,
    onSuccess: refreshCallingData,
  });
  const removeMutation = useMutation({
    mutationFn: serviceApi.callings.removePersonal,
    onSuccess: () => {
      setPendingRemoval(null);
      refreshCallingData();
    },
  });
  const taskMutation = useMutation({
    mutationFn: () => {
      if (!taskSource) throw new Error("Selecciona una actividad antes de crear la tarea.");
      return serviceApi.callings.createTask(taskSource.memberCallingId, taskSource.activity.id, {
        ...draft,
        title: draft.title.trim(),
        description: draft.description.trim(),
        dueAt: draft.dueAt ? new Date(draft.dueAt).toISOString() : undefined,
        reminderAt: draft.reminderAt ? new Date(draft.reminderAt).toISOString() : undefined,
        calendarStartsAt: draft.calendarStartsAt
          ? new Date(draft.calendarStartsAt).toISOString()
          : undefined,
        calendarEndsAt: draft.calendarEndsAt
          ? new Date(draft.calendarEndsAt).toISOString()
          : undefined,
        calendarReminderAt: draft.calendarReminderAt
          ? new Date(draft.calendarReminderAt).toISOString()
          : undefined,
        meetingId: draft.meetingId || undefined,
        customIntervalDays: draft.customIntervalDays
          ? Number(draft.customIntervalDays)
          : undefined,
      });
    },
    onSuccess: () => {
      setTaskSource(null);
      setDraft(emptyDraft);
      refreshCallingData();
    },
  });
  const selectedIds = useMemo(
    () => new Set((memberCallingsQuery.data ?? []).map((item) => item.callingId)),
    [memberCallingsQuery.data],
  );
  const openTaskDialog = (memberCallingId: string, activity: CallingActivityRecord) => {
    setTaskSource({ memberCallingId, activity });
    setDraft({ ...emptyDraft, title: activity.title, description: activity.description ?? "" });
  };
  const submitTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    taskMutation.mutate();
  };

  return (
    <div className="callings-page">
      <header className="callings-header">
        <div>
          <p className="eyebrow">ORGANIZA TU SERVICIO</p>
          <h1>Mis llamamientos</h1>
          <p className="callings-intro">
            Consulta información para organizarte. Las sugerencias no sustituyen las instrucciones
            de tus líderes ni las fuentes oficiales.
          </p>
        </div>
        <Button onClick={() => setShowCatalog((visible) => !visible)}>
          <BookOpenCheck size={17} className="me-2" />
          {showCatalog ? "Ver mis llamamientos" : "Explorar catálogo"}
        </Button>
      </header>

      {selectMutation.isError && (
        <Alert variant="danger">No se pudo guardar la selección personal.</Alert>
      )}
      {removeMutation.isError && (
        <Alert variant="danger">No se pudo quitar el llamamiento personal.</Alert>
      )}
      {taskMutation.isError && (
        <Alert variant="danger">
          No se pudo crear la tarea. Revisa los datos e inténtalo de nuevo.
        </Alert>
      )}
      {!showCatalog && (
        <Card className="calling-suggestion-card mb-4">
          <Card.Body>
            <p className="eyebrow mb-1">SIGUIENTE PASO SUGERIDO</p>
            {suggestionQuery.isPending ? (
              <Spinner size="sm" animation="border" aria-label="Analizando agenda y tareas" />
            ) : suggestionQuery.isError ? (
              <Alert variant="danger" className="mb-0">No se pudo analizar tu agenda y tareas.</Alert>
            ) : suggestionQuery.data ? (
              <>
                <h2>{suggestionQuery.data.title}</h2>
                <p className="mb-0">{suggestionQuery.data.reason}</p>
                {suggestionQuery.data.dueAt && (
                  <small className="text-muted">
                    Fecha: {new Intl.DateTimeFormat("es", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(suggestionQuery.data.dueAt))}
                  </small>
                )}
              </>
            ) : (
              <p className="mb-0 text-muted">
                No hay un siguiente paso urgente. Las sugerencias no son obligaciones.
              </p>
            )}
          </Card.Body>
        </Card>
      )}
      <CallingAdminPanel callings={adminCatalogQuery.data ?? []} />

      {showCatalog ? (
        <section aria-label="Catálogo de llamamientos">
          <div className="callings-filters">
            <Form.Group className="callings-search">
              <Form.Label className="visually-hidden">Buscar llamamientos</Form.Label>
              <Search size={17} aria-hidden="true" />
              <Form.Control
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por llamamiento"
              />
            </Form.Group>
            <Form.Select
              aria-label="Filtrar por nivel organizativo"
              value={level}
              onChange={(event) => setLevel(event.target.value as CallingLevel | "")}
            >
              <option value="">Todos los niveles</option>
              {LEVELS.map((item) => (
                <option key={item} value={item}>
                  {callingLevelLabels[item]}
                </option>
              ))}
            </Form.Select>
          </div>
          {catalogQuery.isPending ? (
            <div className="py-5 text-center">
              <Spinner animation="border" aria-label="Cargando catálogo" />
            </div>
          ) : catalogQuery.isError ? (
            <Alert variant="danger">No se pudo cargar el catálogo de llamamientos.</Alert>
          ) : catalogQuery.data?.length ? (
            <Row xs={1} md={2} xl={3} className="g-3">
              {catalogQuery.data.map((calling) => (
                <Col key={calling.id}>
                  <Card className="calling-card h-100">
                    <Card.Body>
                      <div className="calling-card-title">
                        <div>
                          <Badge bg="light" text="dark">
                            {callingLevelLabels[calling.level]}
                          </Badge>
                          <h2>{calling.name}</h2>
                        </div>
                      </div>
                      <p className="calling-content-status">
                        {contentStatusLabels[calling.contentStatus] ?? "Pendiente de revisión"}
                      </p>
                      {calling.description && <p>{calling.description}</p>}
                      {calling.purpose && (
                        <p>
                          <strong>Propósito:</strong> {calling.purpose}
                        </p>
                      )}
                      {calling.resources?.length ? (
                        <div className="calling-resource-links">
                          <strong>Recursos:</strong>
                          {calling.resources.map((resource) => (
                            <a
                              key={resource.id}
                              href={resource.url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {resource.title}
                            </a>
                          ))}
                        </div>
                      ) : null}
                      <Button
                        variant={
                          selectedIds.has(calling.id) ? "outline-secondary" : "outline-primary"
                        }
                        disabled={selectedIds.has(calling.id) || selectMutation.isPending}
                        onClick={() => selectMutation.mutate(calling.id)}
                      >
                        <Plus size={16} className="me-1" />
                        {selectedIds.has(calling.id)
                          ? "Ya está en mis llamamientos"
                          : "Añadir para organización personal"}
                      </Button>
                    </Card.Body>
                  </Card>
                </Col>
              ))}
            </Row>
          ) : (
            <Alert variant="light">No hay llamamientos que coincidan con la búsqueda.</Alert>
          )}
        </section>
      ) : (
        <section aria-label="Llamamientos seleccionados">
          {memberCallingsQuery.isPending ? (
            <div className="py-5 text-center">
              <Spinner animation="border" aria-label="Cargando mis llamamientos" />
            </div>
          ) : memberCallingsQuery.isError ? (
            <Alert variant="danger">No se pudieron cargar tus llamamientos.</Alert>
          ) : memberCallingsQuery.data?.length ? (
            <Row xs={1} xl={2} className="g-3">
              {memberCallingsQuery.data.map((memberCalling) => {
                const calling = memberCalling.calling;
                const linkedTasks = (tasksQuery.data ?? []).filter(
                  (task) => task.callingId === calling.id,
                );
                const completedCount = linkedTasks.filter((task) =>
                  Boolean(task.completedAt),
                ).length;
                return (
                  <Col key={memberCalling.id}>
                    <Card className="calling-card h-100">
                      <Card.Body>
                        <div className="calling-card-title">
                          <div>
                            <Badge
                              bg={
                                memberCalling.assignmentType === "FORMAL_ASSIGNMENT"
                                  ? "success"
                                  : "secondary"
                              }
                            >
                              {memberCalling.assignmentType === "FORMAL_ASSIGNMENT"
                                ? "Asignación formal"
                                : "Selección personal"}
                            </Badge>
                            <h2>{calling.name}</h2>
                            <p>{callingLevelLabels[calling.level]}</p>
                          </div>
                          {memberCalling.assignmentType === "PERSONAL_SELECTION" && (
                            <Button
                              variant="outline-danger"
                              size="sm"
                              aria-label={`Quitar ${calling.name} de mis selecciones`}
                              onClick={() => setPendingRemoval(memberCalling)}
                            >
                              <Trash2 size={16} />
                            </Button>
                          )}
                        </div>
                        {memberCalling.startedAt && <p>Inicio: {memberCalling.startedAt}</p>}
                        {calling.description && <p>{calling.description}</p>}
                        {calling.purpose && (
                          <p>
                            <strong>Propósito:</strong> {calling.purpose}
                          </p>
                        )}
                        <p className="calling-content-status">
                          {contentStatusLabels[calling.contentStatus] ?? "Pendiente de revisión"}
                        </p>
                        {calling.sourceUrl && (
                          <p>
                            Fuente:{" "}
                            <a href={calling.sourceUrl} target="_blank" rel="noreferrer">
                              {calling.sourceName ||
                                calling.sourceSection ||
                                "Consultar referencia"}
                            </a>
                          </p>
                        )}
                        {calling.lastVerifiedAt && (
                          <small className="text-muted">
                            Verificado:{" "}
                            {new Intl.DateTimeFormat("es").format(new Date(calling.lastVerifiedAt))}
                          </small>
                        )}
                        {calling.resources?.length ? (
                          <>
                            <h3>Capacitación y referencias</h3>
                            <ul className="calling-list">
                              {calling.resources.map((resource) => (
                                <li key={resource.id}>
                                  <a href={resource.url} target="_blank" rel="noreferrer">
                                    {resource.title}
                                  </a>
                                  <Badge bg="light" text="dark" className="ms-2">
                                    {contentStatusLabels[resource.contentStatus]}
                                  </Badge>
                                  {resource.description && <p>{resource.description}</p>}
                                </li>
                              ))}
                            </ul>
                          </>
                        ) : null}

                        <div
                          className="calling-progress"
                          aria-label="Progreso de tareas relacionadas"
                        >
                          <strong>Seguimiento de tareas</strong>
                          <span>
                            {completedCount} de {linkedTasks.length} completadas
                          </span>
                        </div>

                        <h3>Responsabilidades</h3>
                        {calling.responsibilities?.length ? (
                          <ul className="calling-list">
                            {calling.responsibilities.map((responsibility) => (
                              <li key={responsibility.id}>
                                <strong>{responsibility.title}</strong>
                                <Badge bg="light" text="dark">
                                  {contentStatusLabels[responsibility.contentStatus]}
                                </Badge>
                                {responsibility.description && <p>{responsibility.description}</p>}
                                {responsibility.sourceUrl && (
                                  <a
                                    href={responsibility.sourceUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    {responsibility.sourceName ||
                                      responsibility.sourceSection ||
                                      "Ver referencia"}
                                  </a>
                                )}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-muted">
                            No hay responsabilidades documentadas en el catálogo.
                          </p>
                        )}

                        <h3>Actividades para organizar</h3>
                        {calling.activities?.length ? (
                          <ul className="calling-list calling-activities">
                            {calling.activities.map((activity) => (
                              <li key={activity.id}>
                                <div className="calling-activity-heading">
                                  <strong>{activity.title}</strong>
                                  <Badge bg="light" text="dark">
                                    {activityTypeLabels[activity.activityType]}
                                  </Badge>
                                </div>
                                {activity.description && <p>{activity.description}</p>}
                                {activity.frequency !== "NONE" && (
                                  <p className="text-muted small">
                                    Frecuencia orientativa editable:{" "}
                                    {activity.frequency === "CUSTOM"
                                      ? activity.customFrequency || "Personalizada"
                                      : frequencyLabels[activity.frequency]}
                                  </p>
                                )}
                                {activity.sourceUrl && (
                                  <a href={activity.sourceUrl} target="_blank" rel="noreferrer">
                                    Referencia
                                  </a>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline-primary"
                                  className="d-block mt-2"
                                  onClick={() => openTaskDialog(memberCalling.id, activity)}
                                >
                                  Convertir en tarea
                                </Button>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-muted">
                            Aún no hay sugerencias revisadas para este llamamiento.
                          </p>
                        )}
                      </Card.Body>
                    </Card>
                  </Col>
                );
              })}
            </Row>
          ) : (
            <Card className="calling-empty">
              <Card.Body>
                <h2>Aún no has añadido llamamientos</h2>
                <p>Explora el catálogo para crear una selección de organización personal.</p>
                <Button onClick={() => setShowCatalog(true)}>Explorar catálogo</Button>
              </Card.Body>
            </Card>
          )}
        </section>
      )}

      {!showCatalog && (
        <Card className="calling-history-card mt-4">
          <Card.Body>
            <h2 className="h5">Historial personal</h2>
            {historyQuery.isError && (
              <Alert variant="danger">No se pudo cargar tu historial personal.</Alert>
            )}
            {historyQuery.isPending ? (
              <Spinner size="sm" animation="border" aria-label="Cargando historial personal" />
            ) : historyQuery.data?.length ? (
              <div className="calling-history-list">
                {(historyQuery.data as CallingHistoryRecord[]).slice(0, 10).map((entry) => (
                  <div className="calling-history-row" key={entry.id}>
                    <div>
                      <Badge bg={entry.action === "TASK_COMPLETED" ? "success" : "light"} text="dark">
                        {entry.action === "TASK_COMPLETED"
                          ? "Completada"
                          : entry.action === "TASK_CREATED"
                            ? "Creada"
                            : entry.action === "TASK_REOPENED"
                              ? "Reabierta"
                              : "Actualizada"}
                      </Badge>
                      <strong>{String(entry.details.title ?? "Actividad de llamamiento")}</strong>
                    </div>
                    <small className="text-muted">
                      {new Intl.DateTimeFormat("es", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(entry.createdAt))}
                    </small>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted mb-0">Las tareas realizadas y sus cambios aparecerán aquí.</p>
            )}
          </Card.Body>
        </Card>
      )}

      <Modal show={Boolean(taskSource)} onHide={() => setTaskSource(null)} centered>
        <Form onSubmit={submitTask}>
          <Modal.Header closeButton>
            <Modal.Title>Crear tarea personal</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <p className="text-muted">
              Esta actividad es una ayuda organizativa. Revisa y configura sus detalles antes de
              guardarla.
            </p>
            <Form.Group className="mb-3">
              <Form.Label>Título</Form.Label>
              <Form.Control
                required
                maxLength={160}
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Descripción o notas</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                maxLength={2000}
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              />
            </Form.Group>
            <Row>
              <Col xs={12} sm={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Vencimiento</Form.Label>
                  <Form.Control
                    type="datetime-local"
                    required={draft.frequency !== "NONE"}
                    value={draft.dueAt}
                    onChange={(event) => setDraft({ ...draft, dueAt: event.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col xs={12} sm={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Prioridad</Form.Label>
                  <Form.Select
                    value={draft.priority}
                    onChange={(event) =>
                      setDraft({ ...draft, priority: event.target.value as TaskDraft["priority"] })
                    }
                  >
                    <option value="LOW">Baja</option>
                    <option value="MEDIUM">Media</option>
                    <option value="HIGH">Alta</option>
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-3">
              <Form.Label>Frecuencia (opcional)</Form.Label>
              <Form.Select
                value={draft.frequency}
                onChange={(event) =>
                  setDraft({ ...draft, frequency: event.target.value as CallingFrequency })
                }
              >
                {Object.entries(frequencyLabels).map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </Form.Select>
              {draft.frequency === "CUSTOM" && (
                <Form.Control
                  className="mt-2"
                  required
                  type="number"
                  min={1}
                  max={365}
                  placeholder="Cada cuántos días (1–365)"
                  value={draft.customIntervalDays}
                  onChange={(event) =>
                    setDraft({ ...draft, customIntervalDays: event.target.value })
                  }
                />
              )}
              <Form.Text>
                La siguiente tarea se generará al completar esta. Confirma la frecuencia antes de
                activarla.
              </Form.Text>
            </Form.Group>
            <Row>
              <Col xs={12} sm={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Recordatorio de tarea</Form.Label>
                  <Form.Control
                    type="datetime-local"
                    value={draft.reminderAt}
                    onChange={(event) => setDraft({ ...draft, reminderAt: event.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col xs={12} sm={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Vincular reunión propia (opcional)</Form.Label>
                  <Form.Select
                    value={draft.meetingId}
                    onChange={(event) => setDraft({ ...draft, meetingId: event.target.value })}
                  >
                    <option value="">Sin reunión vinculada</option>
                    {(meetingsQuery.data ?? [])
                      .filter((meeting) => meeting.isOwner && meeting.status === "SCHEDULED")
                      .map((meeting) => (
                        <option key={meeting.id} value={meeting.id}>
                          {meeting.title}
                        </option>
                      ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
            <Card className="calling-calendar-options">
              <Card.Body>
                <Form.Check
                  type="switch"
                  id="calling-calendar-toggle"
                  label="Añadir también un evento al calendario"
                  checked={Boolean(draft.calendarStartsAt)}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      calendarEnabled: event.target.checked,
                      calendarEndsAt: event.target.checked ? draft.calendarEndsAt : "",
                      calendarReminderAt: event.target.checked ? draft.calendarReminderAt : "",
                    })
                  }
                />
                {draft.calendarEnabled && (
                  <Row className="g-3 mt-1">
                    <Col xs={12} sm={6}>
                      <Form.Label>Inicio en calendario</Form.Label>
                      <Form.Control
                        type="datetime-local"
                        required
                        value={draft.calendarStartsAt}
                        onChange={(event) =>
                          setDraft({ ...draft, calendarStartsAt: event.target.value })
                        }
                      />
                    </Col>
                    <Col xs={12} sm={6}>
                      <Form.Label>Fin (opcional)</Form.Label>
                      <Form.Control
                        type="datetime-local"
                        value={draft.calendarEndsAt}
                        onChange={(event) =>
                          setDraft({ ...draft, calendarEndsAt: event.target.value })
                        }
                      />
                    </Col>
                    <Col xs={12}>
                      <Form.Label>Recordatorio del calendario</Form.Label>
                      <Form.Control
                        type="datetime-local"
                        value={draft.calendarReminderAt}
                        onChange={(event) =>
                          setDraft({ ...draft, calendarReminderAt: event.target.value })
                        }
                      />
                    </Col>
                  </Row>
                )}
              </Card.Body>
            </Card>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" type="button" onClick={() => setTaskSource(null)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={taskMutation.isPending}>
              {taskMutation.isPending ? "Guardando..." : "Guardar tarea"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <ConfirmModal
        show={Boolean(pendingRemoval)}
        title="Quitar selección personal"
        message={`¿Quitar "${pendingRemoval?.calling.name ?? ""}" de tus llamamientos personales? La asignación formal, si existe, no cambiará.`}
        busy={removeMutation.isPending}
        onCancel={() => setPendingRemoval(null)}
        onConfirm={() => pendingRemoval && removeMutation.mutate(pendingRemoval.id)}
      />
    </div>
  );
}
