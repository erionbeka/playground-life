# Codebase Documentation Coverage

This checklist tracks documentation work by source area. A section is not marked complete merely because its directory has been listed; it is complete only after its public contracts, side effects, security assumptions, and tests have been checked against the implementation.

## Frontend

- [x] Application composition and route table — `src/App.tsx`.
- [x] Shared domain contracts — `src/context/AppContext.tsx`.
- [x] Production provider boundary — `src/context/ApiAppProvider.tsx` (initial map; detailed operation inventory remains open).
- [x] Typed API client — `src/lib/productionApi.ts` (initial map; endpoint-by-endpoint contract remains open).
- [ ] Public pages and invitation/password-reset flows — `src/pages/`.
- [ ] Therapist dashboard, caseload, assignments, reviews, goals, and observations — `src/components/therapist/`.
- [ ] Family dashboard and caregiver-facing data — `src/components/parent/`.
- [ ] Clinic administration and game approval — `src/components/admin/`.
- [ ] Shared UI primitives and accessibility expectations — `src/components/ui/`.
- [ ] Language and localization contract — `src/context/LanguageContext.tsx` and game localization.
- [ ] Error boundaries, loading states, offline/network behaviour, and service worker.

## Game and learning system

- [x] Player orchestration boundary — `src/components/game/GamePlayer.tsx`.
- [x] Engine selection and shared stage — `GameEngineView.tsx`, `GameStage.tsx` (initial map).
- [ ] Catalogue/configuration schema — `src/data/games.ts`, `src/lib/customCatalog.ts`, game authoring.
- [ ] Individual engine contracts — `src/components/game/engines/` (29 top-level files at the inspected baseline).
- [ ] Completion and result schema — `gameCompletion.ts`, metrics, analytics, and result mapping.
- [ ] Scoring vs participation-only classification and clinical interpretation.
- [ ] AAC, switch, scan, dwell, keyboard, touch, and pointer support.
- [ ] Sensory controls, reduced motion, sound, haptics, breaks, and opt-out.
- [ ] Personalization, adaptation, progression, and skill-domain mapping.
- [ ] Therapist reports and evidence links back to session/result records.

## Backend and data

- [x] API bootstrap and mounted route list — `server/index.ts`.
- [x] Authentication and token validation — `server/auth.ts` (initial map).
- [x] Database pool and transaction helper — `server/db.ts` (initial map).
- [ ] Full middleware and authorization matrix — `server/middleware.ts`, route guards.
- [ ] Endpoint reference for every mounted route under `server/routes/`.
- [ ] Input schemas, response shapes, status codes, and rate limits.
- [ ] Clinic isolation and child/family relationship rules per endpoint.
- [ ] Audit event catalogue and sensitive-field redaction.
- [ ] PostgreSQL schema and relationship diagram.
- [ ] Migration-by-migration reference — `server/sql/`.
- [ ] Transaction, idempotency, concurrency, and retry invariants.
- [ ] Backup, restore, retention, deletion, and export flows.

## Quality, security, and operations

- [x] Vitest discovery/setup and CI stage sequence — initial map.
- [ ] Frontend test suite catalogue — `src/test/`.
- [ ] Backend/API test suite catalogue — `server/test/`.
- [ ] Visual smoke test and Playwright configuration.
- [ ] Dependency and supply-chain controls.
- [ ] Environment variable reference, safe defaults, and production-only requirements.
- [ ] Build and bundle/chunk strategy.
- [ ] Deployment, reverse proxy, health checks, and service lifecycle.
- [ ] Android/Capacitor build and native permissions.
- [ ] Backup/restore drills, incident response, and rollback procedures.
- [ ] Repository hygiene: review tracked npm cache, backup copies, generated assets, and scratch files before cleanup.

## Rule for future work

Whenever code changes, update the relevant row/document in the same pull request. If the change introduces a new subsystem, add it here before considering documentation complete. Do not mark a section complete until the implementation and its tests have both been inspected.
