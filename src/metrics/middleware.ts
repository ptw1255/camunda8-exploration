import express from 'express';
import { register } from './index';

/**
 * Start a standalone Express server that exposes Prometheus metrics.
 *
 * Default port 9464 avoids conflicts with:
 *   - 26500 — Zeebe gateway
 *   - 8080  — Camunda Operate / Tasklist
 *   - 9200  — Elasticsearch
 */
export function startMetricsServer(port = 9464): void {
  const app = express();

  // Prometheus scrape endpoint
  app.get('/metrics', async (_req, res) => {
    try {
      const metrics = await register.metrics();
      res.set('Content-Type', register.contentType);
      res.end(metrics);
    } catch (err) {
      res.status(500).end(String(err));
    }
  });

  // Lightweight health check
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.listen(port, () => {
    console.log(
      `[metrics] Prometheus metrics available at http://localhost:${port}/metrics`,
    );
  });
}
