import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Card, Form } from "react-bootstrap";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../lib/api";

interface ReportSummary {
  tasks: { completed: number; pending: number; overdue: number };
  agreements: { completed: number; pending: number };
  meetings: { completed: number; scheduled: number };
  activities: { scheduled: number; completed: number };
  goals: { completed: number; inProgress: number };
  habits: { active: number; completions: number };
}

/** Renderiza la página Reports. */
export function ReportsPage() {
  const [types, setTypes] = useState("tasks,meetings,agreements,activities,goals,habits");
  /** Ejecuta una consulta PostgreSQL sobre el pool compartido. */
  const query = useQuery({
    queryKey: ["reports", "summary"],
    queryFn: async () => (await api.get<{ data: ReportSummary }>("/reports/summary")).data.data,
  });
  const summary = query.data;
  const chartData = summary
    ? [
        { name: "Tareas", completadas: summary.tasks.completed, pendientes: summary.tasks.pending },
        {
          name: "Acuerdos",
          completadas: summary.agreements.completed,
          pendientes: summary.agreements.pending,
        },
        {
          name: "Reuniones",
          completadas: summary.meetings.completed,
          pendientes: summary.meetings.scheduled,
        },
        {
          name: "Actividades",
          completadas: summary.activities.completed,
          pendientes: summary.activities.scheduled,
        },
      ]
    : [];

  /** Implementa la operación local denominada download. */
  const download = async (format: "csv" | "json") => {
    const response = await api.get(`/reports/export?format=${format}&types=${types}`, {
      responseType: "blob",
    });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = `diur-task-export.${format}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="content-page reports-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Estadísticas personales</p>
          <h1>Informes</h1>
        </div>
        <Button variant="outline-secondary" onClick={() => window.print()}>
          Imprimir
        </Button>
      </div>
      {query.isError && <Alert variant="danger">No se pudo generar el informe.</Alert>}
      {query.isPending ? (
        <Alert variant="secondary">Cargando estadísticas...</Alert>
      ) : (
        <>
          <div className="metric-grid">
            <Card className="metric-card">
              <Card.Body>
                <small>Tareas vencidas</small>
                <strong>{summary?.tasks.overdue ?? 0}</strong>
              </Card.Body>
            </Card>
            <Card className="metric-card">
              <Card.Body>
                <small>Hábitos activos</small>
                <strong>{summary?.habits.active ?? 0}</strong>
              </Card.Body>
            </Card>
            <Card className="metric-card">
              <Card.Body>
                <small>Metas en progreso</small>
                <strong>{summary?.goals.inProgress ?? 0}</strong>
              </Card.Body>
            </Card>
            <Card className="metric-card">
              <Card.Body>
                <small>Completados de hábitos</small>
                <strong>{summary?.habits.completions ?? 0}</strong>
              </Card.Body>
            </Card>
          </div>
          <Card className="dashboard-card mb-3">
            <Card.Header>
              <h2>Resumen de cumplimiento</h2>
            </Card.Header>
            <Card.Body style={{ height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="completadas" fill="#91a89b" />
                  <Bar dataKey="pendientes" fill="#e9a98f" />
                </BarChart>
              </ResponsiveContainer>
            </Card.Body>
          </Card>
        </>
      )}

      <Card className="dashboard-card">
        <Card.Header>
          <h2>Exportar datos personales</h2>
        </Card.Header>
        <Card.Body>
          <Form.Label>Tipos de información</Form.Label>
          <Form.Control
            value={types}
            onChange={(event) => setTypes(event.target.value)}
            aria-label="Tipos de información"
          />
          <Form.Text className="text-secondary">
            Usa nombres separados por coma: tasks, meetings, agreements, activities, goals, habits.
          </Form.Text>
          <div className="form-actions mt-3">
            <Button variant="outline-secondary" onClick={() => download("csv")}>
              Descargar CSV
            </Button>
            <Button variant="outline-secondary" onClick={() => download("json")}>
              Descargar JSON
            </Button>
          </div>
        </Card.Body>
      </Card>
    </div>
  );
}
