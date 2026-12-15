const moduleServices = require("../services/CallingModuleServices");
const permissionServices = require("../services/CallingPermissionServices");

/** Sends service results and forwards typed API errors to the existing middleware. */
function handle(action, successStatus = 200) {
  return async (req, res, next) => {
    try {
      const data = await action(req);
      if (successStatus === 204) return res.status(204).send();
      res.status(successStatus).json({ status: successStatus, data });
    } catch (error) {
      next({
        status: error.status || (error.name === "SequelizeValidationError" ? 400 : 500),
        message: error.message || "No se pudo completar la operación administrativa",
        errorContent: error,
      });
    }
  };
}

module.exports = {
  listScopes: handle(async (req) => ({
    scopes: await permissionServices.listManagerScopes(req.userId),
  })),
  listPermissions: handle(async () => ({
    permissions: await permissionServices.listActivePermissions(),
  })),
  grantPermission: handle(
    async (req) => ({
      permission: await permissionServices.grantPermission(
        req.userId,
        req.body.userId,
        req.body.organizationUnitId,
        req.body,
      ),
    }),
    201,
  ),
  revokePermission: handle(async (req) => ({
    permission: await permissionServices.revokePermission(req.params.permissionId),
  })),
  listMembers: handle(async (req) => ({
    members: await permissionServices.listOrganizationMembers(
      req.userId,
      req.params.organizationUnitId,
    ),
  })),
  assignFormal: handle(
    async (req) => ({
      memberCalling: await permissionServices.assignFormalCalling(
        req.userId,
        req.params.organizationUnitId,
        req.params.userId,
        req.body.callingId,
        req.body,
      ),
    }),
    201,
  ),
  revokeFormal: handle(
    async (req) =>
      permissionServices.revokeFormalCalling(
        req.userId,
        req.params.organizationUnitId,
        req.params.userId,
        req.params.memberCallingId,
      ),
    204,
  ),
  createResponsibility: handle(
    async (req) => ({
      responsibility: await moduleServices.createResponsibility(
        req.userId,
        req.params.callingId,
        req.body,
        req.params.organizationUnitId,
      ),
    }),
    201,
  ),
  updateResponsibility: handle(async (req) => ({
    responsibility: await moduleServices.updateResponsibility(
      req.userId,
      req.params.callingId,
      req.params.responsibilityId,
      req.body,
      req.params.organizationUnitId,
    ),
  })),
  createActivity: handle(
    async (req) => ({
      activity: await moduleServices.createActivity(
        req.userId,
        req.params.callingId,
        req.body,
        req.params.organizationUnitId,
      ),
    }),
    201,
  ),
  updateActivity: handle(async (req) => ({
    activity: await moduleServices.updateActivity(
      req.userId,
      req.params.callingId,
      req.params.activityId,
      req.body,
      req.params.organizationUnitId,
    ),
  })),
  createResource: handle(
    async (req) => ({
      resource: await moduleServices.createResource(
        req.userId,
        req.params.callingId,
        req.body,
        req.params.organizationUnitId || null,
      ),
    }),
    201,
  ),
  updateResource: handle(async (req) => ({
    resource: await moduleServices.updateResource(
      req.userId,
      req.params.callingId,
      req.params.resourceId,
      req.body,
      req.params.organizationUnitId || null,
    ),
  })),
  listOrganizationHistory: handle(async (req) => {
    await permissionServices.requireOrganizationCapability(
      req.userId,
      req.params.organizationUnitId,
      "canManageContent",
    );
    return {
      history: await moduleServices.listContentHistory(
        req.params.callingId,
        req.params.organizationUnitId,
      ),
    };
  }),
  listEditableContent: handle(async (req) => {
    const organizationUnitId = req.params.organizationUnitId || null;
    if (organizationUnitId) {
      await permissionServices.requireOrganizationCapability(
        req.userId,
        organizationUnitId,
        "canManageContent",
      );
    }
    return {
      content: await moduleServices.listEditableContent(
        req.params.callingId,
        organizationUnitId,
      ),
    };
  }),
  listMemberHistory: handle(async (req) => ({
    history: await moduleServices.listMemberActivityHistory(
      req.userId,
      req.query.callingId,
    ),
  })),
  nextSuggestion: handle(async (req) => ({
    suggestion: await moduleServices.getNextSuggestion(req.userId),
  })),
};
