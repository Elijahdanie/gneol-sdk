import http from 'node:http';

/**
 * Fallback 404 handler for unmatched routes.
 */
export function handleNotFound(req: http.IncomingMessage, res: http.ServerResponse) {
  res.writeHead(404);
  res.end('Not found');
}
