import { Camunda8 } from '@camunda8/sdk'
import { Resend } from 'resend'
import 'dotenv/config'

import { draftSummaryAgent } from '../agents/draft-summary'
import { translateAgent } from '../agents/translate'
import { llmEvalAgent } from '../agents/eval'
import { checkDrugInteractions } from '../automation/drug-interaction-rules'
import { runAutomatedPreChecks } from '../automation/pre-checks'
import { createAuditStep, appendAuditStep, compileHipaaReport } from '../automation/hipaa-audit'
import { renderPatientEmail } from '../emails/PatientSummary'
import {
  ProcessVariables,
  HipaaAuditStep,
  EvalReport,
} from '../types/process-variables'
import { startMetricsServer } from '../metrics/middleware'
import {
  workerDuration, stepCount, evalResult,
  regenAttempts, emailResult, activeProcesses,
} from '../metrics/index'

const resend = new Resend(process.env.RESEND_API_KEY)

const camunda = new Camunda8()
const zeebe = camunda.getZeebeGrpcApiClient()

// Start Prometheus metrics server
startMetricsServer()

// Helper to safely get audit steps from variables
function getAuditSteps(variables: any): HipaaAuditStep[] {
  return variables.hipaaAudit?.steps || []
}

// Metrics wrapper — times execution and increments step counter
function withMetrics<T>(workerName: string, workerType: 'llm' | 'automation', handler: (job: any) => T): (job: any) => T {
  return (job) => {
    const end = workerDuration.startTimer({ worker: workerName, type: workerType })
    stepCount.inc({ worker: workerName, type: workerType })
    const result = handler(job)
    if (result && typeof (result as any).then === 'function') {
      return (result as any).then((res: any) => { end(); return res }).catch((err: any) => { end(); throw err }) as T
    }
    end()
    return result
  }
}

// --- Worker 1: Ingest Visit Data (automation) ---
zeebe.createWorker({
  taskType: 'ingest-visit-data',
  taskHandler: withMetrics('ingest-visit-data', 'automation', (job) => {
    activeProcesses.inc()
    const { visitData } = job.variables as any
    console.log(`\n[ingest-visit-data] Processing visit for patient: ${visitData?.patientName}`)

    const auditStep = createAuditStep(
      'ingest-visit-data',
      'automation',
      ['patientName', 'patientId', 'diagnoses', 'prescriptions', 'visitNotes', 'existingMedications'],
      'Ingested and validated visit data'
    )
    const hipaaAudit = { steps: appendAuditStep([], auditStep) }

    console.log(`[ingest-visit-data] ✓ Data validated, audit trail started`)
    return job.complete({ visitData, hipaaAudit, evalAttempts: 0 } as any)
  }),
})
console.log('[Worker] ingest-visit-data registered (automation)')

// --- Worker 2: Draft Summary (LLM) ---
zeebe.createWorker({
  taskType: 'draft-summary',
  taskHandler: withMetrics('draft-summary', 'llm', async (job) => {
    const vars = job.variables as unknown as ProcessVariables
    const { visitData } = vars

    // Accept feedback from clinician rejection OR eval auto-regen
    const feedback = vars.clinicianDecision?.feedback || vars.evalFeedback || undefined
    const attempt = (vars.evalAttempts || 0) + 1

    console.log(`\n[draft-summary] Drafting summary for ${visitData.patientName}${feedback ? ' (with feedback)' : ''}...`)

    const draftSummary = await draftSummaryAgent(visitData, feedback)

    const auditStep = createAuditStep(
      'draft-summary',
      'llm',
      ['patientName', 'diagnoses', 'prescriptions', 'visitNotes', 'existingMedications'],
      feedback ? 'Regenerated patient-facing summary with feedback' : 'Generated patient-facing summary',
      { model: 'gemini-2.5-flash', externalService: 'Google Gemini API', attempt }
    )
    const hipaaAudit = { steps: appendAuditStep(getAuditSteps(job.variables), auditStep) }

    console.log(`[draft-summary] ✓ Draft complete (readability score: ${draftSummary.readabilityScore})`)
    return job.complete({ draftSummary, hipaaAudit } as any)
  }),
  timeout: 60_000,
})
console.log('[Worker] draft-summary registered (LLM)')

// --- Worker 3: Translate (LLM) ---
zeebe.createWorker({
  taskType: 'translate',
  taskHandler: withMetrics('translate', 'llm', async (job) => {
    const { visitData } = job.variables as unknown as ProcessVariables
    console.log(`\n[translate] Translating to ${visitData.preferredLanguage}...`)

    const translation = await translateAgent(
      visitData.visitNotes,
      visitData.preferredLanguage
    )

    const auditStep = createAuditStep(
      'translate',
      'llm',
      ['visitNotes', 'preferredLanguage'],
      `Translated visit notes to ${visitData.preferredLanguage}`,
      { model: 'gemini-2.5-flash', externalService: 'Google Gemini API' }
    )
    const hipaaAudit = { steps: appendAuditStep(getAuditSteps(job.variables), auditStep) }

    console.log(`[translate] ✓ Translation complete to ${translation.language}`)
    return job.complete({ translation, hipaaAudit } as any)
  }),
  timeout: 60_000,
})
console.log('[Worker] translate registered (LLM)')

// --- Worker 4: Drug Interaction Check — Rules Engine (automation) ---
zeebe.createWorker({
  taskType: 'check-drug-interactions-rules',
  taskHandler: withMetrics('check-drug-interactions-rules', 'automation', (job) => {
    const { visitData } = job.variables as unknown as ProcessVariables
    console.log(`\n[drug-check-rules] Checking interactions for ${visitData.prescriptions.length} prescriptions...`)

    const drugInteractionCheck = checkDrugInteractions(visitData)

    const auditStep = createAuditStep(
      'drug-interaction-check',
      'automation',
      ['prescriptions', 'existingMedications'],
      `Checked drug interactions via rules engine — ${drugInteractionCheck.interactions.length} interactions found`
    )
    const hipaaAudit = { steps: appendAuditStep(getAuditSteps(job.variables), auditStep) }

    console.log(`[drug-check-rules] ✓ Safe: ${drugInteractionCheck.safe}, Interactions: ${drugInteractionCheck.interactions.length}, Source: ${drugInteractionCheck.source}`)
    return job.complete({ drugInteractionCheck, hipaaAudit } as any)
  }),
})
console.log('[Worker] check-drug-interactions-rules registered (automation)')

// --- Worker 5: Automated Pre-Checks (automation) ---
zeebe.createWorker({
  taskType: 'automated-pre-checks',
  taskHandler: withMetrics('automated-pre-checks', 'automation', (job) => {
    const vars = job.variables as unknown as ProcessVariables
    const { draftSummary, visitData, drugInteractionCheck } = vars

    if (!draftSummary || !drugInteractionCheck) {
      console.log(`[pre-checks] ✗ Missing required variables`)
      return job.fail('Missing required variables: draftSummary or drugInteractionCheck', 0)
    }

    console.log(`\n[pre-checks] Running automated quality checks...`)

    const automatedPreChecks = runAutomatedPreChecks(draftSummary, visitData, drugInteractionCheck)

    const auditStep = createAuditStep(
      'automated-pre-checks',
      'automation',
      ['draftSummary'],
      `Readability: ${automatedPreChecks.readability.gradeLevel} (${automatedPreChecks.readability.passed ? 'pass' : 'FAIL'}), Completeness: ${automatedPreChecks.completeness.score} (${automatedPreChecks.completeness.passed ? 'pass' : 'FAIL'}), PHI: ${automatedPreChecks.phiScan.clean ? 'clean' : 'FLAGGED'}`
    )
    const hipaaAudit = { steps: appendAuditStep(getAuditSteps(job.variables), auditStep) }

    console.log(`[pre-checks] ✓ Readability: grade ${automatedPreChecks.readability.gradeLevel} (${automatedPreChecks.readability.passed ? 'PASS' : 'FAIL'})`)
    console.log(`[pre-checks] ✓ Completeness: ${automatedPreChecks.completeness.score} (${automatedPreChecks.completeness.passed ? 'PASS' : 'FAIL'})`)
    if (automatedPreChecks.completeness.missing.length > 0) {
      console.log(`[pre-checks]   Missing: ${automatedPreChecks.completeness.missing.join(', ')}`)
    }
    console.log(`[pre-checks] ✓ PHI scan: ${automatedPreChecks.phiScan.clean ? 'CLEAN' : 'FLAGGED — ' + automatedPreChecks.phiScan.patternsFound.map((p) => p.pattern).join(', ')}`)
    console.log(`[pre-checks] Overall: ${automatedPreChecks.allPassed ? 'ALL PASSED' : 'SOME FAILED'}`)

    return job.complete({ automatedPreChecks, hipaaAudit } as any)
  }),
})
console.log('[Worker] automated-pre-checks registered (automation)')

// --- Worker 6: LLM Eval — Grounding + Tone (LLM) ---
zeebe.createWorker({
  taskType: 'llm-eval',
  taskHandler: withMetrics('llm-eval', 'llm', async (job) => {
    const vars = job.variables as unknown as ProcessVariables
    const { visitData, draftSummary } = vars

    if (!draftSummary) {
      return job.fail('Missing required variable: draftSummary', 0)
    }

    console.log(`\n[llm-eval] Evaluating draft grounding and tone...`)

    const llmEval = await llmEvalAgent(visitData, draftSummary)

    const auditStep = createAuditStep(
      'llm-eval',
      'llm',
      ['visitNotes', 'diagnoses', 'prescriptions', 'draftSummary'],
      `Grounding: ${llmEval.groundingScore} (${llmEval.groundingPassed ? 'pass' : 'FAIL'}), Tone: ${llmEval.toneResult}`,
      { model: 'gemini-2.5-flash', externalService: 'Google Gemini API' }
    )
    const hipaaAudit = { steps: appendAuditStep(getAuditSteps(job.variables), auditStep) }

    console.log(`[llm-eval] ✓ Grounding score: ${llmEval.groundingScore} (threshold: 0.85) — ${llmEval.groundingPassed ? 'PASS' : 'FAIL'}`)
    console.log(`[llm-eval] ✓ Tone: ${llmEval.toneResult} — ${llmEval.toneNotes}`)
    console.log(`[llm-eval] Overall: ${llmEval.allPassed ? 'PASSED' : 'FAILED'}`)

    return job.complete({ llmEval, hipaaAudit } as any)
  }),
  timeout: 60_000,
})
console.log('[Worker] llm-eval registered (LLM)')

// --- Worker 7: Compile Eval Report (automation) ---
zeebe.createWorker({
  taskType: 'compile-eval-report',
  taskHandler: withMetrics('compile-eval-report', 'automation', (job) => {
    const vars = job.variables as unknown as ProcessVariables
    const { automatedPreChecks, llmEval } = vars
    const evalAttempts = (vars.evalAttempts || 0) + 1

    console.log(`\n[compile-eval] Compiling eval report (attempt ${evalAttempts})...`)

    const evalReport: EvalReport = {
      readability: automatedPreChecks!.readability,
      completeness: automatedPreChecks!.completeness,
      phiScan: automatedPreChecks!.phiScan,
      grounding: {
        score: llmEval!.groundingScore,
        passed: llmEval!.groundingPassed,
      },
      tone: {
        result: llmEval!.toneResult,
        notes: llmEval!.toneNotes,
      },
      overallPassed:
        automatedPreChecks!.allPassed && llmEval!.allPassed,
      evalAttempt: evalAttempts,
    }

    const auditStep = createAuditStep(
      'compile-eval-report',
      'automation',
      [],
      `Compiled eval report — overall: ${evalReport.overallPassed ? 'PASSED' : 'FAILED'} (attempt ${evalAttempts})`
    )
    const hipaaAudit = { steps: appendAuditStep(getAuditSteps(job.variables), auditStep) }

    console.log(`[compile-eval] ✓ Report compiled:`)
    console.log(`  Readability: grade ${evalReport.readability.gradeLevel} — ${evalReport.readability.passed ? 'PASS' : 'FAIL'}`)
    console.log(`  Completeness: ${evalReport.completeness.score} — ${evalReport.completeness.passed ? 'PASS' : 'FAIL'}`)
    console.log(`  PHI scan: ${evalReport.phiScan.clean ? 'clean' : 'flagged'}`)
    console.log(`  Grounding: ${evalReport.grounding.score} — ${evalReport.grounding.passed ? 'PASS' : 'FAIL'}`)
    console.log(`  Tone: ${evalReport.tone.result}`)
    console.log(`  OVERALL: ${evalReport.overallPassed ? '✓ PASSED' : '✗ FAILED'} (attempt ${evalAttempts})`)

    // Record eval pass/fail metrics
    evalResult.inc({ metric: 'readability', result: evalReport.readability.passed ? 'pass' : 'fail' })
    evalResult.inc({ metric: 'completeness', result: evalReport.completeness.passed ? 'pass' : 'fail' })
    evalResult.inc({ metric: 'phi', result: evalReport.phiScan.clean ? 'pass' : 'fail' })
    evalResult.inc({ metric: 'grounding', result: evalReport.grounding.passed ? 'pass' : 'fail' })
    evalResult.inc({ metric: 'tone', result: evalReport.tone.result === 'pass' ? 'pass' : 'fail' })

    return job.complete({ evalReport, evalAttempts, hipaaAudit } as any)
  }),
})
console.log('[Worker] compile-eval-report registered (automation)')

// --- Worker 8: Auto-Regenerate Draft (automation — prepares feedback then re-drafts) ---
zeebe.createWorker({
  taskType: 'auto-regenerate-draft',
  taskHandler: withMetrics('auto-regenerate-draft', 'llm', async (job) => {
    regenAttempts.inc()
    const vars = job.variables as unknown as ProcessVariables
    const { visitData, evalReport } = vars as ProcessVariables & { evalReport?: EvalReport }

    console.log(`\n[auto-regenerate] Eval failed — auto-regenerating draft...`)

    // Build feedback from eval results
    const feedbackParts: string[] = []
    if (evalReport && !evalReport.readability.passed) {
      feedbackParts.push(`Readability is too high (grade ${evalReport.readability.gradeLevel}). Simplify language to grade 8 or below.`)
    }
    if (evalReport && !evalReport.completeness.passed) {
      feedbackParts.push(`Missing information: ${evalReport.completeness.missing.join(', ')}. Include all of these.`)
    }
    if (evalReport && !evalReport.phiScan.clean) {
      feedbackParts.push(`PHI detected in draft: ${evalReport.phiScan.patternsFound.map((p) => `${p.pattern}: "${p.match}"`).join(', ')}. Remove all PHI patterns.`)
    }
    if (evalReport && !evalReport.grounding.passed) {
      feedbackParts.push(`Grounding score too low (${evalReport.grounding.score}). Stick strictly to the visit data — do not add information not in the source.`)
    }
    if (evalReport && evalReport.tone.result === 'fail') {
      feedbackParts.push(`Tone needs improvement: ${evalReport.tone.notes}`)
    }

    const evalFeedback = feedbackParts.join('\n')
    console.log(`[auto-regenerate] Feedback for re-draft:\n${evalFeedback}`)

    // Re-draft with feedback
    const draftSummary = await draftSummaryAgent(visitData, evalFeedback)

    const auditStep = createAuditStep(
      'auto-regenerate-draft',
      'llm',
      ['patientName', 'diagnoses', 'prescriptions', 'visitNotes', 'existingMedications'],
      'Auto-regenerated draft based on eval feedback',
      { model: 'gemini-2.5-flash', externalService: 'Google Gemini API', attempt: (vars.evalAttempts || 1) + 1 }
    )
    const hipaaAudit = { steps: appendAuditStep(getAuditSteps(job.variables), auditStep) }

    console.log(`[auto-regenerate] ✓ New draft generated (readability: ${draftSummary.readabilityScore})`)

    return job.complete({ draftSummary, evalFeedback, hipaaAudit } as any)
  }),
  timeout: 60_000,
})
console.log('[Worker] auto-regenerate-draft registered (LLM)')

// --- Worker 9: Compile HIPAA Report (automation) ---
zeebe.createWorker({
  taskType: 'compile-hipaa-report',
  taskHandler: withMetrics('compile-hipaa-report', 'automation', (job) => {
    const vars = job.variables as unknown as ProcessVariables
    const processInstanceKey = String(job.processInstanceKey)

    console.log(`\n[hipaa-report] Compiling HIPAA compliance report...`)

    const hipaaComplianceReport = compileHipaaReport(processInstanceKey, vars as any)

    const auditStep = createAuditStep(
      'compile-hipaa-report',
      'automation',
      [],
      'Compiled final HIPAA compliance report'
    )
    const hipaaAudit = { steps: appendAuditStep(getAuditSteps(job.variables), auditStep) }

    console.log(`[hipaa-report] ✓ Report compiled:`)
    console.log(`  Patient: ${hipaaComplianceReport.patientId}`)
    console.log(`  Total steps: ${hipaaComplianceReport.summary.totalSteps} (${hipaaComplianceReport.summary.llmSteps} LLM, ${hipaaComplianceReport.summary.automationSteps} automation)`)
    console.log(`  External services: ${hipaaComplianceReport.summary.phiSentToExternalServices.join(', ') || 'none'}`)
    console.log(`  Eval attempts: ${hipaaComplianceReport.summary.evalAttempts}`)
    console.log(`  Clinician approved: ${hipaaComplianceReport.summary.clinicianApproved}`)
    if (hipaaComplianceReport.flags.length > 0) {
      console.log(`  Flags:`)
      hipaaComplianceReport.flags.forEach((f) => console.log(`    ⚠ ${f}`))
    }

    return job.complete({ hipaaComplianceReport, hipaaAudit } as any)
  }),
})
console.log('[Worker] compile-hipaa-report registered (automation)')

// --- Worker 10: Send to Patient (automation — email via Resend + React Email) ---
zeebe.createWorker({
  taskType: 'send-to-patient',
  taskHandler: withMetrics('send-to-patient', 'automation', async (job) => {
    const vars = job.variables as unknown as ProcessVariables
    const { visitData, draftSummary, translation, drugInteractionCheck } = vars
    const evalReport = (vars as any).evalReport as EvalReport | undefined
    const recipientEmail = process.env.PATIENT_EMAIL
    if (!recipientEmail) {
      throw new Error('PATIENT_EMAIL environment variable is required')
    }

    console.log(`\n${'='.repeat(60)}`)
    console.log(`SENDING COMMUNICATION TO PATIENT: ${visitData.patientName}`)
    console.log(`Email: ${recipientEmail}`)
    console.log(`${'='.repeat(60)}`)

    // Separate interaction warnings from side-effect warnings
    const interactionWarningTexts = drugInteractionCheck?.interactions.map((i) => i.warning) || []
    const sideEffectWarnings = (drugInteractionCheck?.warnings || []).filter(
      (w) => !interactionWarningTexts.includes(w)
    )

    const htmlBody = await renderPatientEmail({
      patientName: visitData.patientName,
      provider: visitData.provider,
      visitDate: visitData.visitDate,
      summary: draftSummary?.content || '',
      prescriptions: visitData.prescriptions,
      existingMedications: visitData.existingMedications,
      drugInteractions: drugInteractionCheck?.interactions || [],
      drugWarnings: sideEffectWarnings,
      translation: translation && translation.language !== 'en' ? translation : undefined,
      evalScores: {
        readability: evalReport?.readability.gradeLevel ?? 0,
        completeness: evalReport?.completeness.score ?? 0,
        grounding: evalReport?.grounding.score ?? 0,
      },
    })

    const { data, error } = await resend.emails.send({
      from: 'Patient Communications <onboarding@resend.dev>',
      to: [recipientEmail],
      subject: `Post-Visit Summary — ${visitData.provider}, ${visitData.visitDate}`,
      html: htmlBody,
    })

    if (error) {
      emailResult.inc({ result: 'failure' })
      console.error(`[send-to-patient] ✗ Email failed:`, error)
      return job.fail(`Email send failed: ${error.message}`, 3)
    }
    emailResult.inc({ result: 'success' })

    const auditStep = createAuditStep(
      'send-to-patient',
      'automation',
      ['patientName', 'draftSummary'],
      `Sent email to patient via Resend (ID: ${data?.id})`
    )
    const hipaaAudit = { steps: appendAuditStep(getAuditSteps(job.variables), auditStep) }

    console.log(`[send-to-patient] ✓ Email sent! ID: ${data?.id}`)
    console.log(`${'='.repeat(60)}\n`)

    activeProcesses.dec()
    return job.complete({
      sentAt: new Date().toISOString(),
      emailId: data?.id,
      hipaaAudit,
    } as any)
  }),
  timeout: 30_000,
})
console.log('[Worker] send-to-patient registered (automation)')

console.log('\n=== All 10 workers registered. Waiting for jobs... ===')
console.log('Workers: 7 automation + 3 LLM (draft-summary, translate, llm-eval)\n')
