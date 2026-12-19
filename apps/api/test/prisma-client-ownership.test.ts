import { expect, it, vi } from "vitest";

const clients = vi.hoisted(() => ({ count: 0 }));

vi.mock("@prisma/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@prisma/client")>();
  return {
    ...original,
    PrismaClient: class {
      readonly instanceNumber = ++clients.count;
    }
  };
});

it("uses one Prisma client across API repository adapters", async () => {
  await import("../src/http.js");
  expect(clients.count).toBe(1);
});
