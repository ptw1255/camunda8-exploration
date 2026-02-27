# Healthcare Patient Communication Pipeline

**Camunda 8 as an AI Agent Orchestration Layer** — a demo showing how BPMN process orchestration brings governance, compliance, and visibility to multi-agent AI systems.

Built entirely by **Claude Code** (Anthropic's CLI agent) as the development agent, using **Google Gemini** as the runtime AI model powering the patient-facing agents.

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
(Gemini)  Language    (Gemini)
          (Gemini)
   │         │         │
  ══ Join Gateway ══
        │
  [Compliance Review]  ← AI governance gate (Gemini)
        │
  <Passed?> ──No──→ [Clinician Approval] (flagged)
        │ Yes
  [Clinician Approval] ← human-in-the-loop (Tasklist)
        │
  <Approved?> ──No──→ [Revise with feedback] → back to Compliance
        │ Yes
  [Send to Patient via Email]  ← delivered via Resend API
```

## Architecture

```
┌──────────────────────────────────────────────────┐
│          Camunda 8 (Self-Managed)                │
│  Zeebe (engine) + Operate (monitor) + Tasklist   │
└────────────────────┬─────────────────────────────┘
                     │ gRPC
┌────────────────────▼─────────────────────────────┐
│           Node.js Zeebe Workers                  │
│                                                  │
│  ingest-visit-data    draft-summary (LangChain)  │
│  translate (LangChain)                           │
│  check-drug-interactions (LangChain)             │
│  compliance-review (LangChain)                   │
│  send-to-patient (Resend email)                  │
└──────────┬─────────────────────────┬─────────────┘
           │                         │
┌──────────▼──────────┐   ┌─────────▼───────────┐
│  Google Gemini API  │   │    Resend API        │
│  (gemini-2.5-flash) │   │  (email delivery)    │
└─────────────────────┘   └─────────────────────┘
```

## Tech Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Process orchestration | Camunda 8 (Zeebe) | Enforces workflow, compliance gates, audit trail |
| Process monitoring | Camunda Operate | Dashboard for all running processes |
| Human approval | Camunda Tasklist | Clinician reviews and approves communications |
| AI agent framework | LangChain | Structured LLM calls with typed output (Zod schemas) |
| Runtime LLM | Google Gemini (2.5-flash) | Powers drafting, translation, drug checks, compliance |
| Development agent | Claude Code (Anthropic) | Built the entire project — code, BPMN, architecture |
| Email delivery | Resend | Sends final approved communication to patient via email |
| Workers | Node.js / TypeScript | Connects BPMN tasks to LangChain agents |
| Infrastructure | Docker or local install | Runs Camunda 8 self-managed |

## Key Features Demonstrated

| Camunda Feature | What It Shows |
|----------------|---------------|
| **Parallel Gateway** | 3 AI agents (draft, translate, drug check) run simultaneously |
| **Exclusive Gateway** | Conditional routing based on compliance review results |
| **User Task** | Clinician must approve before communication is sent (visible in Tasklist) |
| **Retry / Loop** | Rejected drafts loop back with clinician feedback |
| **Service Tasks** | Each task calls a LangChain agent via a Zeebe worker |
| **Operate Dashboard** | Full visibility into where every process instance stands |
| **Audit Trail** | Every variable, decision, and timestamp stored in Zeebe |

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Google Gemini API key](https://aistudio.google.com/apikey) (paid plan recommended — free tier has strict rate limits)
- [Resend API key](https://resend.com) (free tier — 100 emails/day)
- A running Camunda 8 instance (local self-managed or Docker)

## Quick Start

```bash
# 1. Clone the repo
git clone https://github.com/ptw1255/camunda8-exploration.git
cd camunda8-exploration

# 2. Install dependencies
npm install

# 3. Set your API keys
cp .env.example .env
# Edit .env and add your GOOGLE_API_KEY and RESEND_API_KEY
# Set PATIENT_EMAIL to the recipient address

# 4. Start Camunda 8 (if not already running)
npm run docker:up
# Wait ~60-90 seconds for services to be healthy

# 5. Deploy the BPMN process
npm run deploy

# 6. Start the AI agent workers
npm run start:workers

# 7. (In another terminal) Start a patient communication
npm run start:process

# 8. Approve in Tasklist
# Open http://localhost:8080/tasklist (login: demo/demo)
# Find the "Clinician Approval" task and complete it
```

**Dashboards:**
- **Operate** (process visualization): http://localhost:8080/operate
- **Tasklist** (human approval): http://localhost:8080/tasklist
- Login: `demo` / `demo`

## The Compliance Story

This is the core argument for Camunda as an agent orchestration tool:

1. **The BPMN diagram IS the governance policy** — auditors can read it, regulators can review it, compliance teams can validate it. No black-box agent chains.

2. **Compliance gates are enforced by the engine** — the compliance review agent _cannot_ be skipped. It's not a suggestion, it's an enforced process step.

3. **Human approval is a first-class concept** — the clinician approval User Task means Camunda literally will not proceed until a human signs off. No "auto-approve" loophole.

4. **Full audit trail out of the box** — every process variable, every decision, every timestamp is stored in Zeebe and visible in Operate. No custom logging needed.

5. **Failure handling is built in** — if an agent fails, Camunda handles retries, timeouts, and escalation. If a draft is rejected, it loops back with feedback automatically.

## How It Was Built

This entire project — architecture, BPMN diagram, all TypeScript code, Docker configuration, and documentation — was built by **Claude Code** (Anthropic's AI coding agent) in a single interactive session. The human provided direction and decisions; Claude Code wrote all the code.

The AI agents themselves use **Google Gemini 2.5 Flash** via LangChain's provider-agnostic abstraction. Swapping to a different LLM provider (Claude, GPT-4, etc.) is a 2-line change per agent file thanks to LangChain.

## Project Structure

```
├── bpmn/                          # BPMN process diagrams
│   └── patient-communication.bpmn
├── docker/                        # Camunda 8 Docker Compose
│   ├── docker-compose.yaml
│   └── .env
├── src/
│   ├── agents/                    # LangChain AI agents (Gemini)
│   │   ├── draft-summary.ts       # Generates patient-friendly visit summary
│   │   ├── translate.ts           # Translates to patient's language
│   │   ├── drug-interaction-check.ts  # Checks drug interactions
│   │   └── compliance-review.ts   # PHI, readability, accuracy checks
│   ├── workers/                   # Zeebe job workers
│   │   └── index.ts               # All 6 workers registered here
│   ├── types/                     # TypeScript type definitions
│   │   └── process-variables.ts
│   ├── data/                      # Sample data
│   │   └── sample-visit.ts
│   ├── deploy.ts                  # BPMN deployment script
│   ├── start-process.ts           # Process instance starter
│   ├── approve.ts                 # Clinician approval CLI (alternative to Tasklist)
│   └── index.ts                   # Usage banner
├── docs/plans/                    # Design and implementation docs
├── .env.example                   # Environment variable template
└── README.md
```

## License

MIT
