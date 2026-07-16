import http from 'node:http';
import { EventEmitter } from 'node:events';
import { Module } from '../../tool.js';
import { GneolEventEmitter } from '../event.js';

/**
 * Shared context passed to every HTTP request handler.
 *
 * - modules:      All registered Module instances.
 * - streams:      Active SSE streams keyed by request ID.
 * - portMap:      Maps each Module to its internal EventEmitter (used for invoke messages).
 * - events:       External event emitter for the /events endpoint.
 * - moduleHasTool: Checks whether a module exposes a specific tool method.
 * - writeSSE:     Writes an SSE event to a response stream.
 */
export interface HandlerContext {
  modules: Module[];
  streams: Map<string, http.ServerResponse>;
  portMap: Map<Module, EventEmitter>;
  events: GneolEventEmitter;
  moduleHasTool(mod: Module, methodKey: string): boolean;
  writeSSE(res: http.ServerResponse, event: string, data: any): void;
}

/**
 * Type alias for a request handler function.
 */
export type RequestHandler = (req: http.IncomingMessage, res: http.ServerResponse, ctx: HandlerContext) => void;
