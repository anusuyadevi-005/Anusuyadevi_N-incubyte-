import { Event, PrismaClient } from '@prisma/client';

export interface CreateEventRecord {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface UpdateEventRecord {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  dateTime?: Date;
  ticketPrice?: number;
  seatsAvailable?: number;
}

export interface EventSearchCriteria {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
  includePast?: boolean;
  now: Date;
}

export interface IEventRepository {
  findById(id: number): Promise<Event | null>;
  findByCode(eventCode: string): Promise<Event | null>;
  findUpcoming(now: Date, includePast?: boolean): Promise<Event[]>;
  search(criteria: EventSearchCriteria): Promise<Event[]>;
  create(data: CreateEventRecord): Promise<Event>;
  update(id: number, data: UpdateEventRecord): Promise<Event>;
  delete(id: number): Promise<void>;
}

/**
 * Prisma-backed repository for Event persistence and querying in SQLite.
 */
export class PrismaEventRepository implements IEventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: number): Promise<Event | null> {
    return this.prisma.event.findUnique({ where: { id } });
  }

  async findByCode(eventCode: string): Promise<Event | null> {
    const normalized = eventCode.trim().toLowerCase();
    const events = await this.prisma.event.findMany();
    return events.find((event) => event.eventCode.trim().toLowerCase() === normalized) ?? null;
  }

  async findUpcoming(now: Date, includePast = false): Promise<Event[]> {
    return this.prisma.event.findMany({
      where: includePast ? undefined : { dateTime: { gt: now } },
      orderBy: { dateTime: 'asc' },
    });
  }

  async search(criteria: EventSearchCriteria): Promise<Event[]> {
    const dateFilter: { gt?: Date; gte?: Date; lte?: Date } = {};

    if (!criteria.includePast) {
      dateFilter.gt = criteria.now;
    }
    if (criteria.startDate) {
      dateFilter.gte =
        !criteria.includePast && criteria.startDate < criteria.now
          ? criteria.now
          : criteria.startDate;
    }
    if (criteria.endDate) {
      dateFilter.lte = criteria.endDate;
    }

    const priceFilter: { gte?: number; lte?: number } = {};
    if (criteria.minPrice !== undefined) {
      priceFilter.gte = criteria.minPrice;
    }
    if (criteria.maxPrice !== undefined) {
      priceFilter.lte = criteria.maxPrice;
    }

    const candidates = await this.prisma.event.findMany({
      where: {
        ...(Object.keys(dateFilter).length > 0 ? { dateTime: dateFilter } : {}),
        ...(Object.keys(priceFilter).length > 0 ? { ticketPrice: priceFilter } : {}),
      },
      orderBy: { dateTime: 'asc' },
    });

    return candidates.filter((event) => {
      if (
        criteria.name &&
        !event.name.toLowerCase().includes(criteria.name.toLowerCase())
      ) {
        return false;
      }
      if (
        criteria.venue &&
        !event.venue.toLowerCase().includes(criteria.venue.toLowerCase())
      ) {
        return false;
      }
      if (
        criteria.category &&
        event.category.toLowerCase() !== criteria.category.toLowerCase()
      ) {
        return false;
      }
      return true;
    });
  }

  async create(data: CreateEventRecord): Promise<Event> {
    return this.prisma.event.create({ data });
  }

  async update(id: number, data: UpdateEventRecord): Promise<Event> {
    return this.prisma.event.update({
      where: { id },
      data,
    });
  }

  async delete(id: number): Promise<void> {
    await this.prisma.event.delete({ where: { id } });
  }
}
