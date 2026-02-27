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
