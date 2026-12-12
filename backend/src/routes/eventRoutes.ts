import { RequestHandler, Router } from 'express';
import { EventController } from '../controllers/EventController';
import { requireAdmin } from '../middleware/authMiddleware';

/**
 * Registers protected event routes under /api/events.
 */
export function createEventRouter(
  controller: EventController,
  authenticate: RequestHandler
): Router {
  const router = Router();

  // All event endpoints require authentication.
  router.use(authenticate);

  router.get('/', controller.list);
  router.get('/search', controller.search);
  router.post('/', requireAdmin, controller.create);
  router.put('/:id', requireAdmin, controller.update);
  router.delete('/:id', requireAdmin, controller.remove);

  return router;
}
