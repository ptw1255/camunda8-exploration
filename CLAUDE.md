# CLAUDE.md — Healthcare Patient Communication Pipeline

## Project Overview

Camunda 8 AI agent orchestration demo. BPMN orchestrates 4 Gemini-powered agents (draft summary, translate, drug interaction check, compliance review) with a human-in-the-loop clinician approval step. Node.js/TypeScript workers connect to Zeebe via gRPC.

## Startup Guide

### What You Need Before Starting

1. **Camunda 8 running** — either:
   - Local self-managed install (Zeebe on port 26500, REST API on port 8080)
   - Or via Docker: `npm run docker:up` (wait ~90 seconds)
2. **Google Gemini API key** (paid plan) — get one at https://aistudio.google.com/apikey
3. **Node.js 18+** installed

### Step-by-Step Startup

```bash
# 1. Install dependencies (if first time or after pulling)
npm install

# 2. Create .env from template (if it doesn't exist)
cp .env.example .env
# Then add your GOOGLE_API_KEY to .env

# 3. Start Camunda (skip if already running on localhost:26500)
npm run docker:up

# 4. Deploy the BPMN process to Zeebe
npm run deploy

# 5. Start the workers (keep this terminal open)
npm run start:workers

# 6. In another terminal — start a process instance
npm run start:process

# 7. Open Tasklist to approve: http://localhost:8080/tasklist (demo/demo)
```

### Verify It's Working

- Workers print `All workers registered. Waiting for jobs...`
- `npm run start:process` prints the process instance key
- Operate (http://localhost:8080/operate) shows the process on the BPMN diagram
- Tasklist (http://localhost:8080/tasklist) shows "Clinician Approval" task after agents complete

### Shutdown

```bash
# Stop workers: Ctrl+C in the workers terminal
# Stop Camunda Docker (if using Docker):
npm run docker:down
```

## Tech Stack

- **Runtime**: Node.js / TypeScript (CommonJS, ES2022 target)
- **Camunda SDK**: `@camunda8/sdk` — Zeebe gRPC client for workers + deployment
- **LLM**: Google Gemini 2.5 Flash via `@langchain/google-genai`
- **LangChain**: `@langchain/core` for message types, structured output with Zod schemas
- **Process Engine**: Camunda 8 / Zeebe (self-managed, basic auth: demo/demo)

## Key Architecture Decisions

- **Camunda orchestrates, Gemini thinks**: Camunda handles process flow, retries, audit trail, human-in-the-loop. Gemini handles NLP tasks (drafting, translating, compliance checking).
- **Structured output everywhere**: All agents use `model.withStructuredOutput(zodSchema)` — no freeform text parsing.
- **Provider-agnostic via LangChain**: Switching LLM providers is a 2-line change per agent (import + model name). Originally built for Claude/Anthropic, switched to Gemini in one session.
- **User tasks via Camunda Tasklist**: The BPMN user task uses `<zeebe:userTask />` extension so it appears in Camunda Tasklist (not handled by Zeebe workers). There's also a CLI alternative in `src/approve.ts`.
- **`as any` casts at SDK boundary**: The Camunda SDK's `job.complete()` expects a `JSONDoc` type that doesn't match our typed interfaces. We cast at the boundary only.

## File Map

| Path | Purpose |
|------|---------|
| `bpmn/patient-communication.bpmn` | BPMN process definition (deploy with `npm run deploy`) |
| `src/agents/draft-summary.ts` | Generates patient-friendly visit summary |
| `src/agents/translate.ts` | Translates content to patient's preferred language |
| `src/agents/drug-interaction-check.ts` | Checks drug interactions between all medications |
| `src/agents/compliance-review.ts` | Reviews for PHI exposure, readability, medical accuracy |
| `src/workers/index.ts` | All 6 Zeebe workers (ingest, draft, translate, drug-check, compliance, send) |
| `src/types/process-variables.ts` | TypeScript interfaces for all process variables |
| `src/data/sample-visit.ts` | Sample patient data (Maria Garcia, Spanish, respiratory infection) |
| `src/deploy.ts` | Deploys BPMN to Zeebe |
| `src/start-process.ts` | Creates a new process instance with sample data |
| `src/approve.ts` | CLI-based clinician approval (alternative to Tasklist UI) |
| `.env.example` | Template for environment variables |
| `docker/` | Camunda 8 Docker Compose files (port 9601 for monitoring, not 9600) |

## Environment Variables

Stored in `.env` (not committed). Template in `.env.example`.

```
GOOGLE_API_KEY=           # Required — Gemini API key (paid plan recommended)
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
| `npm run start:workers` | `ts-node src/workers/index.ts` | Start all 6 Zeebe workers |
| `npm run start:process` | `ts-node src/start-process.ts` | Create a process instance with sample data |
| `npm run approve` | `ts-node src/approve.ts` | CLI clinician approval (alternative to Tasklist) |
| `npm run docker:up` | `docker compose ...` | Start Camunda 8 in Docker |
| `npm run docker:down` | `docker compose ...` | Stop Camunda 8 Docker |

## BPMN Process Flow

Process ID: `patient-communication-process`

1. **Start** → Ingest Visit Data (service task)
2. **Parallel Gateway** → Draft Summary + Translate + Drug Interaction Check (all run concurrently)
3. **Join Gateway** → Compliance Review (checks PHI, readability, medical accuracy)
4. **Compliance Gateway** → Both pass and fail route to Clinician Approval (fail is flagged)
5. **Clinician Approval** → User task visible in Camunda Tasklist
6. **Approved Gateway** → If approved: Send to Patient → End. If rejected: Revise Draft → back to Compliance Review

Gateway conditions (FEEL expressions):
- `= complianceReview.passed = false` → routes compliance failures to clinician (flagged)
- `= clinicianDecision.approved = false` → routes rejections to revision loop

## Common Issues

- **Gemini 429 rate limit**: Free tier has very low quotas. Use a paid API key.
- **Model not found (404)**: Gemini models get deprecated. Check current model names at https://ai.google.dev/gemini-api/docs/models and update the `model:` field in each agent file.
- **Port 26500 conflict**: Another Zeebe/Java process may be using it. Check with `lsof -i :26500`.
- **Workers not picking up jobs**: Make sure `npm run deploy` was run after any BPMN changes. Workers must be restarted after code changes.
- **Task not showing in Tasklist**: The BPMN user task needs `<zeebe:userTask />` in extension elements (not the old Zeebe worker-based approach).
- **Docker port 9600 conflict**: The docker-compose.yaml maps monitoring to port 9601 to avoid conflicts with local Zeebe installs.

## Coding Conventions

- All agents follow the same pattern: create model → define Zod schema → `model.withStructuredOutput(schema)` → export async function
- Workers are all registered in a single file (`src/workers/index.ts`)
- AI workers have 60-second timeouts
- Process variables use the `ProcessVariables` interface from `src/types/process-variables.ts`
- Use `as any` casts only at the Camunda SDK boundary (job.complete), never inside agent logic
