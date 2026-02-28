import { createAuditStep, appendAuditStep, compileHipaaReport } from './hipaa-audit'
import { jamesVisit, safeDrugCheck } from '../test-fixtures'
import { HipaaAuditStep, ProcessVariables, EvalReport } from '../types/process-variables'

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/

describe('createAuditStep', () => {
  it('creates a step with required fields and an ISO timestamp', () => {
    const step = createAuditStep('draft-generation', 'llm', ['visitNotes', 'diagnoses'], 'Generated patient summary')
    expect(step.step).toBe('draft-generation')
    expect(step.type).toBe('llm')
    expect(step.phiAccessed).toEqual(['visitNotes', 'diagnoses'])
    expect(step.action).toBe('Generated patient summary')
    expect(step.timestamp).toMatch(ISO_DATE_REGEX)
    expect(step.phiSentToExternalService).toBe(false)
  })

  it('creates a step without optional fields when no options provided', () => {
    const step = createAuditStep('phi-scan', 'automation', [], 'Scanned for PHI')
    expect(step.model).toBeUndefined()
    expect(step.externalService).toBeUndefined()
    expect(step.attempt).toBeUndefined()
  })

  it('includes model when specified in options', () => {
    const step = createAuditStep('draft-generation', 'llm', ['visitNotes'], 'Generated draft', {
      model: 'gpt-4o',
    })
    expect(step.model).toBe('gpt-4o')
  })

  it('marks PHI sent externally when externalService is provided', () => {
    const step = createAuditStep('draft-generation', 'llm', ['visitNotes'], 'Sent to OpenAI', {
      externalService: 'openai',
    })
    expect(step.phiSentToExternalService).toBe(true)
    expect(step.externalService).toBe('openai')
  })

  it('includes attempt number when specified', () => {
    const step = createAuditStep('eval', 'llm', [], 'Ran eval', { attempt: 2 })
    expect(step.attempt).toBe(2)
  })
})

describe('appendAuditStep', () => {
  it('returns a new array with the step appended', () => {
    const existing: HipaaAuditStep[] = [
      createAuditStep('step-1', 'automation', [], 'First step'),
    ]
    const newStep = createAuditStep('step-2', 'llm', ['visitNotes'], 'Second step')
    const result = appendAuditStep(existing, newStep)
    expect(result).toHaveLength(2)
    expect(result[1].step).toBe('step-2')
  })

  it('does not mutate the original array (immutability)', () => {
    const existing: HipaaAuditStep[] = [
      createAuditStep('step-1', 'automation', [], 'First step'),
    ]
    const originalLength = existing.length
    const newStep = createAuditStep('step-2', 'llm', [], 'Second step')
    appendAuditStep(existing, newStep)
    expect(existing).toHaveLength(originalLength)
  })
})

describe('compileHipaaReport', () => {
  const baseVars: ProcessVariables = {
    visitData: jamesVisit,
    drugInteractionCheck: safeDrugCheck,
  }

  it('compiles a report with basic fields and correct patient ID', () => {
    const vars = {
      ...baseVars,
      hipaaAudit: { steps: [] },
    }
    const report = compileHipaaReport('pi-12345', vars)
    expect(report.processInstanceKey).toBe('pi-12345')
    expect(report.patientId).toBe(jamesVisit.patientId)
    expect(report.completedAt).toMatch(ISO_DATE_REGEX)
  })

  it('counts LLM and automation steps separately', () => {
    const steps: HipaaAuditStep[] = [
      createAuditStep('draft', 'llm', ['visitNotes'], 'Generated draft', { model: 'gpt-4o', externalService: 'openai' }),
      createAuditStep('eval', 'llm', ['visitNotes'], 'Ran eval', { model: 'gpt-4o', externalService: 'openai' }),
      createAuditStep('phi-scan', 'automation', [], 'Scanned for PHI'),
    ]
    const vars = { ...baseVars, hipaaAudit: { steps } }
    const report = compileHipaaReport('pi-123', vars)
    expect(report.summary.totalSteps).toBe(3)
    expect(report.summary.llmSteps).toBe(2)
    expect(report.summary.automationSteps).toBe(1)
  })

  it('identifies external services that received PHI', () => {
    const steps: HipaaAuditStep[] = [
      createAuditStep('draft', 'llm', ['visitNotes', 'diagnoses'], 'Generated draft', {
        externalService: 'openai',
      }),
    ]
    const vars = { ...baseVars, hipaaAudit: { steps } }
    const report = compileHipaaReport('pi-123', vars)
    expect(report.summary.phiSentToExternalServices).toContain('openai')
  })

  it('flags PHI sent to external services with BAA reminder', () => {
    const steps: HipaaAuditStep[] = [
      createAuditStep('draft', 'llm', ['visitNotes'], 'Generated draft', {
        externalService: 'openai',
      }),
    ]
    const vars = { ...baseVars, hipaaAudit: { steps } }
    const report = compileHipaaReport('pi-123', vars)
    expect(report.flags.length).toBeGreaterThan(0)
    expect(report.flags.some((f) => f.includes('BAA'))).toBe(true)
  })

  it('flags when eval did not pass (clinician override required)', () => {
    const failedEval: EvalReport = {
      readability: { gradeLevel: 10, passed: false, words: 50, sentences: 3, syllables: 80 },
      completeness: { mentioned: [], missing: ['Prescription: Metformin'], score: 0.5, passed: false },
      phiScan: { clean: true, patternsFound: [] },
      grounding: { score: 0.7, passed: false },
      tone: { result: 'fail', notes: 'Too clinical' },
      overallPassed: false,
      evalAttempt: 1,
    }
    const vars = { ...baseVars, evalReport: failedEval, hipaaAudit: { steps: [] } }
    const report = compileHipaaReport('pi-123', vars)
    expect(report.flags.some((f) => f.includes('Eval did not pass'))).toBe(true)
  })

  it('reports eval scores from the eval report', () => {
    const evalReport: EvalReport = {
      readability: { gradeLevel: 6.5, passed: true, words: 100, sentences: 10, syllables: 140 },
      completeness: { mentioned: ['Drug A'], missing: [], score: 1.0, passed: true },
      phiScan: { clean: true, patternsFound: [] },
      grounding: { score: 0.95, passed: true },
      tone: { result: 'pass', notes: 'Empathetic' },
      overallPassed: true,
      evalAttempt: 1,
    }
    const vars = { ...baseVars, evalReport, hipaaAudit: { steps: [] } }
    const report = compileHipaaReport('pi-123', vars)
    expect(report.summary.evalScores.readability).toBe(6.5)
    expect(report.summary.evalScores.completeness).toBe(1.0)
    expect(report.summary.evalScores.grounding).toBe(0.95)
    expect(report.summary.evalScores.tone).toBe('pass')
    expect(report.summary.evalScores.phiPatternScan).toBe('clean')
  })

  it('defaults eval scores to -1/unknown when no eval report exists', () => {
    const vars = { ...baseVars, hipaaAudit: { steps: [] } }
    const report = compileHipaaReport('pi-123', vars)
    expect(report.summary.evalScores.readability).toBe(-1)
    expect(report.summary.evalScores.completeness).toBe(-1)
    expect(report.summary.evalScores.grounding).toBe(-1)
    expect(report.summary.evalScores.tone).toBe('unknown')
    expect(report.summary.evalScores.phiPatternScan).toBe('flagged')
  })

  it('includes clinicianApprovedAt only when clinician approved', () => {
    const vars = {
      ...baseVars,
      clinicianDecision: { approved: true, feedback: 'Looks good' },
      hipaaAudit: { steps: [] },
    }
    const report = compileHipaaReport('pi-123', vars)
    expect(report.summary.clinicianApproved).toBe(true)
    expect(report.summary.clinicianApprovedAt).toMatch(ISO_DATE_REGEX)
  })
})
