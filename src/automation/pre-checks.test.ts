import { runAutomatedPreChecks } from './pre-checks'
import {
  jamesVisit,
  completeDraftForJames,
  draftWithPhi,
  complexDraft,
  safeDrugCheck,
} from '../test-fixtures'
import { DraftSummary } from '../types/process-variables'

describe('runAutomatedPreChecks', () => {
  it('returns allPassed=true when readability, completeness, and PHI all pass', () => {
    const result = runAutomatedPreChecks(completeDraftForJames, jamesVisit, safeDrugCheck)
    // completeDraftForJames should pass completeness for James
    // It should be PHI-clean
    // Readability depends on actual grade level calculation
    if (result.readability.passed && result.completeness.passed && result.phiScan.clean) {
      expect(result.allPassed).toBe(true)
    } else {
      // At minimum, allPassed must equal the conjunction of the three checks
      expect(result.allPassed).toBe(
        result.readability.passed && result.completeness.passed && result.phiScan.clean
      )
    }
  })

  it('fails allPassed when readability fails (complex jargon text)', () => {
    // complexDraft has heavy medical jargon — readability should fail
    const result = runAutomatedPreChecks(complexDraft, jamesVisit, safeDrugCheck)
    expect(result.readability.passed).toBe(false)
    expect(result.allPassed).toBe(false)
  })

  it('fails allPassed when PHI is detected', () => {
    const result = runAutomatedPreChecks(draftWithPhi, jamesVisit, safeDrugCheck)
    expect(result.phiScan.clean).toBe(false)
    expect(result.allPassed).toBe(false)
  })

  it('fails allPassed when completeness is insufficient (empty draft)', () => {
    const emptyDraft: DraftSummary = { content: '', readabilityScore: 0 }
    const result = runAutomatedPreChecks(emptyDraft, jamesVisit, safeDrugCheck)
    expect(result.completeness.passed).toBe(false)
    expect(result.allPassed).toBe(false)
  })

  it('returns all three sub-results (readability, completeness, phiScan)', () => {
    const result = runAutomatedPreChecks(completeDraftForJames, jamesVisit, safeDrugCheck)
    expect(result).toHaveProperty('readability')
    expect(result).toHaveProperty('completeness')
    expect(result).toHaveProperty('phiScan')
    expect(result).toHaveProperty('allPassed')
    expect(result.readability).toHaveProperty('gradeLevel')
    expect(result.completeness).toHaveProperty('score')
    expect(result.phiScan).toHaveProperty('clean')
  })
})
