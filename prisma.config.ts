import path from "node:path";
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Neon writes the connection strings to .env.local; AUTH_SECRET etc. live in .env.
config({ path: path.join(__dirname, ".env.local") });
config({ path: path.join(__dirname, ".env") });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // Migrations use the direct (unpooled) connection.
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "",
  },
});
