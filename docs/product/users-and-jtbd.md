# Users and jobs to be done

## Personas

### Primary: AI/platform architect

Evaluates whether orchestration can make agentic workflows operable. Needs clear task boundaries, typed state, retry/escalation behavior, testability, and provider replaceability.

### Primary: clinical communication operations lead

Owns queue health and timely completion. Needs case status, failure reason, review aging, and safe replay—not worker logs alone.

### Primary: privacy/compliance reviewer

Assesses data flow and control evidence. Needs field-level access, external recipient, model/service identity, timestamps, approval, and exceptions in a reviewable export.

### Secondary: clinician reviewer

Must decide approve/revise with limited time. Needs the proposed message adjacent to source facts, warnings, eval evidence, and unresolved exceptions. [`src/approve.ts`](../../src/approve.ts) demonstrates a CLI decision path; Camunda Tasklist is the intended human-task surface in the existing README.

### Secondary: patient recipient

Needs an accurate, understandable, actionable communication in an appropriate language. The email template in [`src/emails/PatientSummary.tsx`](../../src/emails/PatientSummary.tsx) structures summary, medication, warning, and translation content.

### Negative personas

- Clinician expecting the system to make or validate medical decisions autonomously.
- Compliance leader expecting audit fields to constitute compliance certification.
- Patient using the output as a substitute for contacting a provider.
- Operator without authorization to view patient data.

## Contexts

| Context | Tension | Product requirement |
|---|---|---|
| Architecture evaluation | Need realism without production exposure | Samples, explicit boundaries, runnable controls |
| Review queue | Speed vs clinical accountability | Evidence-dense, exception-first task |
| Eval failure | Retry vs cost/delay | Bounded loop and visible escalation |
| Privacy review | Traceability vs minimization | Field/service-level audit with retention policy |
| Patient delivery | Clarity vs completeness | Readable summary with warnings and clinician approval |

## Jobs

### Functional

- Orchestrate heterogeneous model, rules, evaluation, and human steps.
- Prevent send before required gates and approval.
- Understand why a case passed, retried, escalated, or failed.
- Trace sensitive-data use and external processing.
- Review and revise efficiently.
- Deliver an accessible communication.

### Emotional

- Feel in control of probabilistic components.
- Trust that a failed check cannot quietly disappear.
- Avoid reviewer anxiety caused by scattered evidence.
- Avoid patient confusion from clinical jargon or contradictory instructions.

### Social/organizational

- Demonstrate responsible architecture to security, legal, clinical, and engineering peers.
- Create a shared process model across disciplines.
- Provide evidence for review without claiming certification.

## JTBD statements

1. **When** I evaluate an AI-assisted clinical workflow, **I want** every model, deterministic check, gate, and human decision visible in one process, **so I can** reason about control coverage before production investment.
2. **When** a draft fails quality checks, **I want** a bounded, attributable retry or escalation, **so I can** improve output without creating an unbounded loop.
3. **When** I review a patient message, **I want** source facts, interaction warnings, quality evidence, and prior feedback together, **so I can** make a defensible decision quickly.
4. **When** protected data crosses an external boundary, **I want** the fields, service, purpose, and timestamp recorded, **so I can** assess policy and contractual obligations.
5. **When** a case stalls, **I want** to see the blocking step and safe next action, **so I can** restore flow without bypassing controls.
6. **When** a patient receives a summary, **I want** it to be clear, complete, and language-appropriate, **so I can** understand what happened and what to do next.

## User stories and acceptance signals

| Story | Acceptance signal |
|---|---|
| Architect can identify LLM vs automation tasks | Worker type and metric label are explicit in [`src/workers/index.ts`](../../src/workers/index.ts) |
| Operator can see eval attempts | `evalAttempts` and report fields are modeled |
| Reviewer can approve or reject with feedback | `clinicianDecision` includes `approved` and `feedback` |
| Compliance reviewer can identify external PHI processing | Audit entries record fields, service, model, and timestamp |
| Failed preconditions do not proceed as success | Missing draft/check variables call `job.fail` |
| Patient receives structured content | React Email template renders defined sections |

## Forces of progress

| Push | Pull | Anxiety | Habit |
|---|---|---|---|
| Opaque prompt chains | BPMN-visible policy | Added platform complexity | Keep logic in one service |
| Manual review burden | Pre-checks and bounded regeneration | Automation bias | Review every draft from scratch |
| Audit reconstruction | Structured audit variables | Is evidence complete/correct? | Search logs after the fact |
| Multilingual demand | Translation step | Meaning may shift | English-only templates |

## Journey and acceptance signals

1. **Design:** cross-functional team maps required controls.
2. **Configure:** deploy process, workers, credentials, and metrics.
3. **Initiate:** visit data starts a case.
4. **Generate/check:** parallel work and gates execute.
5. **Resolve exceptions:** automatic retry or operator intervention.
6. **Review:** clinician approves or supplies revision feedback.
7. **Deliver:** approved email renders and sends.
8. **Audit/improve:** team reviews case lineage and aggregate performance.

Signals: control coverage understood, process deploy success, per-step completion/failure, queue age, reviewer decision time, revision loops, send success, patient comprehension, and audit-field completeness. Only software-level metrics are currently implemented.
