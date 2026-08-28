# Workflow-specific wireframes

These frames show product surfaces implied by the workflow. They are not all implemented UI; current human approval is demonstrable through [`src/approve.ts`](../../src/approve.ts) and Camunda Tasklist.

## 1. Start a governed case

```text
┌──────────────────────────────────────────────────────────┐
│ New patient communication                               │
│ Source: [Sample visit ▼]   Intended language: [Spanish] │
│                                                          │
│ Control profile                                          │
│ ✓ Deterministic interaction rules                        │
│ ✓ Readability / completeness / PHI-pattern checks        │
│ ✓ Grounding and tone evaluation                          │
│ ✓ Clinician approval required before send                │
│                                                          │
│ This demo uses sample data. It is not for clinical use.  │
│                                      [Start process]      │
└──────────────────────────────────────────────────────────┘
```

Why: launch should expose the control contract, not just a “run AI” button.

## 2. Operations queue

```text
┌──────────────────────────────────────────────────────────┐
│ Communication cases                Active 12  Blocked 2  │
├──────────┬──────────────┬───────────┬──────────┬──────────┤
│ Case     │ Current step │ Evidence  │ Age      │ Action   │
├──────────┼──────────────┼───────────┼──────────┼──────────┤
│ PC-1042  │ Clinician    │ 5/5 pass  │ 18 min   │ Review   │
│ PC-1043  │ Eval retry   │ attempt 2 │ 7 min    │ Inspect  │
│ PC-1044  │ Email failed │ approved  │ 32 min   │ Resolve  │
└──────────┴──────────────┴───────────┴──────────┴──────────┘
 Filters: [status] [step] [age] [exception]    [Refresh]
```

Information hierarchy: exception and age before aggregate throughput. Identifiers should be non-PHI aliases in the queue.

## 3. Clinician review: evidence beside draft

```text
┌──────────────────────────────┬──────────────────────────────┐
│ SOURCE FACTS                 │ PROPOSED PATIENT MESSAGE     │
│ Diagnoses: …                 │ Dear …                       │
│ Prescriptions: …             │ [draft / translation]        │
│ Existing medications: …      │                              │
│                              │ Changes since prior attempt: │
│ SAFETY / QUALITY             │ [highlighted diff]           │
│ ! Interaction warning       │                              │
│ ✓ Readability: pass          │                              │
│ ✓ Completeness: pass         │                              │
│ ✓ Grounding: pass            │                              │
│ ! PHI scan: inspect match    │                              │
├──────────────────────────────┴──────────────────────────────┤
│ Decision rationale required for override/rejection          │
│ [Request revision] [Escalate]             [Approve & sign]  │
└─────────────────────────────────────────────────────────────┘
```

Why: `approve.ts` currently prints draft, compliance fields, and warnings sequentially. A two-pane design reduces memory load and makes exceptions prominent. Approval must never be the visually dominant default when evidence is incomplete.

## 4. Failed evaluation / bounded retry

```text
┌──────────────────────────────────────────────────────────┐
│ Quality gate failed · Attempt 2 of 2                     │
│                                                          │
│ Completeness 0.78   Missing: medication warning          │
│ Grounding 0.82      Unsupported claim highlighted        │
│ Readability 9.4     Target used by demo: grade ≤ 8       │
│                                                          │
│ Automatic regeneration limit reached.                    │
│ [Open lineage] [Route to clinician with warnings]        │
└──────────────────────────────────────────────────────────┘
```

Thresholds shown are illustrative unless read from the case's actual eval report. Never convert unavailable evidence to a green state.

## 5. Audit and lineage

```text
┌──────────────────────────────────────────────────────────┐
│ Case lineage                                             │
│ 09:01 ingest       automation  fields: patientId,…       │
│ 09:02 draft        Gemini      external PHI: yes         │
│ 09:02 translate    Gemini      external PHI: yes         │
│ 09:03 interaction  rules       external PHI: no          │
│ 09:03 pre-checks   automation  external PHI: no          │
│ 09:04 eval         Gemini      external PHI: yes         │
│ 09:12 approval     clinician   decision: approved        │
│ 09:13 email        Resend      result: delivered*        │
│                                                          │
│ *Delivery provider result; not proof patient understood. │
│ [Export evidence] [View policy version]                  │
└──────────────────────────────────────────────────────────┘
```

This extends the audit shape in [`src/automation/hipaa-audit.ts`](../../src/automation/hipaa-audit.ts) with policy/version and integrity concepts that are roadmap hypotheses.

## 6. Empty/loading/error states

```text
EMPTY QUEUE                  LOADING CASE
┌──────────────────────┐     ┌──────────────────────────┐
│ No cases match.      │     │ Loading source + lineage │
│ [Clear filters]      │     │ Do not review yet.       │
└──────────────────────┘     └──────────────────────────┘

EVIDENCE ERROR
┌──────────────────────────────────────────────────────────┐
│ Review blocked: eval report unavailable                  │
│ Approval is disabled until evidence is restored or an    │
│ authorized exception process is completed.               │
│ [Retry read] [Open incident/runbook]                     │
└──────────────────────────────────────────────────────────┘
```

## Workflow

```mermaid
flowchart TD
  A[Visit data ingested] --> B[Draft + translate + rules in parallel]
  B --> C[Deterministic pre-checks]
  C --> D[Grounding and tone eval]
  D --> E{Gates pass?}
  E -- No, attempts remain --> F[Regenerate with feedback]
  F --> C
  E -- No, limit reached --> G[Clinician review with warnings]
  E -- Yes --> G
  G --> H{Decision}
  H -- Revise --> F
  H -- Escalate --> I[Authorized exception path]
  H -- Approve --> J[Compile evidence and send]
  J --> K[Observe delivery result]
```

## Accessibility and responsive notes

- Never encode pass/fail solely with red/green; use text, icon, and severity.
- Preserve table relationships and heading structure for screen readers.
- Support keyboard-only review with deliberate focus before approval.
- Require confirmation and rationale for overrides; do not use modal traps.
- On narrow screens, show source facts and warnings before draft actions.
- Provide a plain-language patient preview and language metadata; test right-to-left layouts before supporting them.
- Mark all timestamps with timezone and expose machine-readable values.
