import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/BookingController';

/**
 * Registers protected booking routes under /api/bookings.
 */
export function createBookingRouter(
  controller: BookingController,
  authenticate: RequestHandler
): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/me', controller.listMine);
  router.post('/:id/cancel', controller.cancel);

  return router;
}
