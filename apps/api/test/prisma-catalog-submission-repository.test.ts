import { randomUUID } from "node:crypto";

import { PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";

import { submitRestaurantWithFirstLocation } from "../src/catalog-submission.js";
import { PrismaCatalogSubmissionRepository } from "../src/prisma-catalog-submission-repository.js";

import { integrationEnabled } from "./integration-database.js";

const runDatabaseIntegrationTests = integrationEnabled();
const prisma = runDatabaseIntegrationTests ? new PrismaClient() : null;
const repository = prisma ? new PrismaCatalogSubmissionRepository(prisma) : null;
const createdSubmitterIds: string[] = [];

describe.skipIf(!runDatabaseIntegrationTests)("PrismaCatalogSubmissionRepository", () => {
  it("persists a signed-in Restaurant and first Location submission as unverified catalog data", async () => {
    if (!prisma || !repository) {
      throw new Error("Database integration test repository was not initialized.");
    }

    const submitter = await prisma.tasteAppUser.create({
      data: {
        displayName: "Khoi Le",
        primaryEmail: `khoi-${randomUUID()}@example.com`
      }
    });
    createdSubmitterIds.push(submitter.id);

    const confirmation = await submitRestaurantWithFirstLocation(
      {
        firstLocation: {
          address: "123 Pho Lane, Houston, TX",
          googleMapsUrl: "https://maps.google.com/?q=Pho+Real",
          kind: "STANDALONE",
          name: "Pho Real - Midtown",
          websiteUrl: "https://phoreal.example"
        },
        restaurantName: "Pho Real"
      },
      {
        id: submitter.id
      },
      repository
    );

    expect(confirmation).toMatchObject({
      location: {
        address: "123 Pho Lane, Houston, TX",
        name: "Pho Real - Midtown"
      },
      restaurantName: "Pho Real",
      verificationState: "unverified"
    });
    // Other integration suites may create verified restaurants concurrently.
    const publicRestaurants = await repository.listPublicRestaurants();
    expect(publicRestaurants.map((restaurant) => restaurant.id)).not.toContain(
      confirmation.submissionId
    );
  });
});

afterAll(async () => {
  if (!prisma) {
    return;
  }

  await prisma.location.deleteMany({
    where: {
      restaurant: {
        submittedByTasteAppUserId: {
          in: createdSubmitterIds
        }
      }
    }
  });
  await prisma.restaurant.deleteMany({
    where: {
      submittedByTasteAppUserId: {
        in: createdSubmitterIds
      }
    }
  });
  await prisma.tasteAppUser.deleteMany({
    where: {
      id: {
        in: createdSubmitterIds
      }
    }
  });

  await prisma.$disconnect();
});
