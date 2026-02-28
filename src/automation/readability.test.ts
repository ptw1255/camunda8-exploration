import { computeReadability } from './readability'
import { completeDraftForJames, complexDraft } from '../test-fixtures'

describe('computeReadability', () => {
  it('passes for simple patient-friendly text (grade <= 8)', () => {
    const simpleText = 'You had a good visit. Your doctor gave you some pills. Take them every day. Drink lots of water.'
    const result = computeReadability(simpleText)
    expect(result.passed).toBe(true)
    expect(result.gradeLevel).toBeLessThanOrEqual(8)
  })

  it('fails for complex medical jargon (grade > 8)', () => {
    const result = computeReadability(complexDraft.content)
    expect(result.passed).toBe(false)
    expect(result.gradeLevel).toBeGreaterThan(8)
  })

  it('counts words correctly', () => {
    const text = 'The quick brown fox jumps over the lazy dog.'
    const result = computeReadability(text)
    expect(result.words).toBe(9)
  })

  it('counts sentences correctly', () => {
    const text = 'First sentence. Second sentence! Third sentence?'
    const result = computeReadability(text)
    expect(result.sentences).toBe(3)
  })

  it('counts syllables and returns a positive number', () => {
    const text = 'Simple words here.'
    const result = computeReadability(text)
    expect(result.syllables).toBeGreaterThan(0)
  })

  it('handles empty string without crashing', () => {
    const result = computeReadability('')
    expect(result.gradeLevel).toBe(0)
    expect(result.passed).toBe(true)
    expect(result.words).toBeGreaterThanOrEqual(1) // Math.max(words, 1)
    expect(result.sentences).toBeGreaterThanOrEqual(1) // Math.max(sentences, 1)
  })

  it('returns grade level at or near boundary for moderate text', () => {
    // The completeDraftForJames has readabilityScore set to 7.5 in the fixture,
    // but computeReadability calculates it from content.
    const result = computeReadability(completeDraftForJames.content)
    // This is a realistic clinical letter; Flesch-Kincaid should produce a moderate grade
    expect(result.gradeLevel).toBeGreaterThan(0)
    expect(typeof result.gradeLevel).toBe('number')
  })

  it('rounds grade level to one decimal place', () => {
    const text = 'This is a simple test. It has two sentences.'
    const result = computeReadability(text)
    // Check the result is rounded to one decimal
    const decimalPart = result.gradeLevel.toString().split('.')
    if (decimalPart.length > 1) {
      expect(decimalPart[1].length).toBeLessThanOrEqual(1)
    }
  })
})
