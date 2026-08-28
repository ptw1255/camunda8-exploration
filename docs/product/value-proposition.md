# Value proposition

## Value proposition canvas

### Customer jobs

- Evaluate a governed AI architecture.
- Encode and enforce control policy.
- Operate mixed deterministic/model workflows.
- Review consequential output.
- produce traceable evidence.
- Improve patient-facing clarity without removing clinician authority.

### Pains

- Prompt chains obscure control flow and failure state.
- Model and automation responsibilities blur.
- Reviewers reconstruct context across systems.
- Retries increase cost and latency without clear bounds.
- Sensitive-data use is difficult to reconstruct.
- “AI compliance” claims can exceed the evidence.
- Patients may receive jargon, omissions, or altered translations.

### Gains

- Executable process model shared across disciplines.
- Explicit gates and bounded loops.
- Deterministic checks where reproducibility matters.
- Human task before send.
- Per-step operational and data-flow evidence.
- Replaceable model/service components behind stable workflow semantics.

### Relievers and creators

| Mechanism | Intended value | Repository evidence |
|---|---|---|
| BPMN orchestration | Make policy inspectable and executable | [`bpmn/patient-communication.bpmn`](../../bpmn/patient-communication.bpmn) |
| Typed variables | Keep state contract explicit | [`src/types/process-variables.ts`](../../src/types/process-variables.ts) |
| Rules + formula checks | Reduce unnecessary probabilism | [`src/automation/`](../../src/automation/) |
| LLM eval + bounded retry | Catch and route weak drafts | Worker and process implementation |
| Clinician decision | Preserve accountable human authority | Approval variable and task path |
| Audit-step compilation | Support data-flow review | [`src/automation/hipaa-audit.ts`](../../src/automation/hipaa-audit.ts) |
| Prometheus/Grafana | Expose operational behavior | [`src/metrics/`](../../src/metrics/), [`docker/grafana/`](../../docker/grafana/) |

## Differentiation

The reference distinguishes itself from a pure agent demo by making governance mechanics first-class: deterministic/model task allocation, quality gates, regeneration bounds, human approval, sensitive-data audit fields, delivery, and process metrics are connected. It differs from a production clinical platform in the opposite direction: it is inspectable and educational, but intentionally lacks the broad controls and validation required for deployment.

## Positioning statement

For healthcare AI architects and clinical-operations teams evaluating patient-communication automation, this repository is a runnable Camunda 8 reference workflow that combines model generation with deterministic checks, explicit quality gates, clinician approval, audit evidence, and observability. Unlike an opaque prompt chain, it makes control flow and exceptions visible; unlike a certified product, it makes no claim of production or clinical sufficiency.

## Benefit ladder

| Capability | Functional benefit | Organizational benefit | Higher-order value |
|---|---|---|---|
| BPMN process | Visible sequencing and gates | Shared mental model | Governability |
| Deterministic pre-checks | Repeatable screening | Lower avoidable review noise | Appropriate automation |
| Model eval | Reasoning-based quality signal | Better exception context | Calibrated model use |
| Human task | Authorized final decision | Accountability | Trust |
| Audit entries | Trace data use | Faster evidence review | Defensibility |
| Metrics/dashboard | Locate bottlenecks | Improve operations | Sustainable scale |

## Proof and assumptions

**Proven:** runnable source structure, worker registration, automated tests, typed process variables, email rendering, metric definitions, and Docker configuration.

**Not proven:** clinical accuracy, patient benefit, reviewer time reduction, completeness of drug rules, effectiveness of PHI detection, HIPAA compliance, security posture, model-provider contract suitability, or production resilience. The `HIPAA` names in types and functions are implementation labels, not an attestation.
