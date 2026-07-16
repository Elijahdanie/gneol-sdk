import http from 'node:http';

/**
 * GET /  or  GET /health
 *
 * Simple health-check endpoint. Returns `{ status: "ok" }`.
 */
export function handleHealth(req: http.IncomingMessage, res: http.ServerResponse) {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ status: 'ok' }));
}
