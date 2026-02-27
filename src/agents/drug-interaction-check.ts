import { ChatGoogleGenerativeAI } from '@langchain/google-genai'
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import { z } from 'zod'
import { VisitData, DrugInteractionCheck } from '../types/process-variables'

const model = new ChatGoogleGenerativeAI({
  model: 'gemini-2.0-flash',
  temperature: 0,
})

const interactionSchema = z.object({
  safe: z.boolean().describe('Whether all drug combinations are considered safe'),
  interactions: z
    .array(z.string())
    .describe('List of identified drug-drug interactions (empty if none)'),
  warnings: z
    .array(z.string())
    .describe('Advisory warnings to include in patient communication'),
})

const structuredModel = model.withStructuredOutput(interactionSchema)

export async function drugInteractionCheckAgent(
  visitData: VisitData
): Promise<DrugInteractionCheck> {
  const allDrugs = [
    ...visitData.prescriptions.map((p) => `${p.drug} ${p.dosage} ${p.frequency}`),
    ...visitData.existingMedications,
  ]

  const response = await structuredModel.invoke([
    new SystemMessage(
      `You are a clinical pharmacist AI assistant. Analyze drug combinations for potential interactions.

IMPORTANT: This is a DEMO system. In a real system, this would query a certified drug interaction database (e.g., DrugBank, Lexicomp). For this demo, use your training knowledge to identify common interactions.

For each combination, assess:
- Known drug-drug interactions
- Contraindications
- Warnings that should be communicated to the patient
- Overall safety assessment`
    ),
    new HumanMessage(
      `Check for drug interactions among these medications:

Current medications: ${visitData.existingMedications.join(', ')}
New prescriptions: ${visitData.prescriptions.map((p) => `${p.drug} ${p.dosage}`).join(', ')}

All drugs to check: ${allDrugs.join(', ')}`
    ),
  ])

  return {
    safe: response.safe,
    interactions: response.interactions,
    warnings: response.warnings,
  }
}
