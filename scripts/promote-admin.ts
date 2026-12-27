// Loads .env.local and, on the owner's computer, the Windows-locked DATABASE_URL.
import '../server/env.ts';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { verifiedDatabaseUrl } from '../server/env.ts';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL must be configured before promoting an account.');

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error('Usage: npm run admin:promote -- <registered-email>');
}

const pool = new Pool({ connectionString: verifiedDatabaseUrl(databaseUrl) });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

try {
  const account = await prisma.user.findUnique({
    where: { email },
    select: { id: true }
  });
  if (!account) throw new Error('No account found. Register the account before promoting it.');

  await prisma.user.update({
    where: { id: account.id },
    data: { role: 'ADMIN' }
  });
  console.log('Administrator access granted.');
} finally {
  await prisma.$disconnect();
  await pool.end();
}
