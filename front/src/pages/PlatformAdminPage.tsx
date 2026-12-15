import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Accordion, Alert, Badge, Button, Card, Col, Form, Row, Spinner } from "react-bootstrap";
import { Navigate } from "react-router-dom";
import {
  callingLevelLabels,
  getCurrentUser,
  type CallingLevel,
  type CallingOption,
} from "../features/auth/auth.api";
import { currentUserQueryKey } from "../features/auth/auth.keys";
import { api } from "../lib/api";
import { CallingPermissionsPanel } from "../components/CallingPermissionsPanel";

type UnitType = "STAKE" | "DISTRICT" | "WARD" | "BRANCH";

interface OrganizationUnit {
  id: string;
  name: string;
  type: UnitType;
  parentId: string | null;
  isActive: boolean;
}

interface PlatformMember {
  id: string;
  email: string;
  displayName: string | null;
  calling: string | null;
  unitId: string | null;
  isPlatformAdmin: boolean;
  isActive: boolean;
  membershipStatus: "PENDING" | "APPROVED" | "REJECTED";
  unit?: OrganizationUnit | null;
}

const unitTypeLabels: Record<UnitType, string> = {
  STAKE: "Estaca",
  DISTRICT: "Distrito",
  WARD: "Barrio",
  BRANCH: "Rama",
};

const CALLING_LEVELS: CallingLevel[] = [
  "GENERAL",
  "AREA",
  "STAKE",
  "DISTRICT",
  "WARD",
  "BRANCH",
  "MISSION",
  "TEMPLE",
];

type CallingStatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

/** Filtra el catálogo por texto y estado para que sea más sencillo encontrar opciones. */
function filterCallings(callings: CallingOption[], search: string, status: CallingStatusFilter) {
  const query = search.trim().toLocaleLowerCase();
  return callings.filter((calling) => {
    const matchesText =
      !query ||
      calling.name.toLocaleLowerCase().includes(query) ||
      callingLevelLabels[calling.level].toLocaleLowerCase().includes(query);
    const matchesStatus =
      status === "ALL" || (status === "ACTIVE" ? calling.isActive : !calling.isActive);
    return matchesText && matchesStatus;
  });
}

/** Muestra la administración del catálogo organizativo y los miembros de la plataforma. */
export function PlatformAdminPage() {
  const queryClient = useQueryClient();
  const currentUserQuery = useQuery({
    queryKey: currentUserQueryKey,
    queryFn: getCurrentUser,
  });
  const unitsQuery = useQuery({
    queryKey: ["admin", "units"],
    queryFn: async () =>
      (await api.get<{ data: { units: OrganizationUnit[] } }>("/admin/units")).data.data.units,
    enabled: currentUserQuery.data?.isPlatformAdmin === true,
  });
  const membersQuery = useQuery({
    queryKey: ["admin", "users"],
    queryFn: async () =>
      (await api.get<{ data: { users: PlatformMember[] } }>("/admin/users")).data.data.users,
    enabled: currentUserQuery.data?.isPlatformAdmin === true,
  });
  const callingsQuery = useQuery({
    queryKey: ["admin", "callings"],
    queryFn: async () =>
      (await api.get<{ data: { callings: CallingOption[] } }>("/admin/callings")).data.data
        .callings,
    enabled: currentUserQuery.data?.isPlatformAdmin === true,
  });
  const [unitName, setUnitName] = useState("");
  const [unitType, setUnitType] = useState<UnitType>("STAKE");
  const [parentId, setParentId] = useState("");
  const [callingName, setCallingName] = useState("");
  const [callingLevel, setCallingLevel] = useState<CallingLevel>("WARD");
  const [callingSearch, setCallingSearch] = useState("");
  const [callingStatus, setCallingStatus] = useState<CallingStatusFilter>("ALL");
  const [openCallingLevels, setOpenCallingLevels] = useState<CallingLevel[]>(["WARD"]);
  const [editingCallingId, setEditingCallingId] = useState<string | null>(null);
  const [callingNameEdit, setCallingNameEdit] = useState("");
  const [callingLevelEdit, setCallingLevelEdit] = useState<CallingLevel>("WARD");
  const [callingEdits, setCallingEdits] = useState<Record<string, string>>({});
  const [unitEdits, setUnitEdits] = useState<Record<string, string>>({});
  const activeUnits = (unitsQuery.data ?? []).filter((unit) => unit.isActive);
  const activeCallings = (callingsQuery.data ?? []).filter((calling) => calling.isActive);
  const filteredCallings = filterCallings(callingsQuery.data ?? [], callingSearch, callingStatus);
  const callingGroups = CALLING_LEVELS.map((level) => ({
    level,
    label: callingLevelLabels[level],
    entries: filteredCallings.filter((calling) => calling.level === level),
  })).filter((group) => group.entries.length > 0);
  const parentUnits = activeUnits.filter(
    (unit) => unit.type === "STAKE" || unit.type === "DISTRICT",
  );

  const refreshAdminData = () => {
    queryClient.invalidateQueries({ queryKey: ["admin"] });
    queryClient.invalidateQueries({ queryKey: ["units", "active"] });
    queryClient.invalidateQueries({ queryKey: ["callings", "active"] });
  };
  const createCalling = useMutation({
    mutationFn: () =>
      api.post("/admin/callings", { name: callingName.trim(), level: callingLevel }),
    onSuccess: () => {
      setCallingName("");
      setOpenCallingLevels((levels) =>
        levels.includes(callingLevel) ? levels : [...levels, callingLevel],
      );
      refreshAdminData();
    },
  });
  const updateCalling = useMutation({
    mutationFn: ({
      id,
      changes,
    }: {
      id: string;
      changes: { name?: string; level?: CallingLevel; isActive?: boolean };
    }) => api.patch(`/admin/callings/${id}`, changes),
    onSuccess: (_response, variables) => {
      setEditingCallingId(null);
      const nextLevel = variables.changes.level;
      if (nextLevel) {
        setOpenCallingLevels((levels) =>
          levels.includes(nextLevel) ? levels : [...levels, nextLevel],
        );
      }
      refreshAdminData();
    },
  });
  const deactivateCalling = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/callings/${id}`),
    onSuccess: refreshAdminData,
  });
  const createUnit = useMutation({
    mutationFn: () =>
      api.post("/admin/units", {
        name: unitName.trim(),
        type: unitType,
        parentId: unitType === "WARD" || unitType === "BRANCH" ? parentId : null,
      }),
    onSuccess: () => {
      setUnitName("");
      setParentId("");
      refreshAdminData();
    },
  });
  const updateUnit = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch(`/admin/units/${id}`, { isActive }),
    onSuccess: refreshAdminData,
  });
  const deleteUnit = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/units/${id}`),
    onSuccess: refreshAdminData,
  });
  const updateMember = useMutation({
    mutationFn: ({
      id,
      changes,
    }: {
      id: string;
      changes: {
        calling?: string;
        unitId?: string;
        isActive?: boolean;
        membershipStatus?: "APPROVED" | "REJECTED";
      };
    }) => api.patch(`/admin/users/${id}`, changes),
    onSuccess: refreshAdminData,
  });

  if (currentUserQuery.isPending) return <div className="p-4">Cargando administración...</div>;
  if (!currentUserQuery.data?.isPlatformAdmin) return <Navigate to="/" replace />;

  const createUnitForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    createUnit.mutate();
  };
  const createCallingForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    createCalling.mutate();
  };
  const updateOpenCallingLevels = (eventKey: string | string[] | null | undefined) => {
    const selected = Array.isArray(eventKey) ? eventKey : eventKey ? [eventKey] : [];
    setOpenCallingLevels(
      selected.filter((level): level is CallingLevel =>
        CALLING_LEVELS.includes(level as CallingLevel),
      ),
    );
  };
  const updateCallingSearch = (search: string) => {
    setCallingSearch(search);
    const matchingCallings = filterCallings(callingsQuery.data ?? [], search, callingStatus);
    setOpenCallingLevels(
      search.trim()
        ? CALLING_LEVELS.filter((level) =>
            matchingCallings.some((calling) => calling.level === level),
          )
        : ["WARD"],
    );
  };
  const updateCallingStatus = (status: CallingStatusFilter) => {
    setCallingStatus(status);
    const matchingCallings = filterCallings(callingsQuery.data ?? [], callingSearch, status);
    setOpenCallingLevels(
      CALLING_LEVELS.filter((level) => matchingCallings.some((calling) => calling.level === level)),
    );
  };

  return (
    <div className="content-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administración de plataforma</p>
          <h1>Unidades y miembros</h1>
        </div>
      </div>

      <CallingPermissionsPanel
        members={membersQuery.data ?? []}
        units={activeUnits}
      />
      <Card className="dashboard-card mb-4">
        <Card.Header>
          <h2>Catálogo de llamamientos</h2>
          <p className="mb-0 mt-1 text-secondary">
            Busca por nombre o nivel. Abre cada sección para editar, activar o desactivar opciones.
          </p>
        </Card.Header>
        <Card.Body>
          {callingsQuery.isError && (
            <Alert variant="danger">No se pudo cargar el catálogo de llamamientos.</Alert>
          )}
          {(createCalling.isError || updateCalling.isError || deactivateCalling.isError) && (
            <Alert variant="danger">
              No se pudo guardar el llamamiento. Comprueba que el nombre no esté duplicado.
            </Alert>
          )}
          <Form onSubmit={createCallingForm}>
            <Row className="align-items-end">
              <Col xs={12} md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Nombre del llamamiento</Form.Label>
                  <Form.Control
                    required
                    maxLength={120}
                    value={callingName}
                    onChange={(event) => setCallingName(event.target.value)}
                  />
                </Form.Group>
              </Col>
              <Col xs={12} md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>Nivel</Form.Label>
                  <Form.Select
                    value={callingLevel}
                    onChange={(event) => setCallingLevel(event.target.value as CallingLevel)}
                  >
                    {Object.entries(callingLevelLabels).map(([level, label]) => (
                      <option value={level} key={level}>
                        {label}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col xs={12} md={2}>
                <Button className="mb-3 w-100" type="submit" disabled={createCalling.isPending}>
                  Agregar
                </Button>
              </Col>
            </Row>
          </Form>
          {callingsQuery.isPending ? (
            <Spinner animation="border" />
          ) : (
            <>
              <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                <strong className="me-auto">{filteredCallings.length} resultados</strong>
                <Badge bg="success">{activeCallings.length} activos</Badge>
                <Badge bg="secondary">
                  {(callingsQuery.data ?? []).length - activeCallings.length} inactivos
                </Badge>
              </div>
              <Row className="mb-3">
                <Col xs={12} md={8}>
                  <Form.Group>
                    <Form.Label className="visually-hidden">Buscar llamamientos</Form.Label>
                    <Form.Control
                      type="search"
                      value={callingSearch}
                      placeholder="Buscar por llamamiento o nivel..."
                      aria-label="Buscar llamamientos"
                      onChange={(event) => updateCallingSearch(event.target.value)}
                    />
                  </Form.Group>
                </Col>
                <Col xs={12} md={4} className="mt-2 mt-md-0">
                  <Form.Group>
                    <Form.Label className="visually-hidden">Filtrar por estado</Form.Label>
                    <Form.Select
                      value={callingStatus}
                      aria-label="Filtrar llamamientos por estado"
                      onChange={(event) =>
                        updateCallingStatus(event.target.value as CallingStatusFilter)
                      }
                    >
                      <option value="ALL">Todos los estados</option>
                      <option value="ACTIVE">Solo activos</option>
                      <option value="INACTIVE">Solo inactivos</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>
              {!callingGroups.length ? (
                <Alert variant="light" className="mb-0">
                  No hay llamamientos que coincidan. Prueba otra búsqueda o agrega uno nuevo.
                </Alert>
              ) : (
                <Accordion
                  alwaysOpen
                  activeKey={openCallingLevels}
                  onSelect={updateOpenCallingLevels}
                >
                  {callingGroups.map((group) => (
                    <Accordion.Item eventKey={group.level} key={group.level}>
                      <Accordion.Header>
                        <span className="d-flex align-items-center gap-2">
                          {group.label}
                          <Badge bg="secondary">{group.entries.length}</Badge>
                        </span>
                      </Accordion.Header>
                      <Accordion.Body className="p-2 p-md-3">
                        <div className="service-list">
                          {group.entries.map((calling) => (
                            <div className="service-record" key={calling.id}>
                              <div className="card-body d-flex align-items-center justify-content-between gap-3">
                                {editingCallingId === calling.id ? (
                                  <>
                                    <Row className="flex-grow-1 align-items-end">
                                      <Col xs={12} md={7}>
                                        <Form.Group className="mb-2">
                                          <Form.Label>Nombre</Form.Label>
                                          <Form.Control
                                            maxLength={120}
                                            value={callingNameEdit}
                                            onChange={(event) =>
                                              setCallingNameEdit(event.target.value)
                                            }
                                          />
                                        </Form.Group>
                                      </Col>
                                      <Col xs={12} md={5}>
                                        <Form.Group className="mb-2">
                                          <Form.Label>Nivel</Form.Label>
                                          <Form.Select
                                            value={callingLevelEdit}
                                            onChange={(event) =>
                                              setCallingLevelEdit(
                                                event.target.value as CallingLevel,
                                              )
                                            }
                                          >
                                            {Object.entries(callingLevelLabels).map(
                                              ([level, label]) => (
                                                <option value={level} key={level}>
                                                  {label}
                                                </option>
                                              ),
                                            )}
                                          </Form.Select>
                                        </Form.Group>
                                      </Col>
                                    </Row>
                                    <div className="record-actions">
                                      <Button
                                        size="sm"
                                        variant="primary"
                                        disabled={
                                          updateCalling.isPending || !callingNameEdit.trim()
                                        }
                                        onClick={() =>
                                          updateCalling.mutate({
                                            id: calling.id,
                                            changes: {
                                              name: callingNameEdit,
                                              level: callingLevelEdit,
                                            },
                                          })
                                        }
                                      >
                                        Guardar
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline-secondary"
                                        onClick={() => setEditingCallingId(null)}
                                      >
                                        Cancelar
                                      </Button>
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    <div>
                                      <strong>{calling.name}</strong>
                                      <div className="record-meta">
                                        <Badge bg={calling.isActive ? "success" : "secondary"}>
                                          {calling.isActive ? "Activo" : "Inactivo"}
                                        </Badge>
                                      </div>
                                    </div>
                                    <div className="record-actions">
                                      <Button
                                        size="sm"
                                        variant="outline-primary"
                                        onClick={() => {
                                          setEditingCallingId(calling.id);
                                          setCallingNameEdit(calling.name);
                                          setCallingLevelEdit(calling.level);
                                        }}
                                      >
                                        Editar
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant={
                                          calling.isActive ? "outline-secondary" : "outline-success"
                                        }
                                        disabled={
                                          deactivateCalling.isPending || updateCalling.isPending
                                        }
                                        onClick={() =>
                                          calling.isActive
                                            ? deactivateCalling.mutate(calling.id)
                                            : updateCalling.mutate({
                                                id: calling.id,
                                                changes: { isActive: true },
                                              })
                                        }
                                      >
                                        {calling.isActive ? "Desactivar" : "Activar"}
                                      </Button>
                                    </div>
                                  </>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </Accordion.Body>
                    </Accordion.Item>
                  ))}
                </Accordion>
              )}
            </>
          )}
        </Card.Body>
      </Card>

      <Card className="dashboard-card mb-4">
        <Card.Header>
          <h2>Catálogo de unidades</h2>
        </Card.Header>
        <Card.Body>
          {createUnit.isError && (
            <Alert variant="danger">No se pudo crear la unidad. Revisa si ya existe.</Alert>
          )}
          {unitsQuery.isError && (
            <Alert variant="danger">No se pudo cargar el catálogo de unidades.</Alert>
          )}
          <Form onSubmit={createUnitForm}>
            <Row className="align-items-end">
              <Col xs={12} md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>Tipo de unidad</Form.Label>
                  <Form.Select
                    value={unitType}
                    onChange={(event) => {
                      setUnitType(event.target.value as UnitType);
                      setParentId("");
                    }}
                  >
                    {Object.entries(unitTypeLabels).map(([type, label]) => (
                      <option value={type} key={type}>
                        {label}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              {(unitType === "WARD" || unitType === "BRANCH") && (
                <Col xs={12} md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Estaca o distrito</Form.Label>
                    <Form.Select
                      required
                      value={parentId}
                      onChange={(event) => setParentId(event.target.value)}
                    >
                      <option value="">Selecciona la unidad superior</option>
                      {parentUnits.map((unit) => (
                        <option value={unit.id} key={unit.id}>
                          {unitTypeLabels[unit.type]}: {unit.name}
                        </option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              )}
              <Col xs={12} md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>Nombre</Form.Label>
                  <Form.Control
                    required
                    maxLength={160}
                    value={unitName}
                    onChange={(event) => setUnitName(event.target.value)}
                  />
                </Form.Group>
              </Col>
            </Row>
            <Button type="submit" disabled={createUnit.isPending}>
              {createUnit.isPending ? "Creando..." : "Agregar unidad"}
            </Button>
          </Form>

          {unitsQuery.isPending ? (
            <Spinner className="mt-4" animation="border" />
          ) : (
            <div className="service-list mt-4">
              {(unitsQuery.data ?? []).map((unit) => {
                const parent = unitsQuery.data?.find((candidate) => candidate.id === unit.parentId);
                return (
                  <div className="service-record" key={unit.id}>
                    <div className="card-body d-flex align-items-center justify-content-between gap-3">
                      <div>
                        <strong>{unit.name}</strong>
                        <div className="record-meta">
                          <span>{unitTypeLabels[unit.type]}</span>
                          {parent && <span>{parent.name}</span>}
                          <Badge bg={unit.isActive ? "success" : "secondary"}>
                            {unit.isActive ? "Activa" : "Inactiva"}
                          </Badge>
                        </div>
                      </div>
                      <div className="record-actions">
                        <Button
                          size="sm"
                          variant={unit.isActive ? "outline-secondary" : "outline-success"}
                          disabled={updateUnit.isPending}
                          onClick={() =>
                            updateUnit.mutate({ id: unit.id, isActive: !unit.isActive })
                          }
                        >
                          {unit.isActive ? "Desactivar" : "Activar"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline-danger"
                          disabled={deleteUnit.isPending}
                          onClick={() => {
                            if (
                              window.confirm(
                                `¿Eliminar la unidad "${unit.name}"? Solo es posible si no tiene miembros ni unidades dependientes.`,
                              )
                            ) {
                              deleteUnit.mutate(unit.id);
                            }
                          }}
                        >
                          Eliminar
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {(updateUnit.isError || deleteUnit.isError) && (
            <Alert className="mt-3 mb-0" variant="danger">
              No se pudo actualizar la unidad. Si está asignada, desactívala en vez de eliminarla.
            </Alert>
          )}
        </Card.Body>
      </Card>

      <Card className="dashboard-card">
        <Card.Header>
          <h2>Miembros</h2>
        </Card.Header>
        <Card.Body>
          {membersQuery.isError && (
            <Alert variant="danger">No se pudo cargar la lista de miembros.</Alert>
          )}
          {updateMember.isError && (
            <Alert variant="danger">
              No se pudo guardar el cambio. Selecciona un llamamiento activo y una unidad activa;
              las cuentas administradoras no se revocan desde esta pantalla.
            </Alert>
          )}
          {membersQuery.isPending ? (
            <Spinner animation="border" />
          ) : (
            <div className="service-list">
              {(membersQuery.data ?? []).map((member) => {
                const calling = callingEdits[member.id] ?? member.calling ?? "";
                const unitId = unitEdits[member.id] ?? member.unitId ?? "";
                const hasActiveCalling = activeCallings.some((item) => item.name === calling);
                const hasActiveUnit = activeUnits.some((item) => item.id === unitId);
                return (
                  <div className="service-record" key={member.id}>
                    <div className="card-body">
                      <div className="d-flex align-items-start justify-content-between gap-3 mb-3">
                        <div>
                          <strong>{member.displayName || member.email}</strong>
                          <p className="mb-1">{member.email}</p>
                          <div className="record-meta">
                            {member.isPlatformAdmin && <Badge bg="dark">Administrador</Badge>}
                            <Badge
                              bg={
                                member.membershipStatus === "PENDING"
                                  ? "warning"
                                  : member.membershipStatus === "REJECTED" || !member.isActive
                                    ? "danger"
                                    : "success"
                              }
                            >
                              {member.membershipStatus === "PENDING"
                                ? "Pendiente de aprobación"
                                : member.membershipStatus === "REJECTED"
                                  ? "Solicitud rechazada"
                                  : member.isActive
                                    ? "Activo"
                                    : "Acceso revocado"}
                            </Badge>
                          </div>
                        </div>
                        {member.membershipStatus !== "APPROVED" && (
                          <Button
                            size="sm"
                            variant="success"
                            disabled={
                              updateMember.isPending ||
                              member.isPlatformAdmin ||
                              !hasActiveCalling ||
                              !hasActiveUnit
                            }
                            onClick={() =>
                              updateMember.mutate({
                                id: member.id,
                                changes: {
                                  membershipStatus: "APPROVED",
                                  calling,
                                  unitId,
                                },
                              })
                            }
                          >
                            Aprobar
                          </Button>
                        )}
                        {member.membershipStatus === "PENDING" && (
                          <Button
                            size="sm"
                            variant="outline-danger"
                            disabled={updateMember.isPending || member.isPlatformAdmin}
                            onClick={() =>
                              updateMember.mutate({
                                id: member.id,
                                changes: { membershipStatus: "REJECTED" },
                              })
                            }
                          >
                            Rechazar
                          </Button>
                        )}
                        {member.membershipStatus === "APPROVED" && (
                          <Button
                            size="sm"
                            variant={member.isActive ? "outline-danger" : "outline-success"}
                            disabled={
                              updateMember.isPending ||
                              member.isPlatformAdmin ||
                              member.id === currentUserQuery.data?.id
                            }
                            onClick={() =>
                              updateMember.mutate({
                                id: member.id,
                                changes: { isActive: !member.isActive },
                              })
                            }
                          >
                            {member.isActive ? "Revocar acceso" : "Restaurar acceso"}
                          </Button>
                        )}
                      </div>
                      <Row className="align-items-end">
                        <Col xs={12} md={5}>
                          <Form.Group className="mb-3">
                            <Form.Label>Llamamiento</Form.Label>
                            <Form.Select
                              value={calling}
                              onChange={(event) =>
                                setCallingEdits((current) => ({
                                  ...current,
                                  [member.id]: event.target.value,
                                }))
                              }
                            >
                              <option value="">Selecciona un llamamiento activo</option>
                              {calling && !activeCallings.some((item) => item.name === calling) && (
                                <option value={calling}>{calling} (no disponible)</option>
                              )}
                              {activeCallings.map((item) => (
                                <option value={item.name} key={item.id}>
                                  {item.name} — {callingLevelLabels[item.level]}
                                </option>
                              ))}
                            </Form.Select>
                          </Form.Group>
                        </Col>
                        <Col xs={12} md={5}>
                          <Form.Group className="mb-3">
                            <Form.Label>Unidad</Form.Label>
                            <Form.Select
                              value={unitId}
                              onChange={(event) =>
                                setUnitEdits((current) => ({
                                  ...current,
                                  [member.id]: event.target.value,
                                }))
                              }
                            >
                              <option value="">Sin unidad</option>
                              {activeUnits.map((unit) => (
                                <option value={unit.id} key={unit.id}>
                                  {unitTypeLabels[unit.type]}: {unit.name}
                                </option>
                              ))}
                            </Form.Select>
                          </Form.Group>
                        </Col>
                        <Col xs={12} md={2}>
                          <Button
                            className="mb-3 w-100"
                            size="sm"
                            variant="outline-primary"
                            disabled={updateMember.isPending || !hasActiveUnit || !hasActiveCalling}
                            onClick={() =>
                              updateMember.mutate({
                                id: member.id,
                                changes: { calling, unitId },
                              })
                            }
                          >
                            Guardar
                          </Button>
                        </Col>
                      </Row>
                      <small className="text-secondary">
                        Unidad actual: {member.unit?.name ?? "Sin unidad"}
                      </small>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card.Body>
      </Card>
    </div>
  );
}
