import type { PrismaClient } from "@prisma/client";
import { apiPrisma } from "./prisma-client.js";
import { CanonicalDishSchema, type CanonicalDish } from "@tasteapp/contracts";
import type { CanonicalDishRepository } from "./canonical-dish.js";

export class PrismaCanonicalDishRepository implements CanonicalDishRepository {
  constructor(private readonly prisma: PrismaClient) {}
  async create(name: string, userId: string): Promise<CanonicalDish> {
    return this.prisma.canonicalDish.create({
      data: { name, submittedByTasteAppUserId: userId },
      select: { id: true, name: true, verificationState: true }
    });
  }
  async findPublic(id: string) {
    if (!CanonicalDishSchema.shape.id.safeParse(id).success) return [];
    return this.prisma.canonicalDish.findMany({
      where: { id, verificationState: "verified" },
      select: { id: true, name: true, verificationState: true }
    });
  }
  async search(query: string, userId?: string): Promise<CanonicalDish[]> {
    return this.prisma.canonicalDish.findMany({
      where: {
        name: { contains: query, mode: "insensitive" },
        OR: [
          { verificationState: "verified" },
          ...(userId
            ? [{ verificationState: "unverified" as const, submittedByTasteAppUserId: userId }]
            : [])
        ]
      },
      select: { id: true, name: true, verificationState: true },
      orderBy: { name: "asc" },
      take: 20
    });
  }
}
export const prismaCanonicalDishRepository = new PrismaCanonicalDishRepository(apiPrisma);
