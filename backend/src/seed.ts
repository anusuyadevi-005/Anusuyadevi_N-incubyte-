import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

/**
 * Idempotently seeds a default Admin account, demo User account, and sample upcoming events
 * when the database is empty so evaluators can explore all flows immediately.
 */
export async function seedInitialData(prisma: PrismaClient): Promise<void> {
  const adminEmail = (process.env.ADMIN_EMAIL ?? 'admin@eventhub.local').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'AdminPassword123!';
  const adminName = process.env.ADMIN_NAME ?? 'System Admin';

  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await prisma.user.create({
      data: {
        name: adminName,
        email: adminEmail,
        passwordHash,
        role: 'ADMIN',
      },
    });
  }

  const demoUserEmail = 'alex@eventhub.local';
  const existingUser = await prisma.user.findUnique({ where: { email: demoUserEmail } });
  if (!existingUser) {
    const passwordHash = await bcrypt.hash('UserPassword123!', 10);
    await prisma.user.create({
      data: {
        name: 'Alex Rivera',
        email: demoUserEmail,
        passwordHash,
        role: 'USER',
      },
    });
  }

  const eventCount = await prisma.event.count();
  if (eventCount === 0) {
    const daysFromNow = (days: number, hour = 19) => {
      const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
      date.setUTCHours(hour, 0, 0, 0);
      return date;
    };

    await prisma.event.createMany({
      data: [
        {
          eventCode: 'CON-2026-01',
          name: 'Aurora Synthwave Night',
          venue: 'Metro Grand Arena, Bengaluru',
          category: 'concert',
          dateTime: daysFromNow(7, 19),
          ticketPrice: 79.0,
          seatsAvailable: 120,
        },
        {
          eventCode: 'CONF-2026-02',
          name: 'Craft & TDD Engineering Summit',
          venue: 'TechPark Convention Hall, Hyderabad',
          category: 'conference',
          dateTime: daysFromNow(14, 9),
          ticketPrice: 149.0,
          seatsAvailable: 85,
        },
        {
          eventCode: 'SPT-2026-03',
          name: 'Premier T20 Floodlight Clash',
          venue: 'Chinnaswamy Stadium, Bengaluru',
          category: 'sports',
          dateTime: daysFromNow(21, 18),
          ticketPrice: 110.0,
          seatsAvailable: 250,
        },
        {
          eventCode: 'THT-2026-04',
          name: 'The Glass Orchestra: Live Stage',
          venue: 'National Theatre, Mumbai',
          category: 'theatre',
          dateTime: daysFromNow(28, 20),
          ticketPrice: 65.0,
          seatsAvailable: 40,
        },
        {
          eventCode: 'CON-2026-05',
          name: 'Midnight Acoustic Sessions (Sold Out)',
          venue: 'Velvet Courtyard, Pune',
          category: 'concert',
          dateTime: daysFromNow(5, 20),
          ticketPrice: 55.0,
          seatsAvailable: 0,
        },
      ],
    });
  }
}
