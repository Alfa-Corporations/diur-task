const { Router } = require('express');
const controller = require('../controllers/Calling.controller');
const { authenticate, requirePlatformAdmin } = require('../middlewares/auth.middleware');
const moduleController = require('../controllers/CallingModule.controller');
const adminController = require('../controllers/CallingAdmin.controller');
const router = Router();

router.get('/callings/active', controller.listActive);
router.get('/callings', moduleController.listCatalog);
router.get('/callings/:id', moduleController.getCatalogEntry);
router.get('/my/callings', authenticate, moduleController.listMine);
router.post('/my/callings', authenticate, moduleController.select);
router.delete('/my/callings/:memberCallingId', authenticate, moduleController.removePersonal);
router.post(
  '/my/callings/:memberCallingId/activities/:activityId/tasks',
  authenticate,
  moduleController.createTask,
);
router.get('/my/callings/admin-scopes', authenticate, adminController.listScopes);
router.get('/my/callings/history', authenticate, adminController.listMemberHistory);
router.get('/my/callings/next-suggestion', authenticate, adminController.nextSuggestion);
router.post(
  '/admin/callings/permissions',
  authenticate,
  requirePlatformAdmin,
  adminController.grantPermission,
);
router.get(
  '/admin/callings/permissions',
  authenticate,
  requirePlatformAdmin,
  adminController.listPermissions,
);
router.delete(
  '/admin/callings/permissions/:permissionId',
  authenticate,
  requirePlatformAdmin,
  adminController.revokePermission,
);
router.get(
  '/leader/organizations/:organizationUnitId/members',
  authenticate,
  adminController.listMembers,
);
router.post(
  '/leader/organizations/:organizationUnitId/users/:userId/callings',
  authenticate,
  adminController.assignFormal,
);
router.delete(
  '/leader/organizations/:organizationUnitId/users/:userId/callings/:memberCallingId',
  authenticate,
  adminController.revokeFormal,
);
router.post(
  '/leader/organizations/:organizationUnitId/callings/:callingId/responsibilities',
  authenticate,
  adminController.createResponsibility,
);
router.patch(
  '/leader/organizations/:organizationUnitId/callings/:callingId/responsibilities/:responsibilityId',
  authenticate,
  adminController.updateResponsibility,
);
router.post(
  '/leader/organizations/:organizationUnitId/callings/:callingId/activities',
  authenticate,
  adminController.createActivity,
);
router.patch(
  '/leader/organizations/:organizationUnitId/callings/:callingId/activities/:activityId',
  authenticate,
  adminController.updateActivity,
);
router.post(
  '/leader/organizations/:organizationUnitId/callings/:callingId/resources',
  authenticate,
  adminController.createResource,
);
router.patch(
  '/leader/organizations/:organizationUnitId/callings/:callingId/resources/:resourceId',
  authenticate,
  adminController.updateResource,
);
router.get(
  '/leader/organizations/:organizationUnitId/callings/:callingId/history',
  authenticate,
  adminController.listOrganizationHistory,
);
router.get(
  '/leader/organizations/:organizationUnitId/callings/:callingId/content',
  authenticate,
  adminController.listEditableContent,
);
router.get(
  '/admin/callings/:callingId/content',
  authenticate,
  requirePlatformAdmin,
  adminController.listEditableContent,
);
router.post(
  '/admin/callings/:callingId/resources',
  authenticate,
  requirePlatformAdmin,
  adminController.createResource,
);
router.patch(
  '/admin/callings/:callingId/resources/:resourceId',
  authenticate,
  requirePlatformAdmin,
  adminController.updateResource,
);
router.post(
  '/admin/users/:userId/callings',
  authenticate,
  requirePlatformAdmin,
  moduleController.assignFormal,
);
router.delete(
  '/admin/users/:userId/callings/:memberCallingId',
  authenticate,
  requirePlatformAdmin,
  moduleController.revokeFormal,
);
router.patch(
  '/admin/callings/:callingId/content',
  authenticate,
  requirePlatformAdmin,
  moduleController.updateContent,
);
router.post(
  '/admin/callings/:callingId/responsibilities',
  authenticate,
  requirePlatformAdmin,
  moduleController.createResponsibility,
);
router.patch(
  '/admin/callings/:callingId/responsibilities/:responsibilityId',
  authenticate,
  requirePlatformAdmin,
  moduleController.updateResponsibility,
);
router.post(
  '/admin/callings/:callingId/activities',
  authenticate,
  requirePlatformAdmin,
  moduleController.createActivity,
);
router.patch(
  '/admin/callings/:callingId/activities/:activityId',
  authenticate,
  requirePlatformAdmin,
  moduleController.updateActivity,
);
router.get(
  '/admin/callings/:callingId/history',
  authenticate,
  requirePlatformAdmin,
  moduleController.listHistory,
);
router.get('/admin/callings', authenticate, requirePlatformAdmin, controller.getAll);
router.post('/admin/callings', authenticate, requirePlatformAdmin, controller.create);
router.patch('/admin/callings/:id', authenticate, requirePlatformAdmin, controller.update);
router.delete('/admin/callings/:id', authenticate, requirePlatformAdmin, controller.deactivate);

module.exports = router;
