import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Badge, Button, Card, Form, Row, Col, Spinner } from "react-bootstrap";
import { getCurrentUser } from "../features/auth/auth.api";
import {
  serviceApi,
  type CallingActivityRecord,
  type CallingAdminContentInput,
  type CallingContentStatus,
  type CallingFrequency,
  type CallingRecord,
  type CallingResourceRecord,
  type CallingResponsibilityRecord,
} from "../features/service/service.api";

type EditorKind = "RESPONSIBILITY" | "ACTIVITY" | "RESOURCE";
type EditableRecord = CallingResponsibilityRecord | CallingActivityRecord | CallingResourceRecord;

const EMPTY_DRAFT = {
  title: "",
  description: "",
  contentStatus: "PENDING_REVIEW" as CallingContentStatus,
  sourceName: "Manual General",
  sourceUrl: "",
  sourceSection: "",
  verifiedAt: "",
  activityType: "ORGANIZATION_SUGGESTION" as CallingActivityRecord["activityType"],
  frequency: "NONE" as CallingFrequency,
  customFrequency: "",
  responsibilityId: "",
  resourceType: "TRAINING" as CallingResourceRecord["resourceType"],
};

/** Provides audited global or organization-scoped catalog editing without direct database access. */
export function CallingAdminPanel({ callings }: { callings: CallingRecord[] }) {
  const queryClient = useQueryClient();
  const [callingId, setCallingId] = useState(callings[0]?.id ?? "");
  const [scopeKey, setScopeKey] = useState("GLOBAL");
  const [kind, setKind] = useState<EditorKind>("RESPONSIBILITY");
  const [editing, setEditing] = useState<EditableRecord | null>(null);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const userQuery = useQuery({ queryKey: ["calling-admin", "user"], queryFn: getCurrentUser });
  const scopesQuery = useQuery({
    queryKey: ["callings", "admin-scopes"],
    queryFn: serviceApi.callings.adminScopes,
  });
  useEffect(() => {
    if (!callingId && callings[0]) setCallingId(callings[0].id);
  }, [callingId, callings]);
  const archiveMutation = useMutation({
    mutationFn: async (input: { record: EditableRecord; kind: EditorKind }) => {
      const { record, kind: recordKind } = input;
      const unitId = organizationUnitId ?? null;
      if (recordKind === "RESPONSIBILITY") {
        return serviceApi.callings.updateResponsibility(callingId, record.id, unitId, {
          isActive: !record.isActive,
        });
      }
      if (recordKind === "ACTIVITY") {
        return serviceApi.callings.updateActivity(callingId, record.id, unitId, {
          isActive: !record.isActive,
        });
      }
      return serviceApi.callings.updateResource(callingId, record.id, unitId, {
        isActive: !record.isActive,
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["callings"] }),
  });
  const isPlatformAdmin = Boolean(userQuery.data?.isPlatformAdmin);
  const scopes = useMemo(() => scopesQuery.data ?? [], [scopesQuery.data]);
  const manageableScopes = useMemo(
    () => scopes.filter((scope) => isPlatformAdmin || scope.canManageContent),
    [isPlatformAdmin, scopes],
  );
  const firstManageableScopeId = manageableScopes[0]
    ? manageableScopes[0].organizationUnitId || manageableScopes[0].id
    : "";
  const activeScopeKey = scopeKey === "GLOBAL" && !isPlatformAdmin
    ? firstManageableScopeId
    : scopeKey || (isPlatformAdmin ? "GLOBAL" : firstManageableScopeId);
  const selectedScope = manageableScopes.find(
    (scope) => (scope.organizationUnitId || scope.id) === activeScopeKey,
  );
  const organizationUnitId = activeScopeKey === "GLOBAL" ? undefined : activeScopeKey;
  const contentQuery = useQuery({
    queryKey: ["callings", "editable-content", callingId, activeScopeKey],
    queryFn: () => serviceApi.callings.editableContent(callingId, organizationUnitId),
    enabled: Boolean(callingId && (isPlatformAdmin || selectedScope)),
  });

  const saveMutation = useMutation({
    mutationFn: async (input: CallingAdminContentInput) => {
      const localUnitId = organizationUnitId ?? null;
      if (kind === "RESPONSIBILITY") {
        return editing
          ? serviceApi.callings.updateResponsibility(callingId, editing.id, localUnitId, input)
          : serviceApi.callings.createResponsibility(callingId, localUnitId, input);
      }
      if (kind === "ACTIVITY") {
        return editing
          ? serviceApi.callings.updateActivity(callingId, editing.id, localUnitId, input)
          : serviceApi.callings.createActivity(callingId, localUnitId, input);
      }
      return editing
        ? serviceApi.callings.updateResource(callingId, editing.id, localUnitId, input)
        : serviceApi.callings.createResource(callingId, localUnitId, input);
    },
    onSuccess: () => {
      setEditing(null);
      setDraft(EMPTY_DRAFT);
      void queryClient.invalidateQueries({ queryKey: ["callings"] });
    },
  });

  const beginEdit = (record: EditableRecord, nextKind: EditorKind) => {
    setKind(nextKind);
    setEditing(record);
    setDraft({
      ...EMPTY_DRAFT,
      title: record.title,
      description: record.description || "",
      contentStatus: "contentStatus" in record ? record.contentStatus : "PENDING_REVIEW",
      sourceName: "sourceName" in record ? record.sourceName || "" : "Manual General",
      sourceUrl: "sourceUrl" in record ? record.sourceUrl || "" : "url" in record ? record.url : "",
      sourceSection: "sourceSection" in record ? record.sourceSection || "" : "",
      verifiedAt:
        ("verifiedAt" in record && record.verifiedAt
          ? record.verifiedAt.slice(0, 10)
          : "") || "",
      activityType:
        "activityType" in record ? record.activityType : "ORGANIZATION_SUGGESTION",
      frequency: "frequency" in record ? record.frequency : "NONE",
      customFrequency: "customFrequency" in record ? record.customFrequency || "" : "",
      responsibilityId: "responsibilityId" in record ? record.responsibilityId || "" : "",
      resourceType: "resourceType" in record ? record.resourceType : "TRAINING",
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const shared = {
      title: draft.title.trim(),
      description: draft.description.trim() || null,
      isActive: editing?.isActive ?? true,
    };
    const input =
      kind === "RESPONSIBILITY"
        ? {
            ...shared,
            contentStatus: draft.contentStatus,
            sourceName: draft.sourceName.trim() || null,
            sourceUrl: draft.sourceUrl.trim() || null,
            sourceSection: draft.sourceSection.trim() || null,
            verifiedAt: draft.verifiedAt || null,
          }
        : kind === "ACTIVITY"
          ? {
              ...shared,
              activityType: draft.activityType,
              frequency: draft.frequency,
              customFrequency: draft.customFrequency.trim() || null,
              responsibilityId: draft.responsibilityId || null,
              sourceUrl: draft.sourceUrl.trim() || null,
            }
          : {
              ...shared,
              url: draft.sourceUrl.trim(),
              resourceType: draft.resourceType,
              contentStatus: draft.contentStatus,
              verifiedAt: draft.verifiedAt || null,
            };
    saveMutation.mutate(input);
  };

  if (userQuery.isPending || scopesQuery.isPending) return null;
  if (!isPlatformAdmin && !manageableScopes.length) return null;

  const content = contentQuery.data;
  const rows: Array<{ kind: EditorKind; record: EditableRecord }> = [
    ...(content?.responsibilities ?? []).map((record) => ({ kind: "RESPONSIBILITY" as const, record })),
    ...(content?.activities ?? []).map((record) => ({ kind: "ACTIVITY" as const, record })),
    ...(content?.resources ?? []).map((record) => ({ kind: "RESOURCE" as const, record })),
  ];
  const shownRows = rows.filter((row) => row.kind === kind);

  return (
    <Card className="calling-admin-panel mb-4">
      <Card.Header>
        <h2 className="h5 mb-0">Administración de contenido</h2>
        <p className="mb-0 mt-1 small text-muted">
          Los cambios quedan auditados. El contenido local no modifica el catálogo general.
        </p>
      </Card.Header>
      <Card.Body>
        {scopesQuery.isError && (
          <Alert variant="danger">No se pudieron cargar los permisos de administración.</Alert>
        )}
        {contentQuery.isError && (
          <Alert variant="danger">No se pudo cargar el contenido editable de este ámbito.</Alert>
        )}
        {archiveMutation.isError && (
          <Alert variant="danger">No se pudo cambiar el estado del registro.</Alert>
        )}
        {saveMutation.isError && (
          <Alert variant="danger">
            No se guardó el cambio. Verifica los datos, las referencias y los permisos.
          </Alert>
        )}
        <Row className="g-3 mb-3">
          <Col xs={12} md={6}>
            <Form.Label>Llamamiento</Form.Label>
            <Form.Select value={callingId} onChange={(event) => setCallingId(event.target.value)}>
              {callings.map((calling) => (
                <option key={calling.id} value={calling.id}>{calling.name}</option>
              ))}
            </Form.Select>
          </Col>
          <Col xs={12} md={6}>
            <Form.Label>Ámbito del contenido</Form.Label>
            <Form.Select
              value={activeScopeKey}
              onChange={(event) => {
                setScopeKey(event.target.value);
                setEditing(null);
                setDraft(EMPTY_DRAFT);
              }}
            >
              {isPlatformAdmin && <option value="GLOBAL">Catálogo general</option>}
              {manageableScopes.map((scope) => {
                const id = scope.organizationUnitId || scope.id;
                const unit = scope.organizationUnit;
                return (
                  <option key={id} value={id}>
                    {unit?.name || scope.name || "Unidad organizativa"}
                  </option>
                );
              })}
            </Form.Select>
          </Col>
        </Row>

        <div className="calling-admin-tabs" role="group" aria-label="Tipo de contenido">
          {([
            ["RESPONSIBILITY", "Responsabilidades"],
            ["ACTIVITY", "Actividades"],
            ["RESOURCE", "Recursos"],
          ] as Array<[EditorKind, string]>).map(([value, label]) => (
            <Button
              key={value}
              size="sm"
              variant={kind === value ? "primary" : "outline-primary"}
              onClick={() => {
                setKind(value);
                setEditing(null);
                setDraft(EMPTY_DRAFT);
              }}
            >
              {label}
            </Button>
          ))}
        </div>

        {contentQuery.isPending ? (
          <div className="py-3 text-center"><Spinner size="sm" animation="border" /></div>
        ) : (
          <div className="calling-admin-list mb-3">
            {shownRows.length ? shownRows.map(({ kind: rowKind, record }) => (
              <div className="calling-admin-row" key={record.id}>
                <div>
                  <strong>{record.title}</strong>{" "}
                  <Badge bg={record.isActive ? "success" : "secondary"}>
                    {record.isActive ? "Activo" : "Archivado"}
                  </Badge>
                  <p className="mb-1 small text-muted">
                    {"activityType" in record
                      ? record.activityType
                      : "url" in record
                        ? record.resourceType
                        : record.contentStatus}
                  </p>
                </div>
                <div className="d-flex gap-2">
                  <Button size="sm" variant="outline-secondary" onClick={() => beginEdit(record, rowKind)}>
                    Editar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline-secondary"
                    disabled={archiveMutation.isPending}
                    onClick={() => archiveMutation.mutate({ record, kind: rowKind })}
                  >
                    {record.isActive ? "Archivar" : "Restaurar"}
                  </Button>
                </div>
              </div>
            )) : <p className="text-muted mb-0">Aún no hay registros de este tipo en el ámbito.</p>}
          </div>
        )}

        <Form onSubmit={submit}>
          <h3 className="h6">{editing ? "Editar contenido" : "Añadir contenido"}</h3>
          <Row className="g-3">
            <Col xs={12} md={6}>
              <Form.Label>Título</Form.Label>
              <Form.Control
                required
                maxLength={160}
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              />
            </Col>
            <Col xs={12} md={6}>
              <Form.Label>
                {kind === "ACTIVITY" ? "Referencia opcional" : kind === "RESOURCE" ? "URL HTTPS" : "URL de la fuente"}
              </Form.Label>
              <Form.Control
                type="url"
                required={kind === "RESOURCE"}
                value={draft.sourceUrl}
                onChange={(event) => setDraft({ ...draft, sourceUrl: event.target.value })}
              />
            </Col>
            <Col xs={12}>
              <Form.Label>Descripción</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                maxLength={10000}
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              />
            </Col>
            {kind !== "ACTIVITY" ? (
              <>
                <Col xs={12} md={4}>
                  <Form.Label>Clasificación editorial</Form.Label>
                  <Form.Select
                    value={draft.contentStatus}
                    onChange={(event) => setDraft({ ...draft, contentStatus: event.target.value as CallingContentStatus })}
                  >
                    <option value="PENDING_REVIEW">Pendiente de revisión</option>
                    <option value="VERIFIED_OFFICIAL">Verificado con fuente oficial</option>
                    <option value="PRACTICAL_GUIDE">Guía práctica complementaria</option>
                    <option value="ORGANIZATIONAL_SUGGESTION">Sugerencia organizativa</option>
                  </Form.Select>
                </Col>
                <Col xs={12} md={4}>
                  <Form.Label>Fecha de verificación</Form.Label>
                  <Form.Control
                    type="date"
                    value={draft.verifiedAt}
                    onChange={(event) => setDraft({ ...draft, verifiedAt: event.target.value })}
                  />
                </Col>
                {kind === "RESOURCE" ? (
                  <Col xs={12} md={4}>
                    <Form.Label>Tipo de recurso</Form.Label>
                    <Form.Select
                      value={draft.resourceType}
                      onChange={(event) => setDraft({ ...draft, resourceType: event.target.value as CallingResourceRecord["resourceType"] })}
                    >
                      <option value="TRAINING">Capacitación</option>
                      <option value="OFFICIAL_REFERENCE">Referencia oficial</option>
                      <option value="SUPPLEMENTAL">Complementario</option>
                    </Form.Select>
                  </Col>
                ) : (
                  <Col xs={12} md={4}>
                    <Form.Label>Nombre de fuente</Form.Label>
                    <Form.Control
                      value={draft.sourceName}
                      onChange={(event) => setDraft({ ...draft, sourceName: event.target.value })}
                    />
                  </Col>
                )}
              </>
            ) : (
              <>
                <Col xs={12} md={4}>
                  <Form.Label>Tipo de actividad</Form.Label>
                  <Form.Select
                    value={draft.activityType}
                    onChange={(event) => setDraft({ ...draft, activityType: event.target.value as CallingActivityRecord["activityType"] })}
                  >
                    <option value="ORGANIZATION_SUGGESTION">Sugerencia de organización</option>
                    <option value="USUAL_GUIDE">Actividad habitual orientativa</option>
                    <option value="DOCUMENTED_RESPONSIBILITY">Responsabilidad documentada</option>
                  </Form.Select>
                </Col>
                <Col xs={12} md={4}>
                  <Form.Label>Frecuencia inicial</Form.Label>
                  <Form.Select
                    value={draft.frequency}
                    onChange={(event) => setDraft({ ...draft, frequency: event.target.value as CallingFrequency })}
                  >
                    <option value="NONE">Sin frecuencia fija</option>
                    <option value="DAILY">Diaria</option>
                    <option value="WEEKLY">Semanal</option>
                    <option value="BIWEEKLY">Quincenal</option>
                    <option value="MONTHLY">Mensual</option>
                    <option value="QUARTERLY">Trimestral</option>
                    <option value="YEARLY">Anual</option>
                    <option value="CUSTOM">Personalizada</option>
                  </Form.Select>
                </Col>
                {draft.frequency === "CUSTOM" && (
                  <Col xs={12} md={4}>
                    <Form.Label>Describe la frecuencia</Form.Label>
                    <Form.Control
                      required
                      maxLength={120}
                      value={draft.customFrequency}
                      onChange={(event) => setDraft({ ...draft, customFrequency: event.target.value })}
                    />
                  </Col>
                )}
                {draft.activityType === "DOCUMENTED_RESPONSIBILITY" && (
                  <Col xs={12} md={6}>
                    <Form.Label>Responsabilidad documentada</Form.Label>
                    <Form.Select
                      required
                      value={draft.responsibilityId}
                      onChange={(event) => setDraft({ ...draft, responsibilityId: event.target.value })}
                    >
                      <option value="">Selecciona una responsabilidad</option>
                      {(content?.responsibilities ?? []).map((item) => (
                        <option key={item.id} value={item.id}>{item.title}</option>
                      ))}
                    </Form.Select>
                  </Col>
                )}
              </>
            )}
            {kind === "RESPONSIBILITY" && (
              <>
                <Col xs={12} md={4}>
                  <Form.Label>Sección o capítulo</Form.Label>
                  <Form.Control
                    value={draft.sourceSection}
                    onChange={(event) => setDraft({ ...draft, sourceSection: event.target.value })}
                  />
                </Col>
                <Col xs={12} md={4}>
                  <Form.Label>Nombre de fuente</Form.Label>
                  <Form.Control
                    value={draft.sourceName}
                    onChange={(event) => setDraft({ ...draft, sourceName: event.target.value })}
                  />
                </Col>
              </>
            )}
          </Row>
          <div className="d-flex flex-wrap gap-2 mt-3">
            <Button type="submit" disabled={saveMutation.isPending || !callingId}>
              {saveMutation.isPending ? "Guardando..." : editing ? "Guardar cambios" : "Añadir"}
            </Button>
            {editing && (
              <Button
                variant="outline-secondary"
                type="button"
                onClick={() => {
                  setEditing(null);
                  setDraft(EMPTY_DRAFT);
                }}
              >
                Cancelar edición
              </Button>
            )}
          </div>
        </Form>
      </Card.Body>
    </Card>
  );
}
