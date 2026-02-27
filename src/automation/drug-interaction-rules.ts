import { VisitData, DrugInteractionCheck, DrugInteraction } from '../types/process-variables'
import rulesData from '../rules/drug-interactions.json'

function normalizeDrug(name: string): string {
  return name.toLowerCase().replace(/\s*\d+\s*mg.*$/i, '').replace(/\s*\(.*\)/, '').trim()
}

export function checkDrugInteractions(visitData: VisitData): DrugInteractionCheck {
  const allDrugs = [
    ...visitData.prescriptions.map((p) => p.drug),
    ...visitData.existingMedications.map((m) => m.split(' ')[0]),
  ]
  const normalizedDrugs = allDrugs.map(normalizeDrug)

  const interactions: DrugInteraction[] = []
  const warnings: string[] = []

  // Check pairwise interactions
  for (const rule of rulesData.interactions) {
    const [drug1, drug2] = rule.drugs.map((d) => d.toLowerCase())
    const hasDrug1 = normalizedDrugs.some((d) => d.includes(drug1) || drug1.includes(d))
    const hasDrug2 = normalizedDrugs.some((d) => d.includes(drug2) || drug2.includes(d))

    if (hasDrug1 && hasDrug2) {
      interactions.push({
        drug1: rule.drugs[0],
        drug2: rule.drugs[1],
        severity: rule.severity as DrugInteraction['severity'],
        description: rule.description,
        warning: rule.warning,
      })
      warnings.push(rule.warning)
    }
  }

  // Add side effects for each drug
  for (const drug of normalizedDrugs) {
    const sideEffects = Object.entries(rulesData.sideEffects).find(
      ([key]) => drug.includes(key.toLowerCase()) || key.toLowerCase().includes(drug)
    )
    if (sideEffects) {
      warnings.push(...sideEffects[1])
    }
  }

  const hasCritical = interactions.some((i) => i.severity === 'critical')
  const hasHigh = interactions.some((i) => i.severity === 'high')

  return {
    safe: !hasCritical && !hasHigh,
    interactions,
    warnings,
    source: 'rules-engine',
  }
}
