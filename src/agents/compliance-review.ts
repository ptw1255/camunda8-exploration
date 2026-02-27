import { ChatGoogleGenerativeAI } from '@langchain/google-genai'
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import { z } from 'zod'
import {
  DraftSummary,
  DrugInteractionCheck,
  ComplianceReview,
  VisitData,
} from '../types/process-variables'

const model = new ChatGoogleGenerativeAI({
  model: 'gemini-2.0-flash',
  temperature: 0,
})

const complianceSchema = z.object({
  phiExposure: z
    .boolean()
    .describe('True if the summary contains inappropriate PHI (e.g., SSN, insurance ID, internal medical codes, other patient data)'),
  readabilityOk: z
    .boolean()
    .describe('True if the content is at or below 8th grade reading level'),
  medicalAccuracy: z
    .boolean()
    .describe('True if medications, dosages, and instructions are accurately represented'),
  flags: z
    .array(z.string())
    .describe('List of specific compliance issues found (empty if all checks pass)'),
})

const structuredModel = model.withStructuredOutput(complianceSchema)

export async function complianceReviewAgent(
  visitData: VisitData,
  draftSummary: DraftSummary,
  drugInteractionCheck: DrugInteractionCheck
): Promise<ComplianceReview> {
  const response = await structuredModel.invoke([
    new SystemMessage(
      `You are a healthcare compliance reviewer. Your job is to review patient communications before they are sent.

You enforce three checks:
1. **PHI Exposure**: The summary should only contain the patient's own name. It must NOT contain: SSNs, insurance IDs, raw ICD/CPT codes, other patients' data, or internal system identifiers.
2. **Readability**: The content must be written at or below an 8th grade reading level. Flag jargon, complex sentences, or medical terminology not explained in plain language.
3. **Medical Accuracy**: Medications, dosages, frequencies, and instructions must match the original visit data exactly. No hallucinated instructions.

Be strict. Patient safety depends on this review.`
    ),
    new HumanMessage(
      `Review this patient communication for compliance:

--- DRAFT SUMMARY ---
${draftSummary.content}
--- END DRAFT ---

--- ORIGINAL VISIT DATA (for accuracy check) ---
Patient: ${visitData.patientName}
Prescriptions: ${visitData.prescriptions.map((p) => `${p.drug} ${p.dosage} ${p.frequency} for ${p.duration}`).join('; ')}
Diagnoses: ${visitData.diagnoses.join(', ')}
Existing Medications: ${visitData.existingMedications.join(', ')}
--- END VISIT DATA ---

--- DRUG INTERACTION WARNINGS ---
${drugInteractionCheck.warnings.length > 0 ? drugInteractionCheck.warnings.join('\n') : 'None'}
--- END WARNINGS ---

Check that drug interaction warnings are mentioned in the summary if any exist.`
    ),
  ])

  return {
    passed: !response.phiExposure && response.readabilityOk && response.medicalAccuracy,
    phiExposure: response.phiExposure,
    readabilityOk: response.readabilityOk,
    medicalAccuracy: response.medicalAccuracy,
    flags: response.flags,
  }
}
