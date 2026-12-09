import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Alert, Button, Card, Form, Spinner } from "react-bootstrap";
import { useForm } from "react-hook-form";
import { z } from "zod";
import axios from "axios";
import {
  callingLevelLabels,
  getActiveCallings,
  getActiveUnits,
  signIn,
  signUp,
  type RegistrationInput,
} from "./auth.api";
import { currentUserQueryKey } from "./auth.keys";
import { isUnauthorized } from "../../lib/api";
import { IndependenceNotice } from "../../components/IndependenceNotice";

const credentialsSchema = z.object({
  email: z.string().trim().email("Ingresa un correo válido").max(254),
  password: z.string().min(12, "Usa al menos 12 caracteres").max(128),
  calling: z.string().trim().optional(),
  unitId: z.string().optional(),
});

type AuthInput = z.infer<typeof credentialsSchema>;

type AuthPageProps = { mode: "login" | "register" };

/** Muestra el formulario correspondiente al modo de autenticación. */
export function AuthPage({ mode }: AuthPageProps) {
  const isRegister = mode === "register";
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState("");
  const [registrationComplete, setRegistrationComplete] = useState(false);
  const unitsQuery = useQuery({
    queryKey: ["units", "active"],
    queryFn: getActiveUnits,
    enabled: isRegister,
  });
  const callingsQuery = useQuery({
    queryKey: ["callings", "active"],
    queryFn: getActiveCallings,
    enabled: isRegister,
  });
  const form = useForm<AuthInput>({
    resolver: zodResolver(credentialsSchema),
    defaultValues: { email: "", password: "", calling: "", unitId: "" },
  });
  const mutation = useMutation({
    mutationFn: async (input: AuthInput) => {
      if (!isRegister) return signIn(input);
      if (!input.calling?.trim() || !input.unitId) {
        throw new Error("Selecciona un llamamiento del catálogo y tu unidad.");
      }
      const registration: RegistrationInput = {
        email: input.email,
        password: input.password,
        calling: input.calling.trim(),
        unitId: input.unitId,
      };
      return signUp(registration);
    },
    onSuccess: (user) => {
      if (isRegister || !user) {
        setRegistrationComplete(true);
        return;
      }
      queryClient.setQueryData(currentUserQueryKey, user);
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      navigate(from || "/", { replace: true });
    },
    onError: (error) => {
      const responseMessage = axios.isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message
        : undefined;
      setFormError(
        responseMessage ||
          (error instanceof Error &&
          error.message === "Selecciona un llamamiento del catálogo y tu unidad."
            ? error.message
            : isUnauthorized(error)
              ? "Correo o contraseña incorrectos."
              : "No se pudo completar la solicitud. Intenta de nuevo."),
      );
    },
  });

  const currentUser = queryClient.getQueryData(currentUserQueryKey);
  if (currentUser) return <Navigate to="/" replace />;

  /** Implementa la operación local denominada onSubmit. */
  const onSubmit = form.handleSubmit((credentials) => {
    setFormError("");
    mutation.mutate(credentials);
  });

  return (
    <main className="auth-page">
      <Card className="auth-card border-0 shadow-sm">
        <Card.Body className="p-4 p-md-5">
          <div className="brand-mark mb-3">DIUR TASK</div>
          <h1 className="h3 mb-2">{isRegister ? "Crea tu espacio" : "Bienvenido de nuevo"}</h1>
          <p className="text-secondary mb-4">Organiza tu servicio. Protege tu tiempo.</p>
          <IndependenceNotice />
          {formError && <Alert variant="danger">{formError}</Alert>}
          {registrationComplete && (
            <Alert variant="success">
              Tu solicitud quedó pendiente de aprobación. El administrador debe confirmar tu
              llamamiento y unidad; después podrás iniciar sesión.
            </Alert>
          )}
          {!registrationComplete && (
            <Form onSubmit={onSubmit} noValidate>
              {isRegister && (
                <>
                  <Form.Group className="mb-3" controlId="calling">
                    <Form.Label>Llamamiento</Form.Label>
                    <Form.Select
                      {...form.register("calling")}
                      isInvalid={Boolean(form.formState.errors.calling)}
                      disabled={callingsQuery.isPending || !callingsQuery.data?.length}
                    >
                      <option value="">
                        {callingsQuery.isPending
                          ? "Cargando llamamientos..."
                          : "Selecciona tu llamamiento"}
                      </option>
                      {Object.entries(callingLevelLabels).map(([level, label]) => {
                        const options =
                          callingsQuery.data?.filter((calling) => calling.level === level) ?? [];
                        return options.length ? (
                          <optgroup label={label} key={level}>
                            {options.map((calling) => (
                              <option value={calling.name} key={calling.id}>
                                {calling.name}
                              </option>
                            ))}
                          </optgroup>
                        ) : null;
                      })}
                    </Form.Select>
                    {callingsQuery.isError && (
                      <Form.Text className="text-danger">
                        No se pudieron cargar los llamamientos. Intenta de nuevo.
                      </Form.Text>
                    )}
                    {!callingsQuery.isPending &&
                      !callingsQuery.isError &&
                      !callingsQuery.data?.length && (
                        <Form.Text className="text-secondary">
                          El administrador aún no ha agregado llamamientos al catálogo.
                        </Form.Text>
                      )}
                  </Form.Group>
                  <Form.Group className="mb-3" controlId="unitId">
                    <Form.Label>Barrio, rama, estaca o distrito</Form.Label>
                    <Form.Select
                      {...form.register("unitId")}
                      isInvalid={Boolean(form.formState.errors.unitId)}
                      disabled={unitsQuery.isPending || !unitsQuery.data?.length}
                    >
                      <option value="">
                        {unitsQuery.isPending ? "Cargando unidades..." : "Selecciona tu unidad"}
                      </option>
                      {(unitsQuery.data ?? []).map((unit) => {
                        const parent = unitsQuery.data?.find((item) => item.id === unit.parentId);
                        const type =
                          unit.type === "STAKE"
                            ? "Estaca"
                            : unit.type === "DISTRICT"
                              ? "Distrito"
                              : unit.type === "WARD"
                                ? "Barrio"
                                : "Rama";
                        return (
                          <option value={unit.id} key={unit.id}>
                            {type}: {unit.name}
                            {parent ? ` — ${parent.name}` : ""}
                          </option>
                        );
                      })}
                    </Form.Select>
                    {unitsQuery.isError && (
                      <Form.Text className="text-danger">
                        No se pudieron cargar las unidades. Intenta de nuevo.
                      </Form.Text>
                    )}
                    {!unitsQuery.isPending && !unitsQuery.isError && !unitsQuery.data?.length && (
                      <Form.Text className="text-secondary">
                        El administrador aún no ha agregado unidades al catálogo.
                      </Form.Text>
                    )}
                  </Form.Group>
                </>
              )}
              <Form.Group className="mb-3" controlId="email">
                <Form.Label>Correo electrónico</Form.Label>
                <Form.Control
                  type="email"
                  autoComplete="email"
                  {...form.register("email")}
                  isInvalid={Boolean(form.formState.errors.email)}
                />
                <Form.Control.Feedback type="invalid">
                  {form.formState.errors.email?.message}
                </Form.Control.Feedback>
              </Form.Group>
              <Form.Group className="mb-4" controlId="password">
                <Form.Label>Contraseña</Form.Label>
                <Form.Control
                  type="password"
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  {...form.register("password")}
                  isInvalid={Boolean(form.formState.errors.password)}
                />
                <Form.Control.Feedback type="invalid">
                  {form.formState.errors.password?.message}
                </Form.Control.Feedback>
                {isRegister && (
                  <Form.Text className="text-secondary">Mínimo 12 caracteres.</Form.Text>
                )}
              </Form.Group>
              <Button className="w-100" type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? (
                  <Spinner size="sm" animation="border" />
                ) : isRegister ? (
                  "Crear cuenta"
                ) : (
                  "Iniciar sesión"
                )}
              </Button>
            </Form>
          )}
          <p className="mb-0 mt-4 text-center text-secondary">
            {isRegister ? "¿Ya tienes cuenta? " : "¿Aún no tienes cuenta? "}
            <Link to={isRegister ? "/login" : "/register"}>
              {isRegister ? "Inicia sesión" : "Regístrate"}
            </Link>
          </p>
          {!isRegister && (
            <p className="mb-0 mt-2 text-center">
              <Link to="/forgot-password">¿Olvidaste tu contraseña?</Link>
            </p>
          )}
          <div className="auth-legal-links mt-4 text-center">
            <Link to="/politica-de-privacidad">Política de privacidad</Link>
            <span aria-hidden="true"> · </span>
            <Link to="/terminos-y-condiciones">Términos y condiciones</Link>
          </div>
        </Card.Body>
      </Card>
    </main>
  );
}
