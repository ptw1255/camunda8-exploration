import { Camunda8 } from '@camunda8/sdk'
import * as readline from 'readline'
import 'dotenv/config'

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
})

function ask(question: string): Promise<string> {
  return new Promise((resolve) => rl.question(question, resolve))
}

async function main() {
  const camunda = new Camunda8()
  const zeebe = camunda.getZeebeGrpcApiClient()

  zeebe.createWorker({
    taskType: 'io.camunda.zeebe:userTask',
    taskHandler: async (job) => {
      const { visitData, draftSummary, complianceReview, drugInteractionCheck } = job.variables as any

      console.log('\n' + '='.repeat(60))
      console.log('CLINICIAN APPROVAL REQUIRED')
      console.log('='.repeat(60))
      console.log(`\nPatient: ${visitData?.patientName}`)
      console.log(`Provider: ${visitData?.provider}`)
      console.log(`\n--- Draft Summary ---`)
      console.log(draftSummary?.content)
      console.log(`\n--- Compliance Review ---`)
      console.log(`  Passed: ${complianceReview?.passed}`)
      console.log(`  PHI Exposure: ${complianceReview?.phiExposure}`)
      console.log(`  Readability OK: ${complianceReview?.readabilityOk}`)
      console.log(`  Medical Accuracy: ${complianceReview?.medicalAccuracy}`)
      if (complianceReview?.flags?.length > 0) {
        console.log(`  Flags: ${complianceReview.flags.join(', ')}`)
      }
      console.log(`\n--- Drug Interaction Warnings ---`)
      if (drugInteractionCheck?.warnings?.length > 0) {
        drugInteractionCheck.warnings.forEach((w: string) => console.log(`  Warning: ${w}`))
      } else {
        console.log('  None')
      }
      console.log()

      const decision = await ask('Approve this communication? (yes/no): ')
      const approved = decision.toLowerCase().startsWith('y')

      let feedback = ''
      if (!approved) {
        feedback = await ask('Feedback for revision: ')
      }

      console.log(approved ? '\nApproved!' : '\nRejected - sending back for revision.')

      return job.complete({
        clinicianDecision: { approved, feedback },
      })
    },
  })

  console.log('Waiting for clinician approval tasks...\n')
}

main().catch(console.error)
