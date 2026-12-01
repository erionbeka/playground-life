import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { allGames } from "@/data/games";
import { LanguageProvider } from "@/context/LanguageContext";
import MatchingEngine from "@/components/game/engines/MatchingEngine";
import RecognitionEngine from "@/components/game/engines/RecognitionEngine";
import { speak } from "@/lib/speech";

vi.mock("@/lib/speech", () => ({ speak: vi.fn() }));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function setAlbanian() {
  localStorage.setItem("playground-life-language", "sq");
}

describe("matching and recognition Albanian child experience", () => {
  it("localizes category matching controls and item labels", () => {
    setAlbanian();
    const game = allGames.find((entry) =>
      entry.engine === "matching" && entry.config.matchStyle === "category"
    );
    expect(game).toBeTruthy();

    render(
      <LanguageProvider>
        <MatchingEngine game={game!} onInteraction={vi.fn()} onComplete={vi.fn()} />
      </LanguageProvider>
    );

    expect(screen.getByRole("button", { name: "Kategoria fermë" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kategoria qytet" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kartë: lopë" })).toBeTruthy();
  });

  it("localizes recognition prompts and avoids claiming emotion or listener assessment", () => {
    setAlbanian();
    const game = allGames.find((entry) =>
      entry.engine === "recognition" && entry.config.theme === "learn emotions"
    );
    expect(game).toBeTruthy();

    render(
      <LanguageProvider>
        <RecognitionEngine game={game!} onInteraction={vi.fn()} onComplete={vi.fn()} />
      </LanguageProvider>
    );

    expect(screen.getByText("Gjej figurat me fytyra")).toBeTruthy();
    expect(screen.getByText("Zgjedhja e figurave")).toBeTruthy();
    expect(screen.queryByText(/ABLLS-R|Listener Responding/i)).toBeNull();
    const audioButton = screen.getByRole("button", { name: "Dëgjo udhëzimin" });
    expect(audioButton).toBeTruthy();
    fireEvent.click(audioButton);
    expect(speak).toHaveBeenCalledWith("Gjej figurat me fytyra");
  });
});
