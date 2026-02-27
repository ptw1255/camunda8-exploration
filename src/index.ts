import 'dotenv/config'

console.log(`
======================================================
  Healthcare Patient Communication Pipeline
  Camunda 8 + LangGraph + Claude
======================================================

Usage:
  npm run docker:up          Start Camunda 8 (Docker)
  npm run deploy             Deploy BPMN process to Zeebe
  npm run start:workers      Start all AI agent workers
  npm run start:process      Start a new patient communication process
  npm run approve            Open clinician approval CLI

Dashboard:
  Operate:   http://localhost:8088/operate
  Tasklist:  http://localhost:8088/tasklist
`)
