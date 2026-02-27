import { ReadabilityResult } from '../types/process-variables'

function countSyllables(word: string): number {
  word = word.toLowerCase().replace(/[^a-z]/g, '')
  if (word.length <= 2) return 1
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '')
  word = word.replace(/^y/, '')
  const matches = word.match(/[aeiouy]{1,2}/g)
  return matches ? matches.length : 1
}

export function computeReadability(text: string): ReadabilityResult {
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0)
  const words = text.split(/\s+/).filter((w) => w.replace(/[^a-zA-Z]/g, '').length > 0)
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0)

  const sentenceCount = Math.max(sentences.length, 1)
  const wordCount = Math.max(words.length, 1)

  // Flesch-Kincaid Grade Level formula
  const gradeLevel =
    0.39 * (wordCount / sentenceCount) + 11.8 * (syllables / wordCount) - 15.59

  const rounded = Math.round(Math.max(gradeLevel, 0) * 10) / 10

  return {
    gradeLevel: rounded,
    passed: rounded <= 8,
    words: wordCount,
    sentences: sentenceCount,
    syllables,
  }
}
