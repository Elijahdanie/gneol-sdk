import { EventEmitter } from 'node:events';
import { RPCClient } from './core.js';
import { execAsync } from '../utils/exec.js';

export type GneolEvents =
    | 'message'
    | 'permission'
    | 'action_log'
    | 'llm'
    | 'network'

export type EventPayloadMap = {
    'message': string,
    'permission': { pId: string, question: string };
    'action_log': string;
    'llm': {
        state: string,
        sub_state: string,
        type: 'state' | 'sub_state'
    };
    'network': { message: string, status: 'connecting' | 'connected' | 'disconnected', type: 'socket' | 'api' };
};

export type EventPayload<T extends GneolEvents = GneolEvents> = {
    id: string;
    payload: EventPayloadMap[T];
};

export class GneolEventEmitter {
    private _emitter = new EventEmitter()
    private core: RPCClient;
    private id: string = '';
      
    constructor(url: string){
        this.core = new RPCClient(url, async ()=> '')
    }

    on(event: GneolEvents, cb: (...args: any[]) => void): this {
        this._emitter.on(event, cb);
        return this;
    }

    off(event: string, cb: (...args: any[]) => void): this {
        this._emitter.off(event, cb);
        return this;
    }

    setAgent(id: string){
        this.id = id;
    }

    emit(event: string, payload: any): boolean {
        return this._emitter.emit(event, payload);
    }

    removeAllListeners(event?: string): this {
        this._emitter.removeAllListeners(event);
        return this;
    }

    async chat(message: string){
        return await this.core.GneolCLI.message(this.id, message);
    }

    async history(page: number, limit: number){
        return await this.core.GneolCLI.history(this.id, limit, page);
    }

    async trigger(message: string){
        return await this.core.GneolCLI.trigger(this.id, message)
    }

    async approveFunction(pId: string, state: boolean, message: string){
        return await this.core.GneolCLI.approveFunction(pId, state, message);
    }

    /** Expose the underlying EventEmitter for advanced usage */
    get internal(): EventEmitter {
        return this._emitter;
    }
}