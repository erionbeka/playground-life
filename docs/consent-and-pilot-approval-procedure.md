# Consent and Pilot Protocol Approval Procedure

This procedure defines the approvals required before Playground Life is used with real pilot participants or real clinic/child/caregiver data.

## Approval Gates

Pilot launch requires documented approval for:

- Pilot protocol.
- Consent/assent materials, where applicable.
- Data categories and purpose.
- Data retention, deletion, and export policy.
- Security/data protection review.
- Backup/restore and disaster recovery procedure.
- Incident response policy.
- Access review and least-privilege procedure.
- Publication/de-identification plan.

## Consent Content Requirements

Consent materials should explain:

- What Playground Life does.
- What data is collected.
- Why data is collected.
- Who can access the data.
- How long data is retained.
- How deletion/export requests are handled.
- Whether data may be used for feasibility/usability reporting or publication.
- Known risks and safeguards.
- Contact information for support, privacy questions, and withdrawal.

## Pilot Approval Checklist

| Item | Owner | Status | Evidence |
| --- | --- | --- | --- |
| Pilot protocol approved | Pending | Pending | `docs/pilot-validation-protocol.md` |
| Consent materials approved | Pending | Pending | Pending |
| Security/data protection review complete | Pending | Pending | `docs/security-data-protection-review-plan.md` |
| HIPAA/DPIA review complete, if applicable | Pending | Pending | `docs/hipaa-dpia-risk-assessment.md` |
| Penetration test complete or risk accepted | Pending | Pending | `docs/penetration-test-plan.md` |
| Backup/restore drill complete | Pending | Pending | `docs/backup-restore-disaster-recovery-procedure.md` |
| Incident response policy approved | Pending | Pending | `docs/incident-response-policy.md` |
| Access review complete | Pending | Pending | `docs/access-review-least-privilege-procedure.md` |
| Retention/deletion/export policy approved | Pending | Pending | `docs/data-retention-deletion-export-policy.md` |

## Technical Enforcement Status

- The research export API is disabled by default through `RESEARCH_EXPORT_ENABLED=false`. Keep it disabled until every applicable approval gate below has documented evidence and the pilot owners record a go decision.
- The current application has consent database fields, but no in-app consent-recording or withdrawal workflow has been implemented. Do not manually set `research_consent=true` as a substitute for obtaining and recording approved consent.
- Before enabling exports, implement and review a consent workflow that records the approved consent version, timestamp, responsible staff actor, and withdrawal/re-consent history. Verify that export eligibility follows the effective consent period.

## Pilot Launch Decision

The pilot can launch only after the deployment owner, clinic/pilot owner, and privacy/security owner record a go decision.

| Date | Version/Commit | Decision | Approvers | Conditions |
| --- | --- | --- | --- | --- |
| Pending | Pending | Pending | Pending | Pending |

## Approval

This procedure is ready for pilot-owner and privacy/security-owner approval.

