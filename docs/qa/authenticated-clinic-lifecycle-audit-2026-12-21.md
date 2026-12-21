# Authenticated clinic lifecycle QA audit

Date: 2026-12-21
Baseline: `main` at `b70f8e1e9b12ceb568eea2a1ee8e7389197379e2`

## Scope

Audit the persisted end-to-end workflow:

1. Clinic admin creates a child record and links a family account.
2. Therapist can see the clinic child and create an assignment for an eligible published game.
3. Therapist approves or adjusts the assignment.
4. The linked family account can see only that child's approved assignment.
5. Family completes the assigned game and submits a result.
6. Therapist reviews the persisted result (accept, reject, or request correction).
7. The therapist view, family view, and progress/report calculations agree with the stored result and review state.

This is a software workflow and data-integrity audit. It is not a clinical validation or assessment of therapeutic efficacy.

## Evidence from the current repository

- Playwright is configured with a Vite-only web server at `127.0.0.1:8090` (`playwright.config.ts`).
- The only current Playwright spec is `e2e/game-audit.spec.ts`. It opens `/dev/lab`, exercises game engines, checks archived game options, and checks a mobile lab layout. It does not authenticate or exercise clinic records, API persistence, or the family workflow.
- `server/routes/children.ts`: child listing is available to admin, therapist, and parent (parent results are scoped through `family_child_links`); child creation is admin-only.
- `server/routes/families.ts`: family account creation is admin-only and creates a parent user plus a `family_child_links` record in a transaction.
- `server/routes/assignments.ts`: assignment creation is admin/therapist-only; optional family assignment is checked against the child-family link; new assignments start with `therapist_approval = 'pending'`.
- `server/routes/assignments.ts`: family result submission checks the parent-child link, optional assigned-family constraint, approval state, assigned game membership, and game eligibility. Results are persisted in `game_results` with a submission ID.
- `server/routes/assignments.ts`: review is admin/therapist-only and writes review history and result status in a transaction.
- Existing `server/test/family-session.test.ts` replaces the database and auth middleware with mocks; it checks query shape, not a real persisted family session.
- Existing `server/test/assignments-review-concurrency.test.ts` mocks the database and transaction behavior; it is useful unit coverage but does not verify real PostgreSQL constraints or the complete lifecycle.

## Main finding

**Critical QA coverage gap (not yet a confirmed production defect):** no current browser test proves that an authenticated admin, therapist, and parent can complete the full clinic lifecycle against a real isolated PostgreSQL database and that the same persisted result is visible consistently after reload and review.

The current green Playwright check should therefore be described as a game-lab/browser smoke suite, not authenticated clinic workflow coverage.

## Test-account and data policy

Create deterministic, disposable synthetic accounts only in a dedicated CI/test database:

- clinic admin: can create the synthetic child and family account;
- therapist: can create/approve assignments and review results;
- parent/family: linked only to the synthetic child and can submit the assigned result.

Use synthetic names and dates, never real child data. Use a separate clinic fixture and unique test identifiers. Do not create accounts in production, use production credentials, disable MFA on real accounts, or create a shared superadmin account. The tests should use each role's actual permissions rather than one all-powerful login.

The CI fixture should be seeded idempotently, use a CI-only password/secret, and be reset or isolated per run. A test must fail closed if its database URL is not an explicitly allow-listed local/CI test database. No test account should be usable against production.

## Required acceptance tests

- Admin can create a synthetic child and linked parent; unauthorized roles cannot create either.
- Therapist can list the child but cannot see children from another clinic.
- Therapist can assign only an eligible published game to that child; a non-linked family user cannot be assigned.
- A pending assignment is not exposed to the parent and cannot accept a new result.
- After therapist approval, the linked parent sees the assignment; an unrelated parent and another clinic cannot.
- Parent submits a result with a stable submission UUID; it persists once and appears after a fresh API/browser load.
- Replaying the exact submission is idempotent; reusing its UUID with different data is rejected.
- Therapist sees the persisted result, accepts/rejects/requests correction with required rationale, and review history is persisted once.
- Parent cannot access therapist review endpoints or another child's data.
- Rejected/correction-requested results do not inflate completed-game/progress metrics; accepted results are reflected consistently.
- Reload, logout/login, and session refresh do not lose or duplicate assignment/result state.
- Exercise desktop and mobile layouts for the therapist assignment/review and family completion paths.

## Implementation plan

1. Add an isolated CI database fixture with deterministic role accounts, one clinic, one synthetic child, and one eligible game. Keep credentials in CI process environment only; never print them in logs or commit them.
2. Add a Playwright webServer that starts the API against that isolated database and the Vite app against the same API, with migrations applied before the tests.
3. Add one serial lifecycle spec that uses the actual login form and browser cookies, not mocked auth or direct state injection.
4. Add cross-clinic and role-boundary negative cases. Verify both HTTP responses and rendered UI.
5. Run the lifecycle suite in CI, capture traces/screenshots only on failure, and document the exact covered path.
6. Only after this passes, expand into reports/progress accuracy and backup/restore/deployment drills.

## Not yet verified

- This audit has not connected to or changed production.
- No test accounts have been created yet.
- No authenticated browser lifecycle has been executed.
- No clinical outcome or efficacy claim is made.
