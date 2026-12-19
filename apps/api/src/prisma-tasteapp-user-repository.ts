import type { PrismaClient } from "@prisma/client";
import { apiPrisma } from "./prisma-client.js";

import type { TasteAppUserDto } from "@tasteapp/contracts";

import type { AuthenticatedRequestContext, TasteAppUserRepository } from "./identity.js";

export class PrismaTasteAppUserRepository implements TasteAppUserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findOrCreateByExternalIdentity(
    context: AuthenticatedRequestContext
  ): Promise<TasteAppUserDto> {
    const tasteAppUserUpdate = {
      ...(context.displayName !== null ? { displayName: context.displayName } : {}),
      ...(context.email !== null ? { primaryEmail: context.email } : {})
    };

    const identity = await this.prisma.externalAuthIdentity.upsert({
      create: {
        email: context.email,
        provider: context.provider,
        providerSubject: context.providerSubject,
        tasteAppUser: {
          create: {
            displayName: context.displayName,
            primaryEmail: context.email
          }
        }
      },
      include: {
        tasteAppUser: true
      },
      update: {
        ...(context.email !== null ? { email: context.email } : {}),
        ...(Object.keys(tasteAppUserUpdate).length > 0
          ? {
              tasteAppUser: {
                update: tasteAppUserUpdate
              }
            }
          : {})
      },
      where: {
        provider_providerSubject: {
          provider: context.provider,
          providerSubject: context.providerSubject
        }
      }
    });

    return toDto(identity.tasteAppUser);
  }
}

export const prismaTasteAppUserRepository = new PrismaTasteAppUserRepository(apiPrisma);

function toDto(user: {
  displayName: string | null;
  id: string;
  primaryEmail: string | null;
}): TasteAppUserDto {
  return {
    displayName: user.displayName,
    id: user.id,
    primaryEmail: user.primaryEmail
  };
}
