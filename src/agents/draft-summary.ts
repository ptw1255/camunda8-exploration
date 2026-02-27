import { ChatGoogleGenerativeAI } from '@langchain/google-genai'
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import { z } from 'zod'
import { VisitData, DraftSummary } from '../types/process-variables'

const model = new ChatGoogleGenerativeAI({
  model: 'gemini-2.5-flash',
  temperature: 0.3,
})

const summarySchema = z.object({
  content: z.string().describe('Patient-friendly visit summary in plain language'),
  readabilityScore: z
    .number()
    .describe('Estimated Flesch-Kincaid grade level (target: 6-8)'),
})

const structuredModel = model.withStructuredOutput(summarySchema)

export async function draftSummaryAgent(
  visitData: VisitData,
  feedback?: string
): Promise<DraftSummary> {
  const feedbackSection = feedback
    ? `\n\nPREVIOUS DRAFT WAS REJECTED. Clinician feedback:\n${feedback}\n\nPlease address this feedback in your revised draft.`
    : ''

  const response = await structuredModel.invoke([
    new SystemMessage(
      `You are a medical communications specialist. Write clear, empathetic post-visit summaries for patients.

Rules:
- Use plain language (6th-8th grade reading level)
- Include: what was discussed, diagnosis in simple terms, medications prescribed with instructions, follow-up steps
- Do NOT include raw medical codes, internal notes, or PHI beyond the patient's own name
- Be warm and reassuring in tone
- Keep it concise (200-400 words)`
    ),
    new HumanMessage(
      `Generate a post-visit summary for this patient visit:

Patient: ${visitData.patientName}
Provider: ${visitData.provider}
Visit Date: ${visitData.visitDate}
Visit Notes: ${visitData.visitNotes}
Diagnoses: ${visitData.diagnoses.join(', ')}
Prescriptions: ${visitData.prescriptions.map((p) => `${p.drug} ${p.dosage} ${p.frequency} for ${p.duration}`).join('; ')}
${feedbackSection}`
    ),
  ])

  return {
    content: response.content,
    readabilityScore: response.readabilityScore,
  }
}
