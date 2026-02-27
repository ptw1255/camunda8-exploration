import { Camunda8 } from '@camunda8/sdk'
import path from 'path'
import 'dotenv/config'

async function deploy() {
  const camunda = new Camunda8()
  const zeebe = camunda.getZeebeGrpcApiClient()

  console.log('Deploying BPMN process to Zeebe...')

  const result = await zeebe.deployResource({
    processFilename: path.join(process.cwd(), 'bpmn', 'patient-communication.bpmn'),
  })

  console.log('Deployed:', JSON.stringify(result.deployments, null, 2))
  process.exit(0)
}

deploy().catch((err) => {
  console.error('Deploy failed:', err)
  process.exit(1)
})
