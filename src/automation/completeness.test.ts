import { checkCompleteness } from './completeness'
import {
  jamesVisit,
  mariaVisit,
  anhVisit,
  completeDraftForJames,
  safeDrugCheck,
  unsafeDrugCheck,
} from '../test-fixtures'
import { DrugInteractionCheck } from '../types/process-variables'

const noDrugInteractions: DrugInteractionCheck = {
  safe: true,
  interactions: [],
  warnings: [],
  source: 'rules-engine',
}

describe('checkCompleteness', () => {
  // --- Complete draft for James ---

  it('passes when all prescriptions and diagnoses are mentioned', () => {
    const result = checkCompleteness(completeDraftForJames.content, jamesVisit, safeDrugCheck)
    expect(result.passed).toBe(true)
    expect(result.score).toBeGreaterThanOrEqual(0.9)
  })

  it('lists all mentioned prescriptions for James', () => {
    const result = checkCompleteness(completeDraftForJames.content, jamesVisit, safeDrugCheck)
    const mentionedPrescriptions = result.mentioned.filter((m) => m.startsWith('Prescription:'))
    // James has 3 prescriptions
    expect(mentionedPrescriptions.length).toBe(3)
  })

  it('lists all mentioned diagnoses for James', () => {
    const result = checkCompleteness(completeDraftForJames.content, jamesVisit, safeDrugCheck)
    const mentionedDiagnoses = result.mentioned.filter((m) => m.startsWith('Diagnosis:'))
    // James has 3 diagnoses
    expect(mentionedDiagnoses.length).toBe(3)
  })

  // --- Empty draft ---

  it('returns score 0 for an empty draft', () => {
    const result = checkCompleteness('', jamesVisit, safeDrugCheck)
    expect(result.score).toBe(0)
    expect(result.passed).toBe(false)
    expect(result.missing.length).toBeGreaterThan(0)
    expect(result.mentioned).toHaveLength(0)
  })

  // --- Partial mentions ---

  it('detects partial completeness when only some drugs are mentioned', () => {
    const partialDraft = 'Your doctor prescribed Insulin Glargine for blood sugar management.'
    const result = checkCompleteness(partialDraft, jamesVisit, safeDrugCheck)
    expect(result.score).toBeGreaterThan(0)
    expect(result.score).toBeLessThan(1)
    expect(result.mentioned.length).toBeGreaterThan(0)
    expect(result.missing.length).toBeGreaterThan(0)
  })

  // --- Diagnosis key term extraction ---

  it('matches diagnosis by key terms longer than 4 characters', () => {
    // Maria's diagnosis: "J06.9 - Acute upper respiratory infection, unspecified"
    // Key terms > 4 chars: "Acute", "upper", "respiratory", "infection", "unspecified"
    const draftMentioningKeyTerm = 'The patient has a respiratory infection. Take Amoxicillin as directed.'
    const result = checkCompleteness(draftMentioningKeyTerm, mariaVisit, noDrugInteractions)
    const mentionedDiagnoses = result.mentioned.filter((m) => m.startsWith('Diagnosis:'))
    expect(mentionedDiagnoses.length).toBe(1)
  })

  it('marks diagnosis as missing when no key terms match', () => {
    const irrelevantDraft = 'Hello. Take your Amoxicillin pills.'
    const result = checkCompleteness(irrelevantDraft, mariaVisit, noDrugInteractions)
    const missingDiagnoses = result.missing.filter((m) => m.startsWith('Diagnosis:'))
    expect(missingDiagnoses.length).toBe(1)
  })

  // --- Drug interaction warning completeness ---

  it('marks high-severity interaction warning as missing when drugs not mentioned', () => {
    // unsafeDrugCheck has sertraline + trazodone high severity
    const draftWithoutDrugs = 'Thank you for your visit. Please rest well.'
    const result = checkCompleteness(draftWithoutDrugs, anhVisit, unsafeDrugCheck)
    const missingInteractions = result.missing.filter((m) => m.startsWith('Interaction warning:'))
    expect(missingInteractions.length).toBe(1)
    expect(missingInteractions[0]).toContain('Sertraline')
    expect(missingInteractions[0]).toContain('Trazodone')
  })

  it('marks high-severity interaction warning as mentioned when both drugs appear in text', () => {
    const draftWithBothDrugs =
      'You are taking Sertraline and Trazodone together. Be aware of serotonin syndrome risk.'
    const result = checkCompleteness(draftWithBothDrugs, anhVisit, unsafeDrugCheck)
    const mentionedInteractions = result.mentioned.filter((m) => m.startsWith('Interaction warning:'))
    expect(mentionedInteractions.length).toBe(1)
  })

  it('ignores low/moderate interactions for completeness checking', () => {
    // safeDrugCheck has no interactions, so nothing to check
    const result = checkCompleteness(completeDraftForJames.content, jamesVisit, safeDrugCheck)
    const interactionItems = [...result.mentioned, ...result.missing].filter((m) =>
      m.startsWith('Interaction warning:')
    )
    expect(interactionItems).toHaveLength(0)
  })
})
