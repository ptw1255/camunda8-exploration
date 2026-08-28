# Roadmap and success metrics

## Outcome framing

The reference succeeds if it helps a cross-functional team evaluate whether AI-assisted patient communication can be controlled and operated responsibly. A future product would succeed only if it improves timely patient understanding without increasing clinical risk, privacy risk, or reviewer burden.

## Now: validate the reference architecture

- Reconcile BPMN paths, worker contracts, tests, dashboard panels, and README claims.
- Add a clear demo/non-clinical boundary at every launch and output surface.
- Threat-model identity, authorization, secrets, audit integrity, replay, and external processors.
- Define an evidence contract: source version, prompt/model version, rules version, eval version, decision, and delivery result.
- Run deterministic tests and end-to-end failure drills with synthetic data.
- Conduct architecture walkthroughs with platform, clinical, privacy, and security reviewers.

## Next: validate decision-grade operations

- Prototype the evidence-dense clinician review surface.
- Build a clinically adjudicated synthetic evaluation set spanning omissions, contradictions, interactions, literacy, and translation edge cases.
- Measure reviewer error detection, time, confidence calibration, and override rationale quality.
- Add queue aging, retries, dead-letter/runbook links, idempotent replay, and manual fallback tracking.
- Separate “PHI-pattern scanner result” from any de-identification/compliance claim.
- Add policy and artifact versioning to case lineage.

## Later: consider bounded pilots

Only after formal approvals:

- Integrate a non-production clinical source with synthetic/de-identified data.
- Evaluate one narrow communication type and language pair.
- Add role-based access, tenant isolation, retention/deletion, consent, and export controls.
- Establish model/provider change management and rollback.
- Conduct security, privacy, clinical safety, accessibility, and operational readiness reviews.
- Define incident response and patient correction workflows.

EHR production integration and autonomous send remain out of scope until evidence justifies them.

## Hypotheses

| Hypothesis | Signal | Falsifier |
|---|---|---|
| BPMN improves control comprehension | Reviewers accurately identify gates/failure routes | No improvement over code/runbook review |
| Pre-checks reduce avoidable clinician effort | Fewer routine defects reach review | False negatives/positives add equal or greater work |
| Evidence-dense review improves decisions | Higher seeded-error detection at same/lower time | Faster approvals with lower detection |
| Bounded regeneration improves yield safely | More drafts reach quality gates within limit | Cost/delay rises or defects become harder to detect |
| Structured lineage reduces audit reconstruction | Lower time to answer approved evidence questions | Records are incomplete, inconsistent, or untrusted |

## Metrics

### Leading

- Process start/deploy/step success.
- Gate pass/fail by dimension and version.
- Regeneration attempts and cost per case.
- Queue age by step and exception.
- Evidence completeness and reconciliation rate.
- Reviewer time and seeded-error detection in simulations.

### Lagging for an approved pilot

- Time from visit completion to approved communication.
- Clinically adjudicated defect escape rate.
- Patient comprehension and action recall.
- Correction/retraction rate.
- Reviewer labor per completed case.
- Audit evidence retrieval time.

### Guardrails

- Send without required approval/evidence.
- Unauthorized data access or external processing.
- High-severity interaction/omission escape.
- Translation meaning error.
- Reviewer automation-bias indicators.
- Patient complaint, correction, or harm signal.
- Stuck-case and manual-bypass rate.

No observed baselines or targets are claimed.

## Instrumentation plan

Build on metrics in [`src/metrics/index.ts`](../../src/metrics/index.ts):

- Case lifecycle: started, step entered/completed/failed, incident opened, manually resolved, completed.
- Version context: BPMN, worker, rules, prompt, model, eval schema, email template.
- Review: queue wait, active review time, decision, rationale category, fields changed, escalation.
- Model: provider/model, latency, token/cost estimate, structured-output validation, retry.
- Evidence: expected vs present audit events, external-service declarations, export access.
- Delivery: provider accepted/rejected/bounced; do not equate acceptance with patient comprehension.

Do not place raw PHI in metric labels or logs. Define retention, access, and deletion before collecting case-level telemetry.

## Experiment backlog

1. Sequential CLI review vs source/draft two-pane review.
2. All checks expanded vs exception-first progressive disclosure.
3. Binary pass/fail vs score plus calibrated explanation.
4. One automatic regeneration vs none vs two, using synthetic cases.
5. BPMN walkthrough vs prompt-chain architecture walkthrough for control comprehension.
6. Patient email with quality scores vs without; test whether scores help or confuse recipients.

## Risks and dependencies

- Clinical, privacy, legal, and security approval.
- Complete and maintained rules/evaluation sources.
- Camunda, model-provider, and delivery-service reliability.
- BAAs and data-location/retention terms.
- Identity, authorization, tenancy, and audit integrity.
- Representative language evaluation and accessibility.
- Safe fallback and correction operations.

## Definition of success

For this repository: reviewers can run and explain the governed workflow, identify its limits, and use it to make a better architecture decision. For any future clinical pilot: every send is authorized and traceable, adjudicated defect escape stays within an approved safety envelope, patient understanding improves or remains non-inferior, and efficiency gains do not come from weakened review.
