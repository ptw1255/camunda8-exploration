import { scanForPhi } from './phi-scanner'
import { draftWithPhi, completeDraftForJames } from '../test-fixtures'

describe('scanForPhi', () => {
  // --- Clean text ---

  it('returns clean=true for text without PHI patterns', () => {
    const result = scanForPhi(completeDraftForJames.content)
    expect(result.clean).toBe(true)
    expect(result.patternsFound).toHaveLength(0)
  })

  it('returns clean=true for a plain greeting', () => {
    const result = scanForPhi('Hello, how are you feeling today?')
    expect(result.clean).toBe(true)
  })

  // --- Individual PHI pattern detection ---

  it('detects SSN pattern (XXX-XX-XXXX)', () => {
    const result = scanForPhi('Patient SSN is 123-45-6789.')
    const ssnMatch = result.patternsFound.find((p) => p.pattern === 'SSN')
    expect(ssnMatch).toBeDefined()
    expect(ssnMatch!.match).toBe('123-45-6789')
  })

  it('detects MRN pattern', () => {
    const result = scanForPhi('MRN: 123456')
    const mrnMatch = result.patternsFound.find((p) => p.pattern === 'MRN')
    expect(mrnMatch).toBeDefined()
    expect(mrnMatch!.match).toContain('123456')
  })

  it('detects Date of Birth pattern', () => {
    const result = scanForPhi('DOB: 01/15/1990')
    const dobMatch = result.patternsFound.find((p) => p.pattern === 'Date of Birth')
    expect(dobMatch).toBeDefined()
    expect(dobMatch!.match).toContain('01/15/1990')
  })

  it('detects email address pattern', () => {
    const result = scanForPhi('Contact: test@example.com')
    const emailMatch = result.patternsFound.find((p) => p.pattern === 'Email Address')
    expect(emailMatch).toBeDefined()
    expect(emailMatch!.match).toBe('test@example.com')
  })

  it('detects phone number pattern', () => {
    const result = scanForPhi('Call 555-123-4567 for questions.')
    const phoneMatch = result.patternsFound.find((p) => p.pattern === 'Phone Number')
    expect(phoneMatch).toBeDefined()
    expect(phoneMatch!.match).toBe('555-123-4567')
  })

  // --- CPT false positive suppression ---

  it('suppresses 5-digit numbers without medical context (CPT false positive)', () => {
    // A 5-digit number like a zip code should NOT trigger CPT Code pattern
    const result = scanForPhi('The patient lives in area 90210.')
    const cptMatch = result.patternsFound.find((p) => p.pattern === 'CPT Code')
    expect(cptMatch).toBeUndefined()
  })

  it('detects 5-digit CPT code when medical context is present', () => {
    const result = scanForPhi('The billing CPT code is 99213 for the procedure.')
    const cptMatch = result.patternsFound.find((p) => p.pattern === 'CPT Code')
    expect(cptMatch).toBeDefined()
    expect(cptMatch!.match).toBe('99213')
  })

  // --- Multiple patterns ---

  it('detects multiple PHI patterns in a single text', () => {
    const result = scanForPhi(draftWithPhi.content)
    expect(result.clean).toBe(false)
    // Should find at least SSN, MRN, DOB, email, phone
    const patternNames = result.patternsFound.map((p) => p.pattern)
    expect(patternNames).toContain('SSN')
    expect(patternNames).toContain('MRN')
    expect(patternNames).toContain('Date of Birth')
    expect(patternNames).toContain('Email Address')
    expect(patternNames).toContain('Phone Number')
  })

  it('records correct location (index) for found patterns', () => {
    const text = 'SSN: 999-88-7777'
    const result = scanForPhi(text)
    const ssnMatch = result.patternsFound.find((p) => p.pattern === 'SSN')
    expect(ssnMatch).toBeDefined()
    expect(ssnMatch!.location).toBe(text.indexOf('999-88-7777'))
  })
})
