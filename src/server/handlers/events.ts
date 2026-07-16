import http from 'node:http';
import type { HandlerContext } from './types.js';

/**
 * POST /events
 *
 * Receives an external event and emits it on the server's GneolEventEmitter.
 * The request body must contain an `event` string field. An optional `data`
 * field is passed as the payload; if omitted, the entire body is passed.
 *
 * Request body example:
 *   { "event": "ticket.created", "data": { "id": 42 } }
 *
 * Consumers listen via: server.events.on('ticket.created', cb)
 */
export function handleEvents(req: http.IncomingMessage, res: http.ServerResponse, ctx: HandlerContext) {
  let body = '';
  req.on('data', chunk => (body += chunk));
  req.on('end', () => {
    let payload: { event: string; data?: any };
    try {
      payload = JSON.parse(body);
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid JSON' }));
      return;
    }

    if (!payload.event) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Missing "event" field in body' }));
      return;
    }

    const eventData = payload.data !== undefined ? payload.data : payload;
    ctx.events.emit(payload.event, eventData);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, event: payload.event }));
  });
}
