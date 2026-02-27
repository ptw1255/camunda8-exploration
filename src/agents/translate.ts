import { ChatGoogleGenerativeAI } from '@langchain/google-genai'
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import { z } from 'zod'
import { Translation } from '../types/process-variables'

const model = new ChatGoogleGenerativeAI({
  model: 'gemini-2.0-flash',
  temperature: 0.2,
})

const translationSchema = z.object({
  language: z.string().describe('ISO language code of the translation'),
  content: z.string().describe('The translated text'),
})

const structuredModel = model.withStructuredOutput(translationSchema)

export async function translateAgent(
  content: string,
  targetLanguage: string
): Promise<Translation> {
  const response = await structuredModel.invoke([
    new SystemMessage(
      `You are a medical translator. Translate patient communications accurately while maintaining:
- Medical accuracy (drug names stay in their standard form)
- Same reading level and empathetic tone as the original
- Cultural sensitivity for the target language/culture
- All instructions and warnings must be crystal clear`
    ),
    new HumanMessage(
      `Translate the following patient communication to ${targetLanguage}:

${content}`
    ),
  ])

  return {
    language: response.language,
    content: response.content,
  }
}
