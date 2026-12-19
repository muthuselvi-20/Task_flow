import { Router } from 'express';

export default function createWorkUpdateRoutes({
  requireAuth,
  requireManager,
  listWorkUpdates,
  createWorkUpdate,
}) {
  const router = Router();
  router.get('/work-updates', requireAuth, requireManager, listWorkUpdates);
  router.post('/work-updates', requireAuth, createWorkUpdate);
  return router;
}
