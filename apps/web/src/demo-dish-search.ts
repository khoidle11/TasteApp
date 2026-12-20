export function filterDemoDishes<T extends { name: string }>(
  cards: readonly T[],
  query: string
): T[] {
  const normalized = query.trim().toLocaleLowerCase();
  return cards.filter((card) => card.name.toLocaleLowerCase().includes(normalized));
}
