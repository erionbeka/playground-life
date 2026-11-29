# Code and Documentation Standard

**Effective:** 2026-11-29  
**Applies to:** All future Playground Life code and documentation changes.

## 1. Documentation must track implementation

Every code change must update the relevant documentation in the same pull request when it changes any of the following:

- Architecture, module ownership, dependencies, or runtime boundaries.
- Public types, API endpoints, request/response contracts, or provider/context contracts.
- Database schema, migrations, indexes, transaction boundaries, or data lifecycle.
- Authentication, authorization, clinic isolation, privacy, audit, or security controls.
- Game mechanics, supported input modes, result metrics, scoring, evidence classification, or therapist review.
- Configuration, environment variables, build/test commands, deployment, backup, restore, or incident procedures.
- Test coverage, CI stages, performance characteristics, or known limitations.

A typo-only or formatting-only change does not require a broad architecture-document update.

## 2. Comments: explain intent and invariants

Do not add comments to every line or restate what the syntax already says. That creates noise and becomes stale. Instead, document the information a future maintainer cannot safely infer from the code:

- **Why:** product, clinical, accessibility, privacy, or operational reason for a decision.
- **Invariant:** what must always remain true.
- **Boundary:** trust boundary, authorization scope, ownership, or side-effect boundary.
- **Trade-off:** why this implementation is preferred over a plausible alternative.
- **Failure behaviour:** what happens on timeout, network failure, partial failure, or rejected persistence.
- **Compatibility:** external contract, migration requirement, browser behaviour, or legacy data assumption.

Prefer short comments beside the relevant code. Use TSDoc for exported functions/types and modules with non-obvious contracts. Keep comments factual and avoid claiming a control exists unless the code enforces it.

## 3. Required documentation for new or changed modules

For a new module or a substantial refactor, record:

1. Responsibility and what the module deliberately does not own.
2. Public exports and important input/output types.
3. Dependencies and callers.
4. Side effects (network, database, storage, timers, audio, filesystem, logging).
5. Security/privacy assumptions and authorization responsibilities.
6. Error and recovery behaviour.
7. Tests that protect the contract.
8. Related decisions and documents.

Small changes should update the existing module entry rather than create a new document unnecessarily.

## 4. API and database documentation

For each API route, document:
- HTTP method and path.
- Authentication and allowed roles.
- Clinic/child/family ownership checks.
- Input validation and size/format constraints.
- Response shape and status codes.
- Database tables read/written.
- Transaction and audit behaviour.
- Failure cases and tests.

For each migration, document:
- Migration filename and sequence.
- Purpose and schema objects affected.
- Whether it is safe to re-run.
- Data transformation and locking/availability implications.
- Upgrade/rollback constraints.
- Corresponding migration tests.

Never place credentials, tokens, private keys, production identifiers, or real child/family data in documentation or test fixtures.

## 5. Game and clinical-evidence documentation

For each engine, record:
- Learning/play purpose and real-world activity analogue.
- Setup, prompt, interaction, break, exit, and completion behaviour.
- Supported modalities (touch, pointer, keyboard, switch, scan, dwell, AAC, speech, gesture) as actually implemented.
- Adaptations and sensory controls.
- Events and result fields emitted.
- Whether output is scored, participation-only, or observational.
- What a therapist may and may not infer from the output.
- Relevant tests.

Do not describe app scores as diagnoses, standardized assessment results, or proof of generalization unless an approved validated instrument and protocol explicitly support that claim.

## 6. Documentation review checklist

Before a pull request is considered complete:

- [ ] Documentation matches the final code, not an earlier draft.
- [ ] New public contracts and module responsibilities are recorded.
- [ ] Security and privacy boundaries are explicit.
- [ ] Failure and recovery behaviour is documented.
- [ ] Tests and validation commands are accurate.
- [ ] Comments explain non-obvious intent rather than repeating code.
- [ ] No secrets or identifiable child/family data were introduced.
- [ ] Known gaps are labelled as gaps, not presented as completed features.

## 7. Living change log

Add an entry to the relevant document's change log for meaningful architectural or operational updates. For a focused bug fix, update the module-level note and relevant test description; do not append a large global diary entry for every trivial edit.
