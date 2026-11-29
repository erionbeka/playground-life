# System Map

**Last verified:** 2026-11-29  
**Verification basis:** Repository source tree and direct inspection of the application entry point, API entry point, provider, API client, game player, assignment route, authentication, and database helper.

## 1. Runtime architecture

Playground Life is a TypeScript application with a React/Vite browser client, an Express API, and PostgreSQL as the production persistence layer. The Android project is a Capacitor wrapper around the web application.

```mermaid
flowchart TD
  Browser[Browser or installed PWA] --> App[React application]
  Android[Capacitor Android shell] --> App
  App --> Providers[Language, Query and API providers]
  Providers --> ApiClient[Typed production API client]
  ApiClient --> Express[Express API]
  Express --> Security[Helmet, CORS, rate limit, auth and role middleware]
  Security --> Routes[Mounted API route modules]
  Routes --> DB[(PostgreSQL)]
  Routes --> Audit[Audit event writes]
  App --> GamePlayer[GamePlayer orchestration]
  GamePlayer --> Engines[Game engine components]
  GamePlayer --> ApiClient
```

The diagram is a high-level boundary map. It does not imply that every route uses every middleware helper or that every game produces a scored clinical measure.

## 2. Frontend entry and providers

### `src/main.tsx`
Browser entry point. It mounts the React application into the document root. Verify this file before changing startup behaviour, global styles, or root-level error handling.

### `src/App.tsx`
Application composition and route table. It currently:
- Creates the React Query client.
- Wraps the application in `LanguageProvider`, `QueryClientProvider`, and `ApiAppProvider`.
- Adds shared UI such as tooltips, toast hosts, language switching, API status, background, and back-button handling.
- Lazy-loads the home, role selector, terms, invitation/reset, therapist, family, admin, not-found, and development Game Lab screens.
- Uses React Router with the Vite base URL as its basename.

### `src/context/ApiAppProvider.tsx`
The production application-state adapter. It loads and maps API data into the shared `AppContext` contract and exposes application operations to dashboards and game flows. It also normalizes child profile data and initializes the published/custom game catalogue. This is a high-impact boundary: changes here can affect many screens, so preserve provider contracts and cover success, empty, loading, and failure states.

### `src/context/AppContext.tsx`
Shared TypeScript domain contracts and React context. It defines the frontend shapes for children, users, assignments, game results, goals, and related workflow state. Treat changes to these types as cross-application contract changes.

### `src/context/LanguageContext.tsx`
Language state and translations used by the application. UI changes should preserve both English and Albanian behaviour.

## 3. Frontend API boundary

### `src/lib/productionApi.ts`
Typed HTTP client for the production API. It defaults to same-origin `/api` requests, includes credentials for session cookies, converts network and HTTP failures into `ApiError`, and provides typed operations for the API surface.

### Request path

1. A screen calls an operation exposed by `AppContext`.
2. `ApiAppProvider` coordinates the application state and calls `productionApi`.
3. `productionApi` sends an HTTP request to the Express API.
4. The API authenticates and authorizes the request, validates inputs, scopes data to the authenticated user/clinic, and performs database operations.
5. The provider maps the response into the UI domain model.

Do not introduce a second production data source or bypass the provider/API boundary without an explicit architecture decision. Local fixtures and test doubles must remain clearly test-only.

## 4. Role-oriented UI

| Area | Main source locations | Responsibility |
|---|---|---|
| Public/home | `src/pages/`, `src/components/home/` | Landing, entry, terms, invitations, password reset |
| Therapist | `src/components/therapist/` | Caseload, assignments, clinic sessions, result review, observations, goals/progress |
| Family | `src/components/parent/` | Family dashboard and child progress/activity |
| Clinic admin | `src/components/admin/` | Clinic administration and game approvals |
| Shared UI | `src/components/ui/` | Reusable UI primitives |
| AAC | `src/components/aac/` | Core-word communication support |
| Accessible input | `src/components/input/` | Switch, scan, dwell, target-region and input-mode support |

The role UI is not an authorization boundary. API routes must enforce authentication, role, and clinic/relationship scope independently of what the browser displays.

## 5. Game runtime

### Main orchestration

- `src/components/game/GamePlayer.tsx` owns the player lifecycle and coordinates the selected activity, child context, interaction state, breaks/exit, sensory controls, AAC, result submission, and persistence feedback.
- `src/components/game/GameEngineView.tsx` selects and renders the configured engine.
- `src/components/game/GameStage.tsx` provides the shared visual play surface.
- `src/components/game/engines/` contains engine-specific interaction and learning mechanics.
- `src/data/games.ts` defines the game configuration contract and catalogue data.
- `src/lib/customCatalog.ts` manages the runtime catalogue and published/custom game registration.
- `src/lib/gameCompletion.ts`, `gameMetrics.ts`, `gameAnalytics.ts`, `skills.ts`, and related libraries implement completion, metrics, analytics, and skill-domain mapping.

### Supporting systems

- `src/components/aac/`: AAC/core-word interface.
- `src/components/input/` and `src/lib/inputMode.ts`: alternative access modes and target registration.
- `src/components/game/SensoryControls.tsx`, `src/lib/sensory.ts`, `src/lib/motion.ts`, and `src/lib/haptics.ts`: sensory and motion preferences.
- `src/lib/personalization.ts`, `adaptation.ts`, and `gameProgression.ts`: adaptation and progression decisions.

### Clinical evidence invariant

A completed interaction is not automatically proof of skill mastery. Preserve the distinction between participation-only activity and evidence that can legitimately contribute to scored progress. Any change to scoring, metrics, result review, or reports must be checked against the clinical-evidence tests and the therapist review workflow.

## 6. API startup and middleware

### `server/index.ts`
Creates the Express application, configures proxy handling, Helmet, CORS, JSON body limits, cookie parsing, and rate limiting, then mounts the API route modules. It also contains the bounded database startup probe and starts the listener outside the test environment.

### Security and infrastructure modules

| File | Responsibility |
|---|---|
| `server/config.ts` | Environment-backed configuration and database target information |
| `server/auth.ts` | Argon2id password hashing/verification and signed access-token creation/verification |
| `server/middleware.ts` | Authentication, role checks, and request-level access controls |
| `server/db.ts` | PostgreSQL pool, parameterized query helper, pool shutdown, and transaction helper |
| `server/audit.ts` | Audit event persistence |
| `server/rateLimit.ts` | Rate-limit support used by API security flows |
| `server/migration.ts`, `server/migrate.ts` | Startup migration integration and explicit migration command |
| `server/types.ts` | Server-side domain and authenticated-user types |

### Mounted route prefixes

The current `server/index.ts` mounts the following modules:

| Prefix | Route module |
|---|---|
| `/api` | Health routes |
| `/api/auth` | `server/routes/auth.ts` |
| `/api/superadmin` | `server/routes/superadmin.ts` |
| `/api/children` | `server/routes/children.ts` |
| `/api/families` | `server/routes/families.ts` |
| `/api/assignments` | `server/routes/assignments.ts` |
| `/api/audit` | `server/routes/audit.ts` |
| `/api/games` | `server/routes/games.ts` |
| `/api/goals` | `server/routes/goals.ts` |
| `/api/sessions` | `server/routes/sessions.ts` |
| `/api/observations` | `server/routes/observations.ts` |
| `/api/family` | `server/routes/familySession.ts` |
| `/api/security` | `server/routes/security.ts` |
| `/api/admin/compliance` | `server/routes/admin-compliance.ts` |
| `/api/research` | `server/routes/research.ts` |
| `/api` | Child-data routes |
| `/api` | Reward routes |

A route file existing in the repository does not make it active; the mount in `server/index.ts` is the current source of truth.

## 7. Database and persistence

- PostgreSQL is the production source of truth.
- SQL migrations are stored in `server/sql/`.
- `server/db.ts` centralizes pool access and transaction handling.
- Related writes should use `withTransaction` when they must succeed or fail atomically.
- Route queries must use parameterized values and derive clinic scope from the authenticated session or verified relationship, not from a client-supplied clinic ID.
- Assignment and game-result writes must preserve idempotency and review state where those contracts apply.

Schema details, migration-by-migration changes, indexes, foreign keys, and data retention are to be documented in the dedicated data dictionary and migration reference as the schema is audited.

## 8. Tests and quality gates

### Test layout

- `src/test/`: browser/UI, game, accessibility, workflow, analytics, and client-side domain tests.
- `src/lib/*.test.ts`: colocated library/domain tests.
- `server/server.test.ts` and `server/test/`: API, authentication, authorization, database, migration, security, persistence, and route tests.
- `src/test/setup.ts`: shared Testing Library setup and browser API shims.
- `vitest.config.ts`: Vitest environment, setup file, aliases, and test-file discovery.

### Commands

| Command | Purpose |
|---|---|
| `npm run lint` | ESLint across the repository |
| `npm test` | Run the Vitest suite |
| `npm run typecheck:server` | Type-check the API/server TypeScript project |
| `npm run build` | Production Vite build |
| `npm run visual:smoke` | Browser visual smoke script; CI installs Chromium first |

The production-readiness GitHub Actions workflow currently executes dependency installation, dependency audit, lint, tests, API type-check, web build, browser installation, and visual smoke sequentially in one job.

## 9. Deployment and operational assets

- `deploy/`: host configuration templates, backup/restore scripts, and systemd timer/service assets.
- `Dockerfile.web`, `Dockerfile.api`, and compose files: container build/deployment assets.
- `scripts/`: developer tooling, icon generation, notices, code/document utilities, and visual smoke support.
- `android/` and `capacitor.config.ts`: Android wrapper project and Capacitor configuration.

Use the deployment runbooks and backup/restore procedures for operational steps. This map is not a deployment instruction.

## 10. Known documentation follow-ups

- Expand the route table into endpoint-by-endpoint request/response and authorization documentation.
- Document every migration with purpose, preconditions, effects, rollback constraints, and tests.
- Inventory each game engine's input/output/completion contract and whether it produces scored or participation-only evidence.
- Document each dashboard's data dependencies and user actions.
- Reconcile older technical-readiness text with the current route mounts and migration runner.
- Add a source-linked module catalogue for every non-generated application/server module.
