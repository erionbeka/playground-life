# Live production QA agent

This agent opens the actual `https://playground-life.com` website in Chromium. It does not mock, stub, or intercept API requests. It runs on desktop and Pixel 7 mobile emulation, records browser exceptions, console errors, failed requests, HTTP 5xx responses, broken images, horizontal overflow, and visible buttons without accessible names. It saves screenshots, traces, video on failure, and an HTML report as a GitHub Actions artifact.

## Run

`npm ci && npx playwright install chromium && npm run qa:live`

## Dedicated accounts

Configure `PLAYWRIGHT_THERAPIST_EMAIL`, `PLAYWRIGHT_THERAPIST_PASSWORD`, `PLAYWRIGHT_FAMILY_PHONE`, and `PLAYWRIGHT_FAMILY_PASSWORD` as secrets in the GitHub Actions `production-qa` environment. Use dedicated synthetic QA identities only. Sign-in updates last-login/audit metadata. Tests must not create or alter real child records, assignments, results, assessments, or review decisions in production.

If credentials are absent, authenticated tests skip while public checks continue. Full write-path testing requires a separate QA deployment and database seeded only with synthetic records.
