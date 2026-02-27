import { VisitData, DrugInteractionCheck, DraftSummary, AutomatedPreChecks } from '../types/process-variables'
import { computeReadability } from './readability'
import { checkCompleteness } from './completeness'
import { scanForPhi } from './phi-scanner'

export function runAutomatedPreChecks(
  draftSummary: DraftSummary,
  visitData: VisitData,
  drugInteractionCheck: DrugInteractionCheck
): AutomatedPreChecks {
  const readability = computeReadability(draftSummary.content)
  const completeness = checkCompleteness(draftSummary.content, visitData, drugInteractionCheck)
  const phiScan = scanForPhi(draftSummary.content)

  return {
    readability,
    completeness,
    phiScan,
    allPassed: readability.passed && completeness.passed && phiScan.clean,
  }
}
