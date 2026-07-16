import http from 'node:http';
import type { HandlerContext } from './types.js';

/**
 * GET /info/<ModuleName>
 *
 * Returns the method documentation for a single module. 404 if the module
 * is not registered.
 */
export function handleInfoModule(req: http.IncomingMessage, res: http.ServerResponse, ctx: HandlerContext) {
  const moduleName = req.url!.slice('/info/'.length);
  const mod = ctx.modules.find(m => m.methodDoc().name === moduleName);
  if (!mod) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: `Module "${moduleName}" not found` }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(mod.methodDoc(), null, 2));
}
