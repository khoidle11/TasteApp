import {
  CreateMenuItemInputSchema,
  MenuItemLocationInputSchema,
  MenuItemSchema,
  MenuItemSuggestionInputSchema,
  MenuItemTargetQuerySchema,
  type MenuItemTarget,
  type MenuItemSuggestionInput,
  type MenuItemLocationInput,
  type CreateMenuItemInput,
  type MenuItemDto
} from "@tasteapp/contracts";

export type MenuItemRepository = {
  findTargets(query: string, userId: string): Promise<MenuItemTarget[]>;
  suggest(input: MenuItemSuggestionInput, userId: string): Promise<MenuItemDto[]>;
  submitLocation(
    itemId: string,
    input: MenuItemLocationInput,
    userId: string
  ): Promise<MenuItemDto | null>;
  create(input: CreateMenuItemInput, userId: string): Promise<MenuItemDto | null>;
};

export class MenuItemValidationError extends Error {}
export class MenuItemNotFoundError extends Error {}

export async function createMenuItem(
  input: unknown,
  userId: string,
  repository: MenuItemRepository
): Promise<MenuItemDto> {
  const parsed = CreateMenuItemInputSchema.safeParse(input);
  if (!parsed.success) throw new MenuItemValidationError("Menu Item is invalid.");
  const item = await repository.create(parsed.data, userId);
  if (!item) throw new MenuItemNotFoundError("Catalog record unavailable.");
  return item;
}

export async function submitMenuItemLocation(
  itemId: string,
  input: unknown,
  userId: string,
  repository: MenuItemRepository
): Promise<MenuItemDto> {
  const parsed = MenuItemLocationInputSchema.safeParse(input);
  const id = MenuItemSchema.shape.id.safeParse(itemId);
  if (!parsed.success || !id.success)
    throw new MenuItemValidationError("Menu Item Location is invalid.");
  const item = await repository.submitLocation(id.data, parsed.data, userId);
  if (!item) throw new MenuItemNotFoundError("Catalog record unavailable.");
  return item;
}

export function suggestMenuItems(
  input: unknown,
  userId: string,
  repository: MenuItemRepository
): Promise<MenuItemDto[]> {
  const parsed = MenuItemSuggestionInputSchema.safeParse(input);
  if (!parsed.success) throw new MenuItemValidationError("Menu Item search is invalid.");
  return repository.suggest(parsed.data, userId);
}

export function findMenuItemTargets(
  query: unknown,
  userId: string,
  repository: MenuItemRepository
): Promise<MenuItemTarget[]> {
  const parsed = MenuItemTargetQuerySchema.safeParse(query);
  if (!parsed.success) throw new MenuItemValidationError("Restaurant search is invalid.");
  return repository.findTargets(parsed.data, userId);
}
