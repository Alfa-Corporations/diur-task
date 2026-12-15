import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Col, Form, Row } from "react-bootstrap";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CalendarDays, MapPin, PackageCheck } from "lucide-react";
import { ConfirmModal } from "../components/ConfirmModal";
import { ServicePage } from "../components/ServicePage";
import { serviceApi, type ActivityRecord } from "../features/service/service.api";

const labels = {
  SERVICE: "Servicio",
  FELLOWSHIP: "Hermanamiento",
  MEETING_PREP: "Preparación",
  ASSIGNMENT: "Asignación",
  ADMINISTRATIVE: "Administrativa",
};

const schema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio").max(160),
  description: z.string().trim().max(4000).optional(),
  kind: z.enum(["SERVICE", "FELLOWSHIP", "MEETING_PREP", "ASSIGNMENT", "ADMINISTRATIVE"]),
  location: z.string().trim().max(240).optional(),
  responsible: z.string().trim().max(100).optional(),
  materialsText: z.string().max(1000).optional(),
  startsAt: z.string().min(1, "Selecciona fecha y hora"),
  reminderAt: z.string().optional(),
  status: z.enum(["PLANNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
});

type Input = z.infer<typeof schema>;

/** Renderiza la página Activities. */
export function ActivitiesPage() {
  const [deleting, setDeleting] = useState<ActivityRecord | null>(null);
  const queryClient = useQueryClient();
  /** Ejecuta una consulta PostgreSQL sobre el pool compartido. */
  const query = useQuery({ queryKey: ["activities"], queryFn: serviceApi.activities.list });
  const removeMutation = useMutation({
    mutationFn: (id: string) => serviceApi.activities.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", "summary"] });
      setDeleting(null);
    },
  });
  return (
    <>
      <ServicePage
        title="Actividades"
        eyebrow="Servicio y seguimiento"
        items={query.data ?? []}
        loading={query.isPending}
        error={query.isError}
        searchLabel="Buscar actividades"
        getSearchText={(activity) =>
          `${activity.title} ${activity.kind} ${activity.location ?? ""} ${activity.responsible ?? ""}`
        }
        renderItem={(activity) => (
          <div className="activity-record">
            <div className={`status-dot ${activity.status.toLowerCase()}`} />
            <div>
              <strong>{activity.title}</strong>
              {activity.description && <p>{activity.description}</p>}
              <div className="record-meta">
                <span>{labels[activity.kind]}</span>
                <span>
                  <CalendarDays size={13} />
                  {new Intl.DateTimeFormat("es", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(activity.startsAt))}
                </span>
                {activity.location && (
                  <span>
                    <MapPin size={13} />
                    {activity.location}
                  </span>
                )}
                {activity.materials?.length && (
                  <span>
                    <PackageCheck size={13} />
                    {activity.materials.length} materiales
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
        renderForm={(activity, close) => <ActivityForm activity={activity} close={close} />}
        onDelete={setDeleting}
        getDeleteLabel={(activity) => activity.title}
        emptyText="No hay actividades registradas"
        addLabel="Nueva actividad"
      />
      <ConfirmModal
        show={Boolean(deleting)}
        title="Eliminar actividad"
        message={`¿Eliminar "${deleting?.title ?? ""}"?`}
        busy={removeMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && removeMutation.mutate(deleting.id)}
      />
    </>
  );
}

/** Renderiza el componente ActivityForm. */
function ActivityForm({ activity, close }: { activity: ActivityRecord | null; close: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<Input>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: activity?.title ?? "",
      description: activity?.description ?? "",
      kind: activity?.kind ?? "SERVICE",
      location: activity?.location ?? "",
      responsible: activity?.responsible ?? "",
      materialsText: activity?.materials?.join(", ") ?? "",
      startsAt: activity?.startsAt ? activity.startsAt.slice(0, 16) : "",
      reminderAt: activity?.reminderAt ? activity.reminderAt.slice(0, 16) : "",
      status: activity?.status ?? "PLANNED",
    },
  });
  const mutation = useMutation({
    mutationFn: (input: Input) =>
      activity
        ? serviceApi.activities.update(activity.id, {
            ...input,
            startsAt: new Date(input.startsAt).toISOString(),
            reminderAt: input.reminderAt ? new Date(input.reminderAt).toISOString() : null,
            materials:
              input.materialsText
                ?.split(",")
                .map((item) => item.trim())
                .filter(Boolean) ?? [],
          })
        : serviceApi.activities.create({
            ...input,
            startsAt: new Date(input.startsAt).toISOString(),
            reminderAt: input.reminderAt ? new Date(input.reminderAt).toISOString() : null,
            materials:
              input.materialsText
                ?.split(",")
                .map((item) => item.trim())
                .filter(Boolean) ?? [],
          }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", "summary"] });
      close();
    },
  });
  return (
    <Form onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
      {mutation.isError && <Alert variant="danger">No se pudo guardar la actividad.</Alert>}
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
            <Form.Label>Tipo</Form.Label>
            <Form.Select {...form.register("kind")}>
              <option value="SERVICE">Servicio</option>
              <option value="FELLOWSHIP">Hermanamiento</option>
              <option value="MEETING_PREP">Preparación de reuniones</option>
              <option value="ASSIGNMENT">Asignación</option>
              <option value="ADMINISTRATIVE">Administrativa genérica</option>
            </Form.Select>
          </Form.Group>
        </Col>
        <Col xs={12} md={6}>
          <Form.Group className="mb-3">
            <Form.Label>Estado</Form.Label>
            <Form.Select {...form.register("status")}>
              <option value="PLANNED">Programada</option>
              <option value="IN_PROGRESS">En curso</option>
              <option value="COMPLETED">Completada</option>
              <option value="CANCELLED">Cancelada</option>
            </Form.Select>
          </Form.Group>
        </Col>
        <Col xs={12} md={6}>
          <Form.Group className="mb-3">
            <Form.Label>Fecha y hora</Form.Label>
            <Form.Control
              type="datetime-local"
              {...form.register("startsAt")}
              isInvalid={Boolean(form.formState.errors.startsAt)}
            />
          </Form.Group>
        </Col>
        <Col xs={12} md={6}>
          <Form.Group className="mb-3">
            <Form.Label>Ubicación</Form.Label>
            <Form.Control {...form.register("location")} />
          </Form.Group>
        </Col>
        <Col xs={12} md={6}>
          <Form.Group className="mb-3">
            <Form.Label>Recordatorio</Form.Label>
            <Form.Control type="datetime-local" {...form.register("reminderAt")} />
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
            <Form.Label>Materiales</Form.Label>
            <Form.Control placeholder="Separados por coma" {...form.register("materialsText")} />
          </Form.Group>
        </Col>
        <Col xs={12}>
          <Form.Group className="mb-3">
            <Form.Label>Descripción</Form.Label>
            <Form.Control as="textarea" rows={3} {...form.register("description")} />
          </Form.Group>
        </Col>
      </Row>
      <div className="form-actions">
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
