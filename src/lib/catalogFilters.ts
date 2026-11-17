export type CatalogFilterableGame = {
  id: string;
  category: string;
};

/**
 * Applies the selected category without silently widening the result set.
 * Games absent from the personalization ranking stay visible, but follow
 * ranked games instead of sorting ahead of them because indexOf returns -1.
 */
export function filterCatalogGames<T extends CatalogFilterableGame>(
  games: readonly T[],
  category: string,
  personalizedOrder: readonly string[]
): T[] {
  const source = category === "all"
    ? games
    : games.filter((game) => game.category === category);

  const rank = new Map(personalizedOrder.map((id, index) => [id, index]));
  return [...source].sort((left, right) => {
    const leftRank = rank.get(left.id) ?? Number.MAX_SAFE_INTEGER;
    const rightRank = rank.get(right.id) ?? Number.MAX_SAFE_INTEGER;
    return leftRank - rightRank;
  });
}
