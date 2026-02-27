# Healthcare Patient Communication Pipeline

**Camunda 8 as an AI Agent Orchestration Layer** — a demo showing how BPMN process orchestration brings governance, compliance, and visibility to multi-agent AI systems.

## The Problem

AI agents are powerful but ungoverned. When you chain multiple LLM agents together — drafting content, checking compliance, translating — there's no built-in way to enforce that a human reviews the output, that compliance checks can't be skipped, or that every decision is auditable.

## The Solution

Use **Camunda 8** as the orchestration layer. The BPMN diagram _is_ the governance policy. Compliance gates are enforced by the engine, not by hope. Every agent action is logged. Human-in-the-loop approval is a first-class concept.

## What This Demo Does

After a doctor visit, the system automatically generates a personalized post-visit summary and care instructions for the patient — in their preferred language, with drug interaction warnings, compliance-checked, and clinician-approved.

```
[Visit Completed]
        │
  [Ingest Visit Data]
        │
  ══ Parallel Gateway ══
   │         │         │
   ▼         ▼         ▼
 Draft    Translate   Check Drug
 Summary  to Patient  Interactions
(Claude)  Language    (Claude)
          (Claude)
   │         │         │
  ══ Join Gateway ══
        │
  [Compliance Review]  ← automated governance gate
        │
  <Passed?> ──No──→ [Flagged for Manual Review]
        │ Yes
  [Clinician Approval] ← human-in-the-loop
        │
  <Approved?> ──No──→ [Revise with feedback]
        │ Yes
  [Send to Patient]
```

## Architecture

```
┌──────────────────────────────────────────────────┐
│              Camunda 8 (Docker)                  │
│  Zeebe (engine) + Operate (monitor) + Tasklist   │
└────────────────────┬─────────────────────────────┘
                     │ gRPC
┌────────────────────▼─────────────────────────────┐
│           Node.js Zeebe Workers                  │
│                                                  │
│  ingest-visit-data    draft-summary (LangGraph)  │
│  translate (LangGraph)                           │
│  check-drug-interactions (LangGraph)             │
│  compliance-review (LangGraph)                   │
│  send-to-patient                                 │
└────────────────────┬─────────────────────────────┘
                     │
          ┌──────────▼──────────┐
          │    Claude API       │
          │   (Anthropic)       │
          └─────────────────────┘
```

## Tech Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Process orchestration | Camunda 8 (Zeebe) | Enforces workflow, compliance gates, audit trail |
| Process monitoring | Camunda Operate | Dashboard for all running processes |
| Human approval | Camunda Tasklist | Clinician reviews and approves communications |
| AI agent framework | LangGraph (LangChain) | Structures agent reasoning and tool use |
| LLM | Claude (Anthropic) | Powers drafting, translation, compliance checking |
| Workers | Node.js / TypeScript | Connects BPMN tasks to LangGraph agents |
| Infrastructure | Docker Compose | Runs Camunda 8 locally |

## Key Features Demonstrated

| Camunda Feature | What It Shows |
|----------------|---------------|
| **Parallel Gateway** | 3 AI agents (draft, translate, drug check) run simultaneously |
| **Exclusive Gateway** | Conditional routing based on compliance review results |
| **User Task** | Clinician must approve before communication is sent |
| **Retry / Loop** | Rejected drafts loop back with clinician feedback |
| **Service Tasks** | Each task calls a LangGraph agent via a Zeebe worker |
| **Operate Dashboard** | Full visibility into where every process instance stands |
| **Audit Trail** | Every variable, decision, and timestamp stored in Zeebe |

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) (v20.10+)
- [Node.js](https://nodejs.org/) (v18+)
- [Anthropic API key](https://console.anthropic.com/)

## Quick Start

```bash
# 1. Clone the repo
git clone https://github.com/ptw1255/camunda8-exploration.git
cd camunda8-exploration

# 2. Install dependencies
npm install

# 3. Set your API key
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY

# 4. Start Camunda 8
npm run docker:up
# Wait ~60 seconds for services to be healthy

# 5. Deploy the BPMN process
npm run deploy

# 6. Start the AI agent workers
npm run start:workers

# 7. (In another terminal) Start the clinician approval handler
npm run approve

# 8. (In another terminal) Kick off a patient communication
npm run start:process
```

Then open http://localhost:8088/operate to watch the process execute in real-time.

## The Compliance Story

This is the core argument for Camunda as an agent orchestration tool:

1. **The BPMN diagram IS the governance policy** — auditors can read it, regulators can review it, compliance teams can validate it. No black-box agent chains.

2. **Compliance gates are enforced by the engine** — the compliance review agent _cannot_ be skipped. It's not a suggestion, it's an enforced process step.

3. **Human approval is a first-class concept** — the clinician approval User Task means Camunda literally will not proceed until a human signs off. No "auto-approve" loophole.

4. **Full audit trail out of the box** — every process variable, every decision, every timestamp is stored in Zeebe and visible in Operate. No custom logging needed.

5. **Failure handling is built in** — if an agent fails, Camunda handles retries, timeouts, and escalation. If a draft is rejected, it loops back with feedback automatically.

## Project Structure

```
├── bpmn/                          # BPMN process diagrams
│   └── patient-communication.bpmn
├── docker/                        # Camunda 8 Docker Compose
│   ├── docker-compose.yaml
│   └── .env
├── src/
│   ├── agents/                    # LangGraph AI agents
│   │   ├── draft-summary.ts
│   │   ├── translate.ts
│   │   ├── drug-interaction-check.ts
│   │   └── compliance-review.ts
│   ├── workers/                   # Zeebe job workers
│   │   └── index.ts
│   ├── types/                     # TypeScript type definitions
│   │   └── process-variables.ts
│   ├── data/                      # Sample data
│   │   └── sample-visit.ts
│   ├── deploy.ts                  # BPMN deployment script
│   ├── start-process.ts           # Process instance starter
│   └── approve.ts                 # Clinician approval CLI
├── docs/plans/                    # Design and implementation docs
└── README.md
```

## License

MIT
