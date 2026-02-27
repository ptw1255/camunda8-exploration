import { Camunda8 } from '@camunda8/sdk'
import { Resend } from 'resend'
import 'dotenv/config'

import { draftSummaryAgent } from '../agents/draft-summary'
import { translateAgent } from '../agents/translate'
import { drugInteractionCheckAgent } from '../agents/drug-interaction-check'
import { complianceReviewAgent } from '../agents/compliance-review'
import { ProcessVariables } from '../types/process-variables'

const resend = new Resend(process.env.RESEND_API_KEY)

const camunda = new Camunda8()
const zeebe = camunda.getZeebeGrpcApiClient()

// --- Worker 1: Ingest Visit Data ---
zeebe.createWorker({
  taskType: 'ingest-visit-data',
  taskHandler: (job) => {
    console.log(`[ingest-visit-data] Processing visit for patient: ${(job.variables as any).visitData?.patientName}`)
    return job.complete({
      visitData: (job.variables as any).visitData,
    })
  },
})
console.log('[Worker] ingest-visit-data registered')

// --- Worker 2: Draft Summary (LangGraph + Claude) ---
zeebe.createWorker({
  taskType: 'draft-summary',
  taskHandler: async (job) => {
    const { visitData, clinicianDecision } = job.variables as unknown as ProcessVariables
    console.log(`[draft-summary] Drafting summary for ${visitData.patientName}...`)

    const feedback = clinicianDecision?.feedback
    const draftSummary = await draftSummaryAgent(visitData, feedback || undefined)

    console.log(`[draft-summary] Draft complete. Readability score: ${draftSummary.readabilityScore}`)
    return job.complete({ draftSummary } as any)
  },
  timeout: 60_000,
})
console.log('[Worker] draft-summary registered')

// --- Worker 3: Translate (LangGraph + Claude) ---
zeebe.createWorker({
  taskType: 'translate',
  taskHandler: async (job) => {
    const { visitData } = job.variables as unknown as ProcessVariables
    console.log(`[translate] Translating to ${visitData.preferredLanguage}...`)

    const translation = await translateAgent(
      visitData.visitNotes,
      visitData.preferredLanguage
    )

    console.log(`[translate] Translation complete to ${translation.language}`)
    return job.complete({ translation } as any)
  },
  timeout: 60_000,
})
console.log('[Worker] translate registered')

// --- Worker 4: Drug Interaction Check (LangGraph + Claude) ---
zeebe.createWorker({
  taskType: 'check-drug-interactions',
  taskHandler: async (job) => {
    const { visitData } = job.variables as unknown as ProcessVariables
    console.log(`[drug-check] Checking interactions for ${visitData.prescriptions.length} prescriptions...`)

    const drugInteractionCheck = await drugInteractionCheckAgent(visitData)

    console.log(`[drug-check] Safe: ${drugInteractionCheck.safe}, Warnings: ${drugInteractionCheck.warnings.length}`)
    return job.complete({ drugInteractionCheck } as any)
  },
  timeout: 60_000,
})
console.log('[Worker] check-drug-interactions registered')

// --- Worker 5: Compliance Review (LangGraph + Claude) ---
zeebe.createWorker({
  taskType: 'compliance-review',
  taskHandler: async (job) => {
    const { visitData, draftSummary, drugInteractionCheck } = job.variables as unknown as ProcessVariables
    console.log(`[compliance] Reviewing draft for compliance...`)

    if (!draftSummary || !drugInteractionCheck) {
      return job.fail('Missing required variables: draftSummary or drugInteractionCheck', 0)
    }

    const complianceReview = await complianceReviewAgent(
      visitData,
      draftSummary,
      drugInteractionCheck
    )

    console.log(`[compliance] Passed: ${complianceReview.passed}, PHI: ${complianceReview.phiExposure}, Readability: ${complianceReview.readabilityOk}, Accuracy: ${complianceReview.medicalAccuracy}`)
    console.log(`[compliance] Flags: ${complianceReview.flags.join('; ')}`)
    return job.complete({ complianceReview } as any)
  },
  timeout: 60_000,
})
console.log('[Worker] compliance-review registered')

// --- Worker 6: Send to Patient (via email) ---
zeebe.createWorker({
  taskType: 'send-to-patient',
  taskHandler: async (job) => {
    const { visitData, draftSummary, translation } = job.variables as unknown as ProcessVariables
    const recipientEmail = process.env.PATIENT_EMAIL || 'parkerwall.dev@gmail.com'

    console.log(`\n${'='.repeat(60)}`)
    console.log(`SENDING COMMUNICATION TO PATIENT: ${visitData.patientName}`)
    console.log(`Email: ${recipientEmail}`)
    console.log(`${'='.repeat(60)}`)

    let htmlBody = `<h2>Post-Visit Summary for ${visitData.patientName}</h2>`
    htmlBody += `<p><strong>Provider:</strong> ${visitData.provider}</p>`
    htmlBody += `<p><strong>Visit Date:</strong> ${visitData.visitDate}</p>`
    htmlBody += `<hr />`
    htmlBody += `<h3>Your Visit Summary</h3>`
    htmlBody += `<div>${(draftSummary?.content || '').replace(/\n/g, '<br />')}</div>`

    if (translation) {
      htmlBody += `<hr />`
      htmlBody += `<h3>Traducción (${translation.language})</h3>`
      htmlBody += `<div>${translation.content.replace(/\n/g, '<br />')}</div>`
    }

    htmlBody += `<hr />`
    htmlBody += `<p style="color: #666; font-size: 12px;">This communication was generated by the Healthcare Patient Communication Pipeline and reviewed by a clinician before being sent.</p>`

    const { data, error } = await resend.emails.send({
      from: 'Patient Communications <onboarding@resend.dev>',
      to: [recipientEmail],
      subject: `Post-Visit Summary — ${visitData.provider}, ${visitData.visitDate}`,
      html: htmlBody,
    })

    if (error) {
      console.error(`[send-to-patient] Email failed:`, error)
      return job.fail(`Email send failed: ${error.message}`, 3)
    }

    console.log(`[send-to-patient] Email sent! ID: ${data?.id}`)
    console.log(`${'='.repeat(60)}\n`)

    return job.complete({
      sentAt: new Date().toISOString(),
      emailId: data?.id,
    } as any)
  },
  timeout: 30_000,
})
console.log('[Worker] send-to-patient registered')

console.log('\nAll workers registered. Waiting for jobs...\n')
