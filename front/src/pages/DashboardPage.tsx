import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CSSProperties } from "react";
import { Alert, Button, Card, ProgressBar } from "react-bootstrap";
import {
  CalendarDays,
  Check,
  CheckSquare,
  Clock3,
  Inbox,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  Target,
  UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { getDashboardSummary } from "../features/dashboard/dashboard.api";
import { getCurrentUser } from "../features/auth/auth.api";
import { currentUserQueryKey } from "../features/auth/auth.keys";
import { api } from "../lib/api";
import { IndependenceNotice } from "../components/IndependenceNotice";

/** Formatea date para su presentación. */
const formatDate = (value: string) =>
  new Intl.DateTimeFormat("es", { day: "numeric", month: "short" }).format(new Date(value));

/** Formatea time para su presentación. */
const formatTime = (value: string) =>
  new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit" }).format(new Date(value));

/** Renderiza la página Dashboard. */
export function DashboardPage() {
  const queryClient = useQueryClient();
  const userQuery = useQuery({
    queryKey: currentUserQueryKey,
    queryFn: getCurrentUser,
  });
  const dashboardQuery = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: getDashboardSummary,
  });
  const user = userQuery.data;
  const [inviteFeedback, setInviteFeedback] = useState<{
    variant: "success" | "danger";
    message: string;
  } | null>(null);
  const summary = dashboardQuery.data;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";
  const today = new Intl.DateTimeFormat("es", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
  const completion =
    summary?.weekly.created && summary.weekly.created > 0
      ? Math.round((summary.weekly.completed / summary.weekly.created) * 100)
      : 0;
  const completeTaskMutation = useMutation({
    mutationFn: (taskId: string) => api.patch(`/tasks/${taskId}`, { completed: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard", "summary"] });
    },
  });
  const inviteFriend = async () => {
    const url = window.location.origin;
    const text =
      "Te invito a conocer DIUR TASK, una agenda administrativa personal e independiente para organizar el servicio.";
    setInviteFeedback(null);
    if (navigator.share) {
      try {
        await navigator.share({ title: "DIUR TASK", text, url });
        setInviteFeedback({ variant: "success", message: "Invitación compartida." });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
      await navigator.clipboard.writeText(`${text} ${url}`);
      setInviteFeedback({ variant: "success", message: "Enlace de invitación copiado." });
    } catch {
      setInviteFeedback({
        variant: "danger",
        message: "No se pudo copiar automáticamente. Puedes compartir esta dirección:",
      });
    }
  };

  return (
    <div className="content-page dashboard-page">
      <section className="dashboard-welcome">
        <div>
          <p>{today}</p>
          <h1>
            {greeting}, {user?.displayName?.split(" ")[0] || "bienvenido"}
          </h1>
          <span>Organiza tu servicio. Protege tu tiempo.</span>
        </div>
        <Link className="quick-add-button" to="/pendientes">
          <Plus size={18} />
          Nueva tarea
        </Link>
      </section>

      {dashboardQuery.isError && (
        <Alert variant="danger" className="dashboard-alert">
          No se pudo cargar el resumen. Comprueba la conexión con el servidor.
        </Alert>
      )}
      <IndependenceNotice />
      <div className="d-flex flex-column flex-md-row gap-3 justify-content-md-between align-items-md-center mb-3">
        {user?.isPlatformAdmin && (
          <Link
            className="btn shadow"
            to="/administracion"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="#1f1f1f"><path d="M10.83,22q-0.68,0-1.16-0.45t-0.59-1.1L8.85,18.8q-0.32-0.13-0.61-0.3T7.68,18.13L6.13,18.77Q5.5,19.05 4.88,18.83T3.9,18.02L2.73,15.98q-0.35-0.57-0.2-1.22T3.2,13.68l1.33-1Q4.5,12.5 4.5,12.34q0-0.16 0-0.34t0-0.34t0.03-0.34l-1.33-1Q2.68,9.9 2.53,9.25t0.2-1.23L3.9,5.97Q4.25,5.4 4.88,5.18T6.13,5.22L7.68,5.88Q7.95,5.68 8.25,5.5t0.6-0.3L9.08,3.55q0.1-0.65 0.59-1.1T10.83,2h2.35q0.68,0 1.16,0.45t0.59,1.1L15.15,5.2q0.33,0.13 0.61,0.3t0.56,0.38l1.55-0.65q0.63-0.27 1.25-0.05t0.98,0.8l1.18,2.05q0.35,0.58 0.2,1.23T20.8,10.33l-1.32,1q0.02,0.18 0.02,0.34t0,0.34t0,0.34t-0.05,0.34l1.32,1q0.52,0.43 0.68,1.08t-0.2,1.22l-1.2,2.05q-0.35,0.58-0.98,0.8t-1.25-0.05l-1.5-0.65q-0.27,0.2-0.57,0.38t-0.6,0.3l-0.22,1.65q-0.1,0.65-0.59,1.1T13.18,22H10.83ZM11,20h1.98l0.35-2.65q0.78-0.2 1.44-0.59t1.21-0.94l2.47,1.03l0.98-1.7l-2.15-1.63q0.13-0.35 0.17-0.74T17.5,12t-0.05-0.79q-0.05-0.39-0.17-0.74l2.15-1.63l-0.98-1.7L15.98,8.2q-0.55-0.57-1.21-0.96T13.33,6.65L13,4H11.03L10.68,6.65Q9.9,6.85 9.24,7.24T8.03,8.17L5.55,7.15L4.58,8.85l2.15,1.6Q6.6,10.83 6.55,11.2T6.5,12q0,0.4 0.05,0.77t0.17,0.75L4.58,15.15l0.98,1.7L8.03,15.8q0.55,0.58 1.21,0.96t1.44,0.59L11,20Zm1.05-4.5q1.45,0 2.47-1.03T15.55,12T14.53,9.52T12.05,8.5q-1.47,0-2.49,1.02T8.55,12t1.01,2.47t2.49,1.03ZM12,12Z"/></svg>
          </Link>
        )}

        <Button
          className="btn bg-transparent border-0 shadow"
          onClick={inviteFriend}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="#1f1f1f"><path d="M17,22q-1.25,0-2.13-0.88T14,19q0-0.15 0.08-0.7L7.05,14.2q-0.4,0.38-0.93,0.59T5,15q-1.25,0-2.13-0.88T2,12T2.88,9.88T5,9Q5.6,9 6.13,9.21T7.05,9.8l7.03-4.1q-0.05-0.18-0.06-0.34T14,5q0-1.25 0.88-2.13T17,2t2.13,0.88T20,5T19.13,7.13T17,8q-0.6,0-1.13-0.21T14.95,7.2L7.93,11.3q0.05,0.18 0.06,0.34T8,12T7.99,12.36T7.93,12.7l7.03,4.1q0.4-0.38 0.92-0.59T17,16q1.25,0 2.13,0.88T20,19t-0.88,2.13T17,22Zm0-2q0.43,0 0.71-0.29Q18,19.43 18,19t-0.29-0.71T17,18t-0.71,0.29T16,19t0.29,0.71T17,20ZM5,13q0.43,0 0.71-0.29Q6,12.43 6,12T5.71,11.29T5,11q-0.42,0-0.71,0.29T4,12t0.29,0.71T5,13ZM17.71,5.71Q18,5.43 18,5T17.71,4.29T17,4T16.29,4.29T16,5t0.29,0.71T17,6t0.71-0.29ZM17,19ZM5,12ZM17,5Z"/></svg>
        </Button>
        {inviteFeedback && (
          <Alert variant={inviteFeedback.variant} className="mb-0">
            {inviteFeedback.message}{" "}
            {inviteFeedback.variant === "danger" && <code>{window.location.origin}</code>}
          </Alert>
        )}
      </div>

      {dashboardQuery.isPending ? (
        <DashboardSkeleton />
      ) : (
        <>
          <section className="metric-grid" aria-label="Resumen del día">
            <MetricCard
              icon={CheckSquare}
              tone="sage"
              label="Pendientes"
              value={summary?.pendingTasks.length ?? 0}
              detail={summary?.overdueTasks ? `${summary.overdueTasks} vencidas` : "Sin vencidas"}
              to="/pendientes"
            />
            <MetricCard
              icon={UsersRound}
              tone="blue"
              label="Reuniones"
              value={summary?.meetings.length ?? 0}
              detail="Hoy"
              to="/reuniones"
            />
            <MetricCard
              icon={Target}
              tone="melon"
              label="Acuerdos"
              value={summary?.agreements.length ?? 0}
              detail="Activos"
              to="/acuerdos"
            />
            <MetricCard
              icon={CalendarDays}
              tone="cream"
              label="Próximos eventos"
              value={summary?.events.length ?? 0}
              detail="Esta semana"
              to="/calendario"
            />
          </section>

          <div className="dashboard-grid">
            <Card className="dashboard-card tasks-card">
              <Card.Header>
                <div>
                  <p>Mi día</p>
                  <h2>Tareas pendientes</h2>
                </div>
                <Link to="/pendientes">Ver todas</Link>
              </Card.Header>
              <Card.Body>
                {summary?.pendingTasks.length ? (
                  <div className="task-list">
                    {summary.pendingTasks.slice(0, 5).map((task) => (
                      <div className="task-row" key={task.id}>
                        <button
                          type="button"
                          aria-label={`Completar ${task.title}`}
                          disabled={completeTaskMutation.isPending}
                          onClick={() => completeTaskMutation.mutate(task.id)}
                        >
                          <Check size={14} />
                        </button>
                        <div>
                          <strong>{task.title}</strong>
                          {task.description && <span>{task.description}</span>}
                        </div>
                        {task.dueAt && (
                          <time dateTime={task.dueAt}>
                            <Clock3 size={14} />
                            {formatDate(task.dueAt)}
                          </time>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState icon={CheckSquare} text="No tienes tareas pendientes" />
                )}
              </Card.Body>
            </Card>

            <Card className="dashboard-card weekly-card">
              <Card.Header>
                <div>
                  <p>Resumen semanal</p>
                  <h2>Progreso</h2>
                </div>
                <Sparkles size={18} />
              </Card.Header>
              <Card.Body>
                <div
                  className="progress-ring"
                  style={{ "--progress": `${completion * 3.6}deg` } as CSSProperties}
                >
                  <div>
                    <strong>{completion}%</strong>
                    <span>completado</span>
                  </div>
                </div>
                <div className="weekly-stats">
                  <div>
                    <strong>{summary?.weekly.completed ?? 0}</strong>
                    <span>Completadas</span>
                  </div>
                  <div>
                    <strong>{summary?.weekly.created ?? 0}</strong>
                    <span>Creadas</span>
                  </div>
                </div>
                <ProgressBar now={completion} />
              </Card.Body>
            </Card>

            <Card className="dashboard-card agenda-card">
              <Card.Header>
                <div>
                  <p>Agenda</p>
                  <h2>Hoy y próximos eventos</h2>
                </div>
                <Link to="/calendario">Abrir calendario</Link>
              </Card.Header>
              <Card.Body>
                {summary?.meetings.length || summary?.events.length ? (
                  <div className="agenda-list">
                    {summary.meetings.map((meeting) => (
                      <AgendaItem
                        key={meeting.id}
                        type="Reunión"
                        title={meeting.title}
                        time={formatTime(meeting.startsAt)}
                      />
                    ))}
                    {summary.events.map((event) => (
                      <AgendaItem
                        key={event.id}
                        type="Evento"
                        title={event.title}
                        time={formatDate(event.startsAt)}
                      />
                    ))}
                  </div>
                ) : (
                  <EmptyState icon={CalendarDays} text="Tu agenda está libre" />
                )}
              </Card.Body>
            </Card>

            <Card className="dashboard-card agreements-card">
              <Card.Header>
                <div>
                  <p>Seguimiento</p>
                  <h2>Acuerdos</h2>
                </div>
                <Link to="/acuerdos">Ver todos</Link>
              </Card.Header>
              <Card.Body>
                {summary?.agreements.length ? (
                  <div className="agreement-list">
                    {summary.agreements.slice(0, 4).map((agreement) => (
                      <div className="agreement-row" key={agreement.id}>
                        <span />
                        <div>
                          <strong>{agreement.title}</strong>
                          {agreement.dueAt && <small>{formatDate(agreement.dueAt)}</small>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState icon={Inbox} text="No hay acuerdos pendientes" />
                )}
              </Card.Body>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

/** Renderiza el componente MetricCard. */
function MetricCard({
  icon: Icon,
  tone,
  label,
  value,
  detail,
  to,
}: {
  icon: typeof CheckSquare;
  tone: string;
  label: string;
  value: number;
  detail: string;
  to: string;
}) {
  return (
    <Link className="metric-card" to={to}>
      <span className={`metric-icon ${tone}`}>
        <Icon size={20} />
      </span>
      <span className="metric-copy">
        <small>{label}</small>
        <strong>{value}</strong>
        <span>{detail}</span>
      </span>
    </Link>
  );
}

/** Implementa la operación local denominada AgendaItem. */
function AgendaItem({ type, title, time }: { type: string; title: string; time: string }) {
  return (
    <div className="agenda-row">
      <time>{time}</time>
      <div>
        <span>{type}</span>
        <strong>{title}</strong>
      </div>
    </div>
  );
}

/** Implementa la operación local denominada EmptyState. */
function EmptyState({ icon: Icon, text }: { icon: typeof Inbox; text: string }) {
  return (
    <div className="empty-state">
      <Icon size={24} />
      <span>{text}</span>
    </div>
  );
}

/** Implementa la operación local denominada DashboardSkeleton. */
function DashboardSkeleton() {
  return (
    <div aria-label="Cargando resumen" aria-busy="true">
      <div className="metric-grid">
        {[0, 1, 2, 3].map((item) => (
          <div className="metric-card skeleton-card" key={item} />
        ))}
      </div>
      <div className="dashboard-grid">
        {[0, 1, 2, 3].map((item) => (
          <div className="dashboard-card skeleton-card" key={item} />
        ))}
      </div>
    </div>
  );
}
