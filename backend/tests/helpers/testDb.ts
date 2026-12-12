import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaClient, User } from '@prisma/client';

/**
 * Creates an isolated SQLite database file for a test suite and applies the schema migration.
 */
export function createTestDatabase(suiteName: string): {
  prisma: PrismaClient;
  dbPath: string;
  cleanup: () => Promise<void>;
} {
  const testDir = path.join(__dirname, '..', '.tmp-test-dbs');
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }

  const dbPath = path.join(testDir, `${suiteName}-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  const databaseUrl = `file:${dbPath}`;

  const prisma = new PrismaClient({
    datasources: {
      db: { url: databaseUrl },
    },
  });

  return {
    prisma,
    dbPath,
    cleanup: async () => {
      await prisma.$disconnect();
      if (fs.existsSync(dbPath)) {
        fs.unlinkSync(dbPath);
      }
    },
  };
}

/**
 * Applies the initial SQLite schema statements directly to a fresh test database.
 */
export async function initTestSchema(prisma: PrismaClient): Promise<void> {
  const migrationPath = path.join(
    __dirname,
    '..',
    '..',
    'prisma',
    'migrations',
    '20261212091557_init',
    'migration.sql'
  );
  const sql = fs.readFileSync(migrationPath, 'utf-8');
  const statements = sql
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  await prisma.$executeRawUnsafe('PRAGMA foreign_keys = ON;');
  for (const statement of statements) {
    await prisma.$executeRawUnsafe(`${statement};`);
  }
}

/**
 * Clears all rows across tables between test cases while preserving schema.
 */
export async function resetTestDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}

/**
 * Seeds a user with the specified role and returns both the DB record and a signed JWT.
 */
export async function createAuthenticatedUser(
  prisma: PrismaClient,
  options: {
    name?: string;
    email: string;
    role?: 'USER' | 'ADMIN';
    jwtSecret?: string;
  }
): Promise<{ user: User; token: string }> {
  const passwordHash = await bcrypt.hash('Password123!', 6);
  const user = await prisma.user.create({
    data: {
      name: options.name ?? 'Test User',
      email: options.email,
      passwordHash,
      role: options.role ?? 'USER',
    },
  });

  const token = jwt.sign(
    { userId: user.id, email: user.email, role: user.role },
    options.jwtSecret ?? 'test-jwt-secret',
    { expiresIn: '1h' }
  );

  return { user, token };
}
