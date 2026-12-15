import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Badge, Button, Card, Col, Form, Row } from "react-bootstrap";
import { api } from "../lib/api";

type AdminMember = {
  id: string;
  displayName: string | null;
  email: string;
  isActive: boolean;
  isPlatformAdmin: boolean;
  membershipStatus: string;
};

type AdminUnit = {
  id: string;
  name: string;
  type: string;
};

type PermissionRecord = {
  id: string;
  canManageContent: boolean;
  canAssignCallings: boolean;
  canViewMembers: boolean;
  leader: { displayName: string | null; email: string };
  organizationUnit: { name: string; type: string };
};

/** Allows platform admins to grant and revoke auditable organization-scoped leader capabilities. */
export function CallingPermissionsPanel({
  members,
  units,
}: {
  members: AdminMember[];
  units: AdminUnit[];
}) {
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState("");
  const [organizationUnitId, setOrganizationUnitId] = useState("");
  const [canManageContent, setCanManageContent] = useState(false);
  const [canAssignCallings, setCanAssignCallings] = useState(false);
  const [canViewMembers, setCanViewMembers] = useState(false);
  const permissionsQuery = useQuery({
    queryKey: ["admin", "calling-permissions"],
    queryFn: async () =>
      (
        await api.get<{ data: { permissions: PermissionRecord[] } }>(
          "/admin/callings/permissions",
        )
      ).data.data.permissions,
  });
  const grantMutation = useMutation({
    mutationFn: () =>
      api.post("/admin/callings/permissions", {
        userId,
        organizationUnitId,
        canManageContent,
        canAssignCallings,
        canViewMembers,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "calling-permissions"] });
    },
  });
  const revokeMutation = useMutation({
    mutationFn: (permissionId: string) =>
      api.delete(`/admin/callings/permissions/${permissionId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "calling-permissions"] });
    },
  });
  const eligibleMembers = members.filter(
    (member) =>
      member.isActive && member.membershipStatus === "APPROVED" && !member.isPlatformAdmin,
  );
  const activePermissions = permissionsQuery.data ?? [];
  const hasCapability = canManageContent || canAssignCallings || canViewMembers;

  return (
    <Card className="dashboard-card mb-4">
      <Card.Header>
        <h2 className="h5 mb-0">Permisos de líderes</h2>
        <p className="small text-muted mb-0 mt-1">
          Cada permiso se limita a una unidad organizativa y queda registrado al concederse o revocarse.
        </p>
      </Card.Header>
      <Card.Body>
        {permissionsQuery.isError && (
          <Alert variant="danger">No se pudieron cargar los permisos de líderes.</Alert>
        )}
        {grantMutation.isError && (
          <Alert variant="danger">No se pudo conceder el permiso solicitado.</Alert>
        )}
        {revokeMutation.isError && (
          <Alert variant="danger">No se pudo revocar el permiso seleccionado.</Alert>
        )}
        <Form
          onSubmit={(event) => {
            event.preventDefault();
            grantMutation.mutate();
          }}
        >
          <Row className="g-3">
            <Col xs={12} md={5}>
              <Form.Label htmlFor="calling-permission-user">Miembro aprobado</Form.Label>
              <Form.Select
                id="calling-permission-user"
                required
                value={userId}
                onChange={(event) => setUserId(event.target.value)}
              >
                <option value="">Selecciona un miembro</option>
                {eligibleMembers.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.displayName || member.email} ({member.email})
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col xs={12} md={4}>
              <Form.Label htmlFor="calling-permission-unit">Organización</Form.Label>
              <Form.Select
                id="calling-permission-unit"
                required
                value={organizationUnitId}
                onChange={(event) => setOrganizationUnitId(event.target.value)}
              >
                <option value="">Selecciona una unidad</option>
                {units.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.type}: {unit.name}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col xs={12} md={3} className="d-flex align-items-end">
              <Button
                type="submit"
                className="w-100"
                disabled={!userId || !organizationUnitId || !hasCapability || grantMutation.isPending}
              >
                Conceder permisos
              </Button>
            </Col>
          </Row>
          <div className="d-flex flex-wrap gap-3 mt-3">
            <Form.Check
              type="checkbox"
              label="Administrar contenido local"
              checked={canManageContent}
              onChange={(event) => setCanManageContent(event.target.checked)}
            />
            <Form.Check
              type="checkbox"
              label="Asignar llamamientos"
              checked={canAssignCallings}
              onChange={(event) => setCanAssignCallings(event.target.checked)}
            />
            <Form.Check
              type="checkbox"
              label="Consultar miembros autorizados"
              checked={canViewMembers}
              onChange={(event) => setCanViewMembers(event.target.checked)}
            />
          </div>
        </Form>
        <hr />
        {permissionsQuery.isPending ? (
          <p className="text-muted mb-0">Cargando permisos...</p>
        ) : activePermissions.length ? (
          <div className="calling-admin-list">
            {activePermissions.map((permission) => (
              <div className="calling-admin-row" key={permission.id}>
                <div>
                  <strong>
                    {permission.leader.displayName || permission.leader.email}
                  </strong>
                  <p className="small text-muted mb-1">
                    {permission.organizationUnit.type}: {permission.organizationUnit.name}
                  </p>
                  <div className="d-flex flex-wrap gap-1">
                    {permission.canManageContent && <Badge bg="primary">Contenido</Badge>}
                    {permission.canAssignCallings && <Badge bg="success">Asignaciones</Badge>}
                    {permission.canViewMembers && <Badge bg="secondary">Miembros</Badge>}
                  </div>
                </div>
                <Button
                  variant="outline-danger"
                  size="sm"
                  disabled={revokeMutation.isPending}
                  onClick={() => {
                    if (
                      window.confirm(
                        `¿Revocar los permisos de ${permission.leader.displayName || permission.leader.email} para ${permission.organizationUnit.name}?`,
                      )
                    ) {
                      revokeMutation.mutate(permission.id);
                    }
                  }}
                >
                  Revocar
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted mb-0">No hay permisos de líder activos.</p>
        )}
      </Card.Body>
    </Card>
  );
}
