import { useEffect, useRef, useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiAppProvider, mapAssignment } from "@/context/ApiAppProvider";
import { useApp } from "@/context/AppContext";
import { ApiError, productionApi } from "@/lib/productionApi";

vi.mock("@/lib/productionApi", async () => {
  const actual = await vi.importActual<typeof import("@/lib/productionApi")>("@/lib/productionApi");

  return {
    ...actual,
    productionApi: {
      ...actual.productionApi,
      me: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
      listChildren: vi.fn(),
      listAssignments: vi.fn(),
      getFamilySession: vi.fn(),
      listAuditLog: vi.fn(),
      listFamilyLinks: vi.fn(),
      listGoals: vi.fn(),
      listStaff: vi.fn(),
      listCustomGames: vi.fn(),
      recordGameResult: vi.fn(),
    },
  };
});

function CompletionProbe() {
  const { session, signInTherapist, signOut, completeGame } = useApp();
  const [ready, setReady] = useState(false);
  const [completionStatus, setCompletionStatus] = useState("");
  const signInStarted = useRef(false);

  useEffect(() => {
    if (signInStarted.current) return;

    signInStarted.current = true;
    void Promise.resolve(signInTherapist("therapist@example.com", "password")).then(setReady);
  }, [signInTherapist]);

  return (
    <>
      <span>{session ? "Signed in" : "Signed out"}</span>
      <span data-testid="completion-status">{completionStatus}</span>
      <button
        disabled={!ready}
        onClick={() => {
          void Promise.resolve(completeGame("assignment-1", {
            gameId: "game-020",
            completedAt: "2026-11-07",
            durationSeconds: 90,
            score: 85,
            interactions: 12,
          })).then((outcome) => setCompletionStatus(outcome.status));
        }}
      >
        Complete game
      </button>
      <button onClick={() => void signOut()}>Sign out</button>
    </>
  );
}

function SessionRestoreProbe() {
  const { session, sessionRestoreStatus } = useApp();
  return <span data-testid="restored-session">{session?.role || "none"}:{sessionRestoreStatus}</span>;
}

function AdminSignInProbe() {
  const { signInAdmin } = useApp();
  const [status, setStatus] = useState("idle");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void Promise.resolve(signInAdmin("admin@example.com", "password")).then((ok) => setStatus(ok ? "signed-in" : "failed"));
  }, [signInAdmin]);

  return <span data-testid="admin-sign-in-status">{status}</span>;
}

function FamilyCompletionProbe() {
  const { signInFamily, completeGame, assignments } = useApp();
  const [ready, setReady] = useState(false);
  const [completionStatus, setCompletionStatus] = useState("");
  const signInStarted = useRef(false);

  useEffect(() => {
    if (signInStarted.current) return;
    signInStarted.current = true;
    void Promise.resolve(signInFamily("+38344123456", "password")).then(() => setReady(true));
  }, [signInFamily]);

  return (
    <>
      <span data-testid="family-assignment-status">{assignments[0]?.status || "none"}</span>
      <span data-testid="family-completion-status">{completionStatus}</span>
      <button
        disabled={!ready}
        onClick={() => {
          void Promise.resolve(completeGame("assignment-family", {
            gameId: "game-020",
            completedAt: "2026-12-04",
            durationSeconds: 90,
            score: 85,
            interactions: 12,
          })).then((outcome) => setCompletionStatus(outcome.status));
        }}
      >
        Complete family game
      </button>
    </>
  );
}

function renderProvider() {
  render(
    <ApiAppProvider>
      <CompletionProbe />
    </ApiAppProvider>
  );
}

describe("ApiAppProvider game-result submission retries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    vi.mocked(productionApi.me).mockRejectedValue(new Error("No existing session"));
    vi.mocked(productionApi.logout).mockResolvedValue({} as never);
    vi.mocked(productionApi.login).mockResolvedValue({
      user: {
        id: "therapist-1",
        clinicId: "clinic-1",
        role: "therapist",
        name: "Test Therapist",
      },
    } as never);

    vi.mocked(productionApi.listChildren).mockResolvedValue({ children: [] } as never);
    vi.mocked(productionApi.getFamilySession).mockResolvedValue({ children: [], assignments: [] } as never);
    vi.mocked(productionApi.listAssignments).mockResolvedValue({ assignments: [] } as never);
    vi.mocked(productionApi.listAuditLog).mockResolvedValue({ auditLog: [] } as never);
    vi.mocked(productionApi.listFamilyLinks).mockResolvedValue({ familyLinks: [] } as never);
    vi.mocked(productionApi.listGoals).mockResolvedValue({ goals: [] } as never);
    vi.mocked(productionApi.listStaff).mockResolvedValue({ staff: [] } as never);
    vi.mocked(productionApi.listCustomGames).mockResolvedValue({ games: [] } as never);
    vi.mocked(productionApi.recordGameResult).mockResolvedValue({
      assignmentId: "assignment-1",
      gameId: "game-020",
      resultId: "result-1",
      submissionId: "submission-1",
      reviewStatus: "pending",
      replayed: false,
    } as never);
  });

  afterEach(() => {
    localStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  it("refreshes a family's own assignments after saving a game even when clinic-only refreshes are forbidden", async () => {
    vi.mocked(productionApi.login).mockResolvedValueOnce({
      user: { id: "family-user-1", clinicId: "clinic-1", role: "parent", name: "Test Family" },
    } as never);
    vi.mocked(productionApi.getFamilySession).mockResolvedValueOnce({
      children: [{ id: "child-1", first_name: "Test", display_name: "Test Child", birth_date: "2020-01-01" }],
      assignments: [{
        id: "assignment-family",
        child_id: "child-1",
        game_ids: ["game-020"],
        status: "in-progress",
        results: [],
        therapist_approval: "approved",
      }],
    } as never);
    vi.mocked(productionApi.listAssignments).mockResolvedValueOnce({
      assignments: [{
        id: "assignment-family",
        child_id: "child-1",
        game_ids: ["game-020"],
        status: "completed",
        results: [{
          id: "result-family-1",
          submissionId: "submission-family-1",
          reviewStatus: "pending",
          gameId: "game-020",
          completedAt: "2026-12-04T10:00:00.000Z",
          durationSeconds: 90,
          score: 85,
          interactions: 12,
          metrics: {},
        }],
        therapist_approval: "approved",
      }],
    } as never);
    // Family accounts cannot read every clinic-only dataset. The old all-or-nothing
    // refresh therefore left the in-memory assignment stale after a successful save.
    vi.mocked(productionApi.listGoals).mockRejectedValueOnce(
      new ApiError("Insufficient permissions", { status: 403, code: "http" })
    );

    render(
      <ApiAppProvider>
        <FamilyCompletionProbe />
      </ApiAppProvider>
    );

    const button = await screen.findByRole("button", { name: "Complete family game" });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByTestId("family-completion-status")).toHaveTextContent("saved");
      expect(screen.getByTestId("family-assignment-status")).toHaveTextContent("completed");
    });
    expect(productionApi.listAssignments).toHaveBeenCalledTimes(1);
  });

  it("does not request the admin-only staff roster during therapist sign-in", async () => {
    renderProvider();

    await waitFor(() => expect(screen.getByText("Signed in")).toBeInTheDocument());
    expect(productionApi.listStaff).not.toHaveBeenCalled();
  });

  it("does not request the admin-only staff roster when restoring a therapist session", async () => {
    window.history.replaceState({}, "", "/therapist");
    vi.mocked(productionApi.me).mockResolvedValueOnce({
      user: { id: "therapist-1", clinicId: "clinic-1", role: "therapist", name: "Test Therapist" },
    } as never);

    render(
      <ApiAppProvider>
        <SessionRestoreProbe />
      </ApiAppProvider>
    );

    await waitFor(() => expect(screen.getByTestId("restored-session")).toHaveTextContent("therapist:ready"));
    expect(productionApi.listStaff).not.toHaveBeenCalled();
  });

  it("continues loading the staff roster for admin sign-in", async () => {
    vi.mocked(productionApi.login).mockResolvedValueOnce({
      user: { id: "admin-1", clinicId: "clinic-1", role: "admin", name: "Test Admin" },
    } as never);
    vi.mocked(productionApi.listStaff).mockResolvedValueOnce({ staff: [] } as never);

    render(
      <ApiAppProvider>
        <AdminSignInProbe />
      </ApiAppProvider>
    );

    await waitFor(() => expect(screen.getByTestId("admin-sign-in-status")).toHaveTextContent("signed-in"));
    expect(productionApi.listStaff).toHaveBeenCalledTimes(1);
  });

  it("writes the full result to the outbox before the first API request", async () => {
    vi.mocked(productionApi.recordGameResult).mockImplementationOnce(async (_assignmentId, payload) => {
      const [stored] = JSON.parse(localStorage.getItem("pendingGameResults") || "[]");
      expect(stored).toEqual(expect.objectContaining({
        userId: "therapist-1",
        assignmentId: "assignment-1",
        status: "pending",
        payload,
      }));
      return {
        assignmentId: "assignment-1",
        gameId: payload.gameId,
        resultId: "result-write-ahead",
        submissionId: payload.submissionId,
        reviewStatus: "pending",
        replayed: false,
      };
    });

    renderProvider();
    const button = await screen.findByRole("button", { name: "Complete game" });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByTestId("completion-status")).toHaveTextContent("saved");
    });
    expect(JSON.parse(localStorage.getItem("pendingGameResults") || "[]")).toHaveLength(0);
  });

  it("keeps a server-error result in the outbox for an idempotent retry", async () => {
    vi.mocked(productionApi.recordGameResult).mockRejectedValueOnce(
      new ApiError("Server temporarily unavailable", { status: 503, code: "http" })
    );

    renderProvider();
    const button = await screen.findByRole("button", { name: "Complete game" });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByTestId("completion-status")).toHaveTextContent("queued");
      const [stored] = JSON.parse(localStorage.getItem("pendingGameResults") || "[]");
      expect(stored?.status).toBe("pending");
      expect(stored?.payload?.submissionId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      );
    });
  });

  it("reports a server-confirmed result as saved", async () => {
    renderProvider();
    const button = await screen.findByRole("button", { name: "Complete game" });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => {
      expect(screen.getByTestId("completion-status")).toHaveTextContent("saved");
    });
    expect(JSON.parse(localStorage.getItem("pendingGameResults") || "[]")).toHaveLength(0);
  });

  it("queues a UUID submission and retries the identical payload when the browser comes online", async () => {
    vi.mocked(productionApi.recordGameResult).mockRejectedValueOnce(
      new ApiError("Network unavailable", { status: null, code: "network" })
    );

    renderProvider();

    const button = await screen.findByRole("button", { name: "Complete game" });
    await waitFor(() => expect(button).toBeEnabled());

    fireEvent.click(button);

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem("pendingGameResults") || "[]")).toHaveLength(1);
      expect(screen.getByTestId("completion-status")).toHaveTextContent("queued");
    });

    const [queuedSubmission] = JSON.parse(localStorage.getItem("pendingGameResults") || "[]");

    expect(queuedSubmission).toEqual(expect.objectContaining({
      userId: "therapist-1",
      assignmentId: "assignment-1",
      status: "pending",
      payload: expect.objectContaining({ gameId: "game-020" }),
    }));
    expect(queuedSubmission.payload.submissionId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );

    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem("pendingGameResults") || "[]")).toHaveLength(0);
    });

    expect(productionApi.recordGameResult).toHaveBeenNthCalledWith(
      2,
      "assignment-1",
      queuedSubmission.payload
    );
  });

  it("keeps the same UUID queued when an online retry also fails", async () => {
    vi.mocked(productionApi.recordGameResult)
      .mockRejectedValueOnce(new ApiError("Network unavailable", { status: null, code: "network" }))
      .mockRejectedValueOnce(new ApiError("Still unavailable", { status: null, code: "network" }));

    renderProvider();

    const button = await screen.findByRole("button", { name: "Complete game" });
    await waitFor(() => expect(button).toBeEnabled());

    fireEvent.click(button);

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem("pendingGameResults") || "[]")).toHaveLength(1);
    });

    const [originalSubmission] = JSON.parse(localStorage.getItem("pendingGameResults") || "[]");

    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });

    await waitFor(() => {
      expect(productionApi.recordGameResult).toHaveBeenCalledTimes(2);
    });

    const [remainingSubmission] = JSON.parse(localStorage.getItem("pendingGameResults") || "[]");

    expect(remainingSubmission).toEqual(originalSubmission);
    expect(remainingSubmission.payload.submissionId).toBe(originalSubmission.payload.submissionId);
  });

  it("preserves another account's and legacy queue entries without submitting them", async () => {
    const otherAccountEntry = {
      userId: "therapist-2",
      assignmentId: "assignment-2",
      status: "pending",
      payload: { submissionId: "other-submission", gameId: "game-020" },
    };
    const legacyEntry = {
      assignmentId: "assignment-legacy",
      submissionId: "legacy-submission",
      gameId: "game-020",
    };
    localStorage.setItem("pendingGameResults", JSON.stringify([otherAccountEntry, legacyEntry]));

    renderProvider();

    await waitFor(() => expect(screen.getByRole("button", { name: "Complete game" })).toBeEnabled());
    expect(productionApi.recordGameResult).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem("pendingGameResults") || "[]")).toEqual([
      otherAccountEntry,
      legacyEntry,
    ]);
  });

  it("retains a permanently rejected result as blocked instead of deleting it", async () => {
    const queuedEntry = {
      userId: "therapist-1",
      assignmentId: "assignment-1",
      status: "pending",
      payload: { submissionId: "rejected-submission", gameId: "game-020" },
    };
    localStorage.setItem("pendingGameResults", JSON.stringify([queuedEntry]));
    vi.mocked(productionApi.recordGameResult).mockRejectedValueOnce(
      new ApiError("Submission rejected", { status: 409, code: "http" })
    );

    renderProvider();

    await waitFor(() => {
      const [stored] = JSON.parse(localStorage.getItem("pendingGameResults") || "[]");
      expect(stored?.status).toBe("blocked");
      expect(stored?.lastErrorStatus).toBe(409);
      expect(stored?.payload?.submissionId).toBe("rejected-submission");
    });

    expect(productionApi.recordGameResult).toHaveBeenCalledTimes(1);
  });

  it("cancels an in-flight retry before the server logout request resolves", async () => {
    const queuedEntry = {
      userId: "therapist-1",
      assignmentId: "assignment-1",
      status: "pending",
      payload: { submissionId: "in-flight-submission", gameId: "game-020" },
    };
    localStorage.setItem("pendingGameResults", JSON.stringify([queuedEntry]));

    let resolveRequest!: (value: never) => void;
    vi.mocked(productionApi.recordGameResult).mockImplementationOnce(
      () => new Promise((resolve) => {
        resolveRequest = resolve as (value: never) => void;
      }) as never
    );

    let resolveLogout!: (value: never) => void;
    vi.mocked(productionApi.logout).mockImplementationOnce(
      () => new Promise((resolve) => {
        resolveLogout = resolve as (value: never) => void;
      }) as never
    );

    renderProvider();

    await waitFor(() => {
      expect(productionApi.recordGameResult).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() => {
      expect(productionApi.logout).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText("Signed out")).toBeInTheDocument();

    await act(async () => {
      resolveRequest({} as never);
    });

    expect(JSON.parse(localStorage.getItem("pendingGameResults") || "[]")).toEqual([
      queuedEntry,
    ]);

    await act(async () => {
      resolveLogout({} as never);
    });
  });

  it("preserves a new result queued while an older result retry is in flight", async () => {
    const olderEntry = {
      userId: "therapist-1",
      assignmentId: "assignment-1",
      status: "pending",
      payload: { submissionId: "older-submission", gameId: "game-020" },
    };
    localStorage.setItem("pendingGameResults", JSON.stringify([olderEntry]));

    let resolveOlderRequest!: (value: never) => void;
    vi.mocked(productionApi.recordGameResult)
      .mockImplementationOnce(
        () => new Promise((resolve) => {
          resolveOlderRequest = resolve as (value: never) => void;
        }) as never
      )
      .mockRejectedValueOnce(
        new ApiError("Network unavailable", { status: null, code: "network" })
      );

    renderProvider();

    await waitFor(() => {
      expect(productionApi.recordGameResult).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole("button", { name: "Complete game" }));

    await waitFor(() => {
      expect(productionApi.recordGameResult).toHaveBeenCalledTimes(2);
      expect(JSON.parse(localStorage.getItem("pendingGameResults") || "[]")).toHaveLength(2);
    });

    const [, newlyQueuedEntry] = JSON.parse(
      localStorage.getItem("pendingGameResults") || "[]"
    );

    expect(newlyQueuedEntry.payload.submissionId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );

    await act(async () => {
      resolveOlderRequest({} as never);
    });

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem("pendingGameResults") || "[]")).toEqual([
        newlyQueuedEntry,
      ]);
    });
  });

});

describe("persisted game-result mapping", () => {
  it("restores saved game metrics, zero values, and review provenance", () => {
    const assignment = mapAssignment({
      id: "assignment-1",
      game_ids: ["game-020"],
      results: [{
        id: "result-1",
        submissionId: "submission-1",
        reviewStatus: "pending",
        submittedBy: "family-user-1",
        submittedByRole: "parent",
        gameId: "game-020",
        completedAt: "2026-11-14T10:00:00.000Z",
        durationSeconds: 90,
        score: 85,
        interactions: 12,
        skillScores: {},
        metrics: {
          completedSuccessfully: true,
          trials: 4,
          correctTrials: 3,
          errors: 1,
          accuracy: 75,
          masteryThreshold: 80,
          attemptsBySkill: { matching: 4 },
          observations: ["Used a gesture to request help"],
          socialScore: 6,
          attentionSpan: 0,
          promptsNeeded: 2,
          emotionalRegulation: 5,
          communicationAttempts: 3,
          turnsCompleted: 4,
          frustrationEvents: 0,
          independenceLevel: 0,
          transitionEase: 7,
          independenceRate: 0,
          medianLatencyMs: 0,
          trace: { events: [] },
          insights: [],
          sessionEvents: [],
        },
      }],
    });

    expect(assignment.results[0]).toMatchObject({
      id: "result-1",
      submissionId: "submission-1",
      reviewStatus: "pending",
      submittedBy: "family-user-1",
      submittedByRole: "parent",
      completedSuccessfully: true,
      trials: 4,
      correctTrials: 3,
      errors: 1,
      accuracy: 75,
      masteryThreshold: 80,
      attemptsBySkill: { matching: 4 },
      observations: ["Used a gesture to request help"],
      socialScore: 6,
      attentionSpan: 0,
      promptsNeeded: 2,
      emotionalRegulation: 5,
      communicationAttempts: 3,
      turnsCompleted: 4,
      frustrationEvents: 0,
      independenceLevel: 0,
      transitionEase: 7,
      independenceRate: 0,
      medianLatencyMs: 0,
      trace: { events: [] },
      insights: [],
      sessionEvents: [],
    });
  });

  it("treats missing review status as legacy-unreviewed", () => {
    const assignment = mapAssignment({
      id: "assignment-legacy",
      results: [{
        gameId: "game-020",
        completedAt: "2026-11-14T10:00:00.000Z",
        durationSeconds: 30,
        score: 50,
        interactions: 2,
        metrics: {},
      }],
    });

    expect(assignment.results[0].reviewStatus).toBe("legacy_unreviewed");
  });

  it("reopens games whose latest available result was rejected or needs correction", () => {
    const assignment = mapAssignment({
      id: "assignment-review",
      game_ids: ["accepted-game", "rejected-game", "correction-game"],
      results: [
        { gameId: "accepted-game", reviewStatus: "accepted", completedAt: "2026-11-14", metrics: {} },
        { gameId: "rejected-game", reviewStatus: "rejected", completedAt: "2026-11-14", metrics: {} },
        { gameId: "correction-game", reviewStatus: "correction_requested", completedAt: "2026-11-14", metrics: {} },
      ],
    });

    expect(assignment.completedGames).toEqual(["accepted-game"]);
  });
});
