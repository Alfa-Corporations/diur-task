import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Col, Form, Modal, Row } from "react-bootstrap";
import { useForm, type FieldPath } from "react-hook-form";
import { z } from "zod";
import { CalendarDays, Clock3, MapPin, Share2 } from "lucide-react";
import { ConfirmModal } from "../components/ConfirmModal";
import { ServicePage } from "../components/ServicePage";
import {
  serviceApi,
  type MeetingRecord,
  type MeetingShareRecord,
} from "../features/service/service.api";

const schema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio").max(160),
  description: z.string().trim().max(4000).optional(),
  location: z.string().trim().max(240).optional(),
  startsAt: z.string().min(1, "Selecciona fecha y hora"),
  reminderAt: z.string().optional(),
  durationMinutes: z.number().int().min(5).max(1440),
  status: z.enum(["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
  participantsText: z.string().max(1200).optional(),
  category: z.enum(["WARD_COUNCIL", "BISHOPRIC", "OTHER"]),
  councilPointsText: z.string().max(6000).optional(),
  wardMattersText: z.string().max(6000).optional(),
  sacramentMeeting: z.object({
    wardName: z.string().optional(),
    date: z.string().optional(),
    time: z.string().optional(),
    presiding: z.string().optional(),
    conducting: z.string().optional(),
    welcome: z.string().optional(),
    openingHymn: z.string().optional(),
    openingPrayer: z.string().optional(),
    announcementsText: z.string().optional(),
    wardBusinessText: z.string().optional(),
    newMemberConfirmations: z.string().optional(),
    sacramentHymn: z.string().optional(),
    sacramentBlessing: z.string().optional(),
    sacramentDistribution: z.string().optional(),
    speakers: z.array(z.object({
      name: z.string().optional(),
      topic: z.string().optional(),
      minutes: z.string().optional(),
    })),
    specialHymn: z.string().optional(),
    acknowledgmentsText: z.string().optional(),
    closingHymn: z.string().optional(),
    closingPrayer: z.string().optional(),
    postlude: z.string().optional(),
    attendance: z.string().optional(),
    endedAt: z.string().optional(),
    absentFamiliesText: z.string().optional(),
    observations: z.string().optional(),
  }),
});

type Input = z.infer<typeof schema>;

const sacramentTextFields: Array<{ name: FieldPath<Input>; label: string; type?: string }> = [
  { name: "sacramentMeeting.wardName", label: "Barrio o rama" },
  { name: "sacramentMeeting.date", label: "Fecha", type: "date" },
  { name: "sacramentMeeting.time", label: "Hora", type: "time" },
  { name: "sacramentMeeting.presiding", label: "Preside" },
  { name: "sacramentMeeting.conducting", label: "Dirige" },
  { name: "sacramentMeeting.welcome", label: "Bienvenida" },
  { name: "sacramentMeeting.openingHymn", label: "Himno de apertura" },
  { name: "sacramentMeeting.openingPrayer", label: "Primera oración" },
  { name: "sacramentMeeting.newMemberConfirmations", label: "Confirmación de nuevos miembros" },
  { name: "sacramentMeeting.sacramentHymn", label: "Himno sacramental" },
  { name: "sacramentMeeting.sacramentBlessing", label: "Bendición de la Santa Cena" },
  { name: "sacramentMeeting.sacramentDistribution", label: "Reparto de la Santa Cena" },
  { name: "sacramentMeeting.specialHymn", label: "Himno especial" },
  { name: "sacramentMeeting.closingHymn", label: "Himno final" },
  { name: "sacramentMeeting.closingPrayer", label: "Última oración" },
  { name: "sacramentMeeting.postlude", label: "Música de postludio" },
  { name: "sacramentMeeting.attendance", label: "Asistencia" },
  { name: "sacramentMeeting.endedAt", label: "Hora de finalización", type: "time" },
];

const sacramentListFields: Array<{ name: FieldPath<Input>; label: string }> = [
  { name: "sacramentMeeting.announcementsText", label: "Anuncios esenciales" },
  { name: "sacramentMeeting.wardBusinessText", label: "Asuntos del barrio o rama" },
  { name: "sacramentMeeting.acknowledgmentsText", label: "Agradecimientos" },
  { name: "sacramentMeeting.absentFamiliesText", label: "Familias que no asistieron" },
];

/** Convierte cada línea de texto en un punto de agenda no vacío. */
function parseAgendaLines(value?: string) {
  return value?.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) ?? [];
}

/** Renderiza la página Meetings. */
export function MeetingsPage() {
  const [deleting, setDeleting] = useState<MeetingRecord | null>(null);
  const [sharing, setSharing] = useState<MeetingRecord | null>(null);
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
          `${meeting.title} ${meeting.category} ${meeting.location ?? ""} ${meeting.description ?? ""}`
        }
        renderItem={(meeting) => (
          <div className="meeting-record">
            <div className={`status-dot ${meeting.status.toLowerCase()}`} />
            <div>
              <strong>{meeting.title}</strong>
              {!meeting.isOwner && (
                <span className="record-tag">
                  Compartida por {meeting.ownerName || "otro miembro"} ·{" "}
                  {meeting.sharePermission === "EDIT" ? "Puede editar" : "Solo lectura"}
                </span>
              )}
              <span className="record-tag">
                {meeting.category === "WARD_COUNCIL"
                  ? "Consejo de barrio"
                  : meeting.category === "BISHOPRIC"
                    ? "Reunión de obispado"
                    : "Otra reunión"}
              </span>
              {meeting.description && <p>{meeting.description}</p>}
              {meeting.category === "WARD_COUNCIL" && meeting.agenda?.councilPoints?.length ? (
                <p>{meeting.agenda.councilPoints.length} puntos de agenda</p>
              ) : null}
              {meeting.category === "BISHOPRIC" &&
              (meeting.agenda?.wardMatters?.length || meeting.agenda?.sacramentMeeting?.date) ? (
                <p>Asuntos del barrio y agenda sacramental próxima</p>
              ) : null}
              {meeting.isOwner && (
                <Button
                  className="mt-2"
                  size="sm"
                  variant="outline-secondary"
                  onClick={() => setSharing(meeting)}
                >
                  <Share2 size={14} className="me-1" />
                  Compartir reunión
                </Button>
              )}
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
        canEdit={(meeting) => meeting.isOwner || meeting.sharePermission === "EDIT"}
        canDelete={(meeting) => meeting.isOwner}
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
      {sharing && <MeetingSharingModal meeting={sharing} close={() => setSharing(null)} />}
    </>
  );
}

/** Permite al propietario invitar miembros de su barrio/estaca y cambiar permisos. */
function MeetingSharingModal({
  meeting,
  close,
}: {
  meeting: MeetingRecord;
  close: () => void;
}) {
  const queryClient = useQueryClient();
  const [selectedUserId, setSelectedUserId] = useState("");
  const [permission, setPermission] = useState<"VIEW" | "EDIT">("VIEW");
  const queryKey = ["meetings", meeting.id, "shares"];
  const usersQuery = useQuery({
    queryKey: ["meetings", meeting.id, "shareable-users"],
    queryFn: () => serviceApi.meetings.shareableUsers(meeting.id),
  });
  const sharesQuery = useQuery({
    queryKey,
    queryFn: () => serviceApi.meetings.shares(meeting.id),
  });
  const shareMutation = useMutation({
    mutationFn: ({
      userId,
      permission: nextPermission,
    }: {
      userId: string;
      permission: "VIEW" | "EDIT";
    }) => serviceApi.meetings.share(meeting.id, userId, nextPermission),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: ["meetings"] });
      setSelectedUserId("");
    },
  });
  const revokeMutation = useMutation({
    mutationFn: (userId: string) => serviceApi.meetings.revokeShare(meeting.id, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: ["meetings"] });
    },
  });
  const shares = sharesQuery.data ?? [];
  const sharedUserIds = new Set(shares.map((share) => share.userId));
  const eligibleUsers = (usersQuery.data ?? []).filter((user) => !sharedUserIds.has(user.id));

  return (
    <Modal show onHide={close} centered>
      <Modal.Header closeButton>
        <Modal.Title className="h5">Compartir: {meeting.title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="text-secondary">
          Solo puedes compartir con miembros activos de tu barrio o estaca. El acceso puede
          consultarse o editarse, y puedes revocarlo cuando quieras.
        </p>
        {(usersQuery.isError || sharesQuery.isError || shareMutation.isError || revokeMutation.isError) && (
          <Alert variant="danger">No se pudo completar la operación de uso compartido.</Alert>
        )}
        {usersQuery.isPending || sharesQuery.isPending ? (
          <div className="text-center p-3">Cargando miembros...</div>
        ) : (
          <>
            <Form
              onSubmit={(event) => {
                event.preventDefault();
                if (selectedUserId) shareMutation.mutate({ userId: selectedUserId, permission });
              }}
            >
              <Form.Group className="mb-3">
                <Form.Label>Miembro</Form.Label>
                <Form.Select
                  value={selectedUserId}
                  onChange={(event) => setSelectedUserId(event.target.value)}
                >
                  <option value="">Selecciona un miembro</option>
                  {eligibleUsers.map((user) => (
                    <option value={user.id} key={user.id}>
                      {user.displayName || user.email}
                      {user.calling ? ` · ${user.calling}` : ""}
                      {user.unit ? ` · ${user.unit.name}` : ""}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              <div className="d-flex gap-2">
                <Form.Select
                  aria-label="Permiso de acceso"
                  value={permission}
                  onChange={(event) => setPermission(event.target.value as "VIEW" | "EDIT")}
                >
                  <option value="VIEW">Solo consultar</option>
                  <option value="EDIT">Puede editar</option>
                </Form.Select>
                <Button type="submit" disabled={!selectedUserId || shareMutation.isPending}>
                  Compartir
                </Button>
              </div>
            </Form>
            <hr />
            <h3 className="h6">Personas con acceso</h3>
            {shares.length ? (
              <div className="service-list">
                {shares.map((share: MeetingShareRecord) => (
                  <div className="service-record" key={share.id}>
                    <div className="card-body d-flex align-items-center gap-2">
                      <div className="flex-grow-1">
                        <strong>
                          {share.sharedWithUser.displayName || share.sharedWithUser.email}
                        </strong>
                        <div className="text-secondary small">
                          {share.sharedWithUser.calling || share.sharedWithUser.email}
                        </div>
                      </div>
                      <Form.Select
                        aria-label={`Permiso de ${share.sharedWithUser.displayName || share.sharedWithUser.email}`}
                        value={share.permission}
                        onChange={(event) =>
                          shareMutation.mutate({
                            userId: share.userId,
                            permission: event.target.value as "VIEW" | "EDIT",
                          })
                        }
                      >
                        <option value="VIEW">Consultar</option>
                        <option value="EDIT">Editar</option>
                      </Form.Select>
                      <Button
                        variant="outline-danger"
                        size="sm"
                        aria-label={`Revocar acceso a ${share.sharedWithUser.displayName || share.sharedWithUser.email}`}
                        disabled={revokeMutation.isPending}
                        onClick={() => revokeMutation.mutate(share.userId)}
                      >
                        Revocar
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-secondary mb-0">Todavía no has compartido esta reunión.</p>
            )}
          </>
        )}
      </Modal.Body>
    </Modal>
  );
}

/** Renderiza el componente MeetingForm. */
function MeetingForm({ meeting, close }: { meeting: MeetingRecord | null; close: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<Input>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: meeting?.title ?? "",
      category: meeting?.category ?? "OTHER",
      description: meeting?.description ?? "",
      location: meeting?.location ?? "",
      startsAt: meeting?.startsAt ? meeting.startsAt.slice(0, 16) : "",
      reminderAt: meeting?.reminderAt ? meeting.reminderAt.slice(0, 16) : "",
      durationMinutes: meeting?.durationMinutes ?? 60,
      status: meeting?.status ?? "SCHEDULED",
      participantsText:
        meeting?.participants?.map((participant) => participant.name).join(", ") ?? "",
      councilPointsText: meeting?.agenda?.councilPoints?.join("\n") ?? "",
      wardMattersText: meeting?.agenda?.wardMatters?.join("\n") ?? "",
      sacramentMeeting: {
        wardName: meeting?.agenda?.sacramentMeeting?.wardName ?? "",
        date: meeting?.agenda?.sacramentMeeting?.date ?? "",
        time: meeting?.agenda?.sacramentMeeting?.time ?? "",
        presiding: meeting?.agenda?.sacramentMeeting?.presiding ?? "",
        conducting: meeting?.agenda?.sacramentMeeting?.conducting ?? "",
        welcome: meeting?.agenda?.sacramentMeeting?.welcome ?? "",
        openingHymn: meeting?.agenda?.sacramentMeeting?.openingHymn ?? "",
        openingPrayer: meeting?.agenda?.sacramentMeeting?.openingPrayer ?? "",
        announcementsText: meeting?.agenda?.sacramentMeeting?.announcements?.join("\n") ?? "",
        wardBusinessText: meeting?.agenda?.sacramentMeeting?.wardBusiness?.join("\n") ?? "",
        newMemberConfirmations: meeting?.agenda?.sacramentMeeting?.newMemberConfirmations ?? "",
        sacramentHymn: meeting?.agenda?.sacramentMeeting?.sacramentHymn ?? "",
        sacramentBlessing: meeting?.agenda?.sacramentMeeting?.sacramentBlessing ?? "",
        sacramentDistribution: meeting?.agenda?.sacramentMeeting?.sacramentDistribution ?? "",
        speakers: Array.from(
          { length: 4 },
          (_, index) => meeting?.agenda?.sacramentMeeting?.speakers?.[index] ?? {},
        ),
        specialHymn: meeting?.agenda?.sacramentMeeting?.specialHymn ?? "",
        acknowledgmentsText:
          meeting?.agenda?.sacramentMeeting?.acknowledgments?.join("\n") ?? "",
        closingHymn: meeting?.agenda?.sacramentMeeting?.closingHymn ?? "",
        closingPrayer: meeting?.agenda?.sacramentMeeting?.closingPrayer ?? "",
        postlude: meeting?.agenda?.sacramentMeeting?.postlude ?? "",
        attendance: meeting?.agenda?.sacramentMeeting?.attendance ?? "",
        endedAt: meeting?.agenda?.sacramentMeeting?.endedAt ?? "",
        absentFamiliesText:
          meeting?.agenda?.sacramentMeeting?.absentFamilies?.join("\n") ?? "",
        observations: meeting?.agenda?.sacramentMeeting?.observations ?? "",
      },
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
      const {
        announcementsText,
        wardBusinessText,
        acknowledgmentsText,
        absentFamiliesText,
        ...sacramentFields
      } = input.sacramentMeeting;
      const payload = {
        title: input.title,
        category: input.category,
        description: input.description,
        location: input.location,
        startsAt: new Date(input.startsAt).toISOString(),
        reminderAt: input.reminderAt ? new Date(input.reminderAt).toISOString() : null,
        durationMinutes: input.durationMinutes,
        status: input.status,
        participants,
        agenda: {
          councilPoints: parseAgendaLines(input.councilPointsText),
          wardMatters: parseAgendaLines(input.wardMattersText),
          sacramentMeeting: {
            ...sacramentFields,
            announcements: parseAgendaLines(announcementsText),
            wardBusiness: parseAgendaLines(wardBusinessText),
            acknowledgments: parseAgendaLines(acknowledgmentsText),
            absentFamilies: parseAgendaLines(absentFamiliesText),
          },
        },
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
            <Form.Label>Tipo de reunión</Form.Label>
            <Form.Select {...form.register("category")}>
              <option value="OTHER">Otra reunión</option>
              <option value="WARD_COUNCIL">Consejo de barrio</option>
              <option value="BISHOPRIC">Reunión de obispado</option>
            </Form.Select>
          </Form.Group>
        </Col>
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
            <Form.Label>Recordatorio</Form.Label>
            <Form.Control type="datetime-local" {...form.register("reminderAt")} />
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
        {form.watch("category") === "WARD_COUNCIL" && (
          <Col xs={12}>
            <Form.Group className="mb-3">
              <Form.Label>Puntos del consejo</Form.Label>
              <Form.Control
                as="textarea"
                rows={5}
                placeholder="Un punto por línea"
                {...form.register("councilPointsText")}
              />
              <Form.Text className="text-secondary">
                Registra los asuntos que se tratarán en esta reunión.
              </Form.Text>
            </Form.Group>
          </Col>
        )}
        {form.watch("category") === "BISHOPRIC" && (
          <>
            <Col xs={12}>
              <h3 className="h5 mt-3">Asuntos del barrio</h3>
              <Form.Group className="mb-3">
                <Form.Label>Puntos por tratar</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  placeholder="Un asunto por línea"
                  {...form.register("wardMattersText")}
                />
              </Form.Group>
            </Col>
            <Col xs={12}>
              <h3 className="h5 mt-3">Próxima reunión sacramental</h3>
              <Row>
                {sacramentTextFields.slice(0, 8).map((field) => (
                  <Col xs={12} md={6} key={field.name}>
                    <Form.Group className="mb-3">
                      <Form.Label>{field.label}</Form.Label>
                      <Form.Control type={field.type ?? "text"} {...form.register(field.name)} />
                    </Form.Group>
                  </Col>
                ))}
                {sacramentListFields.slice(0, 2).map((field) => (
                  <Col xs={12} key={field.name}>
                    <Form.Group className="mb-3">
                      <Form.Label>{field.label}</Form.Label>
                      <Form.Control as="textarea" rows={3} {...form.register(field.name)} />
                      <Form.Text className="text-secondary">Un punto por línea.</Form.Text>
                    </Form.Group>
                  </Col>
                ))}
                {sacramentTextFields.slice(8, 13).map((field) => (
                  <Col xs={12} md={6} key={field.name}>
                    <Form.Group className="mb-3">
                      <Form.Label>{field.label}</Form.Label>
                      <Form.Control type={field.type ?? "text"} {...form.register(field.name)} />
                    </Form.Group>
                  </Col>
                ))}
                <Col xs={12}>
                  <h4 className="h6">Discursantes</h4>
                </Col>
                {[0, 1, 2, 3].map((index) => (
                  <Col xs={12} md={6} key={index}>
                    <div className="border rounded p-3 mb-3">
                      <strong>Discursante {index + 1}</strong>
                      <Form.Group className="mt-2 mb-2">
                        <Form.Label>Nombre</Form.Label>
                        <Form.Control
                          {...form.register(`sacramentMeeting.speakers.${index}.name`)}
                        />
                      </Form.Group>
                      <Form.Group className="mb-2">
                        <Form.Label>Tema</Form.Label>
                        <Form.Control
                          {...form.register(`sacramentMeeting.speakers.${index}.topic`)}
                        />
                      </Form.Group>
                      <Form.Group>
                        <Form.Label>Tiempo (minutos)</Form.Label>
                        <Form.Control
                          type="number"
                          min="1"
                          {...form.register(`sacramentMeeting.speakers.${index}.minutes`)}
                        />
                      </Form.Group>
                    </div>
                  </Col>
                ))}
                {sacramentTextFields.slice(13).map((field) => (
                  <Col xs={12} md={6} key={field.name}>
                    <Form.Group className="mb-3">
                      <Form.Label>{field.label}</Form.Label>
                      <Form.Control type={field.type ?? "text"} {...form.register(field.name)} />
                    </Form.Group>
                  </Col>
                ))}
                {sacramentListFields.slice(2).map((field) => (
                  <Col xs={12} key={field.name}>
                    <Form.Group className="mb-3">
                      <Form.Label>{field.label}</Form.Label>
                      <Form.Control as="textarea" rows={2} {...form.register(field.name)} />
                      <Form.Text className="text-secondary">Un punto por línea.</Form.Text>
                    </Form.Group>
                  </Col>
                ))}
                <Col xs={12}>
                  <Form.Group className="mb-3">
                    <Form.Label>Observaciones</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={3}
                      {...form.register("sacramentMeeting.observations")}
                    />
                  </Form.Group>
                </Col>
              </Row>
            </Col>
          </>
        )}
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
