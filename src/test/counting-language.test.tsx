import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { allGames } from "@/data/games";
import { LanguageProvider } from "@/context/LanguageContext";
import CountingEngine from "@/components/game/engines/CountingEngine";
import { speak } from "@/lib/speech";

vi.mock("@/lib/speech", () => ({ speak: vi.fn() }));

const baseGame = allGames.find((game) => game.engine === "counting")!;

function renderCounting(language: "en" | "sq", configuredLocale: string) {
  localStorage.setItem("playground-life-language", language);
  const game = {
    ...baseGame,
    config: { ...baseGame.config, language: configuredLocale, locale: configuredLocale },
  };
  return render(
    <LanguageProvider>
      <CountingEngine game={game} onInteraction={vi.fn()} onComplete={vi.fn()} />
    </LanguageProvider>,
  );
}

describe("CountingEngine app-language selection", () => {
  beforeEach(() => {
    localStorage.removeItem("playground-life-language");
    vi.clearAllMocks();
  });

  it("uses Albanian app language even when legacy game config says English", () => {
    renderCounting("sq", "en");
    expect(screen.getByText("Përgatitim një piknik, hap pas hapi")).toBeInTheDocument();
    expect(screen.getByText("Mbush shportën e piknikut")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Dëgjo udhëzimin/i }));
    expect(speak).toHaveBeenCalledWith(expect.stringMatching(/^Vendos /));
  });

  it("uses English app language even when legacy game config says Albanian", () => {
    renderCounting("en", "sq");
    expect(screen.getByText("Let's get a picnic ready, one item at a time")).toBeInTheDocument();
    expect(screen.getByText("Fill the picnic basket")).toBeInTheDocument();
  });
});
