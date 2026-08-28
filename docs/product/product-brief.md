# Product brief

## WHY: the unsafe gap between prototype and accountable operation

Generating patient-friendly text is only one step in a consequential process. The organizational problem is controlling the full path from clinical source data to outbound communication:

- A model can omit, invent, or poorly phrase information.
- A translation can alter meaning.
- A deterministic safety check can be skipped if it is merely a coding convention.
- Protected data can cross a service boundary without a usable record.
- Human review can become ceremonial if evidence is fragmented.
- An operator may know that a run failed without knowing where, why, or what to do next.

The opportunity cost of weak orchestration is not simply slower engineering. It includes review labor, delayed communication, difficult audits, inconsistent controls, and potentially harmful content. The repository's central proposition is that the control flow itself should be executable, visible, testable, and auditable.

## Target users

### Primary

- **AI/platform architect:** needs a reusable pattern for mixing model calls, deterministic automation, retry policy, human tasks, and observability.
- **Clinical communication operations lead:** needs to know which cases are ready, blocked, escalated, approved, or sent.
- **Privacy/compliance reviewer:** needs evidence of which fields and external services each step used.

### Secondary

- **Clinician reviewer:** needs a bounded decision surface with source context, quality evidence, warnings, and revision feedback.
- **Developer/evaluator:** needs a runnable reference for Camunda 8, Gemini, React Email, Resend, Prometheus, and Grafana.
- **Patient:** is the communication recipient and ultimate beneficiary, not the operator of this demo.

### Negative users

Organizations seeking a certified clinical product, automatic medical advice, autonomous medication decisions, or a drop-in HIPAA guarantee. This repository cannot provide those outcomes.

## Context and alternatives

| Alternative | Strength | Residual problem |
|---|---|---|
| Prompt chain in application code | Fast to prototype | Control policy, state, and retries are less inspectable |
| Manual drafting/review | Familiar accountability | Labor intensive, variable, hard to scale |
| Generic job queue | Reliable execution | Human tasks and business semantics require extra composition |
| Agent framework alone | Strong model/tool composition | Organizational process governance may remain implicit |
| Buy a clinical communication platform | More production capabilities | Less useful as an inspectable architecture experiment |
| Do not automate | Avoids model risk | Preserves delay, repetitive work, and language-access constraints |

## Opportunity

Treat a patient communication as a governed case:

1. Run language tasks only where language reasoning is needed.
2. Run deterministic checks where reproducibility matters.
3. Make quality gates and bounded regeneration explicit.
4. Present a human reviewer with evidence, not just prose.
5. Record data access and external-service exposure.
6. Render and send only after approval.
7. Observe bottlenecks and failures at process level.

## Product thesis

If an organization expresses the control policy as an orchestrated process with typed variables, explicit gates, human approval, audit events, and operational metrics, then it can evaluate AI-assisted patient communication with more traceability and controllability than an opaque prompt chain.

This thesis is architectural. It does not establish that the current checks are clinically sufficient.

## WHAT: demonstrated scope

- Camunda/Zeebe process deployment and workers.
- Parallel draft, translation, and deterministic interaction checking.
- Deterministic readability, completeness, and PHI-pattern pre-checks.
- Model-based grounding/tone evaluation.
- Bounded regeneration and clinician decision variables.
- Audit-step compilation identifying PHI fields and external services.
- React Email output and Resend delivery integration.
- Prometheus/Grafana observability and automated tests.

See [`src/workers/index.ts`](../../src/workers/index.ts), [`src/automation/pre-checks.ts`](../../src/automation/pre-checks.ts), and [`src/automation/hipaa-audit.ts`](../../src/automation/hipaa-audit.ts).

## Non-goals

- Medical diagnosis, treatment, prescribing, or autonomous clinical approval.
- Comprehensive drug-interaction knowledge.
- Legal certification, HIPAA attestation, BAA verification, consent management, or data-retention policy.
- Production identity, authorization, tenancy, EHR integration, incident response, or disaster recovery.
- Claims that regex PHI scanning proves de-identification.
- Claims that demo thresholds generalize to clinical use.

## Product principles

1. **Control plane before model novelty.** The process must remain inspectable when models change.
2. **Deterministic when possible.** Repeatable facts and formulas should not be delegated to probabilistic models.
3. **Human review must be decision-grade.** Show sources, warnings, checks, and change history together.
4. **Audit evidence is not compliance.** Evidence supports review; policy owners determine sufficiency.
5. **Failure must stop or route work.** Never turn missing evidence into a success-shaped fallback.
6. **Patient clarity is a guardrail, not decoration.** Readability, language, and actionability matter alongside throughput.

## Evidence gaps

There is no repository evidence of clinical evaluation, patient comprehension, privacy/security review, production deployment, real EHR data, reviewer workload, incident history, authorization controls, or regulator acceptance. Sample visits and test outcomes demonstrate software behavior only.
