import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClinicSession from "@/components/therapist/ClinicSession";

const { mockCreateAssignments, clinicChildren, clinicCatalog } = vi.hoisted(() => ({
  mockCreateAssignments: vi.fn(),
  clinicChildren: Array.from({ length: 5 }, (_, index) => ({
    id: `child-${index + 1}`,
    name: `Child ${index + 1}`,
    avatar: "🙂",
    age: 6 + index,
  })),
  clinicCatalog: [{
    id: "game-001",
    name: "Cooperative game",
    emoji: "🤝",
    supportsMultiplayer: true,
    category: "social",
    skills: ["cooperation", "social interaction"],
    estimatedMinutes: 10,
    difficulty: "easy",
  }],
}));

vi.mock("@/context/AppContext", () => ({
  useApp: () => ({
    children: clinicChildren,
    createAssignments: mockCreateAssignments,
  }),
}));

vi.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ lang: "en" }),
}));

vi.mock("@/lib/customCatalog", () => ({
  useCatalog: () => clinicCatalog,
  getCatalogGameById: (gameId: string) => clinicCatalog.find((game) => game.id === gameId),
}));

describe("ClinicSession assignment flow", () => {
  beforeEach(() => {
    mockCreateAssignments.mockReset();
    mockCreateAssignments.mockResolvedValue(undefined);
  });

  it("limits a clinic session to the server-supported batch size of four children", () => {
    render(<ClinicSession />);

    for (let index = 1; index <= 4; index += 1) {
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`Child ${index}`) }));
    }

    expect(screen.getByText("4 children · 0 games")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Child 5/ })).toBeDisabled();
  });

  it("keeps selections and reports the failure when saving is rejected", async () => {
    let rejectSave!: (error: Error) => void;
    mockCreateAssignments.mockImplementation(() => new Promise((_, reject) => {
      rejectSave = reject;
    }));

    render(<ClinicSession />);
    fireEvent.click(screen.getByRole("button", { name: /Child 1/ }));
    fireEvent.click(screen.getByRole("button", { name: /Cooperative game/ }));
    fireEvent.click(screen.getByRole("button", { name: /Create clinic session/ }));

    expect(await screen.findByRole("button", { name: /Saving/ })).toBeInTheDocument();
    expect(screen.queryByText("Classwork session created!")).not.toBeInTheDocument();

    rejectSave(new Error("The server could not save the session."));

    expect(await screen.findByRole("alert")).toHaveTextContent("The server could not save the session.");
    expect(screen.getByText("1 children · 1 games")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Cooperative game/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("creates the batch before clearing selections and showing success", async () => {
    render(<ClinicSession />);
    fireEvent.click(screen.getByRole("button", { name: /Child 1/ }));
    fireEvent.click(screen.getByRole("button", { name: /Child 2/ }));
    fireEvent.click(screen.getByRole("button", { name: /Cooperative game/ }));
    fireEvent.click(screen.getByRole("button", { name: /Create clinic session/ }));

    await waitFor(() => expect(mockCreateAssignments).toHaveBeenCalledTimes(1));
    const batch = mockCreateAssignments.mock.calls[0][0];
    expect(batch).toHaveLength(2);
    expect(batch.map((assignment: { childId: string }) => assignment.childId)).toEqual(["child-1", "child-2"]);

    expect(await screen.findByText("Classwork session created!")).toBeInTheDocument();
    expect(screen.getByText("0 children · 0 games")).toBeInTheDocument();
  });
});
