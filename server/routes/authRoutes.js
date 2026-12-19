import { Router } from 'express';

export default function createAuthRoutes({
  loginLimiter,
  requireAuth,
  login,
  logout,
  currentUser,
  updateProfile,
  changePassword,
}) {
  const router = Router();
  router.post('/auth/login', loginLimiter, login);
  router.post('/auth/logout', logout);
  router.get('/auth/me', requireAuth, currentUser);
  router.patch('/profile', requireAuth, updateProfile);
  router.put('/profile/password', requireAuth, changePassword);
  return router;
}
