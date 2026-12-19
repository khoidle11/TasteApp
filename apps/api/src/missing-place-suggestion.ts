import { type MissingPlaceInput } from "@tasteapp/contracts";
export { MissingPlaceInputSchema, type MissingPlaceInput } from "@tasteapp/contracts";
export type MissingPlaceRepository = { create(input: MissingPlaceInput): Promise<void> };
