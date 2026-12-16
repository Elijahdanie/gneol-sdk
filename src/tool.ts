import { parentPort as workerParentPort } from 'worker_threads';
import z from "zod";
import { zodToTs } from "./utils/zodToTs.js";

export type toolDefinition = {
    name: string;
    description?: string;
    parameters?: z.ZodTypeAny;
    output?: z.ZodTypeAny;
    auth?: (input: any, id?: string) => Promise<boolean | string>
    action?: (input: any, id?: string) => Promise<string>
    func: (input: any, id?: string, apiKeys?: Record<string, string>) => Promise<any>
}

export type invokeDefinition = { args: any, id: string, method: string, appKeys?: Record<string, string> }


export class Module {

    private prefix: string;
    private name!: string;
    private methods!: Record<string, toolDefinition>
    private cbHandler: Record<string, (state: boolean) => void> = {}
    private _parentPort = workerParentPort;

    constructor(name: string, prefix?: string) {
        this.name = name;
        this.prefix = prefix as any;
        this.methods = {};
    }

    setParentPort(port: any) {
        this._parentPort = port;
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
                this._parentPort?.postMessage({ id, type: 'action', action: methodLog ? methodLog : log });
            } catch (error) {
                this._parentPort?.postMessage({ id, type: 'action', action: log });
            }
            try {
                return await _method.func(args, id, apiKeys);
            } catch (error) {
                return error.message
            }
        } else {
            throw new Error('function does not exist')
        }
    }

    private handleAuthCb = async (e: invokeDefinition): Promise<boolean> => {
        const _method = this.methods[e.method];
        if (_method && _method.auth) {
            const permission = await _method.auth(e.args, e.id);
            const permType = typeof permission;
            if (permType === 'string') {
                const cbKey = `${this.generateRandomString(16)}`;
                this.cbHandler[cbKey] = async () => {
                    await this._invoke(e);
                }
                const question = permType === 'string' ? permission : `Agent is seeking permission to execute - ${_method.name}({${JSON.stringify(e.args, null, 2)}})`;
                this._parentPort?.postMessage({
                    id: e.id, type: 'auth', permission: {
                        question,
                        pId: cbKey,
                        method: e.method
                    }
                });
                return true;
            }

            if (permType === 'boolean' && permission === false) {
                this._parentPort?.postMessage({ id: e.id, type: 'invoke', data: 'Permission denied' });
                return true
            }
        }
        return false;
    }

    private generateRandomString = (length: number): string => {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let result = '';
        for (let i = 0; i < length; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    }

    _invoke = async (e: invokeDefinition) => {
        const result = await this.invoke(e.id, e.method, e.args, e.appKeys ?? {});
        this._parentPort?.postMessage({ id: e.id, type: 'invoke', data: result });
    }

    parse = () => {
        this._parentPort?.on('message', async (e: any) => {
            try {
                if (e.type === 'info') {
                    const docs = this.methodDoc();
                    this._parentPort?.postMessage({ id: e.id, type: 'info', data: docs });
                } else if (e.type === 'invoke') {
                    // intercept auth
                    if (await this.handleAuthCb(e)) {
                        return;
                    }
                    await this._invoke(e);
                } else if (e.type === 'auth') {
                    const cb = this.cbHandler[e.pId];
                    if (cb) cb(e.state);
                }
            } catch (err: any) {
                this._parentPort?.postMessage({ id: e.id, type: 'error', message: err.message });
            }
        });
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

        return {
            definitions,
            name: this.name
        }
    }
}
