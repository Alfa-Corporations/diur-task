import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CSSProperties } from "react";
import { Alert, Card, ProgressBar } from "react-bootstrap";
import {
  CalendarDays,
  Check,
  CheckSquare,
  Clock3,
  Inbox,
  Plus,
  Sparkles,
  Target,
  UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { getDashboardSummary } from "../features/dashboard/dashboard.api";
import { getCurrentUser } from "../features/auth/auth.api";
import { currentUserQueryKey } from "../features/auth/auth.keys";
import { api } from "../lib/api";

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
