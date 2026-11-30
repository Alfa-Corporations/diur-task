import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { Link, useSearchParams } from "react-router-dom";
import { Alert, Button, Card, Form, Spinner } from "react-bootstrap";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { requestPasswordReset, resetPassword } from "./auth.api";

const emailSchema = z.object({ email: z.string().trim().email("Ingresa un correo válido") });
const resetSchema = z.object({
  password: z.string().min(12, "Usa al menos 12 caracteres").max(128),
});
/** Implementa la operación local denominada recoveryFormSchema. */
const recoveryFormSchema = (mode: Props["mode"]) =>
  z
    .object({ email: z.string().optional(), password: z.string().optional() })
    .superRefine((values, context) => {
      const validation =
        mode === "request"
          ? emailSchema.safeParse({ email: values.email })
          : resetSchema.safeParse({ password: values.password });
      if (!validation.success) {
        validation.error.issues.forEach((issue) =>
          context.addIssue({ code: "custom", path: issue.path, message: issue.message }),
        );
      }
    });

type Props = { mode: "request" | "reset" };
type RecoveryValues = { email?: string; password?: string };

/** Gestiona las vistas de solicitud y restablecimiento de contraseña. */
export function PasswordRecoveryPage({ mode }: Props) {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [complete, setComplete] = useState(false);
  const form = useForm<RecoveryValues>({
    resolver: zodResolver(recoveryFormSchema(mode)),
    defaultValues: { email: "", password: "" },
  });
  const mutation = useMutation({
    mutationFn: ({ email, password }: RecoveryValues) =>
      mode === "request"
        ? requestPasswordReset(email ?? "")
        : resetPassword(token ?? "", password ?? ""),
    onSuccess: () => setComplete(true),
  });

  /** Implementa la operación local denominada onSubmit. */
  const onSubmit = form.handleSubmit((values) => mutation.mutate(values));
  const title = mode === "request" ? "Recupera tu contraseña" : "Elige una contraseña nueva";
  const emailUnavailable =
    axios.isAxiosError<{ error?: { code?: string } }>(mutation.error) &&
    mutation.error.response?.data.error?.code === "EMAIL_NOT_CONFIGURED";

  return (
    <main className="auth-page">
      <Card className="auth-card border-0 shadow-sm">
        <Card.Body className="p-4 p-md-5">
          <div className="brand-mark mb-3">DIUR TASK</div>
          <h1 className="h3 mb-3">{title}</h1>
          {complete ? (
            <Alert variant="success">
              {mode === "request"
                ? "Si el correo está asociado a una cuenta, recibirás instrucciones para restablecer la contraseña."
                : "La contraseña se actualizó. Ya puedes iniciar sesión."}
            </Alert>
          ) : mode === "reset" && !token ? (
            <Alert variant="danger">El enlace de recuperación no es válido.</Alert>
          ) : (
            <>
              {mutation.isError && (
                <Alert variant="danger">
                  {emailUnavailable
                    ? "La recuperación por correo aún no está configurada en el servidor."
                    : "No se pudo completar la solicitud. Comprueba los datos e inténtalo de nuevo."}
                </Alert>
              )}
              <Form onSubmit={onSubmit} noValidate>
                {mode === "request" ? (
                  <Form.Group className="mb-3" controlId="recovery-email">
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
                ) : (
                  <Form.Group className="mb-3" controlId="new-password">
                    <Form.Label>Nueva contraseña</Form.Label>
                    <Form.Control
                      type="password"
                      autoComplete="new-password"
                      {...form.register("password")}
                      isInvalid={Boolean(form.formState.errors.password)}
                    />
                    <Form.Control.Feedback type="invalid">
                      {form.formState.errors.password?.message}
                    </Form.Control.Feedback>
                  </Form.Group>
                )}
                <Button
                  type="submit"
                  className="w-100"
                  disabled={mutation.isPending || (mode === "reset" && !token)}
                >
                  {mutation.isPending ? <Spinner size="sm" animation="border" /> : "Continuar"}
                </Button>
              </Form>
            </>
          )}
          <p className="mb-0 mt-4 text-center">
            <Link to="/login">Volver a iniciar sesión</Link>
          </p>
        </Card.Body>
      </Card>
    </main>
  );
}
