import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Alert, Button, Card, Form, Spinner } from "react-bootstrap";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { signIn, signUp, type Credentials } from "./auth.api";
import { currentUserQueryKey } from "./auth.keys";
import { isUnauthorized } from "../../lib/api";

const credentialsSchema = z.object({
  email: z.string().trim().email("Ingresa un correo válido").max(254),
  password: z.string().min(12, "Usa al menos 12 caracteres").max(128),
});

type AuthPageProps = { mode: "login" | "register" };

/** Muestra el formulario correspondiente al modo de autenticación. */
export function AuthPage({ mode }: AuthPageProps) {
  const isRegister = mode === "register";
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState("");
  const form = useForm<Credentials>({
    resolver: zodResolver(credentialsSchema),
    defaultValues: { email: "", password: "" },
  });
  const mutation = useMutation({
    mutationFn: (credentials: Credentials) =>
      isRegister ? signUp(credentials) : signIn(credentials),
    onSuccess: (user) => {
      queryClient.setQueryData(currentUserQueryKey, user);
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      navigate(from || "/", { replace: true });
    },
    onError: (error) => {
      setFormError(
        isUnauthorized(error)
          ? "Correo o contraseña incorrectos."
          : "No se pudo completar la solicitud. Intenta de nuevo.",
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
          {formError && <Alert variant="danger">{formError}</Alert>}
          <Form onSubmit={onSubmit} noValidate>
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
        </Card.Body>
      </Card>
    </main>
  );
}
