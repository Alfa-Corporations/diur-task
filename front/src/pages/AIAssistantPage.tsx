import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Form } from "react-bootstrap";
import { Sparkles } from "lucide-react";
import { api } from "../lib/api";

/** Renderiza la página AIAssistant. */
export function AIAssistantPage() {
  const [action, setAction] = useState("DAILY");
  const [content, setContent] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [response, setResponse] = useState("");
  const [error, setError] = useState("");
  const statusQuery = useQuery({
    queryKey: ["ai", "status"],
    queryFn: async () =>
      (await api.get("/ai/status")).data.data as {
        configured: boolean;
        provider: string;
        requiresReview: boolean;
      },
  });

  /** Implementa la operación local denominada preview. */
  const preview = async () => {
    setError("");
    setResponse("");
    if (!confirmed) {
      setError("Debes confirmar antes de compartir contenido con un proveedor externo.");
      return;
    }
    try {
      const result = await api.post("/ai/preview", {
        action,
        content,
        sourceTypes: ["TASK", "MEETING", "ACTIVITY", "GOAL", "NOTE"],
        confirmExternalSharing: confirmed,
      });
      setResponse(result.data.data.message ?? "El proveedor externo no está configurado todavía.");
    } catch (caught) {
      setError(
        (caught as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error
          ?.message ?? "No se pudo consultar el asistente.",
      );
    }
  };

  return (
    <div className="content-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Asistente opcional</p>
          <h1>Inteligencia artificial</h1>
        </div>
      </div>
      <Alert variant="warning">
        No se compartirá automáticamente el diario, notas privadas ni información de terceros. El
        contenido debe revisarse y autorizarse expresamente antes de enviarlo.
      </Alert>
      {statusQuery.isError && (
        <Alert variant="danger">No se pudo comprobar el proveedor de IA.</Alert>
      )}
      {statusQuery.data?.configured ? (
        <Alert variant="success">
          Proveedor configurado: {statusQuery.data.provider}. Revisión humana obligatoria.
        </Alert>
      ) : (
        <Alert variant="secondary">
          La IA externa no está configurada. La aplicación sigue operativa.
        </Alert>
      )}
      {error && <Alert variant="danger">{error}</Alert>}
      {response && <Alert variant="info">{response}</Alert>}
      <div className="dashboard-card">
        <div className="card-body p-4">
          <Form.Group className="mb-3">
            <Form.Label>Acción</Form.Label>
            <Form.Select value={action} onChange={(event) => setAction(event.target.value)}>
              <option value="SUMMARY">Resumir pendientes</option>
              <option value="AGENDA">Preparar agenda</option>
              <option value="NOTES">Organizar notas personales</option>
              <option value="MINUTES">Proponer estructura de acta</option>
              <option value="MESSAGE">Redactar borrador de mensaje</option>
              <option value="PRIORITIES">Organizar prioridades</option>
              <option value="DAILY">Sugerir planificación diaria</option>
              <option value="GOAL">Ayudar a estructurar una meta</option>
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Contenido no sensible a revisar</Form.Label>
            <Form.Control
              as="textarea"
              rows={8}
              value={content}
              onChange={(event) => setContent(event.target.value)}
            />
          </Form.Group>
          <Form.Check
            type="checkbox"
            className="mb-3"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
            label="Autorizo compartir únicamente el contenido revisado de este formulario."
          />
          <Button onClick={preview} disabled={!content.trim()}>
            <Sparkles size={16} className="me-2" />
            Revisar solicitud
          </Button>
        </div>
      </div>
    </div>
  );
}
