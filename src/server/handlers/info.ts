import http from 'node:http';
import type { HandlerContext } from './types.js';

/**
 * GET /info
 *
 * Returns a JSON array containing the method documentation (tool definitions)
 * for every registered module.
 */
export function handleInfo(req: http.IncomingMessage, res: http.ServerResponse, ctx: HandlerContext) {
  const modulesInfo = ctx.modules.map(m => m.methodDoc());
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(modulesInfo, null, 2));
}
