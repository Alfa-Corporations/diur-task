import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Col, Form, Row } from "react-bootstrap";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CalendarDays, UserRound } from "lucide-react";
import { ConfirmModal } from "../components/ConfirmModal";
import { ServicePage } from "../components/ServicePage";
import { serviceApi, type AgreementRecord } from "../features/service/service.api";

const schema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio").max(160),
  description: z.string().trim().max(4000).optional(),
  responsible: z.string().trim().max(100).optional(),
  observations: z.string().trim().max(4000).optional(),
  dueAt: z.string().optional(),
});

type Input = z.infer<typeof schema>;

/** Renderiza la página Agreements. */
export function AgreementsPage() {
  const [deleting, setDeleting] = useState<AgreementRecord | null>(null);
  const queryClient = useQueryClient();
  /** Ejecuta una consulta PostgreSQL sobre el pool compartido. */
  const query = useQuery({ queryKey: ["agreements"], queryFn: serviceApi.agreements.list });
  const removeMutation = useMutation({
    mutationFn: (id: string) => serviceApi.agreements.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agreements"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", "summary"] });
      setDeleting(null);
    },
  });

  return (
    <>
      <ServicePage
        title="Acuerdos"
        eyebrow="Seguimiento personal"
        items={query.data ?? []}
        loading={query.isPending}
        error={query.isError}
        searchLabel="Buscar acuerdos"
        getSearchText={(agreement) =>
          `${agreement.title} ${agreement.description ?? ""} ${agreement.responsible ?? ""}`
        }
        renderItem={(agreement) => (
          <div className="agreement-record">
            <div className={`status-dot ${agreement.completedAt ? "completed" : "scheduled"}`} />
            <div>
              <strong>{agreement.title}</strong>
              {agreement.description && <p>{agreement.description}</p>}
              <div className="record-meta">
                {agreement.responsible && (
                  <span>
                    <UserRound size={13} />
                    {agreement.responsible}
                  </span>
                )}
                {agreement.dueAt && (
                  <span>
                    <CalendarDays size={13} />
                    {new Intl.DateTimeFormat("es").format(new Date(agreement.dueAt))}
                  </span>
                )}
                {agreement.completedAt && <span>Cumplido</span>}
              </div>
            </div>
          </div>
        )}
        renderForm={(agreement, close) => <AgreementForm agreement={agreement} close={close} />}
        onDelete={setDeleting}
        getDeleteLabel={(agreement) => agreement.title}
        emptyText="No hay acuerdos registrados"
        addLabel="Nuevo acuerdo"
      />
      <ConfirmModal
        show={Boolean(deleting)}
        title="Eliminar acuerdo"
        message={`¿Eliminar "${deleting?.title ?? ""}"?`}
        busy={removeMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && removeMutation.mutate(deleting.id)}
      />
    </>
  );
}

/** Renderiza el componente AgreementForm. */
function AgreementForm({
  agreement,
  close,
}: {
  agreement: AgreementRecord | null;
  close: () => void;
}) {
  const queryClient = useQueryClient();
  const form = useForm<Input>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: agreement?.title ?? "",
      description: agreement?.description ?? "",
      responsible: agreement?.responsible ?? "",
      observations: agreement?.observations ?? "",
      dueAt: agreement?.dueAt ? agreement.dueAt.slice(0, 16) : "",
    },
  });
  const mutation = useMutation({
    mutationFn: (input: Input) =>
      agreement
        ? serviceApi.agreements.update(agreement.id, {
            ...input,
            dueAt: input.dueAt ? new Date(input.dueAt).toISOString() : null,
          })
        : serviceApi.agreements.create({
            ...input,
            dueAt: input.dueAt ? new Date(input.dueAt).toISOString() : null,
          }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agreements"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", "summary"] });
      close();
    },
  });
  const completeMutation = useMutation({
    mutationFn: () =>
      agreement
        ? serviceApi.agreements.update(agreement.id, {
            completed: true,
          } as Partial<AgreementRecord>)
        : Promise.reject(new Error("No agreement")),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agreements"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", "summary"] });
      close();
    },
  });

  return (
    <Form onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
      {mutation.isError && <Alert variant="danger">No se pudo guardar el acuerdo.</Alert>}
      <Row>
        <Col xs={12}>
          <Form.Group className="mb-3">
            <Form.Label>Título</Form.Label>
            <Form.Control
              {...form.register("title")}
              isInvalid={Boolean(form.formState.errors.title)}
            />
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.title?.message}
            </Form.Control.Feedback>
          </Form.Group>
        </Col>
        <Col xs={12} md={6}>
          <Form.Group className="mb-3">
            <Form.Label>Responsable personal</Form.Label>
            <Form.Control {...form.register("responsible")} />
          </Form.Group>
        </Col>
        <Col xs={12} md={6}>
          <Form.Group className="mb-3">
            <Form.Label>Fecha límite</Form.Label>
            <Form.Control type="datetime-local" {...form.register("dueAt")} />
          </Form.Group>
        </Col>
        <Col xs={12}>
          <Form.Group className="mb-3">
            <Form.Label>Descripción</Form.Label>
            <Form.Control as="textarea" rows={3} {...form.register("description")} />
          </Form.Group>
        </Col>
        <Col xs={12}>
          <Form.Group className="mb-3">
            <Form.Label>Observaciones</Form.Label>
            <Form.Control as="textarea" rows={3} {...form.register("observations")} />
          </Form.Group>
        </Col>
      </Row>
      <div className="form-actions">
        {agreement && !agreement.completedAt && (
          <Button
            variant="outline-success"
            type="button"
            onClick={() => completeMutation.mutate()}
            disabled={completeMutation.isPending}
          >
            Marcar cumplido
          </Button>
        )}
        <Button variant="outline-secondary" type="button" onClick={close}>
          Cancelar
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "Guardando..." : "Guardar"}
        </Button>
      </div>
    </Form>
  );
}
