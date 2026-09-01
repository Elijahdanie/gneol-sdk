import http from 'node:http';
import { EventEmitter } from 'node:events';
import { Module } from '../tool.js';
import { GneolEventEmitter } from './event.js';
import {
  handleInvoke,
  handleInfo,
  handleInfoModule,
  handleEvents,
  handleAuth,
  handleHealth,
  handleNotFound,
} from './handlers/index.js';
import type { HandlerContext } from './handlers/types.js';
import { RPCClient } from './core.js';
import { _scid } from './scid.js';

/**
 * Checks whether a Module exposes a tool with the given method key
 * (e.g. "tool.MyModule.myFunc").
 */
function moduleHasTool(mod: Module, methodKey: string): boolean {
  const doc = mod.methodDoc();
  return doc.definitions.some(d => d.name === methodKey);
}

/**
 * Writes a Server-Sent Event (SSE) to the response stream.
 * Skips writing if the stream has been destroyed.
 */
function writeSSE(res: http.ServerResponse, event: string, data: any) {
  if (res.destroyed) return;
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

export class Server {
  private readonly events: GneolEventEmitter;
  private modules: Module[] = [];
  private streams = new Map<string, http.ServerResponse>();
  private server: http.Server | null = null;

  constructor(url?: string, scid?: string){
    this.events = new GneolEventEmitter(url as any, scid ? scid : _scid());
  }

  async serve(port: number, modules: Module[]): Promise<GneolEventEmitter> {
    this.modules = modules;

    const portMap = new Map<Module, EventEmitter>();

    for (const mod of modules) {
      const emitter = new EventEmitter();
      const parentPort = {
        on: emitter.on.bind(emitter),
        emit: emitter.emit.bind(emitter),
        removeListener: emitter.removeListener.bind(emitter),
        postMessage: (data: any) => {
          const res = this.streams.get(data.id);
          if (!res || res.destroyed) {
            this.streams.delete(data.id);
            return;
          }

          switch (data.type) {
            case 'invoke':
              writeSSE(res, 'invoke', data.data);
              res.end();
              this.streams.delete(data.id);
              break;
            case 'action':
              writeSSE(res, 'action', data.action);
              break;
            case 'error':
              writeSSE(res, 'error', { message: data.message });
              res.end();
              this.streams.delete(data.id);
              break;
            case 'info':
              writeSSE(res, 'info', data.data);
              break;
            case 'auth':
              writeSSE(res, 'auth', data.permission);
              break;
          }
        },
      };

      mod.setParentPort(parentPort);
      mod.parse();
      portMap.set(mod, emitter);
    }

    const ctx: HandlerContext = {
      modules,
      streams: this.streams,
      portMap,
      events: this.events,
      moduleHasTool,
      writeSSE,
    };

    this.server = http.createServer((req, res) => {
      if (req.method === 'POST' && req.url?.startsWith('/invoke/')) {
        handleInvoke(req, res, ctx);
        return;
      }

      if (req.method === 'GET' && req.url === '/info') {
        handleInfo(req, res, ctx);
        return;
      }

      if (req.method === 'GET' && req.url?.startsWith('/info/')) {
        handleInfoModule(req, res, ctx);
        return;
      }

      if (req.method === 'POST' && req.url === '/events') {
        handleEvents(req, res, ctx);
        return;
      }

      if (req.method === 'POST' && req.url === '/auth') {
        handleAuth(req, res, ctx);
        return;
      }

      if (req.url === '/' || req.url === '/health') {
        handleHealth(req, res);
        return;
      }

      handleNotFound(req, res);
    });

    return new Promise<GneolEventEmitter>((resolve) => {
      this.server!.listen(port, () => {
        console.log(`Gneol tool server listening on port ${port}`);
        resolve(this.events);
      });
    });
  }

  async close() {
    this.server?.close();
  }
}
