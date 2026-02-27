import { ChatGoogleGenerativeAI } from '@langchain/google-genai'
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import { z } from 'zod'
import { VisitData, DraftSummary, LlmEvalResult } from '../types/process-variables'

const model = new ChatGoogleGenerativeAI({
  model: 'gemini-2.5-flash',
  temperature: 0,
})

const evalSchema = z.object({
  groundingScore: z
    .number()
    .describe('Score from 0 to 1. How much of the draft is factually grounded in the visit data. 1.0 = every claim is traceable to source data. 0 = entirely hallucinated.'),
  groundingIssues: z
    .array(z.string())
    .describe('List of specific claims in the draft that cannot be traced to the visit data (hallucinations)'),
  toneResult: z
    .enum(['pass', 'fail'])
    .describe('Whether the tone is warm, empathetic, and appropriate for a patient communication'),
  toneNotes: z
    .string()
    .describe('Brief notes on tone quality — what works well or what needs improvement'),
})

const structuredModel = model.withStructuredOutput(evalSchema)

export async function llmEvalAgent(
  visitData: VisitData,
  draftSummary: DraftSummary
): Promise<LlmEvalResult> {
  const response = await structuredModel.invoke([
    new SystemMessage(
      `You are a quality assurance evaluator for patient communications. You perform two checks:

1. **Factual Grounding**: Compare every factual claim in the draft against the original visit data. Score how well-grounded the draft is:
   - 1.0: Every claim is directly traceable to the visit data
   - 0.8-0.9: Minor additions but nothing harmful
   - 0.5-0.7: Contains some claims not in the source data
   - Below 0.5: Significant hallucination

   Flag specific sentences that contain information NOT present in the visit data.

2. **Tone Assessment**: Is the communication warm, empathetic, reassuring, and appropriate for a patient?
   - Pass: Warm, clear, encouraging
   - Fail: Cold, clinical, frightening, or condescending

Be strict on grounding. Patient safety depends on accuracy.`
    ),
    new HumanMessage(
      `Evaluate this patient communication:

--- DRAFT ---
${draftSummary.content}
--- END DRAFT ---

--- SOURCE VISIT DATA ---
Patient: ${visitData.patientName}
Provider: ${visitData.provider}
Visit Date: ${visitData.visitDate}
Visit Notes: ${visitData.visitNotes}
Diagnoses: ${visitData.diagnoses.join(', ')}
Prescriptions: ${visitData.prescriptions.map((p) => `${p.drug} ${p.dosage} ${p.frequency} for ${p.duration}`).join('; ')}
Existing Medications: ${visitData.existingMedications.join(', ')}
--- END SOURCE ---

Score the grounding and assess the tone.`
    ),
  ])

  return {
    groundingScore: response.groundingScore,
    groundingPassed: response.groundingScore >= 0.85,
    toneResult: response.toneResult,
    toneNotes: response.toneNotes,
    allPassed: response.groundingScore >= 0.85 && response.toneResult === 'pass',
  }
}
