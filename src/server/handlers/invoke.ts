import http from 'node:http';
import crypto from 'node:crypto';
import { Module } from '../../tool.js';
import type { HandlerContext } from './types.js';

/** True for non-null plain objects (not arrays). */
function isPlainObject(v: unknown): v is Record<string, string> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * POST /invoke/<ModuleName>.<ToolName>
 *
 * Invokes a tool on a registered module. Sets up an SSE stream so the module can
 * stream back progress (action logs) and the final result. The request body is
 * parsed as JSON and passed as arguments to the tool.
 *
 * Streamed events:
 *   - event: action  – progress/action log from the module
 *   - event: invoke  – final result (then stream ends)
 *   - event: error   – an error occurred (then stream ends)
 *   - event: auth    – permission request forwarded from the module
 */
export function handleInvoke(req: http.IncomingMessage, res: http.ServerResponse, ctx: HandlerContext) {
  const fullToolName = req.url!.slice('/invoke/'.length);
  const dotIndex = fullToolName.indexOf('.');
  if (dotIndex === -1) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Expected ModuleName.ToolName' }));
    return;
  }
  const moduleName = fullToolName.slice(0, dotIndex);
  const toolName = fullToolName.slice(dotIndex + 1);
  const methodKey = `tool.${moduleName}.${toolName}`;

  const mod = ctx.modules.find(m => m.methodDoc().name === moduleName);
  if (!mod || !ctx.moduleHasTool(mod, methodKey)) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: `Tool "${methodKey}" not found` }));
    return;
  }

  let body = '';
  req.on('data', chunk => (body += chunk));
  req.on('end', () => {
    let args: any;
    try {
      args = JSON.parse(body);
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid JSON' }));
      return;
    }

    // Secrets the host forwards to the tool. Accepted from the body's `appKeys`
    // field or from the `x-gneol-app-keys` header (JSON). Stripped from `args`
    // so it never pollutes the tool's input schema.
    let appKeys: Record<string, string> = {};
    if (isPlainObject(args) && isPlainObject(args.appKeys)) {
      appKeys = args.appKeys;
      delete args.appKeys;
    } else {
      const headerKeys = req.headers['x-gneol-app-keys'];
      if (typeof headerKeys === 'string' && headerKeys.length) {
        try {
          const parsed = JSON.parse(headerKeys);
          if (isPlainObject(parsed)) appKeys = parsed;
        } catch { /* malformed header — ignore */ }
      }
    }

    const id = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2, 18);

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    });

    ctx.streams.set(id, res);

    const emitter = ctx.portMap.get(mod)!;
    emitter.emit('message', { id, type: 'invoke', method: methodKey, args, appKeys });
  });
}
