# Healthcare Patient Communication Pipeline — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a Camunda 8 + LangGraph demo that orchestrates AI agents to generate compliant post-visit patient communications, showcasing BPMN as an agent governance layer.

**Architecture:** Camunda 8 (self-managed via Docker) orchestrates the workflow. Node.js/TypeScript Zeebe workers handle each service task. LangGraph agents powered by Claude perform the AI reasoning (drafting, translating, compliance checking). A parallel gateway runs 3 agents simultaneously, with automated compliance gating and human clinician approval.

**Tech Stack:** Camunda 8 (Docker), @camunda8/sdk, @langchain/langgraph, @langchain/anthropic, @langchain/core, TypeScript, zod

---

## Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `src/` directory structure
- Create: `.env` (project-level, for API keys)

**Step 1: Initialize Node.js project**

```bash
npm init -y
```

**Step 2: Install dependencies**

```bash
npm install @camunda8/sdk @langchain/langgraph @langchain/anthropic @langchain/core zod dotenv
npm install -D typescript @types/node ts-node
```

**Step 3: Configure TypeScript**

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

**Step 4: Create project directory structure**

```bash
mkdir -p src/workers src/agents src/types docker
```

**Step 5: Create .env file for API keys**

Create `.env`:

```env
# Anthropic
ANTHROPIC_API_KEY=your-api-key-here

# Camunda (local self-managed, basic auth)
ZEEBE_GRPC_ADDRESS=localhost:26500
ZEEBE_REST_ADDRESS=http://localhost:8088/v2
CAMUNDA_AUTH_STRATEGY=BASIC
CAMUNDA_BASIC_AUTH_USERNAME=demo
CAMUNDA_BASIC_AUTH_PASSWORD=demo
```

**Step 6: Add npm scripts to package.json**

Update `package.json` scripts:

```json
{
  "scripts": {
    "build": "tsc",
    "start": "ts-node src/index.ts",
    "deploy": "ts-node src/deploy.ts",
    "start:workers": "ts-node src/workers/index.ts",
    "test": "jest",
    "docker:up": "docker compose -f docker/docker-compose.yaml up -d",
    "docker:down": "docker compose -f docker/docker-compose.yaml down"
  }
}
```

**Step 7: Commit**

```bash
git add package.json tsconfig.json .env
git commit -m "feat: initialize Node.js project with Camunda and LangGraph deps"
```

---

## Task 2: Docker Compose Setup

**Files:**
- Create: `docker/docker-compose.yaml`
- Create: `docker/.env`

**Step 1: Download official Camunda Docker Compose**

```bash
curl -LO https://github.com/camunda/camunda-distributions/releases/download/docker-compose-8.8/docker-compose-8.8.zip
unzip docker-compose-8.8.zip -d docker
rm docker-compose-8.8.zip
```

This gives you the official lightweight `docker-compose.yaml` with:
- **orchestration** (Zeebe + Operate + Tasklist consolidated) — ports 26500, 9600, 8088
- **connectors** — port 8086
- **elasticsearch** — port 9200

Plus the `.env` with all version pins. The orchestration container includes basic auth with default credentials `demo`/`demo`.

Key URLs after startup:
- Operate: http://localhost:8088/operate
- Tasklist: http://localhost:8088/tasklist
- Zeebe gRPC: localhost:26500
- Zeebe REST: http://localhost:8088/v2

**Step 2: Create connector-secrets.txt if not present**

```bash
touch docker/connector-secrets.txt
```

**Step 3: Test — start Camunda**

```bash
cd docker && docker compose up -d && cd ..
```

Wait ~60 seconds for services to start, then verify:

```bash
docker compose -f docker/docker-compose.yaml ps
```

Expected: Both `orchestration` and `elasticsearch` show `healthy`.

Verify Operate UI: open http://localhost:8088 in browser.

**Step 4: Commit**

```bash
git add docker/
git commit -m "feat: add Docker Compose for Camunda 8 local environment"
```

---

## Task 3: BPMN Process Diagram

**Files:**
- Create: `bpmn/patient-communication.bpmn`

**Step 1: Create the BPMN process**

Open Camunda Modeler and build the diagram as described in the design doc. Alternatively, create `bpmn/patient-communication.bpmn` with the following XML.

Key elements and their Zeebe task types:
- Service Task "Ingest Visit Data" → task type: `ingest-visit-data`
- Service Task "Draft Summary" → task type: `draft-summary`
- Service Task "Translate" → task type: `translate`
- Service Task "Check Drug Interactions" → task type: `check-drug-interactions`
- Service Task "Compliance Review" → task type: `compliance-review`
- Service Task "Send to Patient" → task type: `send-to-patient`
- User Task "Clinician Approval" → form for approve/reject with feedback

Process ID: `patient-communication-process`

In the modeler, create the flow:
1. **Start Event** → "Visit Completed"
2. **Service Task** → "Ingest Visit Data" (type: `ingest-visit-data`)
3. **Parallel Gateway** (fork) → splits into 3 paths
4. **Service Task** → "Draft Summary" (type: `draft-summary`)
5. **Service Task** → "Translate to Patient Language" (type: `translate`)
6. **Service Task** → "Check Drug Interactions" (type: `check-drug-interactions`)
7. **Parallel Gateway** (join) → merges 3 paths
8. **Service Task** → "Compliance Review" (type: `compliance-review`)
9. **Exclusive Gateway** → "Compliance Passed?"
   - Yes → continue to User Task
   - No → **End Event** "Flagged for Manual Review"
10. **User Task** → "Clinician Approval"
11. **Exclusive Gateway** → "Approved?"
    - Yes → continue to Send
    - No → loop back to "Draft Summary" (with feedback)
12. **Service Task** → "Send to Patient" (type: `send-to-patient`)
13. **End Event** → "Communication Sent"

For the exclusive gateways, use conditions on sequence flows:
- Compliance passed: `= complianceReview.passed = true`
- Compliance failed: `= complianceReview.passed = false`
- Approved: `= clinicianDecision.approved = true`
- Rejected: `= clinicianDecision.approved = false`

**Step 2: Save the BPMN file**

```bash
mkdir -p bpmn
```

Save from modeler to `bpmn/patient-communication.bpmn`.

**Step 3: Create deployment script**

Create `src/deploy.ts`:

```typescript
import { Camunda8 } from '@camunda8/sdk'
import path from 'path'
import 'dotenv/config'

async function deploy() {
  const camunda = new Camunda8()
  const zeebe = camunda.getZeebeGrpcApiClient()

  const result = await zeebe.deployResource({
    processFilename: path.join(process.cwd(), 'bpmn', 'patient-communication.bpmn'),
  })

  console.log('Deployed:', JSON.stringify(result.deployments, null, 2))
  process.exit(0)
}

deploy().catch((err) => {
  console.error('Deploy failed:', err)
  process.exit(1)
})
```

**Step 4: Deploy to Zeebe**

```bash
npm run deploy
```

Expected: Shows deployed process with `bpmnProcessId: "patient-communication-process"`.

**Step 5: Commit**

```bash
git add bpmn/ src/deploy.ts
git commit -m "feat: add BPMN process diagram and deployment script"
```

---

## Task 4: Type Definitions and Sample Data

**Files:**
- Create: `src/types/process-variables.ts`
- Create: `src/data/sample-visit.ts`

**Step 1: Define TypeScript types for process variables**

Create `src/types/process-variables.ts`:

```typescript
export interface Prescription {
  drug: string
  dosage: string
  frequency: string
  duration: string
}

export interface VisitData {
  patientId: string
  patientName: string
  preferredLanguage: string
  visitDate: string
  provider: string
  visitNotes: string
  diagnoses: string[]
  prescriptions: Prescription[]
  existingMedications: string[]
}

export interface DraftSummary {
  content: string
  readabilityScore: number
}

export interface Translation {
  language: string
  content: string
}

export interface DrugInteractionCheck {
  safe: boolean
  interactions: string[]
  warnings: string[]
}

export interface ComplianceReview {
  passed: boolean
  phiExposure: boolean
  readabilityOk: boolean
  medicalAccuracy: boolean
  flags: string[]
}

export interface ClinicianDecision {
  approved: boolean
  feedback: string
}

export interface ProcessVariables {
  visitData: VisitData
  draftSummary?: DraftSummary
  translation?: Translation
  drugInteractionCheck?: DrugInteractionCheck
  complianceReview?: ComplianceReview
  clinicianDecision?: ClinicianDecision
}
```

**Step 2: Create sample visit data**

Create `src/data/sample-visit.ts`:

```typescript
import { VisitData } from '../types/process-variables'

export const sampleVisit: VisitData = {
  patientId: 'P-12345',
  patientName: 'Maria Garcia',
  preferredLanguage: 'es',
  visitDate: '2026-02-27',
  provider: 'Dr. Sarah Chen',
  visitNotes:
    'Patient presented with symptoms of upper respiratory infection including cough, congestion, and low-grade fever for 3 days. No shortness of breath. Lungs clear on auscultation. Prescribed antibiotics and recommended rest and hydration. Follow-up in 10 days if symptoms persist.',
  diagnoses: ['J06.9 - Acute upper respiratory infection, unspecified'],
  prescriptions: [
    {
      drug: 'Amoxicillin',
      dosage: '500mg',
      frequency: '3 times daily',
      duration: '10 days',
    },
  ],
  existingMedications: ['Lisinopril 10mg daily', 'Metformin 500mg twice daily'],
}
```

**Step 3: Commit**

```bash
git add src/types/ src/data/
git commit -m "feat: add process variable types and sample visit data"
```

---

## Task 5: Draft Summary LangGraph Agent

**Files:**
- Create: `src/agents/draft-summary.ts`
- Create: `src/agents/__tests__/draft-summary.test.ts`

**Step 1: Write the test**

Create `src/agents/__tests__/draft-summary.test.ts`:

```typescript
import { draftSummaryAgent } from '../draft-summary'
import { sampleVisit } from '../../data/sample-visit'

// Integration test — requires ANTHROPIC_API_KEY
describe('Draft Summary Agent', () => {
  it('generates a patient-friendly summary from visit data', async () => {
    const result = await draftSummaryAgent(sampleVisit)

    expect(result.content).toBeTruthy()
    expect(result.content.length).toBeGreaterThan(100)
    expect(result.readabilityScore).toBeGreaterThanOrEqual(0)
    expect(result.readabilityScore).toBeLessThanOrEqual(12)
  }, 30_000)
})
```

**Step 2: Install test dependencies**

```bash
npm install -D jest ts-jest @types/jest
npx ts-jest config:init
```

**Step 3: Run test to verify it fails**

```bash
npx jest src/agents/__tests__/draft-summary.test.ts
```

Expected: FAIL — module not found.

**Step 4: Implement the agent**

Create `src/agents/draft-summary.ts`:

```typescript
import { StateGraph, MessagesAnnotation, START, END } from '@langchain/langgraph'
import { ChatAnthropic } from '@langchain/anthropic'
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import { z } from 'zod'
import { VisitData, DraftSummary } from '../types/process-variables'

const model = new ChatAnthropic({
  model: 'claude-sonnet-4-5-20250514',
  temperature: 0.3,
})

const summarySchema = z.object({
  content: z.string().describe('Patient-friendly visit summary in plain language'),
  readabilityScore: z
    .number()
    .describe('Estimated Flesch-Kincaid grade level (target: 6-8)'),
})

const structuredModel = model.withStructuredOutput(summarySchema)

export async function draftSummaryAgent(
  visitData: VisitData,
  feedback?: string
): Promise<DraftSummary> {
  const feedbackSection = feedback
    ? `\n\nPREVIOUS DRAFT WAS REJECTED. Clinician feedback:\n${feedback}\n\nPlease address this feedback in your revised draft.`
    : ''

  const response = await structuredModel.invoke([
    new SystemMessage(
      `You are a medical communications specialist. Write clear, empathetic post-visit summaries for patients.

Rules:
- Use plain language (6th-8th grade reading level)
- Include: what was discussed, diagnosis in simple terms, medications prescribed with instructions, follow-up steps
- Do NOT include raw medical codes, internal notes, or PHI beyond the patient's own name
- Be warm and reassuring in tone
- Keep it concise (200-400 words)`
    ),
    new HumanMessage(
      `Generate a post-visit summary for this patient visit:

Patient: ${visitData.patientName}
Provider: ${visitData.provider}
Visit Date: ${visitData.visitDate}
Visit Notes: ${visitData.visitNotes}
Diagnoses: ${visitData.diagnoses.join(', ')}
Prescriptions: ${visitData.prescriptions.map((p) => `${p.drug} ${p.dosage} ${p.frequency} for ${p.duration}`).join('; ')}
${feedbackSection}`
    ),
  ])

  return {
    content: response.content,
    readabilityScore: response.readabilityScore,
  }
}
```

**Step 5: Run test to verify it passes**

```bash
npx jest src/agents/__tests__/draft-summary.test.ts
```

Expected: PASS (requires valid ANTHROPIC_API_KEY in .env).

**Step 6: Commit**

```bash
git add src/agents/
git commit -m "feat: add draft summary LangGraph agent with Claude"
```

---

## Task 6: Translation Agent

**Files:**
- Create: `src/agents/translate.ts`

**Step 1: Implement the translation agent**

Create `src/agents/translate.ts`:

```typescript
import { ChatAnthropic } from '@langchain/anthropic'
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import { z } from 'zod'
import { Translation } from '../types/process-variables'

const model = new ChatAnthropic({
  model: 'claude-sonnet-4-5-20250514',
  temperature: 0.2,
})

const translationSchema = z.object({
  language: z.string().describe('ISO language code of the translation'),
  content: z.string().describe('The translated text'),
})

const structuredModel = model.withStructuredOutput(translationSchema)

export async function translateAgent(
  content: string,
  targetLanguage: string
): Promise<Translation> {
  const response = await structuredModel.invoke([
    new SystemMessage(
      `You are a medical translator. Translate patient communications accurately while maintaining:
- Medical accuracy (drug names stay in their standard form)
- Same reading level and empathetic tone as the original
- Cultural sensitivity for the target language/culture
- All instructions and warnings must be crystal clear`
    ),
    new HumanMessage(
      `Translate the following patient communication to ${targetLanguage}:

${content}`
    ),
  ])

  return {
    language: response.language,
    content: response.content,
  }
}
```

**Step 2: Commit**

```bash
git add src/agents/translate.ts
git commit -m "feat: add translation agent"
```

---

## Task 7: Drug Interaction Check Agent

**Files:**
- Create: `src/agents/drug-interaction-check.ts`

**Step 1: Implement the drug interaction agent**

Create `src/agents/drug-interaction-check.ts`:

```typescript
import { ChatAnthropic } from '@langchain/anthropic'
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import { z } from 'zod'
import { VisitData, DrugInteractionCheck } from '../types/process-variables'

const model = new ChatAnthropic({
  model: 'claude-sonnet-4-5-20250514',
  temperature: 0,
})

const interactionSchema = z.object({
  safe: z.boolean().describe('Whether all drug combinations are considered safe'),
  interactions: z
    .array(z.string())
    .describe('List of identified drug-drug interactions (empty if none)'),
  warnings: z
    .array(z.string())
    .describe('Advisory warnings to include in patient communication'),
})

const structuredModel = model.withStructuredOutput(interactionSchema)

export async function drugInteractionCheckAgent(
  visitData: VisitData
): Promise<DrugInteractionCheck> {
  const allDrugs = [
    ...visitData.prescriptions.map((p) => `${p.drug} ${p.dosage} ${p.frequency}`),
    ...visitData.existingMedications,
  ]

  const response = await structuredModel.invoke([
    new SystemMessage(
      `You are a clinical pharmacist AI assistant. Analyze drug combinations for potential interactions.

IMPORTANT: This is a DEMO system. In a real system, this would query a certified drug interaction database (e.g., DrugBank, Lexicomp). For this demo, use your training knowledge to identify common interactions.

For each combination, assess:
- Known drug-drug interactions
- Contraindications
- Warnings that should be communicated to the patient
- Overall safety assessment`
    ),
    new HumanMessage(
      `Check for drug interactions among these medications:

Current medications: ${visitData.existingMedications.join(', ')}
New prescriptions: ${visitData.prescriptions.map((p) => `${p.drug} ${p.dosage}`).join(', ')}

All drugs to check: ${allDrugs.join(', ')}`
    ),
  ])

  return {
    safe: response.safe,
    interactions: response.interactions,
    warnings: response.warnings,
  }
}
```

**Step 2: Commit**

```bash
git add src/agents/drug-interaction-check.ts
git commit -m "feat: add drug interaction check agent"
```

---

## Task 8: Compliance Review Agent

**Files:**
- Create: `src/agents/compliance-review.ts`

**Step 1: Implement the compliance review agent**

This is the key governance agent — it checks the draft summary for PHI exposure, readability, and medical accuracy before it reaches a human reviewer.

Create `src/agents/compliance-review.ts`:

```typescript
import { StateGraph, MessagesAnnotation, START, END } from '@langchain/langgraph'
import { ChatAnthropic } from '@langchain/anthropic'
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import { z } from 'zod'
import {
  DraftSummary,
  DrugInteractionCheck,
  ComplianceReview,
  VisitData,
} from '../types/process-variables'

const model = new ChatAnthropic({
  model: 'claude-sonnet-4-5-20250514',
  temperature: 0,
})

const complianceSchema = z.object({
  phiExposure: z
    .boolean()
    .describe('True if the summary contains inappropriate PHI (e.g., SSN, insurance ID, internal medical codes, other patient data)'),
  readabilityOk: z
    .boolean()
    .describe('True if the content is at or below 8th grade reading level'),
  medicalAccuracy: z
    .boolean()
    .describe('True if medications, dosages, and instructions are accurately represented'),
  flags: z
    .array(z.string())
    .describe('List of specific compliance issues found (empty if all checks pass)'),
})

const structuredModel = model.withStructuredOutput(complianceSchema)

export async function complianceReviewAgent(
  visitData: VisitData,
  draftSummary: DraftSummary,
  drugInteractionCheck: DrugInteractionCheck
): Promise<ComplianceReview> {
  const response = await structuredModel.invoke([
    new SystemMessage(
      `You are a healthcare compliance reviewer. Your job is to review patient communications before they are sent.

You enforce three checks:
1. **PHI Exposure**: The summary should only contain the patient's own name. It must NOT contain: SSNs, insurance IDs, raw ICD/CPT codes, other patients' data, or internal system identifiers.
2. **Readability**: The content must be written at or below an 8th grade reading level. Flag jargon, complex sentences, or medical terminology not explained in plain language.
3. **Medical Accuracy**: Medications, dosages, frequencies, and instructions must match the original visit data exactly. No hallucinated instructions.

Be strict. Patient safety depends on this review.`
    ),
    new HumanMessage(
      `Review this patient communication for compliance:

--- DRAFT SUMMARY ---
${draftSummary.content}
--- END DRAFT ---

--- ORIGINAL VISIT DATA (for accuracy check) ---
Patient: ${visitData.patientName}
Prescriptions: ${visitData.prescriptions.map((p) => `${p.drug} ${p.dosage} ${p.frequency} for ${p.duration}`).join('; ')}
Diagnoses: ${visitData.diagnoses.join(', ')}
Existing Medications: ${visitData.existingMedications.join(', ')}
--- END VISIT DATA ---

--- DRUG INTERACTION WARNINGS ---
${drugInteractionCheck.warnings.length > 0 ? drugInteractionCheck.warnings.join('\n') : 'None'}
--- END WARNINGS ---

Check that drug interaction warnings are mentioned in the summary if any exist.`
    ),
  ])

  return {
    passed: !response.phiExposure && response.readabilityOk && response.medicalAccuracy,
    phiExposure: response.phiExposure,
    readabilityOk: response.readabilityOk,
    medicalAccuracy: response.medicalAccuracy,
    flags: response.flags,
  }
}
```

**Step 2: Commit**

```bash
git add src/agents/compliance-review.ts
git commit -m "feat: add compliance review agent — automated governance gate"
```

---

## Task 9: Zeebe Workers

**Files:**
- Create: `src/workers/index.ts`

**Step 1: Implement all Zeebe workers**

Create `src/workers/index.ts`:

```typescript
import { Camunda8 } from '@camunda8/sdk'
import 'dotenv/config'

import { draftSummaryAgent } from '../agents/draft-summary'
import { translateAgent } from '../agents/translate'
import { drugInteractionCheckAgent } from '../agents/drug-interaction-check'
import { complianceReviewAgent } from '../agents/compliance-review'
import { ProcessVariables, VisitData } from '../types/process-variables'

const camunda = new Camunda8()
const zeebe = camunda.getZeebeGrpcApiClient()

// --- Worker 1: Ingest Visit Data ---
zeebe.createWorker({
  taskType: 'ingest-visit-data',
  taskHandler: (job) => {
    console.log(`[ingest-visit-data] Processing visit for patient: ${job.variables.visitData?.patientName}`)

    // In a real system, this would pull from EHR/EMR
    // For demo, the visit data is passed as a process variable at start
    return job.complete({
      visitData: job.variables.visitData,
    })
  },
})
console.log('[Worker] ingest-visit-data registered')

// --- Worker 2: Draft Summary (LangGraph + Claude) ---
zeebe.createWorker({
  taskType: 'draft-summary',
  taskHandler: async (job) => {
    const { visitData, clinicianDecision } = job.variables as ProcessVariables
    console.log(`[draft-summary] Drafting summary for ${visitData.patientName}...`)

    const feedback = clinicianDecision?.feedback
    const draftSummary = await draftSummaryAgent(visitData, feedback || undefined)

    console.log(`[draft-summary] Draft complete. Readability score: ${draftSummary.readabilityScore}`)
    return job.complete({ draftSummary })
  },
  timeout: 60_000, // LLM calls can take time
})
console.log('[Worker] draft-summary registered')

// --- Worker 3: Translate (LangGraph + Claude) ---
zeebe.createWorker({
  taskType: 'translate',
  taskHandler: async (job) => {
    const { visitData } = job.variables as ProcessVariables
    console.log(`[translate] Translating to ${visitData.preferredLanguage}...`)

    // We translate a placeholder since the draft isn't ready yet (parallel execution).
    // The final translated version will use the approved draft.
    // For the demo, we translate the visit notes as a preview.
    const translation = await translateAgent(
      visitData.visitNotes,
      visitData.preferredLanguage
    )

    console.log(`[translate] Translation complete to ${translation.language}`)
    return job.complete({ translation })
  },
  timeout: 60_000,
})
console.log('[Worker] translate registered')

// --- Worker 4: Drug Interaction Check (LangGraph + Claude) ---
zeebe.createWorker({
  taskType: 'check-drug-interactions',
  taskHandler: async (job) => {
    const { visitData } = job.variables as ProcessVariables
    console.log(`[drug-check] Checking interactions for ${visitData.prescriptions.length} prescriptions...`)

    const drugInteractionCheck = await drugInteractionCheckAgent(visitData)

    console.log(`[drug-check] Safe: ${drugInteractionCheck.safe}, Warnings: ${drugInteractionCheck.warnings.length}`)
    return job.complete({ drugInteractionCheck })
  },
  timeout: 60_000,
})
console.log('[Worker] check-drug-interactions registered')

// --- Worker 5: Compliance Review (LangGraph + Claude) ---
zeebe.createWorker({
  taskType: 'compliance-review',
  taskHandler: async (job) => {
    const { visitData, draftSummary, drugInteractionCheck } = job.variables as ProcessVariables
    console.log(`[compliance] Reviewing draft for compliance...`)

    if (!draftSummary || !drugInteractionCheck) {
      return job.fail('Missing required variables: draftSummary or drugInteractionCheck', 0)
    }

    const complianceReview = await complianceReviewAgent(
      visitData,
      draftSummary,
      drugInteractionCheck
    )

    console.log(`[compliance] Passed: ${complianceReview.passed}, Flags: ${complianceReview.flags.length}`)
    return job.complete({ complianceReview })
  },
  timeout: 60_000,
})
console.log('[Worker] compliance-review registered')

// --- Worker 6: Send to Patient ---
zeebe.createWorker({
  taskType: 'send-to-patient',
  taskHandler: (job) => {
    const { visitData, draftSummary, translation } = job.variables as ProcessVariables
    console.log(`\n${'='.repeat(60)}`)
    console.log(`SENDING COMMUNICATION TO PATIENT: ${visitData.patientName}`)
    console.log(`${'='.repeat(60)}`)
    console.log(`\n--- English Version ---`)
    console.log(draftSummary?.content)
    if (translation) {
      console.log(`\n--- ${translation.language} Version ---`)
      console.log(translation.content)
    }
    console.log(`\n${'='.repeat(60)}\n`)

    // In a real system: send via email, patient portal, SMS, etc.
    return job.complete({
      sentAt: new Date().toISOString(),
    })
  },
})
console.log('[Worker] send-to-patient registered')

console.log('\nAll workers registered. Waiting for jobs...\n')
```

**Step 2: Commit**

```bash
git add src/workers/
git commit -m "feat: add Zeebe workers connecting BPMN tasks to LangGraph agents"
```

---

## Task 10: Process Starter Script

**Files:**
- Create: `src/start-process.ts`

**Step 1: Create script to start a process instance**

Create `src/start-process.ts`:

```typescript
import { Camunda8 } from '@camunda8/sdk'
import 'dotenv/config'
import { sampleVisit } from './data/sample-visit'

async function startProcess() {
  const camunda = new Camunda8()
  const zeebe = camunda.getZeebeGrpcApiClient()

  console.log('Starting patient communication process...')
  console.log(`Patient: ${sampleVisit.patientName}`)
  console.log(`Provider: ${sampleVisit.provider}`)
  console.log(`Language: ${sampleVisit.preferredLanguage}`)

  const result = await zeebe.createProcessInstance({
    bpmnProcessId: 'patient-communication-process',
    variables: {
      visitData: sampleVisit,
    },
  })

  console.log(`\nProcess instance started!`)
  console.log(`Process Instance Key: ${result.processInstanceKey}`)
  console.log(`\nView in Operate: http://localhost:8088`)

  process.exit(0)
}

startProcess().catch((err) => {
  console.error('Failed to start process:', err)
  process.exit(1)
})
```

**Step 2: Add npm script**

Add to `package.json` scripts:

```json
"start:process": "ts-node src/start-process.ts"
```

**Step 3: Commit**

```bash
git add src/start-process.ts package.json
git commit -m "feat: add process starter script with sample visit data"
```

---

## Task 11: Clinician Approval Handler

**Files:**
- Create: `src/approve.ts`

The User Task in Camunda requires a human to complete it. We'll build a simple CLI script that lists pending approval tasks and lets the clinician approve or reject.

**Step 1: Create the approval CLI**

Create `src/approve.ts`:

```typescript
import { Camunda8 } from '@camunda8/sdk'
import * as readline from 'readline'
import 'dotenv/config'

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
})

function ask(question: string): Promise<string> {
  return new Promise((resolve) => rl.question(question, resolve))
}

async function main() {
  const camunda = new Camunda8()
  const zeebe = camunda.getZeebeGrpcApiClient()

  // Use a worker to handle user tasks programmatically
  // This simulates what the Tasklist UI would do
  zeebe.createWorker({
    taskType: 'io.camunda.zeebe:userTask',
    taskHandler: async (job) => {
      const { visitData, draftSummary, complianceReview, drugInteractionCheck } = job.variables as any

      console.log('\n' + '='.repeat(60))
      console.log('CLINICIAN APPROVAL REQUIRED')
      console.log('='.repeat(60))
      console.log(`\nPatient: ${visitData?.patientName}`)
      console.log(`Provider: ${visitData?.provider}`)
      console.log(`\n--- Draft Summary ---`)
      console.log(draftSummary?.content)
      console.log(`\n--- Compliance Review ---`)
      console.log(`  Passed: ${complianceReview?.passed}`)
      console.log(`  PHI Exposure: ${complianceReview?.phiExposure}`)
      console.log(`  Readability OK: ${complianceReview?.readabilityOk}`)
      console.log(`  Medical Accuracy: ${complianceReview?.medicalAccuracy}`)
      if (complianceReview?.flags?.length > 0) {
        console.log(`  Flags: ${complianceReview.flags.join(', ')}`)
      }
      console.log(`\n--- Drug Interaction Warnings ---`)
      if (drugInteractionCheck?.warnings?.length > 0) {
        drugInteractionCheck.warnings.forEach((w: string) => console.log(`  ⚠ ${w}`))
      } else {
        console.log('  None')
      }
      console.log()

      const decision = await ask('Approve this communication? (yes/no): ')
      const approved = decision.toLowerCase().startsWith('y')

      let feedback = ''
      if (!approved) {
        feedback = await ask('Feedback for revision: ')
      }

      console.log(approved ? '\n✓ Approved!' : '\n✗ Rejected — sending back for revision.')

      return job.complete({
        clinicianDecision: { approved, feedback },
      })
    },
  })

  console.log('Waiting for clinician approval tasks...\n')
}

main().catch(console.error)
```

**Step 2: Add npm script**

Add to `package.json` scripts:

```json
"approve": "ts-node src/approve.ts"
```

**Step 3: Commit**

```bash
git add src/approve.ts package.json
git commit -m "feat: add clinician approval CLI for user task completion"
```

---

## Task 12: Main Entry Point

**Files:**
- Create: `src/index.ts`

**Step 1: Create index.ts that ties it all together**

Create `src/index.ts`:

```typescript
import 'dotenv/config'

console.log(`
╔══════════════════════════════════════════════════════════╗
║  Healthcare Patient Communication Pipeline               ║
║  Camunda 8 + LangGraph + Claude                          ║
╚══════════════════════════════════════════════════════════╝

Usage:
  npm run docker:up          Start Camunda 8 (Docker)
  npm run deploy             Deploy BPMN process to Zeebe
  npm run start:workers      Start all AI agent workers
  npm run start:process      Start a new patient communication process
  npm run approve            Open clinician approval CLI

Dashboard:
  Operate:   http://localhost:8088
`)
```

**Step 2: Commit**

```bash
git add src/index.ts
git commit -m "feat: add main entry point with usage instructions"
```

---

## Task 13: End-to-End Test

**Step 1: Verify Docker is running**

```bash
docker compose -f docker/docker-compose.yaml ps
```

**Step 2: Deploy the BPMN process**

```bash
npm run deploy
```

**Step 3: Start workers in one terminal**

```bash
npm run start:workers
```

**Step 4: Start clinician approval handler in another terminal**

```bash
npm run approve
```

**Step 5: Start a process instance in a third terminal**

```bash
npm run start:process
```

**Step 6: Watch the pipeline execute**

Expected output in the workers terminal:
1. `[ingest-visit-data]` processes the visit
2. Three agents run in parallel: `[draft-summary]`, `[translate]`, `[drug-check]`
3. `[compliance]` reviews the draft
4. If compliance passes → approval prompt appears in the approve terminal
5. Clinician approves → `[send-to-patient]` outputs the final communication

**Step 7: Open Operate dashboard**

Open http://localhost:8088 — you should see the process instance with its execution path highlighted. This is the audit trail.

---

## Task 14: README for GitHub

**Files:**
- Create: `README.md`

**Step 1: Write README**

Create `README.md` with:
- Project title and one-line description
- Architecture diagram (the ASCII one from the design doc)
- Prerequisites (Node.js, Docker, Anthropic API key)
- Quick start (5 commands to get running)
- How it works (brief explanation of each BPMN step)
- Screenshots placeholder (Operate dashboard, worker output)
- The compliance story (why Camunda for agent orchestration)
- License

**Step 2: Commit**

```bash
git add README.md
git commit -m "docs: add README for GitHub showcase"
```

---

## Execution Sequence

```
Task 1  → Project scaffolding
Task 2  → Docker Compose (can run in parallel with Task 1)
Task 3  → BPMN diagram (depends on Task 2 for deploy test)
Task 4  → Type definitions (depends on Task 1)
Task 5  → Draft summary agent (depends on Task 4)
Task 6  → Translation agent (depends on Task 4)
Task 7  → Drug interaction agent (depends on Task 4)
Task 8  → Compliance review agent (depends on Task 4)
Task 9  → Zeebe workers (depends on Tasks 5-8)
Task 10 → Process starter (depends on Task 4)
Task 11 → Clinician approval handler (depends on Task 4)
Task 12 → Main entry point
Task 13 → End-to-end test (depends on all above)
Task 14 → README
```
