import { sampleVisits } from './data/sample-visit'
import { DraftSummary, DrugInteractionCheck } from './types/process-variables'

// Named patient aliases
export const mariaVisit = sampleVisits[0] // URI, 1 Rx, Spanish
export const jamesVisit = sampleVisits[1] // Complex diabetes, 3 Rx, English
export const anhVisit = sampleVisits[2] // Mental health, Sertraline+Trazodone, Vietnamese

// A draft that mentions all of James's prescriptions and diagnoses
export const completeDraftForJames: DraftSummary = {
  content: `Dear James Thompson,

Thank you for visiting Dr. Michael Rivera on 2026-02-27. During your visit, we discussed your Type 2 diabetes with hyperglycemia and diabetic neuropathy, as well as your essential hypertension.

Your doctor has prescribed Insulin Glargine 20 units once daily at bedtime, Metformin 1000mg twice daily, and Lisinopril 20mg once daily. These medications will help manage your blood sugar levels and blood pressure.

Your HbA1c was elevated at 9.2%, and we are adjusting your treatment plan. You have been referred to ophthalmology for a diabetic retinopathy screening and to a nutritionist.

Please follow up as directed and monitor your blood sugar regularly.`,
  readabilityScore: 7.5,
}

// A draft that contains PHI patterns
export const draftWithPhi: DraftSummary = {
  content:
    'Patient SSN 123-45-6789 was seen. MRN: 123456. DOB: 01/15/1990. Contact: test@example.com or 555-123-4567.',
  readabilityScore: 5.0,
}

// A draft with very high reading level (medical jargon)
export const complexDraft: DraftSummary = {
  content:
    'The patient exhibited symptomatology consistent with the pathophysiological manifestation of hyperglycemic ketoacidosis necessitating pharmacotherapeutic intervention with exogenous insulin administration and concomitant antihyperglycemic pharmacological agents for glycemic homeostasis.',
  readabilityScore: 18.0,
}

// Safe drug interaction result (no high/critical)
export const safeDrugCheck: DrugInteractionCheck = {
  safe: true,
  interactions: [],
  warnings: ['Monitor your blood sugar levels regularly.'],
  source: 'rules-engine',
}

// Unsafe drug interaction result (high severity)
export const unsafeDrugCheck: DrugInteractionCheck = {
  safe: false,
  interactions: [
    {
      drug1: 'Sertraline',
      drug2: 'Trazodone',
      severity: 'high',
      description: 'Both drugs increase serotonin levels.',
      warning: 'Risk of serotonin syndrome when combining serotonergic medications.',
    },
  ],
  warnings: ['Risk of serotonin syndrome when combining serotonergic medications.'],
  source: 'rules-engine',
}
