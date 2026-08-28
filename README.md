# Healthcare Patient Communication Pipeline

**Camunda 8 as an AI Agent Orchestration Layer** — a production-representative demo showing how BPMN process orchestration brings governance, compliance, and visibility to multi-agent AI systems.

Built entirely by **Claude Code** (Anthropic's CLI agent) as the development agent, using **Google Gemini** as the runtime AI model powering the patient-facing agents.

## Product portfolio

The [product case study and management artifacts](docs/product/README.md) frame why governed orchestration matters, identify platform and clinical-operations users, analyze jobs and opportunity costs, map the value proposition, show workflow-specific wireframes, and define an evidence-gated roadmap. They distinguish repository-demonstrated behavior from assumptions; this project remains a production-representative demo, not a validated clinical system.

## The Problem

AI agents are powerful but ungoverned. When you chain multiple LLM agents together — drafting content, checking compliance, translating — there's no built-in way to enforce that a human reviews the output, that compliance checks can't be skipped, or that every decision is auditable.

## The Solution

Use **Camunda 8** as the orchestration layer. The BPMN diagram _is_ the governance policy. Compliance gates are enforced by the engine, not by hope. Every agent action is logged. Human-in-the-loop approval is a first-class concept.

## Three Production Pillars

### 1. LLM vs Automation Split

Not everything needs an LLM. The pipeline uses deterministic automation where reliability matters and LLM where reasoning/language is needed.

| Task | Method | Rationale |
|------|--------|-----------|
| Drug interaction check | **Rules engine** (JSON lookup) | Known facts, not opinions. LLM hallucination here is dangerous. |
| PHI pattern scan | **Regex/pattern matching** | SSN, MRN, insurance ID formats are deterministic patterns. |
| Readability scoring | **Flesch-Kincaid algorithm** | It's a formula, not a judgment call. |
| Completeness check | **String matching** | Does draft mention every Rx, Dx, warning? Deterministic. |
| Draft summary | **LLM** (Gemini) | Creative language generation requires language understanding. |
| Translation | **LLM** (Gemini) | Nuanced medical translation needs contextual understanding. |
| Grounding + tone eval | **LLM** (Gemini) | Detecting hallucinations and assessing empathy requires reasoning. |

**3 of 7 checks use LLM. The other 4 are pure automation.** Right tool for the job.

### 2. LLM Evals as Quality Gates

Automated pre-checks + LLM eval with an auto-regeneration loop:

| Eval | Method | Threshold | Why |
|------|--------|-----------|-----|
| Readability | Flesch-Kincaid | ≤ grade 8 | Patients have varying literacy levels — medical jargon causes confusion and non-compliance |
| Completeness | String matching | ≥ 0.9 | Every prescription, diagnosis, and high-severity drug warning must appear — missing info is a liability |
| PHI scan | Regex | clean (no patterns) | LLMs can leak SSNs, MRNs, or insurance IDs from context — catch it before it leaves the system |
| Factual grounding | LLM eval | ≥ 0.85 | LLMs hallucinate — the draft must only contain information present in the visit data |
| Tone/empathy | LLM eval | pass | Patients receiving diagnoses need warmth and clarity, not clinical detachment |

**Auto-regeneration loop**: If eval fails on the first attempt, the system automatically regenerates the draft with targeted feedback (no human involved). If it fails again, it escalates to the clinician flagged as "failed after 2 attempts."

### 3. HIPAA Audit Trail

Every worker writes a structured audit entry tracking: what PHI was accessed, whether it left the system, which service received it, and whether the step was LLM or automation. A final HIPAA compliance report is compiled as a process variable, visible in Operate.

### 4. Structured Email Template

The patient email is rendered using **React Email** — typed JSX components that compile to HTML. The template pulls from every stage of the pipeline:

| Section | Data Source |
|---------|-------------|
| Visit Summary | `draft-summary` worker (LLM-generated, quality-checked) |
| Medications Table | `visitData.prescriptions` + `existingMedications` |
| Drug Interaction Alerts | `drug-interaction-rules` worker (color-coded by severity) |
| Side Effect Warnings | Rules engine drug profiles |
| Translation | `translate` worker (conditional, if language != English) |
| Quality Scores | `compile-eval-report` worker (readability, completeness, accuracy) |
| Clinician Badge | Clinician approval step |

This means the email is only as good as the pipeline that feeds it — every section traces back to a governed, audited process step.

## Pipeline Flow

```
[Visit Completed]
  → [Ingest Visit Data]                        (automation)
  → ══ Parallel Gateway ══
      → [Draft Summary]                        (LLM — Gemini)
      → [Translate to Patient Language]         (LLM — Gemini)
      → [Drug Interaction Check — Rules Engine] (automation)
    ══ Join ══
  → [Automated Pre-Checks]                     (automation)
      • Flesch-Kincaid readability
      • Completeness checklist
      • PHI pattern scan
  → [LLM Eval: Grounding + Tone]               (LLM — Gemini)
  → [Compile Eval Report]                       (automation)
  → <Meets Benchmark?>
      → Yes → [Clinician Approval]
      → No  → <Attempt ≤ 1?>
                → Yes → [Auto-Regenerate Draft] → back to Pre-Checks
                → No  → [Clinician Approval] (flagged: failed after 2 attempts)
  → <Approved?>
      → Yes → [Compile HIPAA Report] → [Send to Patient via Email]
      → No  → [Revise Draft with Feedback] → back to Pre-Checks
```

## Architecture

```
┌──────────────────────────────────────────────────────────┐
│          Camunda 8 (Self-Managed)                        │
│  Zeebe (engine) + Operate (monitor) + Tasklist           │
└────────────────────┬─────────────────────────────────────┘
                     │ gRPC
┌────────────────────▼─────────────────────────────────────┐
│           Node.js Zeebe Workers (10 total)                │
│                                                          │
│  AUTOMATION (7):                                         │
│    ingest-visit-data, drug-interaction-rules,            │
│    automated-pre-checks, compile-eval-report,            │
│    compile-hipaa-report, auto-regenerate-draft,          │
│    send-to-patient (Resend)                              │
│                                                          │
│  LLM (3):                                                │
│    draft-summary, translate, llm-eval (all LangChain)    │
└──────────┬─────────────────────────┬─────────────────────┘
           │                         │
┌──────────▼──────────┐   ┌─────────▼───────────┐
│  Google Gemini API  │   │    Resend API        │
│  (gemini-2.5-flash) │   │  (email delivery)    │
└─────────────────────┘   └─────────────────────┘
```

## Tech Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Process orchestration | Camunda 8 (Zeebe) | Enforces workflow, eval gates, audit trail |
| Process monitoring | Camunda Operate | Dashboard for all running processes |
| Human approval | Camunda Tasklist | Clinician reviews and approves communications |
| AI agent framework | LangChain | Structured LLM calls with typed output (Zod schemas) |
| Runtime LLM | Google Gemini (2.5-flash) | Powers drafting, translation, and grounding/tone eval |
| Development agent | Claude Code (Anthropic) | Built the entire project — code, BPMN, architecture |
| Email template | React Email | Typed JSX components for structured, consistent patient emails |
| Email delivery | Resend | Sends final approved communication to patient via email |
| Drug interaction rules | JSON rules engine | Deterministic drug interaction checks (no LLM) |
| Quality checks | Flesch-Kincaid, regex, string matching | Automated readability, PHI scan, completeness |
| Workers | Node.js / TypeScript | 10 workers: 7 automation + 3 LLM |
| Metrics | Prometheus + prom-client | Worker latency, eval pass rates, pipeline throughput |
| Dashboard | Grafana | Pre-built 8-panel dashboard, auto-provisioned on startup |
| Testing | Jest + ts-jest | 71 unit tests across all automation modules |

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

# 8. Watch the worker logs — you'll see:
#    - Parallel agents running (draft, translate, drug-check-rules)
#    - Automated pre-checks (readability, completeness, PHI scan)
#    - LLM eval (grounding + tone)
#    - Auto-regen if eval fails, or clinician approval
#    - HIPAA compliance report compiled
#    - Email sent

# 9. If clinician approval is needed:
# Open http://localhost:8080/tasklist (login: demo/demo)
# Find the "Clinician Approval" task and complete it
```

**Dashboards:**
- **Operate** (process visualization): http://localhost:8080/operate
- **Tasklist** (human approval): http://localhost:8080/tasklist
- **Grafana** (pipeline metrics): http://localhost:3000
- **Prometheus** (raw metrics): http://localhost:9090
- Camunda login: `demo` / `demo` | Grafana login: `admin` / `admin` (or anonymous viewer)

## Sample Patients

The pipeline comes with 3 sample patient cases:

| Patient | Language | Complexity | Key Challenge |
|---------|----------|------------|---------------|
| Maria Garcia | Spanish | Simple | 1 diagnosis, 1 Rx, antibiotics |
| James Thompson | English | Complex | 3 diagnoses, insulin + 2 Rx, 3 existing meds |
| Anh Nguyen | Vietnamese | Mental health | Anxiety + insomnia, serotonin syndrome risk |

A random patient is selected each run. All three have been tested end-to-end.

## Testing

71 unit tests covering all deterministic automation modules. No mocks, no network, no Docker required.

```bash
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # Coverage report
```

| Module | Tests | What's Tested |
|--------|-------|---------------|
| Drug interaction rules | 12 | Per-patient interaction detection, severity classification, drug name normalization |
| Readability | 8 | Flesch-Kincaid scoring, grade boundaries, edge cases |
| Completeness | 10 | Rx/Dx mention tracking, score thresholds, key term extraction |
| PHI scanner | 11 | SSN, MRN, DOB, phone, email detection, CPT false positive filtering |
| Pre-checks | 5 | Integration of all 3 checks, pass/fail combinations |
| HIPAA audit | 15 | Audit step creation, immutable append, report compilation, compliance flags |
| Email template | 9 | HTML rendering, section content, conditional translation, quality scores |

## Observability

The pipeline exports Prometheus metrics from every worker, visualized in a pre-built Grafana dashboard.

```bash
npm run docker:up       # Starts Prometheus + Grafana alongside Camunda
npm run start:workers   # Workers expose metrics at http://localhost:9464/metrics
# Open http://localhost:3000 for the dashboard
```

**Metrics collected:**

| Metric | Type | What It Measures |
|--------|------|-----------------|
| `pipeline_worker_duration_seconds` | Histogram | Per-step latency, labeled by worker and type (LLM vs automation) |
| `pipeline_step_count_total` | Counter | Step execution counts |
| `pipeline_eval_result_total` | Counter | Pass/fail rates by eval dimension (readability, completeness, grounding, tone, PHI) |
| `pipeline_regen_attempts_total` | Counter | Auto-regeneration loop triggers |
| `pipeline_email_result_total` | Counter | Email delivery success/failure |
| `pipeline_active_processes` | Gauge | Currently running process instances |

**Dashboard panels:** Pipeline throughput, active processes, worker latency (p50/p95), LLM vs automation latency, eval pass rates, auto-regen count, email success rate, step type split.

## Project Structure

```
├── bpmn/                              # BPMN process diagrams
│   └── patient-communication.bpmn     # v4 — with eval gates + auto-regen loop
├── src/
│   ├── agents/                        # LLM agents (Gemini via LangChain)
│   │   ├── draft-summary.ts           # Generates patient-friendly visit summary
│   │   ├── translate.ts               # Translates to patient's language
│   │   └── eval.ts                    # Grounding + tone quality eval
│   ├── automation/                    # Deterministic automation modules (+ co-located tests)
│   │   ├── drug-interaction-rules.ts  # Rules engine (replaces LLM drug check)
│   │   ├── readability.ts             # Flesch-Kincaid grade level
│   │   ├── completeness.ts            # Checks all Rx/Dx/warnings mentioned
│   │   ├── phi-scanner.ts             # Regex scan for PHI patterns
│   │   ├── pre-checks.ts              # Orchestrates all 3 automated checks
│   │   └── hipaa-audit.ts             # Audit step creation + report compilation
│   ├── rules/                         # Deterministic rules data
│   │   └── drug-interactions.json     # Known drug interaction pairs + side effects
│   ├── emails/                        # Email templates (React Email)
│   │   └── PatientSummary.tsx         # Structured patient communication template
│   ├── metrics/                       # Prometheus observability
│   │   ├── index.ts                   # Metric definitions (histograms, counters, gauges)
│   │   └── middleware.ts              # Express server for /metrics endpoint
│   ├── workers/                       # Zeebe job workers
│   │   └── index.ts                   # All 10 workers (7 automation + 3 LLM)
│   ├── types/                         # TypeScript type definitions
│   │   └── process-variables.ts       # Interfaces for evals, audit, automation
│   ├── data/                          # Sample data
│   │   └── sample-visit.ts            # 3 patient cases with random selection
│   ├── test-fixtures.ts               # Shared test data for all test suites
│   ├── deploy.ts                      # BPMN deployment script
│   ├── start-process.ts               # Process instance starter
│   └── approve.ts                     # Clinician approval CLI
├── docker/
│   ├── docker-compose.yaml            # Camunda + Prometheus + Grafana
│   ├── prometheus.yml                 # Scrape config for workers + Camunda
│   └── grafana/                       # Auto-provisioned dashboard + datasource
│       ├── dashboards/
│       │   └── pipeline-overview.json # 8-panel pipeline health dashboard
│       └── provisioning/
├── docs/plans/                        # Design and implementation docs
├── jest.config.js                     # Jest test configuration
├── .env.example                       # Environment variable template
└── README.md
```

## License

MIT
