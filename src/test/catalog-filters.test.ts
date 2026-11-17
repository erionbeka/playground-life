import { describe, expect, it } from "vitest";
import { filterCatalogGames } from "@/lib/catalogFilters";

const games = [
  { id: "unranked", category: "attention" },
  { id: "recommended-second", category: "social" },
  { id: "recommended-first", category: "social" },
];

describe("filterCatalogGames", () => {
  it("does not widen an empty category result to all games", () => {
    expect(filterCatalogGames(games, "motor", ["recommended-first"])).toEqual([]);
  });

  it("keeps games outside the selected category out of the result", () => {
    expect(filterCatalogGames(games, "social", ["recommended-first"]).map((game) => game.id))
      .toEqual(["recommended-first", "recommended-second"]);
  });

  it("places unranked games after personalized recommendations", () => {
    expect(filterCatalogGames(games, "all", ["recommended-first", "recommended-second"]).map((game) => game.id))
      .toEqual(["recommended-first", "recommended-second", "unranked"]);
  });

  it("preserves the full catalog when all categories are selected", () => {
    expect(filterCatalogGames(games, "all", []).map((game) => game.id))
      .toHaveLength(games.length);
  });
});
