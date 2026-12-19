import { apiPrisma } from "./prisma-client.js";
import type { MissingPlaceInput, MissingPlaceRepository } from "./missing-place-suggestion.js";

export const prismaMissingPlaceRepository: MissingPlaceRepository = {
  async create(input: MissingPlaceInput) {
    await apiPrisma.missingPlaceSuggestion.create({ data: input });
  }
};
