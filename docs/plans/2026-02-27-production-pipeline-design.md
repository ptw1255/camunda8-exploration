# Production Pipeline Enhancement — Design Doc

## Goal

Evolve the Healthcare Patient Communication Pipeline from a demo into a production-representative workflow across 3 pillars: LLM vs Automation split, LLM Evals as quality gates, and HIPAA auditability.

## Pillar 1: LLM vs Automation Split

Not everything needs an LLM. The pipeline should use deterministic automation where reliability matters and LLM where reasoning/language is needed.

| Task | Method | Rationale |
|------|--------|-----------|
| Drug interaction check | **Rules engine** (JSON lookup) | Known facts, not opinions. LLM hallucination here is dangerous. |
| PHI pattern scan | **Regex/pattern matching** | SSN, MRN, insurance ID formats are deterministic patterns. |
| Readability scoring | **Flesch-Kincaid algorithm** | It's a formula, not a judgment call. |
| Completeness check | **String matching** against source data | Does draft mention every Rx, Dx, warning? Deterministic. |
| Draft summary | **LLM** (Gemini) | Creative language generation requires language understanding. |
| Translation | **LLM** (Gemini) | Nuanced medical translation needs contextual understanding. |
| Grounding + tone eval | **LLM** (Gemini) | Detecting hallucinations and assessing empathy requires reasoning. |

Story: 3 of 7 checks use LLM. The other 4 are pure automation. Right tool for the job.

### Drug Interaction Rules Engine

- `src/rules/drug-interactions.json` — known interaction pairs, severity, warnings
- Cross-reference all medications (existing + new prescriptions)
- Returns: `{ interactions, severity, warnings, source: "rules-engine" }`
- No external API call — important for HIPAA audit (PHI stays local)

### PHI Pattern Scanner

- `src/automation/phi-scanner.ts`
- Regex patterns: SSN (`\d{3}-\d{2}-\d{4}`), MRN formats, insurance IDs, raw ICD/CPT codes
- Scans draft summary text
- Returns: `{ clean: boolean, patternsFound: [] }`

### Flesch-Kincaid Readability

- `src/automation/readability.ts`
- Deterministic: syllable count, word count, sentence count → grade level
- Returns: `{ gradeLevel: number, passed: boolean }` (threshold: grade 8)

### Completeness Checklist

- `src/automation/completeness.ts`
- Checks draft mentions: every drug name, every diagnosis (plain language), every drug interaction warning
- Returns: `{ mentioned: [], missing: [], score: number }` (threshold: 0.9)

## Pillar 2: LLM Evals as Quality Gates

### Eval Scores

Two LLM-based evals that automation can't do:

- **Factual grounding**: Is every claim in the draft traceable to the visit data? Score 0-1. (Detects hallucinations.)
- **Tone/empathy**: Is the communication warm, reassuring, culturally sensitive? Pass/fail with notes.

Combined with the 4 automated checks, the full eval suite is:

| Eval | Method | Threshold |
|------|--------|-----------|
| Readability | Flesch-Kincaid | ≤ grade 8 |
| Completeness | String matching | ≥ 0.9 |
| PHI scan | Regex | clean (no patterns found) |
| Factual grounding | LLM eval | ≥ 0.85 |
| Tone/empathy | LLM eval | pass |

### Auto-Regeneration Loop

When any eval fails:

1. **Attempt 1 fails** → automatic regeneration. Draft-summary agent receives eval feedback as context. No human involved.
2. **Attempt 2 fails** → escalates to clinician. Flagged: "Failed eval after 2 attempts, requires manual review." Clinician sees all scores.
3. **Either attempt passes** → normal clinician approval (still required, but not flagged).

Process variable: `evalAttempts` tracks which attempt we're on. Thresholds stored as process variables (`readabilityMax`, `completenessMin`, `groundingMin`) so they're tunable without code changes.

### Key Design: No LLM Memory

Each LLM call is stateless. Camunda holds context (attempt number, previous scores, feedback), not the LLM. The agent is a pure function — visit data + feedback in, draft out. No conversation history, no context window drift. The orchestration layer is the memory.

## Pillar 3: HIPAA Audit Trail

### Per-Step Audit Entries

Every worker writes a structured audit entry to a `hipaaAudit` process variable:

```json
{
  "step": "draft-summary",
  "timestamp": "2026-02-27T20:29:53Z",
  "type": "llm",
  "model": "gemini-2.5-flash",
  "phiAccessed": ["patientName", "diagnoses", "prescriptions", "visitNotes"],
  "phiSentToExternalService": true,
  "externalService": "Google Gemini API",
  "action": "Generated patient-facing summary",
  "attempt": 1
}
```

Each entry tracks: what PHI was accessed, whether it left the system, which service received it, and whether the step was LLM or automation.

### Final HIPAA Compliance Report

Compiled at the end of the process as `hipaaComplianceReport`:

```json
{
  "processInstanceKey": "...",
  "patientId": "P-67890",
  "summary": {
    "totalSteps": 9,
    "llmSteps": 3,
    "automationSteps": 6,
    "phiSentToExternalServices": ["Google Gemini API"],
    "phiNeverSentExternally": ["patientId", "existingMedications"],
    "evalScores": { "readability": 6.8, "completeness": 0.95, "grounding": 0.92, "tone": "pass", "phiPatternScan": "clean" },
    "evalAttempts": 1,
    "clinicianApproved": true
  },
  "flags": [
    "PHI sent to Google Gemini API — ensure BAA is in place"
  ]
}
```

Visible in Operate by clicking on the completed process instance and reading variables. No separate UI.

## Updated BPMN Flow

```
[Visit Completed]
  → [Ingest + Validate Visit Data]            (automation)
  → ══ Parallel Gateway ══
      → [Draft Summary]                        (LLM)
      → [Translate to Patient Language]         (LLM)
      → [Drug Interaction Check — Rules Engine] (automation)
    ══ Join ══
  → [Automated Pre-Checks]                     (automation)
      • Flesch-Kincaid readability
      • Completeness checklist
      • PHI pattern scan
  → [LLM Eval: Grounding + Tone]               (LLM)
  → [Compile Eval Report]                       (automation)
  → <Meets Benchmark?>
      → Yes → [Clinician Approval]
      → No  → <Attempt ≤ 1?>
                → Yes → [Auto-Regenerate Draft] → back to [Automated Pre-Checks]
                → No  → [Clinician Approval] (flagged: failed after 2 attempts)
  → <Approved?>
      → Yes → [Compile HIPAA Audit Report]      (automation)
              → [Send to Patient via Email]
      → No  → [Revise Draft with Feedback] → back to [Automated Pre-Checks]
```

## Architecture Notes

- All new automation modules go in `src/automation/`
- Drug interaction rules go in `src/rules/drug-interactions.json`
- LLM eval agent goes in `src/agents/eval.ts`
- HIPAA audit logic goes in `src/automation/hipaa-audit.ts`
- BPMN updated to v4 with new service tasks and gateways
- Feature branch → PR → merge to main
