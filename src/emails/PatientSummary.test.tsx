import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PatientSummary, PatientEmailProps } from './PatientSummary'
import { jamesVisit } from '../test-fixtures'

function renderHtml(props: PatientEmailProps): string {
  return renderToStaticMarkup(React.createElement(PatientSummary, props))
}

const baseProps: PatientEmailProps = {
  patientName: jamesVisit.patientName,
  provider: jamesVisit.provider,
  visitDate: jamesVisit.visitDate,
  summary: 'Your diabetes management plan has been updated. Please follow the instructions below.',
  prescriptions: jamesVisit.prescriptions,
  existingMedications: jamesVisit.existingMedications,
  drugInteractions: [
    {
      drug1: 'Insulin Glargine',
      drug2: 'Metformin',
      severity: 'moderate',
      description: 'Combined use increases risk of hypoglycemia.',
      warning: 'Monitor blood sugar closely.',
    },
  ],
  drugWarnings: ['Monitor your blood sugar levels regularly.'],
  evalScores: { readability: 6.5, completeness: 0.95, grounding: 0.92 },
}

describe('PatientSummary (renderToStaticMarkup)', () => {
  it('renders valid HTML with <html> root element', () => {
    const html = renderHtml(baseProps)
    expect(html).toContain('<html')
    expect(html).toContain('</html>')
  })

  it('contains patient name in greeting', () => {
    const html = renderHtml(baseProps)
    expect(html).toContain(jamesVisit.patientName)
  })

  it('contains provider name and visit date', () => {
    const html = renderHtml(baseProps)
    expect(html).toContain(jamesVisit.provider)
    expect(html).toContain(jamesVisit.visitDate)
  })

  it('renders prescription drugs in the medications table', () => {
    const html = renderHtml(baseProps)
    for (const rx of jamesVisit.prescriptions) {
      expect(html).toContain(rx.drug)
      expect(html).toContain(rx.dosage)
    }
  })

  it('renders drug interaction alerts with severity', () => {
    const html = renderHtml(baseProps)
    expect(html).toContain('Insulin Glargine')
    expect(html).toContain('Metformin')
    expect(html).toContain('moderate')
  })

  it('renders high-severity interaction alerts with uppercase severity label', () => {
    const propsWithHigh: PatientEmailProps = {
      ...baseProps,
      drugInteractions: [
        {
          drug1: 'Sertraline',
          drug2: 'Trazodone',
          severity: 'high',
          description: 'Both drugs increase serotonin levels.',
          warning: 'Risk of serotonin syndrome.',
        },
      ],
    }
    const html = renderHtml(propsWithHigh)
    expect(html).toContain('Sertraline')
    expect(html).toContain('Trazodone')
    expect(html).toContain('HIGH')
  })

  it('includes translation section when translation is provided with non-English language', () => {
    const propsWithTranslation: PatientEmailProps = {
      ...baseProps,
      translation: {
        language: 'es',
        content: 'Resumen de su visita: Su plan de manejo de diabetes ha sido actualizado.',
      },
    }
    const html = renderHtml(propsWithTranslation)
    expect(html).toContain('Translation')
    expect(html).toContain('ES')
    expect(html).toContain('diabetes ha sido actualizado')
  })

  it('does not include translation section when no translation is provided', () => {
    const propsNoTranslation: PatientEmailProps = {
      ...baseProps,
      translation: undefined,
    }
    const html = renderHtml(propsNoTranslation)
    expect(html).not.toMatch(/Translation\s*\(/)
  })

  it('includes quality scores in the footer', () => {
    const html = renderHtml(baseProps)
    // Readability grade
    expect(html).toContain('6.5')
    // Completeness as percentage: 0.95 => 95%
    expect(html).toContain('95%')
    // Accuracy/grounding as percentage: 0.92 => 92%
    expect(html).toContain('92%')
  })
})
