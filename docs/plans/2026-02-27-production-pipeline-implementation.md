# Production Pipeline Enhancement — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Evolve the patient communication pipeline into a production-representative workflow with deterministic automation, LLM evals with auto-regeneration, and HIPAA audit trail.

**Architecture:** Replace LLM-based drug checks with a rules engine, add deterministic pre-checks (readability, completeness, PHI scan), add LLM eval (grounding + tone), implement auto-regen loop with attempt tracking, and compile HIPAA audit reports as process variables. All work on a feature branch with PR to main.

**Tech Stack:** TypeScript, Camunda 8 / Zeebe, Google Gemini via LangChain, Zod, Resend

---

### Task 1: Create Feature Branch

**Files:**
- None (git operation only)

**Step 1: Create and push feature branch**

```bash
git checkout -b feat/production-pipeline
git push -u origin feat/production-pipeline
```

**Step 2: Verify branch**

Run: `git branch --show-current`
Expected: `feat/production-pipeline`

---

### Task 2: Update Type Definitions

**Files:**
- Modify: `src/types/process-variables.ts`

**Step 1: Add new interfaces for evals, audit, and updated types**

Replace the entire file with:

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

// --- Drug Interaction (now rules-engine based) ---

export interface DrugInteraction {
  drug1: string
  drug2: string
  severity: 'low' | 'moderate' | 'high' | 'critical'
  description: string
  warning: string
}

export interface DrugInteractionCheck {
  safe: boolean
  interactions: DrugInteraction[]
  warnings: string[]
  source: 'rules-engine' | 'llm'
}

// --- Automated Pre-Checks ---

export interface ReadabilityResult {
  gradeLevel: number
  passed: boolean
  words: number
  sentences: number
  syllables: number
}

export interface CompletenessResult {
  mentioned: string[]
  missing: string[]
  score: number
  passed: boolean
}

export interface PhiScanResult {
  clean: boolean
  patternsFound: { pattern: string; match: string; location: number }[]
}

export interface AutomatedPreChecks {
  readability: ReadabilityResult
  completeness: CompletenessResult
  phiScan: PhiScanResult
  allPassed: boolean
}

// --- LLM Eval ---

export interface LlmEvalResult {
  groundingScore: number
  groundingPassed: boolean
  toneResult: 'pass' | 'fail'
  toneNotes: string
  allPassed: boolean
}

// --- Compiled Eval Report ---

export interface EvalReport {
  readability: ReadabilityResult
  completeness: CompletenessResult
  phiScan: PhiScanResult
  grounding: { score: number; passed: boolean }
  tone: { result: string; notes: string }
  overallPassed: boolean
  evalAttempt: number
}

// --- Clinician Decision ---

export interface ClinicianDecision {
  approved: boolean
  feedback: string
}

// --- HIPAA Audit ---

export interface HipaaAuditStep {
  step: string
  timestamp: string
  type: 'llm' | 'automation'
  model?: string
  phiAccessed: string[]
  phiSentToExternalService: boolean
  externalService?: string
  action: string
  attempt?: number
}

export interface HipaaComplianceReport {
  processInstanceKey: string
  patientId: string
  completedAt: string
  summary: {
    totalSteps: number
    llmSteps: number
    automationSteps: number
    phiSentToExternalServices: string[]
    evalScores: {
      readability: number
      completeness: number
      grounding: number
      tone: string
      phiPatternScan: string
    }
    evalAttempts: number
    clinicianApproved: boolean
    clinicianApprovedAt?: string
  }
  flags: string[]
}

// --- Process Variables ---

export interface ProcessVariables {
  visitData: VisitData
  draftSummary?: DraftSummary
  translation?: Translation
  drugInteractionCheck?: DrugInteractionCheck
  automatedPreChecks?: AutomatedPreChecks
  llmEval?: LlmEvalResult
  evalReport?: EvalReport
  evalAttempts?: number
  evalFeedback?: string
  clinicianDecision?: ClinicianDecision
  hipaaAudit?: { steps: HipaaAuditStep[] }
  hipaaComplianceReport?: HipaaComplianceReport
}
```

**Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors (existing code may have issues — that's OK, we'll fix in later tasks)

**Step 3: Commit**

```bash
git add src/types/process-variables.ts
git commit -m "feat: add type definitions for evals, automation, and HIPAA audit"
```

---

### Task 3: Drug Interaction Rules Engine

**Files:**
- Create: `src/rules/drug-interactions.json`
- Create: `src/automation/drug-interaction-rules.ts`
- Delete: `src/agents/drug-interaction-check.ts` (replaced by rules engine)

**Step 1: Create the drug interaction rules database**

Create `src/rules/drug-interactions.json`:

```json
{
  "interactions": [
    {
      "drugs": ["amoxicillin", "methotrexate"],
      "severity": "high",
      "description": "Amoxicillin may increase methotrexate toxicity by reducing renal clearance.",
      "warning": "If you are taking Methotrexate, your doctor should monitor your blood levels closely while taking Amoxicillin."
    },
    {
      "drugs": ["amoxicillin", "warfarin"],
      "severity": "moderate",
      "description": "Amoxicillin may enhance the anticoagulant effect of Warfarin.",
      "warning": "If you are taking Warfarin (a blood thinner), watch for unusual bruising or bleeding while taking Amoxicillin and report it to your doctor."
    },
    {
      "drugs": ["lisinopril", "metformin"],
      "severity": "low",
      "description": "Lisinopril may rarely enhance the blood-sugar-lowering effect of Metformin.",
      "warning": "Monitor your blood sugar levels regularly. Lisinopril may occasionally enhance the effect of Metformin, potentially causing low blood sugar."
    },
    {
      "drugs": ["lisinopril", "potassium supplements"],
      "severity": "high",
      "description": "Lisinopril can increase potassium levels; combined with potassium supplements may cause dangerous hyperkalemia.",
      "warning": "Do not take potassium supplements without your doctor's guidance while on Lisinopril."
    },
    {
      "drugs": ["insulin glargine", "metformin"],
      "severity": "moderate",
      "description": "Combined use increases risk of hypoglycemia.",
      "warning": "You are taking both insulin and Metformin. Monitor your blood sugar closely and watch for signs of low blood sugar: shakiness, sweating, confusion, fast heartbeat."
    },
    {
      "drugs": ["insulin glargine", "lisinopril"],
      "severity": "low",
      "description": "Lisinopril may slightly enhance the blood-sugar-lowering effect of insulin.",
      "warning": "Your blood pressure medication (Lisinopril) may slightly increase insulin's effect. Monitor blood sugar as directed."
    },
    {
      "drugs": ["sertraline", "trazodone"],
      "severity": "high",
      "description": "Both drugs increase serotonin levels. Combined use raises the risk of serotonin syndrome.",
      "warning": "IMPORTANT: Taking Sertraline and Trazodone together increases the risk of serotonin syndrome. Seek immediate medical attention if you experience: agitation, rapid heartbeat, high temperature, muscle twitching, or confusion."
    },
    {
      "drugs": ["sertraline", "levothyroxine"],
      "severity": "low",
      "description": "Sertraline may slightly reduce the effectiveness of Levothyroxine.",
      "warning": "Your thyroid medication (Levothyroxine) effectiveness may be slightly reduced. Take Levothyroxine on an empty stomach, at least 4 hours apart from Sertraline."
    },
    {
      "drugs": ["trazodone", "levothyroxine"],
      "severity": "low",
      "description": "No significant direct interaction, but Trazodone's sedative effects should be monitored.",
      "warning": "Trazodone may cause drowsiness. Take it at bedtime as directed."
    },
    {
      "drugs": ["metformin", "atorvastatin"],
      "severity": "low",
      "description": "Generally safe combination. Atorvastatin may slightly increase blood sugar in some patients.",
      "warning": "Continue monitoring your blood sugar levels as usual. Report any unusual muscle pain or weakness to your doctor."
    },
    {
      "drugs": ["aspirin", "lisinopril"],
      "severity": "moderate",
      "description": "High-dose aspirin may reduce the blood-pressure-lowering effect of Lisinopril.",
      "warning": "Low-dose aspirin (81mg) is generally fine with Lisinopril. Report any changes in blood pressure readings to your doctor."
    }
  ],
  "sideEffects": {
    "amoxicillin": [
      "May cause nausea, diarrhea, or stomach upset. Taking with food may help.",
      "Report any signs of allergic reaction immediately: rash, itching, swelling, severe dizziness, or trouble breathing.",
      "Complete the full course of antibiotics even if you feel better."
    ],
    "lisinopril": [
      "May cause a dry cough, dizziness, or lightheadedness, especially when standing up quickly.",
      "Stay hydrated and avoid getting overheated."
    ],
    "metformin": [
      "Take with food to reduce stomach upset.",
      "Avoid excessive alcohol while taking Metformin.",
      "Report any unusual muscle pain, trouble breathing, or unusual fatigue."
    ],
    "insulin glargine": [
      "Store insulin properly (refrigerated, not frozen).",
      "Rotate injection sites to prevent skin changes.",
      "Always have a fast-acting sugar source available in case of low blood sugar."
    ],
    "sertraline": [
      "May cause nausea, headache, or difficulty sleeping during the first 1-2 weeks. These usually improve.",
      "Do not stop taking abruptly — talk to your doctor about tapering.",
      "Avoid alcohol while taking this medication."
    ],
    "trazodone": [
      "Take at bedtime — causes significant drowsiness.",
      "Avoid driving or operating machinery until you know how it affects you.",
      "Do not combine with alcohol."
    ],
    "atorvastatin": [
      "Take at the same time each day.",
      "Report any unexplained muscle pain, tenderness, or weakness."
    ],
    "levothyroxine": [
      "Take on an empty stomach, 30-60 minutes before breakfast.",
      "Take at least 4 hours apart from calcium, iron, or antacids."
    ]
  }
}
```

**Step 2: Create the rules engine**

Create `src/automation/drug-interaction-rules.ts`:

```typescript
import { VisitData, DrugInteractionCheck, DrugInteraction } from '../types/process-variables'
import rulesData from '../rules/drug-interactions.json'

function normalizeDrug(name: string): string {
  return name.toLowerCase().replace(/\s*\d+\s*mg.*$/i, '').replace(/\s*\(.*\)/, '').trim()
}

export function checkDrugInteractions(visitData: VisitData): DrugInteractionCheck {
  const allDrugs = [
    ...visitData.prescriptions.map((p) => p.drug),
    ...visitData.existingMedications.map((m) => m.split(' ')[0]),
  ]
  const normalizedDrugs = allDrugs.map(normalizeDrug)

  const interactions: DrugInteraction[] = []
  const warnings: string[] = []

  // Check pairwise interactions
  for (const rule of rulesData.interactions) {
    const [drug1, drug2] = rule.drugs.map((d) => d.toLowerCase())
    const hasDrug1 = normalizedDrugs.some((d) => d.includes(drug1) || drug1.includes(d))
    const hasDrug2 = normalizedDrugs.some((d) => d.includes(drug2) || drug2.includes(d))

    if (hasDrug1 && hasDrug2) {
      interactions.push({
        drug1: rule.drugs[0],
        drug2: rule.drugs[1],
        severity: rule.severity as DrugInteraction['severity'],
        description: rule.description,
        warning: rule.warning,
      })
      warnings.push(rule.warning)
    }
  }

  // Add side effects for each drug
  for (const drug of normalizedDrugs) {
    const sideEffects = Object.entries(rulesData.sideEffects).find(
      ([key]) => drug.includes(key.toLowerCase()) || key.toLowerCase().includes(drug)
    )
    if (sideEffects) {
      warnings.push(...sideEffects[1])
    }
  }

  const hasCritical = interactions.some((i) => i.severity === 'critical')
  const hasHigh = interactions.some((i) => i.severity === 'high')

  return {
    safe: !hasCritical && !hasHigh,
    interactions,
    warnings,
    source: 'rules-engine',
  }
}
```

**Step 3: Enable JSON imports in tsconfig**

Add `"resolveJsonModule": true` to `tsconfig.json` compilerOptions.

**Step 4: Verify it compiles**

Run: `npx tsc --noEmit`

**Step 5: Commit**

```bash
git add src/rules/drug-interactions.json src/automation/drug-interaction-rules.ts tsconfig.json
git commit -m "feat: add deterministic drug interaction rules engine"
```

---

### Task 4: Automated Pre-Checks (Readability, Completeness, PHI Scan)

**Files:**
- Create: `src/automation/readability.ts`
- Create: `src/automation/completeness.ts`
- Create: `src/automation/phi-scanner.ts`
- Create: `src/automation/pre-checks.ts` (orchestrates all three)

**Step 1: Create Flesch-Kincaid readability scorer**

Create `src/automation/readability.ts`:

```typescript
import { ReadabilityResult } from '../types/process-variables'

function countSyllables(word: string): number {
  word = word.toLowerCase().replace(/[^a-z]/g, '')
  if (word.length <= 2) return 1
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '')
  word = word.replace(/^y/, '')
  const matches = word.match(/[aeiouy]{1,2}/g)
  return matches ? matches.length : 1
}

export function computeReadability(text: string): ReadabilityResult {
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0)
  const words = text.split(/\s+/).filter((w) => w.replace(/[^a-zA-Z]/g, '').length > 0)
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0)

  const sentenceCount = Math.max(sentences.length, 1)
  const wordCount = Math.max(words.length, 1)

  // Flesch-Kincaid Grade Level formula
  const gradeLevel =
    0.39 * (wordCount / sentenceCount) + 11.8 * (syllables / wordCount) - 15.59

  const rounded = Math.round(Math.max(gradeLevel, 0) * 10) / 10

  return {
    gradeLevel: rounded,
    passed: rounded <= 8,
    words: wordCount,
    sentences: sentenceCount,
    syllables,
  }
}
```

**Step 2: Create completeness checker**

Create `src/automation/completeness.ts`:

```typescript
import { VisitData, DrugInteractionCheck, CompletenessResult } from '../types/process-variables'

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, '')
}

function textContains(haystack: string, needle: string): boolean {
  return normalize(haystack).includes(normalize(needle))
}

export function checkCompleteness(
  draftContent: string,
  visitData: VisitData,
  drugInteractionCheck: DrugInteractionCheck
): CompletenessResult {
  const mentioned: string[] = []
  const missing: string[] = []

  // Check each prescription drug is mentioned
  for (const rx of visitData.prescriptions) {
    const drugName = rx.drug.split('(')[0].trim() // Handle "Insulin Glargine (Lantus)"
    if (textContains(draftContent, drugName)) {
      mentioned.push(`Prescription: ${rx.drug}`)
    } else {
      missing.push(`Prescription: ${rx.drug}`)
    }
  }

  // Check diagnoses are mentioned (in plain language — check key terms)
  for (const dx of visitData.diagnoses) {
    // Extract the description part after the code (e.g., "E11.65 - Type 2 diabetes...")
    const description = dx.includes(' - ') ? dx.split(' - ')[1] : dx
    const keyTerms = description.split(/\s+/).filter((w) => w.length > 4)
    const anyTermFound = keyTerms.some((term) => textContains(draftContent, term))
    if (anyTermFound) {
      mentioned.push(`Diagnosis: ${description}`)
    } else {
      missing.push(`Diagnosis: ${description}`)
    }
  }

  // Check high-severity drug interaction warnings are addressed
  const highSeverityInteractions = drugInteractionCheck.interactions.filter(
    (i) => i.severity === 'high' || i.severity === 'critical'
  )
  for (const interaction of highSeverityInteractions) {
    if (textContains(draftContent, interaction.drug1) && textContains(draftContent, interaction.drug2)) {
      mentioned.push(`Interaction warning: ${interaction.drug1} + ${interaction.drug2}`)
    } else {
      missing.push(`Interaction warning: ${interaction.drug1} + ${interaction.drug2}`)
    }
  }

  const total = mentioned.length + missing.length
  const score = total > 0 ? mentioned.length / total : 1

  return {
    mentioned,
    missing,
    score: Math.round(score * 100) / 100,
    passed: score >= 0.9,
  }
}
```

**Step 3: Create PHI pattern scanner**

Create `src/automation/phi-scanner.ts`:

```typescript
import { PhiScanResult } from '../types/process-variables'

const PHI_PATTERNS = [
  { name: 'SSN', regex: /\b\d{3}-\d{2}-\d{4}\b/g },
  { name: 'SSN (no dashes)', regex: /\b\d{9}\b/g },
  { name: 'MRN', regex: /\bMRN[:\s#]*\d{5,}\b/gi },
  { name: 'Insurance ID', regex: /\b(insurance|policy|member)\s*(id|#|number)[:\s]*[A-Z0-9-]{6,}\b/gi },
  { name: 'ICD Code', regex: /\b[A-Z]\d{2}\.\d{1,2}\b/g },
  { name: 'CPT Code', regex: /\b\d{5}\b/g }, // Only flag if near medical context
  { name: 'Date of Birth', regex: /\b(DOB|date of birth)[:\s]*\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\b/gi },
  { name: 'Phone Number', regex: /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/g },
  { name: 'Email Address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g },
]

// Words that suggest a CPT code match is actually medical context
const MEDICAL_CONTEXT_WORDS = ['code', 'procedure', 'cpt', 'billing', 'claim']

export function scanForPhi(text: string): PhiScanResult {
  const patternsFound: PhiScanResult['patternsFound'] = []

  for (const { name, regex } of PHI_PATTERNS) {
    let match: RegExpExecArray | null
    const re = new RegExp(regex.source, regex.flags)
    while ((match = re.exec(text)) !== null) {
      // Skip CPT code false positives (5-digit numbers without medical context)
      if (name === 'CPT Code') {
        const surrounding = text.slice(Math.max(0, match.index - 50), match.index + 50).toLowerCase()
        if (!MEDICAL_CONTEXT_WORDS.some((w) => surrounding.includes(w))) {
          continue
        }
      }

      patternsFound.push({
        pattern: name,
        match: match[0],
        location: match.index,
      })
    }
  }

  return {
    clean: patternsFound.length === 0,
    patternsFound,
  }
}
```

**Step 4: Create pre-checks orchestrator**

Create `src/automation/pre-checks.ts`:

```typescript
import { VisitData, DrugInteractionCheck, DraftSummary, AutomatedPreChecks } from '../types/process-variables'
import { computeReadability } from './readability'
import { checkCompleteness } from './completeness'
import { scanForPhi } from './phi-scanner'

export function runAutomatedPreChecks(
  draftSummary: DraftSummary,
  visitData: VisitData,
  drugInteractionCheck: DrugInteractionCheck
): AutomatedPreChecks {
  const readability = computeReadability(draftSummary.content)
  const completeness = checkCompleteness(draftSummary.content, visitData, drugInteractionCheck)
  const phiScan = scanForPhi(draftSummary.content)

  return {
    readability,
    completeness,
    phiScan,
    allPassed: readability.passed && completeness.passed && phiScan.clean,
  }
}
```

**Step 5: Verify compile**

Run: `npx tsc --noEmit`

**Step 6: Commit**

```bash
git add src/automation/
git commit -m "feat: add automated pre-checks — readability, completeness, PHI scan"
```

---

### Task 5: LLM Eval Agent (Grounding + Tone)

**Files:**
- Create: `src/agents/eval.ts`

**Step 1: Create the LLM eval agent**

Create `src/agents/eval.ts`:

```typescript
import { ChatGoogleGenerativeAI } from '@langchain/google-genai'
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import { z } from 'zod'
import { VisitData, DraftSummary, LlmEvalResult } from '../types/process-variables'

const model = new ChatGoogleGenerativeAI({
  model: 'gemini-2.5-flash',
  temperature: 0,
})

const evalSchema = z.object({
  groundingScore: z
    .number()
    .describe('Score from 0 to 1. How much of the draft is factually grounded in the visit data. 1.0 = every claim is traceable to source data. 0 = entirely hallucinated.'),
  groundingIssues: z
    .array(z.string())
    .describe('List of specific claims in the draft that cannot be traced to the visit data (hallucinations)'),
  toneResult: z
    .enum(['pass', 'fail'])
    .describe('Whether the tone is warm, empathetic, and appropriate for a patient communication'),
  toneNotes: z
    .string()
    .describe('Brief notes on tone quality — what works well or what needs improvement'),
})

const structuredModel = model.withStructuredOutput(evalSchema)

export async function llmEvalAgent(
  visitData: VisitData,
  draftSummary: DraftSummary
): Promise<LlmEvalResult> {
  const response = await structuredModel.invoke([
    new SystemMessage(
      `You are a quality assurance evaluator for patient communications. You perform two checks:

1. **Factual Grounding**: Compare every factual claim in the draft against the original visit data. Score how well-grounded the draft is:
   - 1.0: Every claim is directly traceable to the visit data
   - 0.8-0.9: Minor additions but nothing harmful
   - 0.5-0.7: Contains some claims not in the source data
   - Below 0.5: Significant hallucination

   Flag specific sentences that contain information NOT present in the visit data.

2. **Tone Assessment**: Is the communication warm, empathetic, reassuring, and appropriate for a patient?
   - Pass: Warm, clear, encouraging
   - Fail: Cold, clinical, frightening, or condescending

Be strict on grounding. Patient safety depends on accuracy.`
    ),
    new HumanMessage(
      `Evaluate this patient communication:

--- DRAFT ---
${draftSummary.content}
--- END DRAFT ---

--- SOURCE VISIT DATA ---
Patient: ${visitData.patientName}
Provider: ${visitData.provider}
Visit Date: ${visitData.visitDate}
Visit Notes: ${visitData.visitNotes}
Diagnoses: ${visitData.diagnoses.join(', ')}
Prescriptions: ${visitData.prescriptions.map((p) => `${p.drug} ${p.dosage} ${p.frequency} for ${p.duration}`).join('; ')}
Existing Medications: ${visitData.existingMedications.join(', ')}
--- END SOURCE ---

Score the grounding and assess the tone.`
    ),
  ])

  return {
    groundingScore: response.groundingScore,
    groundingPassed: response.groundingScore >= 0.85,
    toneResult: response.toneResult,
    toneNotes: response.toneNotes,
    allPassed: response.groundingScore >= 0.85 && response.toneResult === 'pass',
  }
}
```

**Step 2: Verify compile**

Run: `npx tsc --noEmit`

**Step 3: Commit**

```bash
git add src/agents/eval.ts
git commit -m "feat: add LLM eval agent for grounding and tone assessment"
```

---

### Task 6: HIPAA Audit Utilities

**Files:**
- Create: `src/automation/hipaa-audit.ts`

**Step 1: Create HIPAA audit helper functions**

Create `src/automation/hipaa-audit.ts`:

```typescript
import { HipaaAuditStep, HipaaComplianceReport, EvalReport, ProcessVariables } from '../types/process-variables'

export function createAuditStep(
  step: string,
  type: 'llm' | 'automation',
  phiAccessed: string[],
  action: string,
  options?: { model?: string; externalService?: string; attempt?: number }
): HipaaAuditStep {
  return {
    step,
    timestamp: new Date().toISOString(),
    type,
    phiAccessed,
    phiSentToExternalService: !!options?.externalService,
    ...(options?.externalService && { externalService: options.externalService }),
    ...(options?.model && { model: options.model }),
    action,
    ...(options?.attempt !== undefined && { attempt: options.attempt }),
  }
}

export function appendAuditStep(
  existingSteps: HipaaAuditStep[],
  newStep: HipaaAuditStep
): HipaaAuditStep[] {
  return [...existingSteps, newStep]
}

export function compileHipaaReport(
  processInstanceKey: string,
  vars: ProcessVariables & {
    evalReport?: EvalReport
    hipaaAudit?: { steps: HipaaAuditStep[] }
    evalAttempts?: number
  }
): HipaaComplianceReport {
  const steps = vars.hipaaAudit?.steps || []
  const llmSteps = steps.filter((s) => s.type === 'llm')
  const automationSteps = steps.filter((s) => s.type === 'automation')

  const externalServices = [...new Set(
    steps.filter((s) => s.phiSentToExternalService).map((s) => s.externalService!)
  )]

  const allPhiAccessed = [...new Set(steps.flatMap((s) => s.phiAccessed))]
  const phiSentExternally = [...new Set(
    steps.filter((s) => s.phiSentToExternalService).flatMap((s) => s.phiAccessed)
  )]
  const phiNeverSent = allPhiAccessed.filter((p) => !phiSentExternally.includes(p))

  const flags: string[] = []
  if (externalServices.length > 0) {
    flags.push(`PHI (${phiSentExternally.join(', ')}) sent to ${externalServices.join(', ')} — ensure BAA is in place`)
  }
  if (vars.evalReport && !vars.evalReport.overallPassed) {
    flags.push(`Eval did not pass — clinician override was required`)
  }

  return {
    processInstanceKey,
    patientId: vars.visitData.patientId,
    completedAt: new Date().toISOString(),
    summary: {
      totalSteps: steps.length,
      llmSteps: llmSteps.length,
      automationSteps: automationSteps.length,
      phiSentToExternalServices: externalServices,
      evalScores: {
        readability: vars.evalReport?.readability.gradeLevel ?? -1,
        completeness: vars.evalReport?.completeness.score ?? -1,
        grounding: vars.evalReport?.grounding.score ?? -1,
        tone: vars.evalReport?.tone.result ?? 'unknown',
        phiPatternScan: vars.evalReport?.phiScan.clean ? 'clean' : 'flagged',
      },
      evalAttempts: vars.evalAttempts ?? 1,
      clinicianApproved: vars.clinicianDecision?.approved ?? false,
      ...(vars.clinicianDecision?.approved && {
        clinicianApprovedAt: new Date().toISOString(),
      }),
    },
    flags,
  }
}
```

**Step 2: Verify compile**

Run: `npx tsc --noEmit`

**Step 3: Commit**

```bash
git add src/automation/hipaa-audit.ts
git commit -m "feat: add HIPAA audit trail utilities"
```

---

### Task 7: Update BPMN Process Diagram

**Files:**
- Modify: `bpmn/patient-communication.bpmn`

**Step 1: Update the BPMN with new service tasks and gateways**

This is the most complex change. The updated BPMN needs:

- Replace drug interaction service task type from `check-drug-interactions` (LLM) to `check-drug-interactions-rules` (rules engine)
- Add new service tasks after the parallel join:
  - `automated-pre-checks` (readability, completeness, PHI scan)
  - `llm-eval` (grounding + tone)
  - `compile-eval-report`
- Add eval gateway: `<Meets Benchmark?>` with auto-regen loop
- Add `compile-hipaa-report` before send-to-patient
- Remove old compliance-review task (replaced by pre-checks + eval)

Write the complete updated BPMN XML. Key task types:
- `ingest-visit-data` (unchanged)
- `draft-summary` (unchanged)
- `translate` (unchanged)
- `check-drug-interactions-rules` (new — rules engine)
- `automated-pre-checks` (new)
- `llm-eval` (new)
- `compile-eval-report` (new)
- `compile-hipaa-report` (new)
- `send-to-patient` (unchanged)

Gateway conditions:
- Eval gateway: `= evalReport.overallPassed = false` → check attempt count
- Attempt gateway: `= evalAttempts < 2` → auto-regenerate, else → clinician (flagged)
- Clinician gateway: `= clinicianDecision.approved = false` → revise draft

The revision loop goes from Revise Draft back to automated-pre-checks (not all the way back to parallel agents).

**Step 2: Deploy and verify**

Run: `npx ts-node src/deploy.ts`
Expected: Deploys as a new version

**Step 3: Commit**

```bash
git add bpmn/patient-communication.bpmn
git commit -m "feat: update BPMN with eval gates, auto-regen loop, and HIPAA audit"
```

---

### Task 8: Rewrite Workers

**Files:**
- Modify: `src/workers/index.ts`

**Step 1: Rewrite workers to use new automation modules and audit trail**

Replace the entire workers file. Key changes:
- Drug interaction worker calls rules engine instead of LLM agent
- Remove old compliance-review worker
- Add workers: `automated-pre-checks`, `llm-eval`, `compile-eval-report`, `compile-hipaa-report`
- Every worker appends to `hipaaAudit.steps`
- Draft summary worker accepts `evalFeedback` for auto-regen (in addition to clinician feedback)
- Eval report worker compiles all scores and sets `evalAttempts`

Each worker should:
1. Read required variables from job
2. Create a HIPAA audit step entry
3. Execute its logic (automation or LLM)
4. Log results to console
5. Return completed variables including updated `hipaaAudit`

Worker list (10 total):
1. `ingest-visit-data` — automation, validates data
2. `draft-summary` — LLM, accepts feedback from eval or clinician
3. `translate` — LLM
4. `check-drug-interactions-rules` — automation, rules engine
5. `automated-pre-checks` — automation, readability + completeness + PHI
6. `llm-eval` — LLM, grounding + tone
7. `compile-eval-report` — automation, merges all scores
8. `auto-regenerate-draft` — automation, prepares eval feedback for draft-summary
9. `compile-hipaa-report` — automation, final HIPAA report
10. `send-to-patient` — automation, sends email via Resend

**Step 2: Verify compile**

Run: `npx tsc --noEmit`

**Step 3: Commit**

```bash
git add src/workers/index.ts
git commit -m "feat: rewrite workers with automation, evals, and HIPAA audit trail"
```

---

### Task 9: Clean Up Old Files

**Files:**
- Delete: `src/agents/drug-interaction-check.ts` (replaced by rules engine)
- Delete: `src/agents/compliance-review.ts` (replaced by pre-checks + eval)

**Step 1: Remove old LLM-based agents**

```bash
git rm src/agents/drug-interaction-check.ts src/agents/compliance-review.ts
```

**Step 2: Verify compile**

Run: `npx tsc --noEmit`

**Step 3: Commit**

```bash
git commit -m "chore: remove old LLM agents replaced by automation + evals"
```

---

### Task 10: End-to-End Test

**Step 1: Cancel any stale process instances**

```bash
# Via REST API — cancel all active instances
```

**Step 2: Restart workers**

```bash
npx ts-node src/workers/index.ts
```
Expected: All 10 workers register

**Step 3: Start process instance**

```bash
npx ts-node src/start-process.ts
```

**Step 4: Verify in worker logs**

Expected flow:
1. `[ingest-visit-data]` — validates data
2. `[draft-summary]` — LLM generates draft
3. `[translate]` — LLM translates
4. `[drug-check-rules]` — rules engine, no API call
5. `[automated-pre-checks]` — readability, completeness, PHI scan scores
6. `[llm-eval]` — grounding score, tone assessment
7. `[compile-eval-report]` — all scores compiled
8. If eval fails: `[auto-regenerate]` → back to step 5
9. If fails again: escalated to clinician (approve in Tasklist)
10. `[compile-hipaa-report]` — final audit report
11. `[send-to-patient]` — email sent

**Step 5: Verify audit data in Operate**

Check process variables in Operate for:
- `evalReport` with all scores
- `hipaaAudit` with step-by-step trail
- `hipaaComplianceReport` with summary and flags
- `drugInteractionCheck.source` = `"rules-engine"`

**Step 6: Commit any fixes**

```bash
git add -A
git commit -m "test: verify end-to-end pipeline with production enhancements"
```

---

### Task 11: Create Pull Request

**Step 1: Push feature branch**

```bash
git push origin feat/production-pipeline
```

**Step 2: Create PR**

```bash
gh pr create --title "feat: production pipeline — automation, evals, HIPAA audit" --body "$(cat <<'EOF'
## Summary
- **Pillar 1: LLM vs Automation** — Drug interaction check replaced with deterministic rules engine. Added automated pre-checks (Flesch-Kincaid readability, completeness checklist, PHI pattern scan).
- **Pillar 2: LLM Evals** — Added grounding + tone eval agent. Auto-regeneration loop: first failure triggers automatic redraft, second failure escalates to clinician.
- **Pillar 3: HIPAA Audit** — Every worker writes structured audit entries. Final HIPAA compliance report compiled as process variable, visible in Operate.

## Changes
- 4 new automation modules in `src/automation/`
- 1 new LLM eval agent in `src/agents/eval.ts`
- Drug interaction rules database in `src/rules/drug-interactions.json`
- Updated BPMN with eval gates and auto-regen loop
- Rewritten workers (10 total: 7 automation, 3 LLM)
- Removed old LLM agents (drug-interaction-check, compliance-review)

## Test plan
- [ ] All 10 workers register without errors
- [ ] Drug interaction check returns `source: "rules-engine"`
- [ ] Automated pre-checks produce readability, completeness, PHI scores
- [ ] LLM eval produces grounding score and tone assessment
- [ ] Auto-regeneration triggers when eval fails (attempt 1)
- [ ] Clinician escalation triggers on second failure
- [ ] HIPAA audit trail visible in Operate variables
- [ ] Email delivered via Resend after approval
- [ ] Tested with all 3 patient cases

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

---

### Task 12: Update Documentation

**Files:**
- Modify: `README.md`
- Modify: `CLAUDE.md`

**Step 1: Update README**

Update architecture diagram, tech stack table, and flow description to reflect:
- Rules engine for drug interactions
- Automated pre-checks
- LLM evals with auto-regen
- HIPAA audit trail

**Step 2: Update CLAUDE.md**

Update file map, environment variables, npm scripts, and common issues.

**Step 3: Commit**

```bash
git add README.md CLAUDE.md
git commit -m "docs: update README and CLAUDE.md for production pipeline"
git push origin feat/production-pipeline
```
