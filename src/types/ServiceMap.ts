import { PrismaClient } from "@/prisma/generated/client";

export interface ServiceMap {
  prisma: PrismaClient;
}
