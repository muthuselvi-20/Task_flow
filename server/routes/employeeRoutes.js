import { Router } from 'express';

export default function createEmployeeRoutes({
  requireAuth,
  requireManager,
  listEmployees,
  createEmployee,
  deleteEmployee,
}) {
  const router = Router();
  router.get('/reports/employees', requireAuth, listEmployees);
  router.post('/reports/employees', requireAuth, requireManager, createEmployee);
  router.delete('/reports/employees/:id', requireAuth, requireManager, deleteEmployee);
  return router;
}
