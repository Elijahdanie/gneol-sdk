import { EventEmitter } from 'node:events';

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
    private _emitter = new EventEmitter();

    on(event: GneolEvents, cb: (...args: any[]) => void): this {
        this._emitter.on(event, cb);
        return this;
    }

    off(event: string, cb: (...args: any[]) => void): this {
        this._emitter.off(event, cb);
        return this;
    }

    emit(event: string, payload: any): boolean {
        return this._emitter.emit(event, payload);
    }

    removeAllListeners(event?: string): this {
        this._emitter.removeAllListeners(event);
        return this;
    }

    /** Expose the underlying EventEmitter for advanced usage */
    get internal(): EventEmitter {
        return this._emitter;
    }
}