import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Card, Col, Form, Row } from "react-bootstrap";
import { api } from "../lib/api";
import { synchronizeAccount } from "../lib/sync-service";
import { getCurrentUser } from "../features/auth/auth.api";

interface NotificationPreferences {
  tasks: boolean;
  deadlines: boolean;
  meetings: boolean;
  activities: boolean;
  goals: boolean;
  habits: boolean;
  sync: boolean;
  pushEnabled: boolean;
  remindersEnabled: boolean;
  allowedStartHour: number;
  allowedEndHour: number;
  timeZone: string;
}

type BooleanPreferenceKey =
  | "tasks"
  | "deadlines"
  | "meetings"
  | "activities"
  | "goals"
  | "habits"
  | "sync"
  | "pushEnabled"
  | "remindersEnabled";

/** Renderiza la página Settings. */
export function SettingsPage() {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState("");
  const preferencesQuery = useQuery({
    queryKey: ["notifications", "preferences"],
    queryFn: async () =>
      (
        await api.get<{ data: { preferences: NotificationPreferences } }>(
          "/notifications/preferences",
        )
      ).data.data.preferences,
  });
  const [draft, setDraft] = useState<NotificationPreferences | null>(null);
  const preferences = draft ?? preferencesQuery.data;
  const saveMutation = useMutation({
    mutationFn: (input: NotificationPreferences) =>
      api.patch("/notifications/preferences", {
        ...input,
        timeZone: input.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications", "preferences"] });
      setSaved("Preferencias guardadas.");
    },
  });
  const syncMutation = useMutation({
    mutationFn: async () => {
      const user = await getCurrentUser();
      return synchronizeAccount(user.id);
    },
  });

  /** Implementa la operación local denominada toggle. */
  const toggle = (key: keyof NotificationPreferences) => {
    if (!preferences) return;
    setDraft({ ...preferences, [key]: !preferences[key] });
  };

  return (
    <div className="content-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Sistema</p>
          <h1>Configuración</h1>
        </div>
      </div>
      {saved && <Alert variant="success">{saved}</Alert>}
      {preferencesQuery.isError && (
        <Alert variant="danger">No se pudieron cargar las preferencias.</Alert>
      )}
      {preferencesQuery.isPending ? (
        <Alert variant="secondary">Cargando configuración...</Alert>
      ) : preferences ? (
        <Card className="dashboard-card mb-3">
          <Card.Header>
            <h2>Notificaciones</h2>
          </Card.Header>
          <Card.Body>
            {(
              [
                ["tasks", "Recordatorios de tareas"],
                ["deadlines", "Alertas de vencimiento"],
                ["meetings", "Próximas reuniones"],
                ["activities", "Actividades programadas"],
                ["goals", "Metas"],
                ["habits", "Hábitos"],
                ["sync", "Sincronización"],
                ["pushEnabled", "Notificaciones del dispositivo"],
                ["remindersEnabled", "Recordatorios programados dentro de la aplicación"],
              ] as Array<[BooleanPreferenceKey, string]>
            ).map(([key, label]) => (
              <Form.Check
                className="mb-2"
                key={key}
                type="switch"
                label={label}
                checked={preferences[key]}
                onChange={() => toggle(key)}
              />
            ))}
            <p className="small text-muted mt-2">
              Las notificaciones push no están conectadas a un proveedor en este despliegue. Los
              recordatorios programados se entregan en el centro de notificaciones de la aplicación.
            </p>
            <hr />
            <h3 className="h6">Horario y zona horaria</h3>
            <Row className="g-3">
              <Col xs={12} sm={6}>
                <Form.Label htmlFor="notification-start-hour">Permitir desde (hora local)</Form.Label>
                <Form.Select
                  id="notification-start-hour"
                  value={preferences.allowedStartHour}
                  onChange={(event) =>
                    setDraft({
                      ...preferences,
                      allowedStartHour: Number(event.target.value),
                    })
                  }
                >
                  {Array.from({ length: 24 }, (_, hour) => (
                    <option key={hour} value={hour}>{`${String(hour).padStart(2, "0")}:00`}</option>
                  ))}
                </Form.Select>
              </Col>
              <Col xs={12} sm={6}>
                <Form.Label htmlFor="notification-end-hour">Permitir hasta (hora local)</Form.Label>
                <Form.Select
                  id="notification-end-hour"
                  value={preferences.allowedEndHour}
                  onChange={(event) =>
                    setDraft({
                      ...preferences,
                      allowedEndHour: Number(event.target.value),
                    })
                  }
                >
                  {Array.from({ length: 24 }, (_, hour) => (
                    <option key={hour} value={hour}>{`${String(hour).padStart(2, "0")}:00`}</option>
                  ))}
                </Form.Select>
              </Col>
              <Col xs={12}>
                <Form.Label htmlFor="notification-time-zone">Zona horaria IANA</Form.Label>
                <Form.Control
                  id="notification-time-zone"
                  maxLength={80}
                  value={preferences.timeZone}
                  onChange={(event) => setDraft({ ...preferences, timeZone: event.target.value })}
                  placeholder="America/Mexico_City"
                />
              </Col>
            </Row>
            {preferences.allowedStartHour === preferences.allowedEndHour && (
              <Form.Text className="text-danger">
                La hora inicial y final deben ser distintas.
              </Form.Text>
            )}
            <div className="form-actions mt-3">
              <Button
                onClick={() => saveMutation.mutate(preferences)}
                disabled={
                  saveMutation.isPending ||
                  preferences.allowedStartHour === preferences.allowedEndHour
                }
              >
                {saveMutation.isPending ? "Guardando..." : "Guardar preferencias"}
              </Button>
            </div>
          </Card.Body>
        </Card>
      ) : null}
      <Card className="dashboard-card">
        <Card.Header>
          <h2>Sincronización</h2>
        </Card.Header>
        <Card.Body>
          {syncMutation.isError && <Alert variant="danger">No se pudo sincronizar ahora.</Alert>}
          {syncMutation.isSuccess && (
            <Alert variant="success">
              Estado: {syncMutation.data.status}; cambios: {syncMutation.data.pending}; conflictos:{" "}
              {syncMutation.data.conflicts}.
            </Alert>
          )}
          <Button
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending || !navigator.onLine}
          >
            {syncMutation.isPending
              ? "Sincronizando..."
              : navigator.onLine
                ? "Sincronizar ahora"
                : "Sin conexión"}
          </Button>
        </Card.Body>
      </Card>
    </div>
  );
}
