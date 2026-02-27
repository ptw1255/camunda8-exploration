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
