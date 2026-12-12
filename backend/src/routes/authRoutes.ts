import { RequestHandler, Router } from 'express';
import { AuthController } from '../controllers/AuthController';

/**
 * Registers authentication routes under /api/auth.
 */
export function createAuthRouter(
  controller: AuthController,
  authenticate: RequestHandler
): Router {
  const router = Router();

  router.post('/register', controller.register);
  router.post('/login', controller.login);
  router.get('/me', authenticate, controller.me);

  return router;
}
