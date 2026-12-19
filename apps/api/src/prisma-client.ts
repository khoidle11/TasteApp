import { PrismaClient } from "@prisma/client";

// One client and connection pool for the API process.
export const apiPrisma = new PrismaClient();
