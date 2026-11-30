import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Col, Form, Row } from "react-bootstrap";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CalendarDays, Clock3, MapPin } from "lucide-react";
import { ConfirmModal } from "../components/ConfirmModal";
import { ServicePage } from "../components/ServicePage";
import { serviceApi, type MeetingRecord } from "../features/service/service.api";

const schema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio").max(160),
  description: z.string().trim().max(4000).optional(),
  location: z.string().trim().max(240).optional(),
  startsAt: z.string().min(1, "Selecciona fecha y hora"),
  durationMinutes: z.number().int().min(5).max(1440),
  status: z.enum(["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
  participantsText: z.string().max(1200).optional(),
});

type Input = z.infer<typeof schema>;

/** Renderiza la página Meetings. */
export function MeetingsPage() {
  const [deleting, setDeleting] = useState<MeetingRecord | null>(null);
  const queryClient = useQueryClient();
  /** Ejecuta una consulta PostgreSQL sobre el pool compartido. */
  const query = useQuery({ queryKey: ["meetings"], queryFn: serviceApi.meetings.list });
  const removeMutation = useMutation({
    mutationFn: (id: string) => serviceApi.meetings.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["meetings"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", "summary"] });
      setDeleting(null);
    },
  });

  return (
    <>
      <ServicePage
        title="Reuniones"
        eyebrow="Servicio"
        items={query.data ?? []}
        loading={query.isPending}
        error={query.isError}
        searchLabel="Buscar reuniones"
        getSearchText={(meeting) =>
          `${meeting.title} ${meeting.location ?? ""} ${meeting.description ?? ""}`
        }
        renderItem={(meeting) => (
          <div className="meeting-record">
            <div className={`status-dot ${meeting.status.toLowerCase()}`} />
            <div>
              <strong>{meeting.title}</strong>
              {meeting.description && <p>{meeting.description}</p>}
              <div className="record-meta">
                <span>
                  <CalendarDays size={13} />
                  {new Intl.DateTimeFormat("es").format(new Date(meeting.startsAt))}
                </span>
                <span>
                  <Clock3 size={13} />
                  {new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit" }).format(
                    new Date(meeting.startsAt),
                  )}{" "}
                  · {meeting.durationMinutes} min
                </span>
                {meeting.location && (
                  <span>
                    <MapPin size={13} />
                    {meeting.location}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
        renderForm={(meeting, close) => <MeetingForm meeting={meeting} close={close} />}
        onDelete={setDeleting}
        getDeleteLabel={(meeting) => meeting.title}
        emptyText="No hay reuniones registradas"
        addLabel="Nueva reunión"
      />
      <ConfirmModal
        show={Boolean(deleting)}
        title="Eliminar reunión"
        message={`¿Eliminar "${deleting?.title ?? ""}" y sus relaciones personales?`}
        busy={removeMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && removeMutation.mutate(deleting.id)}
      />
    </>
  );
}

/** Renderiza el componente MeetingForm. */
function MeetingForm({ meeting, close }: { meeting: MeetingRecord | null; close: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<Input>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: meeting?.title ?? "",
      description: meeting?.description ?? "",
      location: meeting?.location ?? "",
      startsAt: meeting?.startsAt ? meeting.startsAt.slice(0, 16) : "",
      durationMinutes: meeting?.durationMinutes ?? 60,
      status: meeting?.status ?? "SCHEDULED",
      participantsText:
        meeting?.participants?.map((participant) => participant.name).join(", ") ?? "",
    },
  });
  const mutation = useMutation({
    mutationFn: (input: Input) => {
      const participants = input.participantsText
        ? input.participantsText
            .split(",")
            .map((name) => ({ name: name.trim() }))
            .filter((participant) => participant.name)
        : [];
      const payload = {
        title: input.title,
        description: input.description,
        location: input.location,
        startsAt: new Date(input.startsAt).toISOString(),
        durationMinutes: input.durationMinutes,
        status: input.status,
        participants,
      };
      return meeting
        ? serviceApi.meetings.update(meeting.id, payload)
        : serviceApi.meetings.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["meetings"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", "summary"] });
      close();
    },
  });
  return (
    <Form onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
      {mutation.isError && <Alert variant="danger">No se pudo guardar la reunión.</Alert>}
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
        <Col xs={12} md={8}>
          <Form.Group className="mb-3">
            <Form.Label>Fecha y hora</Form.Label>
            <Form.Control
              type="datetime-local"
              {...form.register("startsAt")}
              isInvalid={Boolean(form.formState.errors.startsAt)}
            />
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.startsAt?.message}
            </Form.Control.Feedback>
          </Form.Group>
        </Col>
        <Col xs={12} md={4}>
          <Form.Group className="mb-3">
            <Form.Label>Duración (min)</Form.Label>
            <Form.Control
              type="number"
              {...form.register("durationMinutes", { valueAsNumber: true })}
            />
          </Form.Group>
        </Col>
        <Col xs={12} md={8}>
          <Form.Group className="mb-3">
            <Form.Label>Ubicación</Form.Label>
            <Form.Control {...form.register("location")} />
          </Form.Group>
        </Col>
        <Col xs={12} md={4}>
          <Form.Group className="mb-3">
            <Form.Label>Estado</Form.Label>
            <Form.Select {...form.register("status")}>
              <option value="SCHEDULED">Programada</option>
              <option value="IN_PROGRESS">En curso</option>
              <option value="COMPLETED">Finalizada</option>
              <option value="CANCELLED">Cancelada</option>
            </Form.Select>
          </Form.Group>
        </Col>
        <Col xs={12}>
          <Form.Group className="mb-3">
            <Form.Label>Participantes personales</Form.Label>
            <Form.Control
              placeholder="Nombres separados por coma"
              {...form.register("participantsText")}
            />
            <Form.Text className="text-secondary">
              No agregues información pastoral confidencial.
            </Form.Text>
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
