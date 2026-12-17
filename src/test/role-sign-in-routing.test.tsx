import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import TherapistRoute from "@/components/auth/TherapistRoute";
import FamilyRoute from "@/components/auth/FamilyRoute";

const mocks = vi.hoisted(() => ({
  useApp: vi.fn(),
  useLanguage: vi.fn(() => ({ lang: "en" })),
}));

vi.mock("@/context/AppContext", () => ({ useApp: mocks.useApp }));
vi.mock("@/context/LanguageContext", () => ({ useLanguage: mocks.useLanguage }));

describe("lightweight role sign-in routes", () => {
  const signInTherapist = vi.fn();
  const signInFamily = vi.fn();
  const setSelectedChildId = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useLanguage.mockReturnValue({ lang: "en" });
    mocks.useApp.mockReturnValue({
      session: null,
      sessionRestoreStatus: "ready",
      retrySessionRestore: vi.fn(),
      signInTherapist,
      signInFamily,
      setSelectedChildId,
    });
  });

  afterEach(() => cleanup());

  it("renders the therapist sign-in form without loading the therapist dashboard", async () => {
    signInTherapist.mockResolvedValue(true);
    render(<MemoryRouter><TherapistRoute /></MemoryRouter>);

    expect(screen.getByRole("heading", { name: "Therapist Sign In" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Clinic email"), { target: { value: "therapist@example.test" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));

    await waitFor(() => expect(signInTherapist).toHaveBeenCalledWith("therapist@example.test", "secret"));
  });

  it("renders the family sign-in form and selects the linked child after login", async () => {
    signInFamily.mockResolvedValue({ childId: "child-1", familyMemberId: "family-1" });
    render(<MemoryRouter><FamilyRoute /></MemoryRouter>);

    expect(screen.getByRole("heading", { name: "Family Sign In" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "+38344123456" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));

    await waitFor(() => {
      expect(signInFamily).toHaveBeenCalledWith("38344123456", "secret");
      expect(setSelectedChildId).toHaveBeenCalledWith("child-1");
    });
  });

  it("keeps the family route protected after sign-out", () => {
    mocks.useApp.mockReturnValue({
      session: null,
      sessionRestoreStatus: "ready",
      retrySessionRestore: vi.fn(),
      signInTherapist,
      signInFamily,
      setSelectedChildId,
    });

    render(<MemoryRouter><FamilyRoute /></MemoryRouter>);

    expect(screen.getByRole("heading", { name: "Family Sign In" })).toBeInTheDocument();
    expect(screen.queryByText("Activities")).not.toBeInTheDocument();
  });

  it("shows therapist sign-in while session restoration is in progress", () => {
    mocks.useApp.mockReturnValue({ session: null, sessionRestoreStatus: "restoring", retrySessionRestore: vi.fn(), signInTherapist, signInFamily, setSelectedChildId });
    render(<MemoryRouter><TherapistRoute /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Therapist Sign In" })).toBeInTheDocument();
    expect(screen.queryByText(/Restoring your session/i)).not.toBeInTheDocument();
  });

  it("shows family sign-in while session restoration is in progress", () => {
    mocks.useApp.mockReturnValue({ session: null, sessionRestoreStatus: "restoring", retrySessionRestore: vi.fn(), signInTherapist, signInFamily, setSelectedChildId });
    render(<MemoryRouter><FamilyRoute /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Family Sign In" })).toBeInTheDocument();
    expect(screen.queryByText(/Restoring your session/i)).not.toBeInTheDocument();
  });
});
