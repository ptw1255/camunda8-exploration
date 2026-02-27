import { Camunda8 } from '@camunda8/sdk'
import 'dotenv/config'
import { sampleVisit } from './data/sample-visit'

async function startProcess() {
  const camunda = new Camunda8()
  const zeebe = camunda.getZeebeGrpcApiClient()

  console.log('Starting patient communication process...')
  console.log(`Patient: ${sampleVisit.patientName}`)
  console.log(`Provider: ${sampleVisit.provider}`)
  console.log(`Language: ${sampleVisit.preferredLanguage}`)

  const result = await zeebe.createProcessInstance({
    bpmnProcessId: 'patient-communication-process',
    variables: {
      visitData: sampleVisit as any,
    },
  })

  console.log(`\nProcess instance started!`)
  console.log(`Process Instance Key: ${result.processInstanceKey}`)
  console.log(`\nView in Operate: http://localhost:8088/operate`)

  process.exit(0)
}

startProcess().catch((err) => {
  console.error('Failed to start process:', err)
  process.exit(1)
})
