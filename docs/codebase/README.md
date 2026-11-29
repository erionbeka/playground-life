# Playground Life — Codebase Documentation

**Status:** Living documentation, started 2026-11-29  
**Applies to:** The repository as inspected on the documentation branch's base commit  
**Audience:** Maintainers, contributors, security reviewers, clinic implementation partners

This directory is the maintained technical reference for the actual codebase. It complements the product, data-governance, security, deployment, and pilot documents elsewhere in `docs/`.

## Documentation map

| Document | Purpose |
|---|---|
| [System map](./system-map.md) | Runtime architecture, request/data flow, major boundaries, and source tree responsibilities |
| [Documentation standard](./documentation-standard.md) | How code comments and technical documents are written and kept current |
| [Performance and CI findings](./performance-and-ci.md) | Baseline CI layout, observed test stall, confirmed render-loop cause, and optimization guardrails |

## Source-of-truth rule

Documentation describes the implementation that exists, not the implementation we intend to build. When a document and the code disagree, verify the current code and update the document in the same change that alters the behaviour. Mark unverified assumptions and incomplete work explicitly.

## Coverage plan

The codebase reference will be expanded incrementally, with each area checked against its source files and tests:

1. Application bootstrap, routing, providers, and client API.
2. Role dashboards and therapist/family/admin workflows.
3. Game catalogue, authoring, engines, player lifecycle, input modes, AAC, sensory controls, and result metrics.
4. API startup, configuration, authentication, middleware, routes, and error handling.
5. Database schema, migrations, transactions, result review, audit events, and data lifecycle.
6. Tests, CI, build output, deployment, backup/restore, and operational scripts.
7. Security boundaries, privacy-sensitive fields, and clinical-evidence invariants.

This is a living reference, not a claim that every file has already been individually documented. The coverage checklist belongs in the pull request that expands each area.

## Change log

| Date | Change |
|---|---|
| 2026-11-29 | Created the codebase documentation structure and recorded the initial architecture/CI baseline. |
