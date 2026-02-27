import { PhiScanResult } from '../types/process-variables'

const PHI_PATTERNS = [
  { name: 'SSN', regex: /\b\d{3}-\d{2}-\d{4}\b/g },
  { name: 'SSN (no dashes)', regex: /\b\d{9}\b/g },
  { name: 'MRN', regex: /\bMRN[:\s#]*\d{5,}\b/gi },
  { name: 'Insurance ID', regex: /\b(insurance|policy|member)\s*(id|#|number)[:\s]*[A-Z0-9-]{6,}\b/gi },
  { name: 'ICD Code', regex: /\b[A-Z]\d{2}\.\d{1,2}\b/g },
  { name: 'CPT Code', regex: /\b\d{5}\b/g },
  { name: 'Date of Birth', regex: /\b(DOB|date of birth)[:\s]*\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\b/gi },
  { name: 'Phone Number', regex: /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/g },
  { name: 'Email Address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g },
]

const MEDICAL_CONTEXT_WORDS = ['code', 'procedure', 'cpt', 'billing', 'claim']

export function scanForPhi(text: string): PhiScanResult {
  const patternsFound: PhiScanResult['patternsFound'] = []

  for (const { name, regex } of PHI_PATTERNS) {
    let match: RegExpExecArray | null
    const re = new RegExp(regex.source, regex.flags)
    while ((match = re.exec(text)) !== null) {
      // Skip CPT code false positives (5-digit numbers without medical context)
      if (name === 'CPT Code') {
        const surrounding = text.slice(Math.max(0, match.index - 50), match.index + 50).toLowerCase()
        if (!MEDICAL_CONTEXT_WORDS.some((w) => surrounding.includes(w))) {
          continue
        }
      }

      patternsFound.push({
        pattern: name,
        match: match[0],
        location: match.index,
      })
    }
  }

  return {
    clean: patternsFound.length === 0,
    patternsFound,
  }
}
