import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import config from "@/core/config";
import { PrismaClient } from "@/prisma/generated/client";

const connectionString = config.database.url || "";
const dbSchema = (() => {
  try {
    return new URL(connectionString).searchParams.get("schema") || "smri_store";
  } catch {
    return "smri_store";
  }
})();

// Augment globalThis to prevent multiple instances during hot-reloads
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ||
  (() => {
    const adapter = new PrismaPg({ connectionString }, { schema: dbSchema });
    return new PrismaClient({ adapter });
  })();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
