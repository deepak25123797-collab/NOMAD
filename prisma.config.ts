// Loads .env.local and, on the owner's computer, the Windows-locked DATABASE_URL (server/env.ts).
import './server/env.ts';
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
