import {
  AddressPreviewInputSchema,
  DirectoryProposalSchema,
  type AddressPreview,
  type DirectoryProposalInput,
  type DirectoryProposalResponse
} from "@tasteapp/contracts";
import {
  geocodeSearchLocation,
  type GeocodingCacheRepository,
  type GeocodingProvider
} from "./location-discovery.js";

export type DirectoryProposalRepository = {
  create(input: DirectoryProposalInput, userId: string): Promise<DirectoryProposalResponse | null>;
};
export class DirectoryValidationError extends Error {}
export class DirectoryTargetError extends Error {}

export async function submitDirectoryProposal(
  input: unknown,
  userId: string,
  repository: DirectoryProposalRepository
): Promise<DirectoryProposalResponse> {
  const parsed = DirectoryProposalSchema.safeParse(input);
  if (!parsed.success) throw new DirectoryValidationError("Directory correction is invalid.");
  const proposal = await repository.create(parsed.data, userId);
  if (!proposal) throw new DirectoryTargetError("Catalog record unavailable.");
  return proposal;
}

export async function previewDirectoryAddress(
  input: unknown,
  provider: GeocodingProvider | null,
  cache: GeocodingCacheRepository
): Promise<AddressPreview> {
  const parsed = AddressPreviewInputSchema.safeParse(input);
  if (!parsed.success) throw new DirectoryValidationError("Enter a valid address.");
  if (!provider) return { status: "unavailable" };
  try {
    const match = await geocodeSearchLocation(parsed.data.address, provider, cache);
    return match
      ? {
          status: "matched",
          address: match.displayLabel,
          coordinates: { latitude: match.latitude, longitude: match.longitude }
        }
      : { status: "not-found" };
  } catch {
    return { status: "unavailable" };
  }
}
