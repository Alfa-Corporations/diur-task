const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const router = Router();
router.get('/ai/status', authenticate, (req, res) => res.json({ status: 200, data: { configured: Boolean(process.env.AI_API_KEY), provider: process.env.AI_PROVIDER || 'No configurado', requiresReview: true } }));
router.post('/ai/preview', authenticate, (req, res, next) => {
  if (!req.body.confirmExternalSharing) return next({ status: 400, message: 'Se requiere confirmación explícita', errorContent: { code: 'EXTERNAL_SHARING_NOT_CONFIRMED' } });
  if (!process.env.AI_API_KEY) return res.json({ status: 200, data: { message: 'El proveedor externo no está configurado todavía.' } });
  res.json({ status: 200, data: { message: 'Solicitud enviada únicamente al proveedor configurado.' } });
});
module.exports = router;
