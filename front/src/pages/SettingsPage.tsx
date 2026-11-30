import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Card, Form } from "react-bootstrap";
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
}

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
    mutationFn: (input: NotificationPreferences) => api.patch("/notifications/preferences", input),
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
              ] as Array<[keyof NotificationPreferences, string]>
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
            <div className="form-actions mt-3">
              <Button
                onClick={() => saveMutation.mutate(preferences)}
                disabled={saveMutation.isPending}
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
