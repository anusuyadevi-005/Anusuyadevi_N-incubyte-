import { NextFunction, Request, Response } from 'express';
import { EventService } from '../services/EventService';
import { parsePositiveIntParam } from '../utils/params';

/**
 * HTTP controller for event management and discovery endpoints.
 */
export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.eventService.createEvent(req.body ?? {});
      res.status(201).json({ event });
    } catch (error) {
      next(error);
    }
  };

  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const includePast = req.query.includePast === 'true';
      const events = await this.eventService.listUpcomingEvents(includePast);
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  };

  search = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const events = await this.eventService.searchEvents(req.query);
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, 'event id');
      const event = await this.eventService.updateEvent(id, req.body ?? {});
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };

  remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, 'event id');
      await this.eventService.deleteEvent(id);
      res.status(200).json({ message: 'Event deleted successfully', id });
    } catch (error) {
      next(error);
    }
  };
}
