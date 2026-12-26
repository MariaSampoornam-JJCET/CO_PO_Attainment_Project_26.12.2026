import path from "node:path";
import type { NextConfig } from "next";
import { loadEnvConfig } from "@next/env";

// The database settings live in the repository root (.env.local from Neon, .env for AUTH_SECRET).
loadEnvConfig(path.resolve(__dirname, "../.."));

const config: NextConfig = {
  transpilePackages: ["@copo/db", "@copo/engine", "@copo/excel"],
  serverExternalPackages: ["pg", "@prisma/adapter-pg", "bcryptjs", "exceljs"],
  turbopack: { root: path.resolve(__dirname, "../..") },
};

export default config;
