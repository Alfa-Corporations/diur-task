import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Col, Form, Row, Tabs, Tab } from "react-bootstrap";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ConfirmModal } from "../components/ConfirmModal";
import { api } from "../lib/api";

interface Template {
  id: string;
  title: string;
  category: string;
  content: string;
}

interface Message {
  id: string;
  subject?: string;
  content: string;
  recipient?: string;
  category: string;
  status: "DRAFT" | "READY" | "COMPLETED";
  sentAt?: string;
}

const templateSchema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio").max(160),
  category: z.enum(["REMINDER", "INVITATION", "THANKS", "ACTIVITY", "FOLLOW_UP"]),
  content: z.string().trim().min(1, "El contenido es obligatorio").max(12000),
});

const messageSchema = z.object({
  subject: z.string().trim().max(240).optional(),
  recipient: z.string().trim().max(240).optional(),
  category: z.enum(["REMINDER", "INVITATION", "THANKS", "ACTIVITY", "FOLLOW_UP"]),
  content: z.string().trim().min(1, "El contenido es obligatorio").max(12000),
  status: z.enum(["DRAFT", "READY", "COMPLETED"]),
});

type TemplateInput = z.infer<typeof templateSchema>;
type MessageInput = z.infer<typeof messageSchema>;

/** Renderiza la página Communications. */
export function CommunicationsPage() {
  const [tab, setTab] = useState("drafts");
  const [editingTemplate, setEditingTemplate] = useState<Template | null | undefined>(undefined);
  const [editingMessage, setEditingMessage] = useState<Message | null | undefined>(undefined);
  const [deletingTemplate, setDeletingTemplate] = useState<Template | null>(null);
  const [deletingMessage, setDeletingMessage] = useState<Message | null>(null);
  const queryClient = useQueryClient();

  const templatesQuery = useQuery({
    queryKey: ["communications", "templates"],
    queryFn: async () =>
      (await api.get<{ data: { templates: Template[] } }>("/communications/templates")).data.data
        .templates,
  });
  const messagesQuery = useQuery({
    queryKey: ["communications", "messages"],
    queryFn: async () =>
      (await api.get<{ data: { messages: Message[] } }>("/communications/messages")).data.data
        .messages,
  });

  const deleteTemplate = useMutation({
    mutationFn: (id: string) => api.delete(`/communications/templates/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communications", "templates"] });
      setDeletingTemplate(null);
    },
  });
  const deleteMessage = useMutation({
    mutationFn: (id: string) => api.delete(`/communications/messages/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communications", "messages"] });
      setDeletingMessage(null);
    },
  });

  return (
    <div className="content-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Comunicación personal</p>
          <h1>Mensajes</h1>
        </div>
      </div>

      {templatesQuery.isError && (
        <Alert variant="danger">No se pudieron cargar las plantillas.</Alert>
      )}
      {messagesQuery.isError && <Alert variant="danger">No se pudieron cargar los mensajes.</Alert>}

      <Tabs activeKey={tab} onSelect={(value) => setTab(value ?? "drafts")} className="mb-3">
        <Tab eventKey="drafts" title="Borradores">
          <div className="service-toolbar mb-3">
            <Button onClick={() => setEditingMessage(null)}>Nuevo borrador</Button>
          </div>
          {messagesQuery.isPending ? (
            <Alert variant="secondary">Cargando mensajes...</Alert>
          ) : messagesQuery.data?.length ? (
            <div className="service-list">
              {messagesQuery.data.map((message) => (
                <div className="service-record" key={message.id}>
                  <div className="card-body">
                    <div>
                      <strong>{message.subject || "Sin asunto"}</strong>
                      <p>{message.content.slice(0, 180)}</p>
                      <div className="record-meta">
                        <span>{message.category}</span>
                        <span>{message.status}</span>
                        {message.recipient && <span>{message.recipient}</span>}
                      </div>
                    </div>
                    <div className="record-actions">
                      <Button
                        size="sm"
                        variant="outline-secondary"
                        onClick={() => setEditingMessage(message)}
                      >
                        Editar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-danger"
                        onClick={() => setDeletingMessage(message)}
                      >
                        Eliminar
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Alert variant="secondary">No hay borradores personales.</Alert>
          )}
        </Tab>
        <Tab eventKey="templates" title="Plantillas">
          <div className="service-toolbar mb-3">
            <Button onClick={() => setEditingTemplate(null)}>Nueva plantilla</Button>
          </div>
          {templatesQuery.isPending ? (
            <Alert variant="secondary">Cargando plantillas...</Alert>
          ) : templatesQuery.data?.length ? (
            <div className="service-list">
              {templatesQuery.data.map((template) => (
                <div className="service-record" key={template.id}>
                  <div className="card-body">
                    <div>
                      <strong>{template.title}</strong>
                      <p>{template.content.slice(0, 180)}</p>
                      <span className="record-tag">{template.category}</span>
                    </div>
                    <div className="record-actions">
                      <Button
                        size="sm"
                        variant="outline-secondary"
                        onClick={() => {
                          setEditingMessage({
                            id: "",
                            subject: template.title,
                            content: template.content,
                            category: template.category as Message["category"],
                            status: "DRAFT",
                          });
                        }}
                      >
                        Usar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-secondary"
                        onClick={() => setEditingTemplate(template)}
                      >
                        Editar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-danger"
                        onClick={() => setDeletingTemplate(template)}
                      >
                        Eliminar
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Alert variant="secondary">No hay plantillas todavía.</Alert>
          )}
        </Tab>
      </Tabs>

      {editingTemplate !== undefined && (
        <TemplateModal template={editingTemplate} onClose={() => setEditingTemplate(undefined)} />
      )}
      {editingMessage !== undefined && (
        <MessageModal
          message={editingMessage}
          templates={templatesQuery.data ?? []}
          onClose={() => setEditingMessage(undefined)}
        />
      )}

      <ConfirmModal
        show={Boolean(deletingTemplate)}
        title="Eliminar plantilla"
        message={`¿Eliminar "${deletingTemplate?.title ?? ""}"?`}
        busy={deleteTemplate.isPending}
        onCancel={() => setDeletingTemplate(null)}
        onConfirm={() => deletingTemplate && deleteTemplate.mutate(deletingTemplate.id)}
      />
      <ConfirmModal
        show={Boolean(deletingMessage)}
        title="Eliminar mensaje"
        message={`¿Eliminar "${deletingMessage?.subject || "este borrador"}"?`}
        busy={deleteMessage.isPending}
        onCancel={() => setDeletingMessage(null)}
        onConfirm={() => deletingMessage && deleteMessage.mutate(deletingMessage.id)}
      />
    </div>
  );
}

/** Renderiza el componente TemplateModal. */
function TemplateModal({ template, onClose }: { template: Template | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<TemplateInput>({
    resolver: zodResolver(templateSchema),
    defaultValues: {
      title: template?.title ?? "",
      category: (template?.category as TemplateInput["category"]) ?? "REMINDER",
      content: template?.content ?? "",
    },
  });
  const mutation = useMutation({
    mutationFn: (input: TemplateInput) =>
      template
        ? api.patch(`/communications/templates/${template.id}`, input)
        : api.post("/communications/templates", input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communications", "templates"] });
      onClose();
    },
  });
  return (
    <div className="modal d-block position-fixed" role="dialog" aria-modal="true">
      <div className="modal-dialog modal-lg modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h2 className="modal-title h5">{template ? "Editar plantilla" : "Nueva plantilla"}</h2>
            <Button variant="close" aria-label="Cerrar" onClick={onClose} />
          </div>
          <Form
            className="modal-body"
            onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          >
            {mutation.isError && <Alert variant="danger">No se pudo guardar la plantilla.</Alert>}
            <Row>
              <Col xs={12} md={7}>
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
              <Col xs={12} md={5}>
                <Form.Group className="mb-3">
                  <Form.Label>Categoría</Form.Label>
                  <Form.Select {...form.register("category")}>
                    <option value="REMINDER">Recordatorio</option>
                    <option value="INVITATION">Invitación</option>
                    <option value="THANKS">Agradecimiento</option>
                    <option value="ACTIVITY">Actividad</option>
                    <option value="FOLLOW_UP">Seguimiento</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col xs={12}>
                <Form.Group className="mb-3">
                  <Form.Label>Contenido</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={8}
                    {...form.register("content")}
                    isInvalid={Boolean(form.formState.errors.content)}
                  />
                  <Form.Control.Feedback type="invalid">
                    {form.formState.errors.content?.message}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
            </Row>
            <div className="form-actions">
              <Button variant="outline-secondary" type="button" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "Guardando..." : "Guardar"}
              </Button>
            </div>
          </Form>
        </div>
      </div>
    </div>
  );
}

/** Renderiza el componente MessageModal. */
function MessageModal({
  message,
  templates,
  onClose,
}: {
  message: Message | null;
  templates: Template[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [templateId, setTemplateId] = useState("");
  const form = useForm<MessageInput>({
    resolver: zodResolver(messageSchema),
    defaultValues: {
      subject: message?.subject ?? "",
      recipient: message?.recipient ?? "",
      category: (message?.category as MessageInput["category"]) ?? "REMINDER",
      content: message?.content ?? "",
      status: message?.status ?? "DRAFT",
    },
  });
  const mutation = useMutation({
    mutationFn: async (input: MessageInput): Promise<void> => {
      if (message?.id) {
        await api.patch(`/communications/messages/${message.id}`, input);
      } else {
        await api.post("/communications/messages", {
          ...input,
          templateId: templateId || null,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communications", "messages"] });
      onClose();
    },
  });
  return (
    <div className="modal d-block position-fixed" role="dialog" aria-modal="true">
      <div className="modal-dialog modal-lg modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h2 className="modal-title h5">{message?.id ? "Editar borrador" : "Nuevo borrador"}</h2>
            <Button variant="close" aria-label="Cerrar" onClick={onClose} />
          </div>
          <Form
            className="modal-body"
            onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          >
            {mutation.isError && <Alert variant="danger">No se pudo guardar el borrador.</Alert>}
            {!message?.id && templates.length > 0 && (
              <Form.Group className="mb-3">
                <Form.Label>Usar plantilla</Form.Label>
                <Form.Select
                  value={templateId}
                  onChange={(event) => {
                    const id = event.target.value;
                    setTemplateId(id);
                    /** Implementa la operación local denominada template. */
                    const template = templates.find((item) => item.id === id);
                    if (template) {
                      form.setValue("subject", template.title);
                      form.setValue("category", template.category as MessageInput["category"]);
                      form.setValue("content", template.content);
                    }
                  }}
                >
                  <option value="">Crear desde cero</option>
                  {templates.map((template) => (
                    <option value={template.id} key={template.id}>
                      {template.title}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            )}
            <Row>
              <Col xs={12} md={7}>
                <Form.Group className="mb-3">
                  <Form.Label>Asunto</Form.Label>
                  <Form.Control {...form.register("subject")} />
                </Form.Group>
              </Col>
              <Col xs={12} md={5}>
                <Form.Group className="mb-3">
                  <Form.Label>Categoría</Form.Label>
                  <Form.Select {...form.register("category")}>
                    <option value="REMINDER">Recordatorio</option>
                    <option value="INVITATION">Invitación</option>
                    <option value="THANKS">Agradecimiento</option>
                    <option value="ACTIVITY">Actividad</option>
                    <option value="FOLLOW_UP">Seguimiento</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col xs={12}>
                <Form.Group className="mb-3">
                  <Form.Label>Destinatario personal</Form.Label>
                  <Form.Control {...form.register("recipient")} />
                </Form.Group>
              </Col>
              <Col xs={12}>
                <Form.Group className="mb-3">
                  <Form.Label>Mensaje</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={8}
                    {...form.register("content")}
                    isInvalid={Boolean(form.formState.errors.content)}
                  />
                  <Form.Control.Feedback type="invalid">
                    {form.formState.errors.content?.message}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
              <Col xs={12}>
                <Form.Group className="mb-3">
                  <Form.Label>Estado</Form.Label>
                  <Form.Select {...form.register("status")}>
                    <option value="DRAFT">Borrador</option>
                    <option value="READY">Listo para revisión</option>
                    <option value="COMPLETED">Completado manualmente</option>
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
            <div className="form-actions">
              <Button variant="outline-secondary" type="button" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "Guardando..." : "Guardar borrador"}
              </Button>
            </div>
          </Form>
        </div>
      </div>
    </div>
  );
}
