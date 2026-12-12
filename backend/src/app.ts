import cors from 'cors';
import express, { Express } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthController } from './controllers/AuthController';
import { BookingController } from './controllers/BookingController';
import { EventController } from './controllers/EventController';
import { createAuthMiddleware } from './middleware/authMiddleware';
import { errorHandler } from './middleware/errorHandler';
import { PrismaBookingRepository } from './repositories/BookingRepository';
import { PrismaEventRepository } from './repositories/EventRepository';
import { PrismaUserRepository } from './repositories/UserRepository';
import { createAuthRouter } from './routes/authRoutes';
import { createBookingRouter } from './routes/bookingRoutes';
import { createEventRouter } from './routes/eventRoutes';
import { AuthService } from './services/AuthService';
import { BookingService } from './services/BookingService';
import { EventService } from './services/EventService';

export interface AppDependencies {
  prisma: PrismaClient;
  jwtSecret?: string;
}

/**
 * Builds and configures the Express application with injected dependencies.
 */
export function createApp({ prisma, jwtSecret }: AppDependencies): Express {
  const app = express();
  const resolvedJwtSecret = jwtSecret ?? process.env.JWT_SECRET ?? 'dev-fallback-jwt-secret';

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  const userRepository = new PrismaUserRepository(prisma);
  const authService = new AuthService(userRepository, resolvedJwtSecret);
  const authenticate = createAuthMiddleware(authService);
  const authController = new AuthController(authService);

  const eventRepository = new PrismaEventRepository(prisma);
  const eventService = new EventService(eventRepository);
  const eventController = new EventController(eventService);

  const bookingRepository = new PrismaBookingRepository(prisma);
  const bookingService = new BookingService(bookingRepository);
  const bookingController = new BookingController(bookingService);

  app.use('/api/auth', createAuthRouter(authController, authenticate));
  app.use('/api/events', createEventRouter(eventController, bookingController, authenticate));
  app.use('/api/bookings', createBookingRouter(bookingController, authenticate));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  app.use(errorHandler);

  return app;
}
