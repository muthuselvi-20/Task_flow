import { Router } from 'express';

export default function createTaskRoutes({
  requireAuth,
  requireManager,
  listTasks,
  createTask,
  updateTask,
  addComment,
  deleteTask,
}) {
  const router = Router();
  router.get('/tasks', requireAuth, listTasks);
  router.post('/tasks', requireAuth, requireManager, createTask);
  router.put('/tasks/:id', requireAuth, updateTask);
  router.post('/tasks/:id/comments', requireAuth, addComment);
  router.delete('/tasks/:id', requireAuth, requireManager, deleteTask);
  return router;
}
