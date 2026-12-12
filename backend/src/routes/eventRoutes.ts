import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/BookingController';
import { EventController } from '../controllers/EventController';
import { requireAdmin } from '../middleware/authMiddleware';

/**
 * Registers protected event routes under /api/events.
 */
export function createEventRouter(
  controller: EventController,
  bookingController: BookingController,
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
  router.post('/:id/book', bookingController.book);
  router.post('/:id/add-seats', requireAdmin, bookingController.addSeats);

  return router;
}
