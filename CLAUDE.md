# CLAUDE.md — Healthcare Patient Communication Pipeline

## Project Overview

Camunda 8 AI agent orchestration demo with production-grade features. BPMN orchestrates 3 LLM agents (draft summary, translate, grounding/tone eval) and 7 automation workers (ingest, drug interaction rules engine, readability check, completeness check, PHI scan, eval report compilation, HIPAA audit report) with a human-in-the-loop clinician approval step. Includes auto-regeneration loop when eval fails. Once approved, the final communication is emailed to the patient via Resend. Node.js/TypeScript workers connect to Zeebe via gRPC.

## Startup Guide

### What You Need Before Starting

1. **Camunda 8 running** — either:
   - Local self-managed install (Zeebe on port 26500, REST API on port 8080)
   - Or via Docker: `npm run docker:up` (wait ~90 seconds)
2. **Google Gemini API key** (paid plan) — get one at https://aistudio.google.com/apikey
3. **Resend API key** (free tier) — get one at https://resend.com
4. **Node.js 18+** installed

### Step-by-Step Startup

```bash
# 1. Install dependencies (if first time or after pulling)
npm install

# 2. Create .env from template (if it doesn't exist)
cp .env.example .env
# Then add your GOOGLE_API_KEY, RESEND_API_KEY, and PATIENT_EMAIL to .env

# 3. Start Camunda (skip if already running on localhost:26500)
npm run docker:up

# 4. Deploy the BPMN process to Zeebe
npm run deploy

# 5. Start the workers (keep this terminal open)
npm run start:workers

# 6. In another terminal — start a process instance
npm run start:process

# 7. Watch worker logs for eval flow + auto-regen
# 8. Open Tasklist to approve: http://localhost:8080/tasklist (demo/demo)
```

### Verify It's Working

- Workers print `All 10 workers registered. Waiting for jobs...`
- `npm run start:process` prints the process instance key
- Worker logs show the full pipeline: ingest → parallel agents → pre-checks → eval → eval gateway → clinician → HIPAA report → email
- Operate (http://localhost:8080/operate) shows the process on the BPMN diagram
- Tasklist (http://localhost:8080/tasklist) shows "Clinician Approval" task
- After approval, check inbox for the email from `onboarding@resend.dev`

## Tech Stack

- **Runtime**: Node.js / TypeScript (CommonJS, ES2022 target)
- **Camunda SDK**: `@camunda8/sdk` — Zeebe gRPC client for workers + deployment
- **LLM**: Google Gemini 2.5 Flash via `@langchain/google-genai`
- **LangChain**: `@langchain/core` for message types, structured output with Zod schemas
- **Email**: Resend (`resend` npm package) — sends final approved communication to patient
- **Process Engine**: Camunda 8 / Zeebe (self-managed, basic auth: demo/demo)

## Key Architecture Decisions

- **LLM vs Automation split**: Only 3 of 10 workers use LLM (draft, translate, eval). The other 7 use deterministic automation (rules engine, Flesch-Kincaid, regex, string matching).
- **Stateless LLM calls**: Each LLM call is a pure function. Camunda holds all context (attempt count, feedback, previous scores). No conversation history, no context window drift.
- **Auto-regeneration loop**: Eval failure on attempt 1 triggers automatic redraft with targeted feedback. Failure on attempt 2 escalates to clinician (flagged).
- **HIPAA audit trail**: Every worker appends a structured audit step. At process end, a compliance report is compiled as a process variable.
- **Structured output everywhere**: All agents use `model.withStructuredOutput(zodSchema)` — no freeform text parsing.
- **User tasks via Camunda Tasklist**: The BPMN user task uses `<zeebe:userTask />` extension so it appears in Camunda Tasklist.
- **`as any` casts at SDK boundary**: The Camunda SDK's `job.complete()` expects a `JSONDoc` type that doesn't match our typed interfaces. We cast at the boundary only.

## File Map

| Path | Purpose |
|------|---------|
| `bpmn/patient-communication.bpmn` | BPMN process definition v4 (eval gates + auto-regen loop) |
| `src/agents/draft-summary.ts` | LLM: Generates patient-friendly visit summary |
| `src/agents/translate.ts` | LLM: Translates content to patient's preferred language |
| `src/agents/eval.ts` | LLM: Evaluates factual grounding and tone/empathy |
| `src/automation/drug-interaction-rules.ts` | Automation: Deterministic drug interaction rules engine |
| `src/automation/readability.ts` | Automation: Flesch-Kincaid grade level scoring |
| `src/automation/completeness.ts` | Automation: Checks all Rx/Dx/warnings are mentioned |
| `src/automation/phi-scanner.ts` | Automation: Regex scan for PHI patterns (SSN, MRN, etc.) |
| `src/automation/pre-checks.ts` | Automation: Orchestrates readability + completeness + PHI scan |
| `src/automation/hipaa-audit.ts` | Automation: Audit step creation + HIPAA report compilation |
| `src/rules/drug-interactions.json` | Data: Known drug interaction pairs + side effects |
| `src/workers/index.ts` | All 10 Zeebe workers (7 automation + 3 LLM) |
| `src/types/process-variables.ts` | TypeScript interfaces for all process variables |
| `src/data/sample-visit.ts` | 3 sample patients (Maria Garcia, James Thompson, Anh Nguyen) |
| `src/deploy.ts` | Deploys BPMN to Zeebe |
| `src/start-process.ts` | Creates a new process instance with sample data |
| `src/approve.ts` | CLI-based clinician approval (alternative to Tasklist UI) |
| `.env.example` | Template for environment variables |

## Environment Variables

Stored in `.env` (not committed). Template in `.env.example`.

```
GOOGLE_API_KEY=           # Required — Gemini API key (paid plan recommended)
RESEND_API_KEY=           # Required — Resend email API key (free tier: 100 emails/day)
PATIENT_EMAIL=            # Required — recipient email for the final communication
ZEEBE_GRPC_ADDRESS=localhost:26500
ZEEBE_REST_ADDRESS=http://localhost:8080/v2
CAMUNDA_AUTH_STRATEGY=BASIC
CAMUNDA_BASIC_AUTH_USERNAME=demo
CAMUNDA_BASIC_AUTH_PASSWORD=demo
```

## npm Scripts

| Script | Command | What It Does |
|--------|---------|--------------|
| `npm run deploy` | `ts-node src/deploy.ts` | Deploy BPMN to Zeebe |
| `npm run start:workers` | `ts-node src/workers/index.ts` | Start all 10 Zeebe workers |
| `npm run start:process` | `ts-node src/start-process.ts` | Create a process instance with sample data |
| `npm run approve` | `ts-node src/approve.ts` | CLI clinician approval (alternative to Tasklist) |
| `npm run docker:up` | `docker compose ...` | Start Camunda 8 in Docker |
| `npm run docker:down` | `docker compose ...` | Stop Camunda 8 Docker |

## BPMN Process Flow

Process ID: `patient-communication-process` (v4)

1. **Start** → Ingest Visit Data (automation)
2. **Parallel Gateway** → Draft Summary (LLM) + Translate (LLM) + Drug Interaction Rules (automation)
3. **Join Gateway** → Automated Pre-Checks (readability, completeness, PHI scan)
4. **LLM Eval** → Grounding score + tone assessment
5. **Compile Eval Report** → All scores merged
6. **Eval Gateway** → If passed: Clinician Approval. If failed: check attempt count.
7. **Attempt Gateway** → First failure: Auto-Regenerate Draft → back to Pre-Checks. Second failure: Clinician Approval (flagged).
8. **Clinician Approval** → User task visible in Tasklist
9. **Approved Gateway** → If approved: Compile HIPAA Report → Send to Patient → End. If rejected: Revise Draft → back to Pre-Checks.

Gateway conditions (FEEL expressions):
- `= evalReport.overallPassed = false` → routes eval failures to attempt check
- `= evalAttempts < 2` → routes first failure to auto-regeneration
- `= clinicianDecision.approved = false` → routes rejections to revision loop

## Common Issues

- **Gemini 429 rate limit**: Free tier has very low quotas. Use a paid API key.
- **Model not found (404)**: Gemini models get deprecated. Check current model names at https://ai.google.dev/gemini-api/docs/models and update the `model:` field in each agent file.
- **Port 26500 conflict**: Another Zeebe/Java process may be using it. Check with `lsof -i :26500`.
- **Workers not picking up jobs**: Make sure `npm run deploy` was run after any BPMN changes. Workers must be restarted after code changes.
- **Task not showing in Tasklist**: The BPMN user task needs `<zeebe:userTask />` in extension elements.
- **Stale process instances**: Old instances can cause worker errors. Cancel via Operate or REST API: `POST /v2/process-instances/{key}/cancellation`.
- **Email not arriving**: Resend free tier only sends to your account email. Check spam — sender is `onboarding@resend.dev`.
- **Auto-regen loop**: If both attempts fail, the process escalates to clinician with all eval scores visible. This is by design.

## Coding Conventions

- All agents follow the same pattern: create model → define Zod schema → `model.withStructuredOutput(schema)` → export async function
- Automation modules are pure functions in `src/automation/` — no side effects, no LLM calls
- Workers are all registered in a single file (`src/workers/index.ts`)
- Every worker appends a HIPAA audit step via `createAuditStep()` + `appendAuditStep()`
- AI workers have 60-second timeouts
- Process variables use the `ProcessVariables` interface from `src/types/process-variables.ts`
- Use `as any` casts only at the Camunda SDK boundary (job.complete), never inside agent logic
