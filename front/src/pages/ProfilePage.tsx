import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Card, Form, Spinner } from "react-bootstrap";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";
import { getCurrentUser, type User } from "../features/auth/auth.api";
import { currentUserQueryKey } from "../features/auth/auth.keys";
import { api } from "../lib/api";
import { clearAccountLocalData, countPendingOperations } from "../lib/offline-store";
import { ConfirmModal } from "../components/ConfirmModal";

const profileSchema = z.object({ displayName: z.string().trim().min(1).max(80) });
const passwordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(12).max(128),
  })
  .strict();

interface Session {
  id: string;
  createdAt: string;
  expiresAt: string;
  current: boolean;
}

/** Renderiza la página Profile. */
export function ProfilePage() {
  const queryClient = useQueryClient();
  const [success, setSuccess] = useState("");
  const [pendingCount, setPendingCount] = useState(0);
  const [clearConfirm, setClearConfirm] = useState(false);
  const userQuery = useQuery({ queryKey: currentUserQueryKey, queryFn: getCurrentUser });
  const sessionsQuery = useQuery({
    queryKey: ["profile", "sessions"],
    queryFn: async () =>
      (await api.get<{ data: { sessions: Session[] } }>("/profile/sessions")).data.data.sessions,
  });
  /** Renderiza el componente profileForm. */
  const profileForm = useForm<{ displayName: string }>({
    resolver: zodResolver(profileSchema),
    defaultValues: { displayName: "" },
  });
  /** Renderiza el componente passwordForm. */
  const passwordForm = useForm<{ currentPassword: string; newPassword: string }>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });

  useEffect(() => {
    profileForm.reset({ displayName: userQuery.data?.displayName ?? "" });
  }, [profileForm, userQuery.data]);

  useEffect(() => {
    if (userQuery.data) {
      countPendingOperations(userQuery.data.id).then(setPendingCount);
    }
  }, [userQuery.data]);

  const profileMutation = useMutation({
    mutationFn: async (values: { displayName: string }) =>
      (await api.patch<{ data: { user: User } }>("/profile", values)).data.data.user,
    onSuccess: (user) => {
      queryClient.setQueryData(currentUserQueryKey, user);
      setSuccess("Perfil actualizado.");
    },
  });
  const passwordMutation = useMutation({
    mutationFn: async (values: { currentPassword: string; newPassword: string }) =>
      api.post("/auth/password/change", values),
    onSuccess: () => {
      passwordForm.reset();
      setSuccess("Contraseña actualizada. Las otras sesiones se cerraron.");
    },
  });
  const revokeMutation = useMutation({
    mutationFn: async (sessionId: string) => api.delete(`/profile/sessions/${sessionId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["profile", "sessions"] }),
  });

  /** Implementa la operación local denominada renderError. */
  const renderError = (error: unknown) =>
    error instanceof Error ? error.message : "No se pudo completar la solicitud.";

  return (
    <main className="container py-5 dashboard">
      <div className="d-flex align-items-center justify-content-between mb-4">
        <div>
          <p className="eyebrow mb-2">CUENTA</p>
          <h1 className="h2">Perfil y seguridad</h1>
        </div>
        <Link className="btn btn-outline-secondary" to="/">
          Volver
        </Link>
      </div>
      {success && (
        <Alert variant="success" dismissible onClose={() => setSuccess("")}>
          {success}
        </Alert>
      )}
      {userQuery.isError && <Alert variant="danger">No se pudo cargar el perfil.</Alert>}
      {sessionsQuery.isError && <Alert variant="danger">No se pudieron cargar las sesiones.</Alert>}
      {revokeMutation.isError && (
        <Alert variant="danger">{renderError(revokeMutation.error)}</Alert>
      )}

      <Card className="border-0 shadow-sm mb-4">
        <Card.Body className="p-4">
          <h2 className="h5 mb-3">Datos del perfil</h2>
          {profileMutation.isError && (
            <Alert variant="danger">{renderError(profileMutation.error)}</Alert>
          )}
          <Form onSubmit={profileForm.handleSubmit((values) => profileMutation.mutate(values))}>
            <Form.Group className="mb-3" controlId="profile-email">
              <Form.Label>Correo electrónico</Form.Label>
              <Form.Control value={userQuery.data?.email ?? ""} readOnly />
            </Form.Group>
            <Form.Group className="mb-3" controlId="profile-name">
              <Form.Label>Nombre</Form.Label>
              <Form.Control
                {...profileForm.register("displayName")}
                isInvalid={Boolean(profileForm.formState.errors.displayName)}
              />
              <Form.Control.Feedback type="invalid">
                {profileForm.formState.errors.displayName?.message}
              </Form.Control.Feedback>
            </Form.Group>
            <Button type="submit" disabled={profileMutation.isPending}>
              {profileMutation.isPending ? (
                <Spinner size="sm" animation="border" />
              ) : (
                "Guardar perfil"
              )}
            </Button>
          </Form>
        </Card.Body>
      </Card>

      <Card className="border-0 shadow-sm mb-4">
        <Card.Body className="p-4">
          <h2 className="h5 mb-3">Cambiar contraseña</h2>
          {passwordMutation.isError && (
            <Alert variant="danger">{renderError(passwordMutation.error)}</Alert>
          )}
          <Form onSubmit={passwordForm.handleSubmit((values) => passwordMutation.mutate(values))}>
            <Form.Group className="mb-3" controlId="current-password">
              <Form.Label>Contraseña actual</Form.Label>
              <Form.Control
                type="password"
                autoComplete="current-password"
                {...passwordForm.register("currentPassword")}
              />
              {passwordForm.formState.errors.currentPassword && (
                <Form.Text className="text-danger">
                  {passwordForm.formState.errors.currentPassword.message}
                </Form.Text>
              )}
            </Form.Group>
            <Form.Group className="mb-3" controlId="profile-new-password">
              <Form.Label>Nueva contraseña</Form.Label>
              <Form.Control
                type="password"
                autoComplete="new-password"
                {...passwordForm.register("newPassword")}
              />
              {passwordForm.formState.errors.newPassword && (
                <Form.Text className="text-danger">
                  {passwordForm.formState.errors.newPassword.message}
                </Form.Text>
              )}
            </Form.Group>
            <Button type="submit" disabled={passwordMutation.isPending}>
              {passwordMutation.isPending ? (
                <Spinner size="sm" animation="border" />
              ) : (
                "Cambiar contraseña"
              )}
            </Button>
          </Form>
        </Card.Body>
      </Card>

      <Card className="border-0 shadow-sm">
        <Card.Body className="p-4">
          <h2 className="h5 mb-3">Sesiones activas</h2>
          {sessionsQuery.isPending ? (
            <Spinner size="sm" animation="border" />
          ) : (
            <ul className="list-group list-group-flush">
              {sessionsQuery.data?.map((session) => (
                <li
                  key={session.id}
                  className="list-group-item px-0 d-flex justify-content-between align-items-center"
                >
                  <span>
                    Iniciada {new Date(session.createdAt).toLocaleString()}
                    {session.current && <strong className="ms-2">(esta sesión)</strong>}
                  </span>
                  {!session.current && (
                    <Button
                      size="sm"
                      variant="outline-danger"
                      disabled={revokeMutation.isPending}
                      onClick={() => revokeMutation.mutate(session.id)}
                    >
                      Cerrar
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card.Body>
      </Card>

      <Card className="border-0 shadow-sm mt-4">
        <Card.Body className="p-4">
          <h2 className="h5 mb-2">Datos offline</h2>
          <p className="text-secondary mb-3">
            Los datos locales pertenecen únicamente a esta cuenta. Hay{" "}
            <strong>{pendingCount}</strong> cambios pendientes de sincronizar.
          </p>
          {pendingCount > 0 && (
            <Alert variant="warning">
              Primero sincroniza los cambios pendientes o confirma que deseas perderlos.
            </Alert>
          )}
          <Button
            variant="outline-danger"
            onClick={() => setClearConfirm(true)}
            disabled={pendingCount > 0}
          >
            Limpiar datos locales de esta cuenta
          </Button>
        </Card.Body>
      </Card>
      <ConfirmModal
        show={clearConfirm}
        title="Limpiar datos locales"
        message="¿Eliminar los datos locales almacenados para esta cuenta en este dispositivo?"
        confirmLabel="Limpiar datos"
        onCancel={() => setClearConfirm(false)}
        onConfirm={async () => {
          if (!userQuery.data) return;
          await clearAccountLocalData(userQuery.data.id);
          setPendingCount(0);
          setClearConfirm(false);
          setSuccess("Datos locales de esta cuenta eliminados.");
        }}
      />
    </main>
  );
}
