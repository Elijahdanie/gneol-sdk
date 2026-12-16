import { EventEmitter } from 'node:events';
import { RPCClient } from './core.js';
import { SSEClient } from './sse-client.js';

export type GneolEvents =
    | 'message'
    | 'permission'
    | 'action_log'
    | 'llm'
    | 'network'
    | 'client'

export type EventPayloadMap = {
    'message': string,
    'permission': { pId: string, question: string };
    'action_log': string;
    'llm': {
        state: string,
        sub_state: string,
        type: 'state' | 'sub_state'
    };
    'client': {
        function: string;
        arguments: any
    }[];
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
    _scid: string;
    constructor(url: string, _scid: string) {
        this._scid = _scid;
        this.core = new RPCClient(url, async () => '', this.socket, this._scid, this);
    }

    socket = async (socket: SSEClient) => {
        socket.off("message", this.handleSocket);
        socket.on("message", this.handleSocket)
    }

    handleSocket = async (data) => {
        const id = data.id;
        const event = data.event;

        this.emit(event, {
            id,
            payload: data.data
        });
    }

    on(event: GneolEvents, cb: (...args: any[]) => void): this {
        this._emitter.on(event, cb);
        return this;
    }

    off(event: string, cb: (...args: any[]) => void): this {
        this._emitter.off(event, cb);
        return this;
    }

    setAgent(id: string) {
        this.id = id;
    }

    emit(event: string, payload: any): boolean {
        return this._emitter.emit(event, payload);
    }

    removeAllListeners(event?: string): this {
        this._emitter.removeAllListeners(event);
        return this;
    }

    async chat(message: string, urls: string[]) {
        return await this.core.GneolServer.chat(this.id, message, urls);
    }

    async history(page: number, limit: number) {
        return await this.core.GneolServer.history(this.id, limit, page);
    }

    async trigger(message: string) {
        return await this.core.GneolServer.trigger(this.id, message)
    }

    async clearMessages(){
        return await this.core.GneolServer.clearSession(this.id);
    }

    async clientEvent(data: any){
        return await this.core.GneolServer.clientEvent(data)
    }

    async approveFunction(pId: string, state: boolean, message: string) {
        return await this.core.GneolServer.approveFunction(pId, state, message);
    }

    async submitFormSelection(id: string, message: string, selection: string) {
        return await this.core.GneolServer.submitForm(id, message, selection);
    }

    /** Expose the underlying EventEmitter for advanced usage */
    get internal(): EventEmitter {
        return this._emitter;
    }
}