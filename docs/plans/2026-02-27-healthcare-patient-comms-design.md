# Healthcare Patient Communication Pipeline

## Overview

A demo project showcasing Camunda 8 as an AI agent orchestration tool. The system generates personalized post-visit summaries and care instructions for patients, with full compliance governance enforced by BPMN process orchestration.

**Thesis**: Camunda is the "grown-up in the room" for AI agent orchestration — it enforces governance, provides audit trails, and ensures compliance checkpoints can't be skipped.

## Target Audience

Blend of conference demo, stakeholder proof-of-concept, GitHub showcase, and learning project.

## Architecture

### Tech Stack

- **Camunda 8** (self-managed via Docker) — process orchestration + compliance enforcement
- **LangGraph** (LangChain) — AI agent execution framework
- **Claude API** (Anthropic) — LLM powering the agents
- **Node.js / TypeScript** — Zeebe workers connecting Camunda to LangGraph agents
- **Mixed AI providers** — demonstrates provider-agnostic orchestration

### Component Diagram

```
Camunda 8 (Docker)
  ├── Zeebe (workflow engine)
  ├── Operate (process monitoring dashboard)
  └── Tasklist (clinician approval UI)
        │
        │ gRPC
        ▼
Node.js Worker Service (@camunda8/sdk)
  ├── ingest-visit-data worker
  ├── draft-summary worker → LangGraph agent → Claude
  ├── translate worker → LangGraph agent → Claude
  ├── drug-interaction-check worker → LangGraph agent → Claude
  ├── compliance-review worker → LangGraph agent → Claude
  └── send-to-patient worker
```

## BPMN Process Flow

```
[Start: Visit Completed]
        │
        ▼
[Service Task: Ingest Visit Data]
        │
        ▼
  ══ Parallel Gateway ══
   │         │         │
   ▼         ▼         ▼
[Draft     [Translate  [Check Drug
 Summary]   to Patient  Interactions]
(LangGraph  Language]   (LangGraph
 + Claude)  (LangGraph   + Claude)
             + Claude)
   │         │         │
   ▼         ▼         ▼
  ══ Join Gateway ══
        │
        ▼
[Service Task: Automated Compliance Review]
  (PHI exposure, readability, medical accuracy)
        │
        ▼
  <Compliance Passed?>
        │ Yes              │ No
        ▼                  ▼
[User Task:           [Error: Flag for
 Clinician Approval]   Manual Review]
        │
        ▼
  <Approved?>
        │ Yes              │ No
        ▼                  ▼
[Service Task:        [Loop back to Draft
 Send to Patient]      with clinician feedback]
        │
        ▼
[End: Communication Sent]
```

### Key Camunda Features Demonstrated

- **Parallel Gateway** — 3 AI agents run simultaneously
- **Exclusive Gateway** — conditional routing based on compliance results
- **User Task** — human clinician must approve via Tasklist UI
- **Loop/Retry** — rejection sends back for revision with feedback
- **Service Tasks** — each calls a LangGraph agent via Zeebe worker
- **Operate Dashboard** — full visibility into every process instance
- **Audit Trail** — all variables stored in Zeebe, every decision logged

## Data Model

Process variables flowing through the BPMN:

```json
{
  "visitData": {
    "patientId": "P-12345",
    "patientName": "Jane Doe",
    "preferredLanguage": "es",
    "visitDate": "2026-02-27",
    "provider": "Dr. Smith",
    "visitNotes": "Patient presented with...",
    "diagnoses": ["J06.9 - Upper respiratory infection"],
    "prescriptions": [
      { "drug": "Amoxicillin", "dosage": "500mg", "frequency": "3x daily", "duration": "10 days" }
    ],
    "existingMedications": ["Lisinopril 10mg"]
  },

  "draftSummary": {
    "content": "After your visit with Dr. Smith on...",
    "readabilityScore": 6.2
  },

  "translation": {
    "language": "es",
    "content": "Después de su visita con Dr. Smith..."
  },

  "drugInteractionCheck": {
    "safe": true,
    "interactions": [],
    "warnings": ["Monitor blood pressure with Amoxicillin + Lisinopril"]
  },

  "complianceReview": {
    "passed": true,
    "phiExposure": false,
    "readabilityOk": true,
    "medicalAccuracy": true,
    "flags": []
  },

  "clinicianDecision": {
    "approved": true,
    "feedback": ""
  }
}
```

### Data Flow Notes

- `visitData` is the input; all other variables are added as agents complete
- On rejection, `clinicianDecision.feedback` is passed back to the draft agent
- All variables stored in Zeebe = audit trail for free
- Demo uses mock/sample data — no real PHI

## Compliance Story

- The BPMN diagram IS the governance policy — auditors can read it
- Operate shows every process instance and current state — full audit trail
- Compliance review agent cannot be skipped — enforced by the process
- Human approval gate cannot be bypassed — Camunda won't proceed without it
- Every agent decision is logged as a process variable
