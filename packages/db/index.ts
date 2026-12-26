import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/client";

export * from "./generated/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function create() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  return new PrismaClient({ adapter: new PrismaPg({
      connectionString,
      // Neon suspends idle computes and drops idle connections: keep the pool small and short-lived,
      // and allow time for a suspended compute to wake up.
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 30_000,
    }) });
}

/** One shared client per process (also across hot reloads in development). */
export const prisma = globalForPrisma.prisma ?? create();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
