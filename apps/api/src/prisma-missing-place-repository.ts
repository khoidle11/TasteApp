import { PrismaClient } from "@prisma/client";
import type { MissingPlaceInput, MissingPlaceRepository } from "./missing-place-suggestion.js";

const prisma = new PrismaClient();
export const prismaMissingPlaceRepository: MissingPlaceRepository = {
  async create(input: MissingPlaceInput) {
    await prisma.missingPlaceSuggestion.create({ data: input });
  }
};
