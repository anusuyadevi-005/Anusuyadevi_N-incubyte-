import { NextFunction, Response } from 'express';
import { UnauthorizedError } from '../errors/AppError';
import { BookingService } from '../services/BookingService';
import { AuthenticatedRequest } from '../types';
import { parsePositiveIntParam } from './EventController';

/**
 * HTTP controller for ticket booking, seat replenishment, and booking cancellation.
 */
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const eventId = parsePositiveIntParam(req.params.id, 'event id');
      const booking = await this.bookingService.bookTickets(
        req.user.userId,
        eventId,
        req.body?.tickets
      );
      res.status(201).json({ booking });
    } catch (error) {
      next(error);
    }
  };

  addSeats = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const eventId = parsePositiveIntParam(req.params.id, 'event id');
      const event = await this.bookingService.addSeats(eventId, req.body?.seats);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };

  listMine = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const bookings = await this.bookingService.getMyBookings(req.user.userId);
      res.status(200).json({ bookings });
    } catch (error) {
      next(error);
    }
  };

  cancel = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const bookingId = parsePositiveIntParam(req.params.id, 'booking id');
      const booking = await this.bookingService.cancelBooking(bookingId, req.user.userId);
      res.status(200).json({ booking });
    } catch (error) {
      next(error);
    }
  };
}
