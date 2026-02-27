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
