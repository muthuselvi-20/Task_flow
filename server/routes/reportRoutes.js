import { Router } from 'express';

export default function createReportRoutes({ requireAuth, getAnalytics }) {
  const router = Router();
  router.get('/reports/analytics', requireAuth, getAnalytics);
  return router;
}
