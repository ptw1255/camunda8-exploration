import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Hr,
  Row,
  Column,
  Heading,
  Preview,
} from '@react-email/components'
import { Prescription, DrugInteraction } from '../types/process-variables'

export interface PatientEmailProps {
  patientName: string
  provider: string
  visitDate: string
  summary: string
  prescriptions: Prescription[]
  existingMedications: string[]
  drugInteractions: DrugInteraction[]
  drugWarnings: string[]
  translation?: { language: string; content: string }
  evalScores: { readability: number; completeness: number; grounding: number }
}

const SEVERITY_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  critical: { bg: '#FEE2E2', border: '#EF4444', text: '#991B1B' },
  high: { bg: '#FEF3C7', border: '#F59E0B', text: '#92400E' },
  moderate: { bg: '#FEF9C3', border: '#EAB308', text: '#713F12' },
  low: { bg: '#F0FDF4', border: '#22C55E', text: '#166534' },
}

export function PatientSummary({
  patientName,
  provider,
  visitDate,
  summary,
  prescriptions,
  existingMedications,
  drugInteractions,
  drugWarnings,
  translation,
  evalScores,
}: PatientEmailProps) {
  const highSeverityInteractions = drugInteractions.filter(
    (i) => i.severity === 'high' || i.severity === 'critical'
  )
  const otherInteractions = drugInteractions.filter(
    (i) => i.severity !== 'high' && i.severity !== 'critical'
  )

  return (
    <Html lang="en">
      <Head />
      <Preview>Post-visit summary from {provider} — {visitDate}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>

          {/* HEADER */}
          <Section style={styles.header}>
            <Heading as="h1" style={styles.headerTitle}>
              Post-Visit Summary
            </Heading>
            <Text style={styles.headerSubtitle}>
              {provider} &bull; {visitDate}
            </Text>
          </Section>

          {/* GREETING */}
          <Section style={styles.section}>
            <Text style={styles.greeting}>
              Dear {patientName},
            </Text>
            <Text style={styles.text}>
              Thank you for your recent visit. Below is a summary of your appointment, including your medications and important safety information.
            </Text>
          </Section>

          <Hr style={styles.hr} />

          {/* VISIT SUMMARY */}
          <Section style={styles.section}>
            <Heading as="h2" style={styles.sectionTitle}>
              Your Visit Summary
            </Heading>
            {summary.split('\n').filter(Boolean).map((paragraph, i) => (
              <Text key={i} style={styles.text}>
                {paragraph}
              </Text>
            ))}
          </Section>

          <Hr style={styles.hr} />

          {/* MEDICATIONS TABLE */}
          <Section style={styles.section}>
            <Heading as="h2" style={styles.sectionTitle}>
              Your Medications
            </Heading>

            <Text style={styles.subheading}>New Prescriptions</Text>
            <Section style={styles.table}>
              {/* Table Header */}
              <Row style={styles.tableHeaderRow}>
                <Column style={{ ...styles.tableHeaderCell, width: '30%' }}>Medication</Column>
                <Column style={{ ...styles.tableHeaderCell, width: '20%' }}>Dosage</Column>
                <Column style={{ ...styles.tableHeaderCell, width: '25%' }}>How Often</Column>
                <Column style={{ ...styles.tableHeaderCell, width: '25%' }}>Duration</Column>
              </Row>
              {/* Table Body */}
              {prescriptions.map((rx, i) => (
                <Row key={i} style={i % 2 === 0 ? styles.tableRow : styles.tableRowAlt}>
                  <Column style={{ ...styles.tableCell, width: '30%', fontWeight: 600 }}>{rx.drug}</Column>
                  <Column style={{ ...styles.tableCell, width: '20%' }}>{rx.dosage}</Column>
                  <Column style={{ ...styles.tableCell, width: '25%' }}>{rx.frequency}</Column>
                  <Column style={{ ...styles.tableCell, width: '25%' }}>{rx.duration}</Column>
                </Row>
              ))}
            </Section>

            {existingMedications.length > 0 && (
              <>
                <Text style={styles.subheading}>Current Medications</Text>
                {existingMedications.map((med, i) => (
                  <Text key={i} style={styles.listItem}>• {med}</Text>
                ))}
              </>
            )}
          </Section>

          <Hr style={styles.hr} />

          {/* DRUG INTERACTION ALERTS */}
          {drugInteractions.length > 0 && (
            <Section style={styles.section}>
              <Heading as="h2" style={styles.sectionTitle}>
                Medication Safety Alerts
              </Heading>

              {highSeverityInteractions.map((interaction, i) => {
                const colors = SEVERITY_COLORS[interaction.severity]
                return (
                  <Section
                    key={i}
                    style={{
                      ...styles.alertBox,
                      backgroundColor: colors.bg,
                      borderLeft: `4px solid ${colors.border}`,
                    }}
                  >
                    <Text style={{ ...styles.alertTitle, color: colors.text }}>
                      ⚠ {interaction.drug1} + {interaction.drug2} — {interaction.severity.toUpperCase()} severity
                    </Text>
                    <Text style={{ ...styles.alertText, color: colors.text }}>
                      {interaction.warning}
                    </Text>
                  </Section>
                )
              })}

              {otherInteractions.map((interaction, i) => {
                const colors = SEVERITY_COLORS[interaction.severity]
                return (
                  <Section
                    key={i}
                    style={{
                      ...styles.alertBox,
                      backgroundColor: colors.bg,
                      borderLeft: `4px solid ${colors.border}`,
                    }}
                  >
                    <Text style={{ ...styles.alertTitle, color: colors.text }}>
                      {interaction.drug1} + {interaction.drug2} — {interaction.severity}
                    </Text>
                    <Text style={{ ...styles.alertText, color: colors.text }}>
                      {interaction.warning}
                    </Text>
                  </Section>
                )
              })}
            </Section>
          )}

          {/* SIDE EFFECT WARNINGS */}
          {drugWarnings.length > 0 && (
            <>
              <Hr style={styles.hr} />
              <Section style={styles.section}>
                <Heading as="h2" style={styles.sectionTitle}>
                  Medication Reminders
                </Heading>
                {drugWarnings.map((warning, i) => (
                  <Text key={i} style={styles.listItem}>• {warning}</Text>
                ))}
              </Section>
            </>
          )}

          {/* TRANSLATION */}
          {translation && translation.language !== 'en' && (
            <>
              <Hr style={styles.hr} />
              <Section style={styles.section}>
                <Heading as="h2" style={styles.sectionTitle}>
                  Translation ({translation.language.toUpperCase()})
                </Heading>
                {translation.content.split('\n').filter(Boolean).map((paragraph, i) => (
                  <Text key={i} style={styles.text}>
                    {paragraph}
                  </Text>
                ))}
              </Section>
            </>
          )}

          <Hr style={styles.hr} />

          {/* FOOTER */}
          <Section style={styles.footer}>
            <Text style={styles.footerBadge}>
              ✓ Clinician Reviewed &amp; Approved
            </Text>
            <Text style={styles.footerScores}>
              Quality: Readability grade {evalScores.readability} · Completeness {Math.round(evalScores.completeness * 100)}% · Accuracy {Math.round(evalScores.grounding * 100)}%
            </Text>
            <Text style={styles.footerDisclaimer}>
              This communication was generated by the Healthcare Patient Communication Pipeline, evaluated by automated quality checks and clinical AI review, and approved by a clinician before being sent. If you have questions about your care, please contact your provider directly.
            </Text>
          </Section>

        </Container>
      </Body>
    </Html>
  )
}

const styles = {
  body: {
    backgroundColor: '#F9FAFB',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    margin: '0' as const,
    padding: '0' as const,
  },
  container: {
    maxWidth: '600px',
    margin: '0 auto',
    backgroundColor: '#FFFFFF',
  },
  header: {
    backgroundColor: '#1E40AF',
    padding: '32px 40px',
    textAlign: 'center' as const,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: '24px',
    fontWeight: 700 as const,
    margin: '0 0 8px 0',
  },
  headerSubtitle: {
    color: '#BFDBFE',
    fontSize: '14px',
    margin: '0' as const,
  },
  section: {
    padding: '24px 40px',
  },
  sectionTitle: {
    fontSize: '18px',
    fontWeight: 700 as const,
    color: '#1F2937',
    margin: '0 0 16px 0',
  },
  subheading: {
    fontSize: '14px',
    fontWeight: 600 as const,
    color: '#6B7280',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
    margin: '16px 0 8px 0',
  },
  greeting: {
    fontSize: '16px',
    fontWeight: 600 as const,
    color: '#1F2937',
    margin: '0 0 8px 0',
  },
  text: {
    fontSize: '15px',
    lineHeight: '1.6',
    color: '#374151',
    margin: '0 0 12px 0',
  },
  listItem: {
    fontSize: '14px',
    lineHeight: '1.5',
    color: '#4B5563',
    margin: '0 0 6px 0',
    paddingLeft: '8px',
  },
  hr: {
    borderColor: '#E5E7EB',
    margin: '0' as const,
  },
  // Table styles
  table: {
    width: '100%',
  },
  tableHeaderRow: {
    backgroundColor: '#F3F4F6',
  },
  tableHeaderCell: {
    padding: '10px 12px',
    fontSize: '12px',
    fontWeight: 600 as const,
    color: '#6B7280',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
  },
  tableRow: {
    backgroundColor: '#FFFFFF',
  },
  tableRowAlt: {
    backgroundColor: '#F9FAFB',
  },
  tableCell: {
    padding: '10px 12px',
    fontSize: '14px',
    color: '#374151',
  },
  // Alert styles
  alertBox: {
    padding: '12px 16px',
    marginBottom: '8px',
    borderRadius: '4px',
  },
  alertTitle: {
    fontSize: '14px',
    fontWeight: 600 as const,
    margin: '0 0 4px 0',
  },
  alertText: {
    fontSize: '13px',
    lineHeight: '1.5',
    margin: '0' as const,
  },
  // Footer styles
  footer: {
    padding: '24px 40px',
    backgroundColor: '#F9FAFB',
  },
  footerBadge: {
    fontSize: '14px',
    fontWeight: 600 as const,
    color: '#059669',
    textAlign: 'center' as const,
    margin: '0 0 8px 0',
  },
  footerScores: {
    fontSize: '12px',
    color: '#9CA3AF',
    textAlign: 'center' as const,
    margin: '0 0 12px 0',
  },
  footerDisclaimer: {
    fontSize: '11px',
    lineHeight: '1.5',
    color: '#9CA3AF',
    textAlign: 'center' as const,
    margin: '0' as const,
  },
}

export default PatientSummary

// Helper so .ts files can render without JSX
export async function renderPatientEmail(props: PatientEmailProps): Promise<string> {
  const { render } = await import('@react-email/components')
  return render(<PatientSummary {...props} />)
}
