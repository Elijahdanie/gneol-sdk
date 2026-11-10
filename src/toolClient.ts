import z from "zod";
import { zodToTs } from "./utils/zodToTs.js";

export type toolDefinition = {
    name: string;
    description?: string;
    parameters?: z.ZodTypeAny;
    output?: z.ZodTypeAny;
    action?: (input: any, id?: string) => Promise<string>
    func: (input: any, id?: string, apiKeys?: Record<string, string>) => Promise<any>
}

export type invokeDefinition = { requestId: string; args: any, id: string, method: string, appKeys?: Record<string, string> }


import { GneolEventEmitter } from "./server/event.js";

// load uri
export class ClientBridge {

    gio: GneolEventEmitter;
    constructor(url: string) {
        let scid = this.generateRandomString(10);
        this.gio = new GneolEventEmitter(url, scid);
    }


    private generateRandomString = (length: number): string => {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let result = '';
        for (let i = 0; i < length; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    }

    async postMessage(data: any) {
        await this.gio.clientEvent(data);
    }
}

export class ClientModule {

    private prefix: string;
    private name!: string;
    private methods!: Record<string, toolDefinition>
    bridge: ClientBridge;
    id: string;

    constructor(name: string, url: string, prefix?: string) {
        this.name = name;
        this.prefix = prefix as any;
        this.methods = {};
        this.bridge = new ClientBridge(url)
    }

    setPort(bridge: ClientBridge) {
        this.bridge = bridge;
    }

    // this function will sync module functions to server
    async sync() {
        const docs = this.methodDoc();
        this.bridge.postMessage({ id: this.id, type: 'info', data: docs });
    }

    tool = (definition: toolDefinition) => {
        const key = `${this.prefix ? this.prefix + '.' : ''}${this.name}.${definition.name}`;
        this.methods[key] = definition;
    }

    invoke = async (id: string, method: string, args: any, apiKeys: Record<string, string> = {}) => {
        const _method = this.methods[method];
        // console.log(JSON.stringify(args));
        const argsLog = JSON.stringify(args, null, 2);
        let log = `${method} (${argsLog})`;
        if (_method) {
            try {
                let methodLog = _method.action ? await _method.action(args, id) : null;
                this.bridge?.postMessage({ id, type: 'action', action: methodLog ? methodLog : log });
            } catch (error) {
                this.bridge?.postMessage({ id, type: 'action', action: log });
            }
            try {
                return await _method.func(args, id, apiKeys);
            } catch (error) {
                return error.message
            }
        } else {
            return 'function does not exist';
        }
    }


    _invoke = async (e: invokeDefinition) => {
        const result = await this.invoke(e.id, e.method, e.args, e.appKeys ?? {});
        this.bridge?.postMessage({ id: e.id, requestId:e.requestId, type: 'invoke', data: result });
    }

    parse = (id: string) => {
        this.id = id;
        this.bridge.gio.on('client', async (data: any) => {
            let e = data.payload;
            // console.log(e);
            try {
                if (e.type === 'info') {
                    const docs = this.methodDoc();
                    this.bridge?.postMessage({ id: e.id, type: 'info', data: docs });
                } else if (e.type === 'invoke') {
                    await this._invoke(e);
                }
            } catch (err: any) {
                this.bridge?.postMessage({ id: e.id, type: 'error', message: err.message });
            }
        });
        this.sync();
    }

    methodDoc = () => {
        const definitions = Object.keys(this.methods).map(key => {
            const m = this.methods[key];
            return {
                name: `${this.prefix ? this.prefix + '.' : ''}${this.name}.${m.name}`,
                description: m.description,
                input_schema: m.parameters ? zodToTs(m.parameters) : undefined,
                output_schema: m.output ? zodToTs(m.output) : undefined,
            }
        });

        return definitions;
    }
}
