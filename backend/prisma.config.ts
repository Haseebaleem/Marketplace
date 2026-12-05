import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma 7 no longer reads the datasource URL or the seed command from
// schema.prisma / package.json: both live here.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // A placeholder keeps `prisma generate` (postinstall, CI) working without a database.
    // Migrations need a direct connection; Neon on Vercel provides it as
    // DATABASE_URL_UNPOOLED (DATABASE_URL is the pooled one the app uses).
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "postgresql://localhost:5432/placeholder",
  },
});
