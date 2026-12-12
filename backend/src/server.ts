import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { createApp } from './app';
import { seedInitialData } from './seed';

dotenv.config();

const PORT = Number(process.env.PORT ?? 4000);
const prisma = new PrismaClient();

async function bootstrap(): Promise<void> {
  await prisma.$connect();
  await seedInitialData(prisma);

  const app = createApp({
    prisma,
    jwtSecret: process.env.JWT_SECRET,
  });

  const server = app.listen(PORT, () => {
    console.log(`Event Ticket Booking API running on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
