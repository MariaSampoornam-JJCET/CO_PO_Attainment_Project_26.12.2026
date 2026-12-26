import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/client";

export * from "./generated/client";

const READS = new Set(["findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate", "groupBy"]);
// Errors that mean "the connection could not be made", so even a write has not run yet.
const NOT_CONNECTED = /Authentication timed out|ECONNREFUSED|ENOTFOUND|connection timeout|Can't reach database|DatabaseNotReachable|P1001|EAI_AGAIN|ETIMEDOUT/i;
// Errors that may happen after a query started: safe to repeat only for reads.
const DROPPED = /Connection terminated|ConnectionClosed|closed the connection|P1017|ECONNRESET|server closed the connection|socket hang up/i;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function describe(e: any): string {
  return [e?.message, e?.cause?.message, e?.meta?.driverAdapterError?.message].filter(Boolean).join(" | ");
}

function create() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  const base = new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      // Neon suspends idle computes and drops idle connections: keep the pool small and short-lived,
      // and allow time for a suspended compute to wake up.
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 30_000,
    }),
  });
  // A sleeping Neon compute often fails the first request or two. Retry those quietly (up to 5 tries, about 10 seconds).
  return base.$extends({
    query: {
      $allOperations: async ({ operation, args, query }) => {
        for (let attempt = 0; ; attempt++) {
          try {
            return await query(args);
          } catch (e) {
            const msg = describe(e);
            const retryable = NOT_CONNECTED.test(msg) || (DROPPED.test(msg) && READS.has(operation));
            if (!retryable || attempt >= 4) throw e;
            await sleep(600 * (attempt + 1));
          }
        }
      },
    },
  });
}

type Db = ReturnType<typeof create>;
const globalForPrisma = globalThis as unknown as { prisma?: Db };

/** One shared client per process (also across hot reloads in development). */
export const prisma: Db = globalForPrisma.prisma ?? create();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
