import path from "node:path";
import { config } from "dotenv";

// Neon writes the connection strings to .env.local; AUTH_SECRET etc. live in .env.
config({ path: path.join(__dirname, "..", ".env.local"), quiet: true });
config({ path: path.join(__dirname, "..", ".env"), quiet: true });
