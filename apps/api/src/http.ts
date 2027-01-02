import { RankingInputSchema, RankingResponseSchema } from "@tasteapp/contracts";
import { discover, type DiscoveryRepository } from "./discovery.js";
import { prismaDiscoveryRepository } from "./prisma-discovery-repository.js";
import { censusAreas } from "./census-areas.js";
import { resolveDeviceArea } from "./area-resolution.js";
import { prismaCanonicalDishRepository } from "./prisma-canonical-dish-repository.js";
import type { IncomingMessage, ServerResponse } from "node:http";
import { createHash } from "node:crypto";

import {
  CatalogSubmissionConfirmationSchema,
  MenuItemSchema,
  DishReviewSchema,
  DishReviewTargetDetailsSchema,
  DirectoryProposalResponseSchema,
  AddressPreviewSchema,
  MenuItemTargetSchema,
  CurrentTasteAppUserResponseSchema,
  PublicCatalogRestaurantListResponseSchema,
  SearchLocationInputSchema,
  DeviceAreaInputSchema,
  DeviceAreaResponseSchema,
  type SearchLocationInput
} from "@tasteapp/contracts";

import {
  CatalogSubmissionValidationError,
  submitRestaurantWithFirstLocation,
  type CatalogSubmissionRepository
} from "./catalog-submission.js";
import {
  createCanonicalDish,
  searchCanonicalDishes,
  CanonicalDishValidationError,
  type CanonicalDishRepository
} from "./canonical-dish.js";
import {
  createMenuItem,
  submitMenuItemLocation,
  suggestMenuItems,
  findMenuItemTargets,
  MenuItemValidationError,
  MenuItemNotFoundError,
  type MenuItemRepository
} from "./menu-item.js";
import { prismaMenuItemRepository } from "./prisma-menu-item-repository.js";
import {
  previewDirectoryAddress,
  submitDirectoryProposal,
  DirectoryValidationError,
  DirectoryTargetError,
  type DirectoryProposalRepository
} from "./directory-contribution.js";
import { prismaDirectoryProposalRepository } from "./prisma-directory-contribution-repository.js";
import {
  createDishReview,
  getDishReviewTarget,
  listPublicDishReviews,
  updateDishReview,
  deleteDishReview,
  DishReviewConflictError,
  DishReviewValidationError,
  DishReviewNotFoundError,
  type DishReviewRepository
} from "./dish-review.js";
import { prismaDishReviewRepository } from "./prisma-dish-review-repository.js";
import { getClerkAuthContextFromAuthorization } from "./clerk-auth.js";
import { events, withinRequest, completed, type EventLogger } from "./events.js";
import { getHealthResponse, getReadinessResponse } from "./health.js";
import {
  resolveCurrentTasteAppUser,
  type AuthenticatedRequestContext,
  type TasteAppUserRepository
} from "./identity.js";
import {
  listPublicRestaurantsForDiscovery,
  type GeocodingCacheRepository,
  type GeocodingProvider
} from "./location-discovery.js";
import {
  MissingPlaceInputSchema,
  type MissingPlaceRepository
} from "./missing-place-suggestion.js";
import { prismaMissingPlaceRepository } from "./prisma-missing-place-repository.js";
import { createGoogleGeocodingProviderFromEnvironment } from "./google-geocoding-provider.js";
import { prismaTasteAppUserRepository } from "./prisma-tasteapp-user-repository.js";
import { prismaCatalogSubmissionRepository } from "./prisma-catalog-submission-repository.js";
import { prismaGeocodingCacheRepository } from "./prisma-location-discovery-repository.js";

type JsonResponse = {
  body: unknown;
  statusCode: number;
  headers?: Record<string, string>;
};

type RouteRequestOptions = {
  discoveryRepository?: DiscoveryRepository;
  areaProvider?: ReturnType<typeof censusAreas>;
  accountRepository?: TasteAppUserRepository;
  canonicalDishRepository?: CanonicalDishRepository;
  menuItemRepository?: MenuItemRepository;
  dishReviewRepository?: DishReviewRepository;
  directoryProposalRepository?: DirectoryProposalRepository;
  authContext?: AuthenticatedRequestContext;
  body?: unknown;
  catalogSubmissionRepository?: CatalogSubmissionRepository;
  geocodingCacheRepository?: GeocodingCacheRepository;
  geocodingProvider?: GeocodingProvider;
  logger?: EventLogger;
  rateLimiter?: RateLimiter;
  missingPlaceRepository?: MissingPlaceRepository;
  missingPlaceEnabled?: boolean;
  clientAddress?: string;
};

class RequestBodyTooLargeError extends Error {
  constructor() {
    super("Request body too large");
    this.name = "RequestBodyTooLargeError";
  }
}

class InvalidJsonRequestBodyError extends Error {
  constructor() {
    super("Invalid JSON request body");
    this.name = "InvalidJsonRequestBodyError";
  }
}

class SearchLocationValidationError extends Error {
  constructor() {
    super("Search Location is invalid.");
    this.name = "SearchLocationValidationError";
  }
}

type RateLimiter = {
  consume(key: string, limit: number, windowMs: number): boolean;
};

const maxJsonBodyBytes = 64 * 1024;
const publicCatalogRestaurantsPath = "/v1/catalog/restaurants";
const catalogSubmissionPath = "/v1/catalog/submissions";
const catalogSubmissionRateLimit = 10;
const catalogSubmissionRateLimitWindowMs = 60 * 1000;
const publicCatalogGeocodingRateLimit = 30;
const publicCatalogGeocodingRateLimitWindowMs = 60 * 1000;
const googleGeocodingProvider = createGoogleGeocodingProviderFromEnvironment();

export async function routeRequest(
  method: string | undefined,
  url: string | undefined,
  options: RouteRequestOptions = {}
): Promise<JsonResponse> {
  const logger = options.logger ?? events;
  const rateLimiter = options.rateLimiter ?? inMemoryRateLimiter;
  const parsedUrl = parseRequestUrl(url);

  if (method === "GET" && parsedUrl.pathname === "/v1/discovery/dishes") {
    const id = parsedUrl.searchParams.get("id");
    if (id)
      return {
        statusCode: 200,
        body: { dishes: await prismaCanonicalDishRepository.findPublic(id) }
      };
    const query = parsedUrl.searchParams.get("q");
    if (!query?.trim() || query.length > 120)
      return { statusCode: 400, body: { error: "Invalid search" } };
    const repository = options.canonicalDishRepository ?? prismaCanonicalDishRepository;
    const dishes = await searchCanonicalDishes(query, undefined, repository);
    return {
      statusCode: 200,
      body: { dishes: dishes.filter((dish) => dish.verificationState === "verified") }
    };
  }

  if (method === "POST" && parsedUrl.pathname === "/v1/discovery/rankings") {
    const headers = { "cache-control": "no-store" };
    const input = RankingInputSchema.safeParse(options.body);
    if (parsedUrl.search || !input.success)
      return { statusCode: 400, body: { status: "invalid" }, headers };
    if (!rateLimiter.consume("discovery:" + (options.clientAddress ?? "guest"), 60, 60000))
      return { statusCode: 429, body: { status: "unavailable" }, headers };
    const result = await discover(
      input.data,
      options.areaProvider ?? censusAreas(),
      options.discoveryRepository ?? prismaDiscoveryRepository
    );
    return {
      statusCode: result.status === "unavailable" ? 503 : 200,
      body: RankingResponseSchema.parse(result),
      headers
    };
  }

  if (method === "POST" && parsedUrl.pathname === "/v1/discovery/device-area") {
    const headers = { "cache-control": "no-store" };
    if (parsedUrl.search)
      return { statusCode: 400, body: { error: "Invalid device location input" }, headers };
    const input = DeviceAreaInputSchema.safeParse(options.body);
    if (!input.success)
      return { statusCode: 400, body: { error: "Invalid device location input" }, headers };
    return {
      statusCode: 200,
      body: DeviceAreaResponseSchema.parse(resolveDeviceArea(input.data)),
      headers
    };
  }

  if (
    method === "POST" &&
    ["/v1/catalog/directory-proposals", "/v1/catalog/address-preview"].includes(parsedUrl.pathname)
  ) {
    if (!options.authContext)
      return { body: { error: "Authentication required" }, statusCode: 401 };
    if (
      !rateLimiter.consume(
        catalogSubmissionRateLimitKey(options.authContext),
        catalogSubmissionRateLimit,
        catalogSubmissionRateLimitWindowMs
      )
    )
      return { body: { error: "Too many requests" }, statusCode: 429 };
    try {
      if (parsedUrl.pathname === "/v1/catalog/address-preview") {
        const result = await previewDirectoryAddress(
          options.body,
          options.geocodingProvider ?? googleGeocodingProvider,
          options.geocodingCacheRepository ?? prismaGeocodingCacheRepository
        );
        return { body: AddressPreviewSchema.parse(result), statusCode: 200 };
      }
      const user = await resolveCurrentTasteAppUser(
        options.authContext,
        options.accountRepository ?? prismaTasteAppUserRepository
      );
      const result = await submitDirectoryProposal(
        options.body,
        user.id,
        options.directoryProposalRepository ?? prismaDirectoryProposalRepository
      );
      return { body: DirectoryProposalResponseSchema.parse(result), statusCode: 201 };
    } catch (error) {
      if (error instanceof DirectoryValidationError)
        return { body: { error: error.message }, statusCode: 400 };
      if (error instanceof DirectoryTargetError)
        return { body: { error: error.message }, statusCode: 404 };
      logger.error("submission.failed");
      return { body: { error: "Internal server error" }, statusCode: 500 };
    }
  }

  const reviewId = /^\/v1\/dish-reviews\/([^/]+)$/.exec(parsedUrl.pathname)?.[1];
  const reviewList = parsedUrl.pathname === "/v1/dish-reviews" && method === "GET";
  const reviewCreate = parsedUrl.pathname === "/v1/dish-reviews" && method === "POST";
  const ownReviews = parsedUrl.pathname === "/v1/dish-reviews/mine" && method === "GET";
  const reviewTarget = parsedUrl.pathname === "/v1/dish-reviews/target" && method === "GET";
  const reviewMutation = reviewId && (method === "PATCH" || method === "DELETE");
  if (reviewList || reviewCreate || ownReviews || reviewTarget || reviewMutation) {
    try {
      const repository = options.dishReviewRepository ?? prismaDishReviewRepository;
      if (reviewList) {
        const reviews = await listPublicDishReviews(
          {
            restaurantDishId: parsedUrl.searchParams.get("restaurantDishId"),
            locationId: parsedUrl.searchParams.get("locationId")
          },
          repository
        );
        return {
          body: { reviews: reviews.map((review) => DishReviewSchema.parse(review)) },
          statusCode: 200
        };
      }
      if (!options.authContext)
        return { body: { error: "Authentication required" }, statusCode: 401 };
      if (
        (reviewCreate || reviewMutation) &&
        !rateLimiter.consume(
          `dish-reviews:${options.authContext.provider}:${options.authContext.providerSubject}`,
          10,
          60_000
        )
      )
        return { body: { error: "Too many requests" }, statusCode: 429 };
      const user = await resolveCurrentTasteAppUser(
        options.authContext,
        options.accountRepository ?? prismaTasteAppUserRepository
      );
      if (reviewTarget) {
        const target = await getDishReviewTarget(
          {
            restaurantDishId: parsedUrl.searchParams.get("restaurantDishId"),
            locationId: parsedUrl.searchParams.get("locationId")
          },
          user.id,
          repository
        );
        return { body: { target: DishReviewTargetDetailsSchema.parse(target) }, statusCode: 200 };
      }
      if (ownReviews)
        return {
          body: {
            reviews: (await repository.listOwn(user.id)).map((review) =>
              DishReviewSchema.parse(review)
            )
          },
          statusCode: 200
        };
      if (reviewMutation && reviewId && method === "DELETE") {
        await deleteDishReview(reviewId, user.id, repository);
        return { body: { deleted: true }, statusCode: 200 };
      }
      const review =
        reviewMutation && reviewId
          ? await updateDishReview(reviewId, options.body, user.id, repository)
          : await createDishReview(options.body, user.id, repository);
      return {
        body: { review: DishReviewSchema.parse(review) },
        statusCode: reviewCreate ? 201 : 200
      };
    } catch (error) {
      if (error instanceof DishReviewConflictError)
        return { body: { error: error.message }, statusCode: 409 };
      if (error instanceof DishReviewValidationError)
        return { body: { error: error.message }, statusCode: 400 };
      if (error instanceof DishReviewNotFoundError)
        return { body: { error: error.message }, statusCode: 404 };
      logger.error("submission.failed");
      return { body: { error: "Internal server error" }, statusCode: 500 };
    }
  }

  const menuItemLocationMatch = /^\/v1\/catalog\/menu-items\/([^/]+)\/locations$/.exec(
    parsedUrl.pathname
  );
  const menuItemTargets =
    method === "GET" && parsedUrl.pathname === "/v1/catalog/menu-items/targets";
  const menuItemSuggestions =
    method === "GET" && parsedUrl.pathname === "/v1/catalog/menu-items/suggestions";
  if (
    menuItemTargets ||
    menuItemSuggestions ||
    (method === "POST" &&
      (parsedUrl.pathname === "/v1/catalog/menu-items" || menuItemLocationMatch))
  ) {
    if (!options.authContext)
      return { body: { error: "Authentication required" }, statusCode: 401 };
    if (
      !rateLimiter.consume(
        method === "GET"
          ? `catalog-lookup:${options.authContext.providerSubject}`
          : catalogSubmissionRateLimitKey(options.authContext),
        method === "GET" ? 120 : catalogSubmissionRateLimit,
        catalogSubmissionRateLimitWindowMs
      )
    )
      return { body: { error: "Too many requests" }, statusCode: 429 };
    try {
      const user = await resolveCurrentTasteAppUser(
        options.authContext,
        options.accountRepository ?? prismaTasteAppUserRepository
      );
      const repository = options.menuItemRepository ?? prismaMenuItemRepository;
      if (menuItemTargets) {
        const targets = await findMenuItemTargets(
          parsedUrl.searchParams.get("q") ?? "",
          user.id,
          repository,
          {
            handle: parsedUrl.searchParams.get("handle") ?? undefined,
            origin:
              parsedUrl.searchParams.has("latitude") || parsedUrl.searchParams.has("longitude")
                ? {
                    latitude: Number(
                      parsedUrl.searchParams.get("latitude")?.trim()
                        ? parsedUrl.searchParams.get("latitude")
                        : NaN
                    ),
                    longitude: Number(
                      parsedUrl.searchParams.get("longitude")?.trim()
                        ? parsedUrl.searchParams.get("longitude")
                        : NaN
                    )
                  }
                : undefined
          }
        );
        return {
          body: { restaurants: targets.map((target) => MenuItemTargetSchema.parse(target)) },
          statusCode: 200
        };
      }
      if (menuItemSuggestions) {
        const suggestions = await suggestMenuItems(
          {
            restaurantId: parsedUrl.searchParams.get("restaurantId"),
            query: parsedUrl.searchParams.get("q")
          },
          user.id,
          repository
        );
        return {
          body: { suggestions: suggestions.map((item) => MenuItemSchema.parse(item)) },
          statusCode: 200
        };
      }
      const item = menuItemLocationMatch?.[1]
        ? await submitMenuItemLocation(menuItemLocationMatch[1], options.body, user.id, repository)
        : await createMenuItem(options.body, user.id, repository);
      return {
        body: { menuItem: MenuItemSchema.parse(item) },
        statusCode: menuItemLocationMatch ? 200 : 201
      };
    } catch (error) {
      if (error instanceof MenuItemValidationError)
        return { body: { error: error.message }, statusCode: 400 };
      if (error instanceof MenuItemNotFoundError)
        return { body: { error: error.message }, statusCode: 404 };
      logger.error("submission.failed");
      return { body: { error: "Internal server error" }, statusCode: 500 };
    }
  }

  if (method === "GET" && parsedUrl.pathname === "/v1/catalog/canonical-dishes/suggestions") {
    if (!options.authContext)
      return { body: { error: "Authentication required" }, statusCode: 401 };
    try {
      const user = await resolveCurrentTasteAppUser(
        options.authContext,
        options.accountRepository ?? prismaTasteAppUserRepository
      );
      const suggestions = await searchCanonicalDishes(
        parsedUrl.searchParams.get("q"),
        user.id,
        options.canonicalDishRepository ?? prismaCanonicalDishRepository
      );
      return { body: { suggestions }, statusCode: 200 };
    } catch (error) {
      if (error instanceof CanonicalDishValidationError)
        return { body: { error: error.message }, statusCode: 400 };
      logger.error("submission.failed");
      return { body: { error: "Internal server error" }, statusCode: 500 };
    }
  }

  if (
    (method === "GET" || method === "POST") &&
    parsedUrl.pathname === "/v1/catalog/canonical-dishes"
  ) {
    if (method === "POST" && !options.authContext) {
      return { body: { error: "Authentication required" }, statusCode: 401 };
    }
    try {
      const repository = options.canonicalDishRepository ?? prismaCanonicalDishRepository;
      if (method === "POST" && options.authContext) {
        if (
          !rateLimiter.consume(
            catalogSubmissionRateLimitKey(options.authContext),
            catalogSubmissionRateLimit,
            catalogSubmissionRateLimitWindowMs
          )
        ) {
          return { body: { error: "Too many requests" }, statusCode: 429 };
        }
        const user = await resolveCurrentTasteAppUser(
          options.authContext,
          options.accountRepository ?? prismaTasteAppUserRepository
        );
        return {
          body: { dish: await createCanonicalDish(options.body, user.id, repository) },
          statusCode: 201
        };
      }
      return {
        body: {
          dishes: await searchCanonicalDishes(
            parsedUrl.searchParams.get("q"),
            undefined,
            repository
          )
        },
        statusCode: 200
      };
    } catch (error) {
      if (error instanceof CanonicalDishValidationError)
        return { body: { error: error.message }, statusCode: 400 };
      logger.error("submission.failed");
      return { body: { error: "Internal server error" }, statusCode: 500 };
    }
  }

  if (method === "GET" && parsedUrl.pathname === "/health") {
    return {
      body: getHealthResponse(),
      statusCode: 200
    };
  }

  if (method === "GET" && parsedUrl.pathname === "/health/ready") {
    return {
      body: getReadinessResponse(),
      statusCode: 200
    };
  }

  if (method === "GET" && parsedUrl.pathname === "/account/me") {
    if (options.authContext) {
      try {
        const user = await resolveCurrentTasteAppUser(
          options.authContext,
          options.accountRepository ?? prismaTasteAppUserRepository
        );

        return {
          body: CurrentTasteAppUserResponseSchema.parse({
            user
          }),
          statusCode: 200
        };
      } catch {
        logger.error("account.failed");

        return {
          body: {
            error: "Internal server error"
          },
          statusCode: 500
        };
      }
    }

    return {
      body: {
        error: "Authentication required"
      },
      statusCode: 401
    };
  }

  if (method === "GET" && parsedUrl.pathname === publicCatalogRestaurantsPath) {
    let searchLocationInput: SearchLocationInput | null;

    try {
      searchLocationInput = searchLocationInputFromQuery(parsedUrl.searchParams);
    } catch (error) {
      if (error instanceof SearchLocationValidationError) {
        return {
          body: {
            error: error.message
          },
          statusCode: 400
        };
      }

      throw error;
    }

    if (
      searchLocationInput?.source === "typed" &&
      !rateLimiter.consume(
        publicCatalogGeocodingRateLimitKey(),
        publicCatalogGeocodingRateLimit,
        publicCatalogGeocodingRateLimitWindowMs
      )
    ) {
      return {
        body: {
          error: "Too many requests"
        },
        statusCode: 429
      };
    }

    const responseRestaurants = await listPublicRestaurantsForDiscovery({
      geocodingCacheRepository: options.geocodingCacheRepository ?? prismaGeocodingCacheRepository,
      geocodingProvider: options.geocodingProvider ?? googleGeocodingProvider,
      logger,
      repository: options.catalogSubmissionRepository ?? prismaCatalogSubmissionRepository,
      searchLocationInput
    });

    return {
      body: PublicCatalogRestaurantListResponseSchema.parse({
        restaurants: responseRestaurants
      }),
      statusCode: 200
    };
  }

  if (method === "POST" && parsedUrl.pathname === "/v1/missing-place-suggestions") {
    if (!(options.missingPlaceEnabled ?? process.env.TASTEAPP_MISSING_PLACE_ENABLED === "true")) {
      return { body: { error: "Not found" }, statusCode: 404 };
    }
    if (!options.clientAddress)
      return { body: { error: "Client address unavailable" }, statusCode: 503 };
    const key = createHash("sha256").update(options.clientAddress).digest("hex");
    if (!rateLimiter.consume(`missing-place:${key}`, 5, 60 * 60 * 1000)) {
      return { body: { error: "Too many requests" }, statusCode: 429 };
    }
    const parsed = MissingPlaceInputSchema.safeParse(options.body);
    if (!parsed.success) return { body: { error: "Invalid place suggestion" }, statusCode: 400 };
    try {
      await (options.missingPlaceRepository ?? prismaMissingPlaceRepository).create(parsed.data);
      return { body: { message: "Suggestion received for review" }, statusCode: 201 };
    } catch {
      logger.error("submission.failed");
      return { body: { error: "Internal server error" }, statusCode: 500 };
    }
  }

  if (method === "POST" && parsedUrl.pathname === catalogSubmissionPath) {
    if (!options.authContext) {
      return {
        body: {
          error: "Authentication required"
        },
        statusCode: 401
      };
    }

    if (
      !rateLimiter.consume(
        catalogSubmissionRateLimitKey(options.authContext),
        catalogSubmissionRateLimit,
        catalogSubmissionRateLimitWindowMs
      )
    ) {
      return {
        body: {
          error: "Too many requests"
        },
        statusCode: 429
      };
    }

    try {
      const currentUser = await resolveCurrentTasteAppUser(
        options.authContext,
        options.accountRepository ?? prismaTasteAppUserRepository
      );
      const confirmation = await submitRestaurantWithFirstLocation(
        options.body,
        { id: currentUser.id },
        options.catalogSubmissionRepository ?? prismaCatalogSubmissionRepository
      );

      return {
        body: CatalogSubmissionConfirmationSchema.parse(confirmation),
        statusCode: 201
      };
    } catch (error) {
      if (error instanceof CatalogSubmissionValidationError) {
        return {
          body: {
            error: error.message
          },
          statusCode: 400
        };
      }

      logger.error("submission.failed");

      return {
        body: {
          error: "Internal server error"
        },
        statusCode: 500
      };
    }
  }

  return {
    body: {
      error: "Not found"
    },
    statusCode: 404
  };
}

export function handleRequest(request: IncomingMessage, response: ServerResponse): void {
  withinRequest(() => {
    void handleRequestAsync(request, response).catch((error: unknown) => {
      const headers = request.url?.startsWith("/v1/discovery/")
        ? { "cache-control": "no-store" }
        : undefined;
      if (error instanceof RequestBodyTooLargeError) {
        writeJsonResponse(response, {
          body: {
            error: error.message
          },
          headers,
          statusCode: 413
        });
        return;
      }

      if (error instanceof InvalidJsonRequestBodyError) {
        writeJsonResponse(response, {
          body: {
            error: error.message
          },
          headers,
          statusCode: 400
        });
        return;
      }

      events.error("http.failed");
      writeJsonResponse(response, {
        body: {
          error: "Internal server error"
        },
        headers,
        statusCode: 500
      });
    });
  });
}

async function handleRequestAsync(
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  const authContext = requiresAuthContext(request.method, request.url)
    ? await getClerkAuthContextFromAuthorization(
        request.headers.authorization,
        process.env.CLERK_SECRET_KEY
      )
    : null;

  const result = await routeRequest(request.method, request.url, {
    authContext: authContext ?? undefined,
    clientAddress: socketAddress(request.socket),
    body:
      request.method === "POST" || request.method === "PATCH"
        ? await readJsonBody(request)
        : undefined
  });

  writeJsonResponse(response, result);
}

function requiresAuthContext(method: string | undefined, url: string | undefined): boolean {
  const parsedUrl = parseRequestUrl(url);

  return (
    (method === "POST" &&
      ["/v1/catalog/directory-proposals", "/v1/catalog/address-preview"].includes(
        parsedUrl.pathname
      )) ||
    (method === "POST" && parsedUrl.pathname === "/v1/dish-reviews") ||
    (method === "GET" &&
      ["/v1/dish-reviews/mine", "/v1/dish-reviews/target"].includes(parsedUrl.pathname)) ||
    ((method === "PATCH" || method === "DELETE") &&
      /^\/v1\/dish-reviews\/[^/]+$/.test(parsedUrl.pathname)) ||
    (method === "GET" &&
      (parsedUrl.pathname === "/v1/catalog/menu-items/suggestions" ||
        parsedUrl.pathname === "/v1/catalog/menu-items/targets")) ||
    (method === "POST" &&
      (parsedUrl.pathname === "/v1/catalog/menu-items" ||
        /^\/v1\/catalog\/menu-items\/[^/]+\/locations$/.test(parsedUrl.pathname))) ||
    (parsedUrl.pathname === "/v1/catalog/canonical-dishes/suggestions" && method === "GET") ||
    (parsedUrl.pathname === "/v1/catalog/canonical-dishes" && method === "POST") ||
    (method === "GET" && parsedUrl.pathname === "/account/me") ||
    (method === "POST" && parsedUrl.pathname === catalogSubmissionPath)
  );
}

function writeJsonResponse(response: ServerResponse, result: JsonResponse): void {
  const requestId = completed(result.statusCode);
  response.writeHead(result.statusCode, {
    ...(requestId ? { "x-request-id": requestId } : {}),
    "content-type": "application/json; charset=utf-8",
    ...result.headers
  });
  response.end(JSON.stringify(result.body));
}

async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Uint8Array[] = [];
  let byteLength = 0;

  for await (const chunk of request as AsyncIterable<Buffer | string>) {
    const buffer = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
    byteLength += buffer.byteLength;

    if (byteLength > maxJsonBodyBytes) {
      throw new RequestBodyTooLargeError();
    }

    chunks.push(buffer);
  }

  if (chunks.length === 0) {
    return undefined;
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new InvalidJsonRequestBodyError();
  }
}

function catalogSubmissionRateLimitKey(authContext: AuthenticatedRequestContext): string {
  return `catalog-submissions:${authContext.provider}:${authContext.providerSubject}`;
}

function publicCatalogGeocodingRateLimitKey(): string {
  return "public-catalog-geocoding";
}

function parseRequestUrl(url: string | undefined): URL {
  return new URL(url ?? "/", "http://tasteapp.local");
}

function searchLocationInputFromQuery(searchParams: URLSearchParams): SearchLocationInput | null {
  const searchLatitude = searchParams.get("searchLatitude");
  const searchLongitude = searchParams.get("searchLongitude");

  if (searchLatitude !== null || searchLongitude !== null) {
    if (!searchLatitude?.trim() || !searchLongitude?.trim()) {
      throw new SearchLocationValidationError();
    }

    const parsedInput = SearchLocationInputSchema.safeParse({
      latitude: Number(searchLatitude),
      longitude: Number(searchLongitude),
      source: "device"
    });

    if (!parsedInput.success) {
      throw new SearchLocationValidationError();
    }

    return parsedInput.data;
  }

  const searchQuery = searchParams.get("searchQuery");

  if (searchQuery !== null) {
    const parsedInput = SearchLocationInputSchema.safeParse({
      query: searchQuery,
      source: "typed"
    });

    if (!parsedInput.success) {
      throw new SearchLocationValidationError();
    }

    return parsedInput.data;
  }

  return null;
}

class InMemoryRateLimiter implements RateLimiter {
  private readonly requestsByKey = new Map<string, number[]>();

  consume(key: string, limit: number, windowMs: number): boolean {
    const now = Date.now();
    const windowStart = now - windowMs;
    const recentRequests = (this.requestsByKey.get(key) ?? []).filter(
      (timestamp) => timestamp > windowStart
    );

    if (recentRequests.length >= limit) {
      this.requestsByKey.set(key, recentRequests);
      return false;
    }

    recentRequests.push(now);
    this.requestsByKey.set(key, recentRequests);
    return true;
  }
}

const inMemoryRateLimiter = new InMemoryRateLimiter();

function socketAddress(
  socket: { remoteAddress: string | undefined } | undefined
): string | undefined {
  return socket?.remoteAddress;
}
