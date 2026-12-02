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
  it("lets a child add, move, remove, and finish a picture without correctness scoring", () => {
    const onComplete = vi.fn();
    renderSandyShapes("en", onComplete);

    expect(screen.getByText("Make your own picture in the sand")).toBeInTheDocument();
    expect(screen.getByText("The sand is ready for your shapes.")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("sandy-add-circle"));
    fireEvent.click(screen.getByTestId("sandy-add-triangle"));
    expect(screen.getByTestId("sandy-cell-0")).toHaveAttribute("aria-label", "Circle, spot 1");
    expect(screen.getByTestId("sandy-cell-1")).toHaveAttribute("aria-label", "Triangle, spot 2");

    fireEvent.click(screen.getByTestId("sandy-cell-0"));
    fireEvent.click(screen.getByTestId("sandy-cell-4"));
    expect(screen.getByTestId("sandy-cell-4")).toHaveAttribute("aria-label", "Circle, spot 5");

    fireEvent.click(screen.getByTestId("sandy-cell-1"));
    fireEvent.click(screen.getByTestId("sandy-remove-selected"));
    expect(screen.getByTestId("sandy-cell-1")).toHaveAttribute("aria-label", "Empty sand spot 2");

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
          expect.objectContaining({ type: "sandbox_shape_placed" }),
          expect.objectContaining({ type: "sandbox_shape_selected" }),
          expect.objectContaining({ type: "sandbox_shape_moved" }),
          expect.objectContaining({ type: "sandbox_shape_removed" }),
          expect.objectContaining({ type: "sandbox_picture_finished" }),
        ]),
      }),
    }));
  });

  it("uses Albanian instructions and descriptive accessible names for shape controls", () => {
    renderSandyShapes("sq");

    expect(screen.getByText("Krijo figurën tënde në rërë")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Shto Rreth në rërë" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Shto Trekëndësh në rërë" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hiq formën e zgjedhur" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Përfundo figurën" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Vend bosh 1 në rërë" })).toBeInTheDocument();
  });
});
