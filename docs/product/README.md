# Governed patient-communication pipeline: product portfolio

## Thesis

The repository explores a governance problem before a generation problem: language models can draft and translate patient communications, but an organization must also prove what ran, what data left its boundary, which deterministic and model-based checks passed, and where a clinician retained decision authority. Camunda 8 makes the workflow executable and inspectable; rules, evaluations, audit entries, human approval, email rendering, and metrics are explicit parts of the process. This is a portfolio reference architecture and demo—not evidence of clinical safety, HIPAA compliance, deployment approval, or patient outcomes.

## Artifact map

| Artifact | Product decision supported |
|---|---|
| [Product brief](product-brief.md) | Why governance is the product and what the demo includes |
| [Users and JTBD](users-and-jtbd.md) | Platform, compliance, operations, clinician, and patient jobs |
| [Value proposition](value-proposition.md) | Alternatives, differentiation, proof, and benefit ladder |
| [Pain points and opportunity costs](pain-points-and-opportunity-costs.md) | Failure costs, proxy formulas, risks, and priorities |
| [Wireframes](wireframes.md) | Process launch, work queue, review, escalation, and audit views |
| [Roadmap and success metrics](roadmap-and-success-metrics.md) | Validation phases, instrumentation, experiments, and success criteria |

## Evidence/status legend

- **Evidence:** directly observable in source, tests, BPMN, configuration, or existing docs.
- **Inference:** a product interpretation supported by that evidence but not demonstrated by users.
- **Assumption:** a belief requiring legal, clinical, security, operational, or user validation.
- **Hypothesis:** a proposed, falsifiable outcome or future capability.

## Repository evidence snapshot

- **Evidence:** the BPMN workflow is stored in [`bpmn/patient-communication.bpmn`](../../bpmn/patient-communication.bpmn).
- **Evidence:** workers split language-model tasks from deterministic checks and write audit entries in [`src/workers/index.ts`](../../src/workers/index.ts).
- **Evidence:** readability, completeness, PHI-pattern, interaction-rule, and audit modules have co-located tests under [`src/automation/`](../../src/automation/).
- **Evidence:** process variables explicitly model evaluation, clinician decision, and HIPAA audit data in [`src/types/process-variables.ts`](../../src/types/process-variables.ts).
- **Evidence:** a structured patient email renders visit, medication, warning, translation, and quality sections in [`src/emails/PatientSummary.tsx`](../../src/emails/PatientSummary.tsx).
- **Evidence:** Prometheus metrics and a Grafana dashboard are defined under [`src/metrics/`](../../src/metrics/) and [`docker/grafana/`](../../docker/grafana/).
- **Assumption:** this control pattern can satisfy a specific healthcare organization's policy, legal, privacy, and clinical requirements.
