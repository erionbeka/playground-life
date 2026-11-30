import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/context/LanguageContext";
import SandyShapesActivity from "@/components/game/engines/SandyShapesActivity";
import { allGames } from "@/data/games";

vi.mock("@/lib/speech", () => ({ speak: vi.fn() }));

afterEach(() => {
  cleanup();
  localStorage.removeItem("playground-life-language");
});

function renderSandyShapes(language: "en" | "sq" = "en", onComplete = vi.fn()) {
  localStorage.setItem("playground-life-language", language);
  const game = allGames.find((entry) => entry.name === "Sandy Shapes");
  if (!game) throw new Error("Sandy Shapes catalog entry is missing");
  return render(
    <LanguageProvider>
      <SandyShapesActivity game={game} onInteraction={vi.fn()} onComplete={onComplete} />
    </LanguageProvider>,
  );
}

describe("Sandy Shapes open-ended sandbox play", () => {
  it("lets a child compose a picture from shapes, undo, and finish without correctness scoring", () => {
    const onComplete = vi.fn();
    renderSandyShapes("en", onComplete);

    expect(screen.getByText("Make your own picture in the sand")).toBeInTheDocument();
    expect(screen.getByTestId("sandy-canvas")).toHaveTextContent("The sand is ready for your shapes.");

    fireEvent.click(screen.getByTestId("sandy-add-circle"));
    fireEvent.click(screen.getByTestId("sandy-add-triangle"));
    expect(screen.getAllByTestId("sandy-placed-shape")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Undo last shape" }));
    expect(screen.getAllByTestId("sandy-placed-shape")).toHaveLength(1);

    fireEvent.click(screen.getByTestId("sandy-finish"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(0);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: expect.arrayContaining([
        expect.stringContaining("does not verify drawing"),
        expect.stringContaining("Not scored"),
      ]),
      trace: expect.objectContaining({
        events: expect.arrayContaining([
          expect.objectContaining({ type: "sandbox_shape_added" }),
          expect.objectContaining({ type: "sandbox_shape_removed" }),
          expect.objectContaining({ type: "sandbox_picture_finished" }),
        ]),
      }),
    }));
  });

  it("uses Albanian instructions and accessible shape names when the app language is Albanian", () => {
    renderSandyShapes("sq");

    expect(screen.getByText("Krijo figurën tënde në rërë")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rreth" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Trekëndësh" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hiq formën e fundit" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Përfundo figurën" })).toBeDisabled();
  });
});
