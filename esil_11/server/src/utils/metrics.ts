import { Request, Response, NextFunction } from 'express';
import promClient from 'prom-client';

// Collect default Node.js metrics (CPU, memory, event loop lag, etc.)
promClient.collectDefaultMetrics({ prefix: 'equipment_' });

// ---------- Custom metrics ----------

export const httpRequestDuration = new promClient.Histogram({
  name: 'equipment_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'] as const,
  buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
});

export const httpRequestsTotal = new promClient.Counter({
  name: 'equipment_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'] as const,
});

export const httpErrorsTotal = new promClient.Counter({
  name: 'equipment_http_errors_total',
  help: 'Total number of HTTP 4xx/5xx responses',
  labelNames: ['method', 'route', 'status_code'] as const,
});

export const activeConnections = new promClient.Gauge({
  name: 'equipment_active_connections',
  help: 'Number of active HTTP connections',
});

// ---------- Middleware ----------

/**
 * Express middleware that records request duration and counts.
 * Mount BEFORE your routes.
 */
export function metricsMiddleware(req: Request, res: Response, next: NextFunction) {
  // Normalise route label to avoid cardinality explosion
  // e.g. /api/equipment/abc-123 → /api/equipment/:id
  const route = req.route?.path || req.path.replace(/[0-9a-f-]{36}/gi, ':id');

  activeConnections.inc();
  const end = httpRequestDuration.startTimer({ method: req.method, route });

  res.on('finish', () => {
    const status = res.statusCode.toString();
    end({ status_code: status });
    httpRequestsTotal.inc({ method: req.method, route, status_code: status });
    if (res.statusCode >= 400) {
      httpErrorsTotal.inc({ method: req.method, route, status_code: status });
    }
    activeConnections.dec();
  });

  next();
}

/**
 * GET /metrics handler — serve Prometheus scrape endpoint.
 */
export async function metricsHandler(_req: Request, res: Response) {
  try {
    res.set('Content-Type', promClient.register.contentType);
    res.end(await promClient.register.metrics());
  } catch (err) {
    res.status(500).end('Error collecting metrics');
  }
}
