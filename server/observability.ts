import { randomUUID } from 'node:crypto';
import type express from 'express';

type Level = 'info' | 'warn' | 'error';

/**
 * One JSON object per line, so Render's log search (or any log tool) can filter by level, request id or route.
 * Never pass passwords, tokens, addresses or query strings in `fields`.
 */
export function log(level: Level, message: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ time: new Date().toISOString(), level, message, ...fields });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

/** Ids, order numbers and file names become ":id", so one route is counted as one route. */
const routeOf = (request: express.Request) =>
  `${request.method} ${request.originalUrl.split('?')[0].replace(/\/(?:NMD-[\w-]+|[0-9a-f-]{36}|[a-z0-9]{20,}|[\w-]+\.\w{2,4})(?=\/|$)/gi, '/:id')}`;

// The last few thousand API requests, for the speed figures in admin. Kept in memory: each server counts its own.
const WINDOW = 2000;
const samples: Array<{ route: string; ms: number; at: number }> = [];

const percentile = (sorted: number[], p: number) =>
  sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]) : 0;

/**
 * Gives every request an id (sent back as X-Request-Id, and in every log line about it), logs API requests
 * with their status and time, and records the time for the P95 figures.
 */
export function requestLog(): express.RequestHandler {
  return (request, response, next) => {
    const given = request.get('x-request-id');
    const id = given && /^[\w-]{8,64}$/.test(given) ? given : randomUUID();
    response.locals.requestId = id;
    response.setHeader('X-Request-Id', id);
    const started = process.hrtime.bigint();
    response.on('finish', () => {
      if (!request.originalUrl.startsWith('/api') || request.originalUrl.startsWith('/api/health')) return;
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      const route = routeOf(request);
      samples.push({ route, ms, at: Date.now() });
      if (samples.length > WINDOW) samples.shift();
      const level: Level = response.statusCode >= 500 ? 'error' : ms > 3000 ? 'warn' : 'info';
      log(level, 'request', { id, route, status: response.statusCode, ms: Math.round(ms) });
    });
    next();
  };
}

/** P50, P95 and P99 response times of recent API requests, overall and for the slowest routes. */
export function speedReport() {
  const all = samples.map(({ ms }) => ms).sort((a, b) => a - b);
  const byRoute = new Map<string, number[]>();
  for (const { route, ms } of samples) byRoute.set(route, [...(byRoute.get(route) ?? []), ms]);
  const routes = [...byRoute].filter(([, times]) => times.length >= 5).map(([route, times]) => {
    const sorted = times.sort((a, b) => a - b);
    return { route, count: sorted.length, p50: percentile(sorted, 50), p95: percentile(sorted, 95) };
  }).sort((a, b) => b.p95 - a.p95).slice(0, 5);
  return {
    count: all.length,
    since: samples[0] ? new Date(samples[0].at).toISOString() : null,
    p50: percentile(all, 50), p95: percentile(all, 95), p99: percentile(all, 99),
    slowest: routes
  };
}

export class CircuitOpenError extends Error {}

/**
 * Stops calling a service that keeps failing, so one slow or broken service (Sanity) does not tie up the whole
 * shop. After `failures` failures in a row, calls fail at once for `coolDownMs`. Then one call is let through:
 * if it works the circuit closes, if not it opens again.
 */
export function circuitBreaker(name: string, { failures = 5, coolDownMs = 30_000 } = {}) {
  let inARow = 0;
  let openUntil = 0;
  let trial = false;
  return {
    async run<T>(work: () => Promise<T>, isOutage: (error: unknown) => boolean = () => true): Promise<T> {
      if (Date.now() < openUntil) throw new CircuitOpenError(`${name} is not answering`);
      if (openUntil) trial = true;
      try {
        const result = await work();
        inARow = 0;
        openUntil = 0;
        trial = false;
        return result;
      } catch (error) {
        if (isOutage(error)) {
          inARow += 1;
          if (trial || inARow >= failures) {
            openUntil = Date.now() + coolDownMs;
            inARow = 0;
            trial = false;
            log('error', 'circuit open', { service: name, seconds: coolDownMs / 1000 });
          }
        }
        throw error;
      }
    },
    isOpen: () => Date.now() < openUntil
  };
}
