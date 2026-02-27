import { VisitData, DrugInteractionCheck, CompletenessResult } from '../types/process-variables'

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, '')
}

function textContains(haystack: string, needle: string): boolean {
  return normalize(haystack).includes(normalize(needle))
}

export function checkCompleteness(
  draftContent: string,
  visitData: VisitData,
  drugInteractionCheck: DrugInteractionCheck
): CompletenessResult {
  const mentioned: string[] = []
  const missing: string[] = []

  // Check each prescription drug is mentioned
  for (const rx of visitData.prescriptions) {
    const drugName = rx.drug.split('(')[0].trim() // Handle "Insulin Glargine (Lantus)"
    if (textContains(draftContent, drugName)) {
      mentioned.push(`Prescription: ${rx.drug}`)
    } else {
      missing.push(`Prescription: ${rx.drug}`)
    }
  }

  // Check diagnoses are mentioned (in plain language — check key terms)
  for (const dx of visitData.diagnoses) {
    // Extract the description part after the code (e.g., "E11.65 - Type 2 diabetes...")
    const description = dx.includes(' - ') ? dx.split(' - ')[1] : dx
    const keyTerms = description.split(/\s+/).filter((w) => w.length > 4)
    const anyTermFound = keyTerms.some((term) => textContains(draftContent, term))
    if (anyTermFound) {
      mentioned.push(`Diagnosis: ${description}`)
    } else {
      missing.push(`Diagnosis: ${description}`)
    }
  }

  // Check high-severity drug interaction warnings are addressed
  const highSeverityInteractions = drugInteractionCheck.interactions.filter(
    (i) => i.severity === 'high' || i.severity === 'critical'
  )
  for (const interaction of highSeverityInteractions) {
    if (textContains(draftContent, interaction.drug1) && textContains(draftContent, interaction.drug2)) {
      mentioned.push(`Interaction warning: ${interaction.drug1} + ${interaction.drug2}`)
    } else {
      missing.push(`Interaction warning: ${interaction.drug1} + ${interaction.drug2}`)
    }
  }

  const total = mentioned.length + missing.length
  const score = total > 0 ? mentioned.length / total : 1

  return {
    mentioned,
    missing,
    score: Math.round(score * 100) / 100,
    passed: score >= 0.9,
  }
}
