import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";
import { PrismaCanonicalDishRepository } from "../src/prisma-canonical-dish-repository.js";
import { integrationEnabled } from "./integration-database.js";

const enabled = integrationEnabled();
const prisma = enabled ? new PrismaClient() : null;
const users: string[] = [];
const dishes: string[] = [];

describe.skipIf(!enabled)("Canonical Dish visibility", () => {
  it("exposes verified dishes publicly and private submissions only to their creator", async () => {
    if (!prisma) throw new Error("Missing test database");
    const first = await prisma.tasteAppUser.create({ data: {} });
    users.push(first.id);
    const second = await prisma.tasteAppUser.create({ data: {} });
    users.push(second.id);
    const name = `Test ramen ${randomUUID()}`;
    const repository = new PrismaCanonicalDishRepository(prisma);
    const own = await repository.create(name, first.id);
    dishes.push(own.id);
    const verified = await prisma.canonicalDish.create({
      data: { name, verificationState: "verified" }
    });
    dishes.push(verified.id);
    expect((await repository.search(name)).map((d) => d.id)).toEqual([verified.id]);
    expect((await repository.search(name, second.id)).map((d) => d.id)).toEqual([verified.id]);
    expect((await repository.search(name, first.id)).map((d) => d.id).sort()).toEqual(
      [own.id, verified.id].sort()
    );
  });
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.canonicalDish.deleteMany({ where: { id: { in: dishes } } });
  await prisma.tasteAppUser.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});
