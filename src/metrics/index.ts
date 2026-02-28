import {
  Registry,
  Histogram,
  Counter,
  Gauge,
  collectDefaultMetrics,
} from 'prom-client';

// ---------------------------------------------------------------------------
// Custom registry — keeps pipeline metrics isolated from any global defaults
// ---------------------------------------------------------------------------
export const register = new Registry();

// ---------------------------------------------------------------------------
// Worker duration (seconds)
//   Labels: worker  — name of the Camunda worker (e.g. "draft", "evaluate")
//           type    — "llm" or "automation"
//   Buckets span 10 ms → 60 s to cover both fast automation tasks and slow
//   LLM round-trips.
// ---------------------------------------------------------------------------
export const workerDuration = new Histogram({
  name: 'pipeline_worker_duration_seconds',
  help: 'Duration of individual pipeline workers in seconds',
  labelNames: ['worker', 'type'] as const,
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60],
  registers: [register],
});

// ---------------------------------------------------------------------------
// Step count
//   Incremented each time a worker completes a step.
// ---------------------------------------------------------------------------
export const stepCount = new Counter({
  name: 'pipeline_step_count_total',
  help: 'Total number of pipeline steps executed',
  labelNames: ['worker', 'type'] as const,
  registers: [register],
});

// ---------------------------------------------------------------------------
// Evaluation results
//   Labels: metric — readability | completeness | phi | grounding | tone
//           result — pass | fail
// ---------------------------------------------------------------------------
export const evalResult = new Counter({
  name: 'pipeline_eval_result_total',
  help: 'Evaluation gate results by metric and outcome',
  labelNames: ['metric', 'result'] as const,
  registers: [register],
});

// ---------------------------------------------------------------------------
// Regeneration attempts
//   Tracks how often the pipeline loops back to re-draft after a failed eval.
// ---------------------------------------------------------------------------
export const regenAttempts = new Counter({
  name: 'pipeline_regen_attempts_total',
  help: 'Total number of regeneration attempts after failed evaluation',
  registers: [register],
});

// ---------------------------------------------------------------------------
// Email send results
//   Labels: result — success | failure
// ---------------------------------------------------------------------------
export const emailResult = new Counter({
  name: 'pipeline_email_result_total',
  help: 'Email delivery outcomes',
  labelNames: ['result'] as const,
  registers: [register],
});

// ---------------------------------------------------------------------------
// Active processes gauge
//   Number of BPMN process instances currently in-flight.
// ---------------------------------------------------------------------------
export const activeProcesses = new Gauge({
  name: 'pipeline_active_processes',
  help: 'Number of pipeline process instances currently active',
  registers: [register],
});

// ---------------------------------------------------------------------------
// Default Node.js runtime metrics (event-loop lag, heap, GC, etc.)
// ---------------------------------------------------------------------------
collectDefaultMetrics({ register });
