





import { parentPort } from 'worker_threads';

export type toolDefinition = {
    name: string;
    description?: string;
    parameters?: string;
    output?: string;
    auth?: (input: any) => boolean | string
    action?: (input: any) => any
    func: (input: any) => void
}

export type invokeDefinition = { args: any, id: string, method: string }


export class Module {

    private name!: string;
    private methods!: Record<string, toolDefinition>
    private cbHandler: Record<string, (state: boolean) => void> = {}
    constructor(name: string) {
        this.name = name;
        this.methods = {};
    }

    tool = (definition: toolDefinition) => {
        const key = `tool.${this.name}.${definition.name}`;
        this.methods[key] = definition;
    }

    invoke = async (id: string, method: string, args: any) => {
        const _method = this.methods[method];
        // console.log(JSON.stringify(args));
        const argsLog = JSON.stringify(args, null, 2);
        let log = `${method} (${argsLog})`;
        if (_method) {
            try {
                let methodLog = _method.action ? await _method.action(args) : null;
                parentPort?.postMessage({ id, type: 'action', action: methodLog ? methodLog : log });
            } catch (error) {
                parentPort?.postMessage({ id, type: 'action', action: log });
            }
            return await _method.func(args);
        } else {
            throw new Error('function does not exist')
        }
    }

    private handleAuthCb = async (e: invokeDefinition): Promise<boolean> => {
        const _method = this.methods[e.method];
        if (_method && _method.auth) {
            const permission = await _method.auth(e.args);
            const permType = typeof permission;
            if (permType === 'string' || permType === 'boolean' && permission === true) {
                const cbKey = this.generateRandomString(16);
                this.cbHandler[cbKey] = async () => {
                    await this._invokeResponse(e);
                }
                const question = permType === 'string' ? permission : `Agent is seeking permission to execute - ${_method.name}({${JSON.stringify(e.args, null, 2)}})`;
                parentPort?.postMessage({ id: e.id, type: 'auth', permission: {
                    question,
                    pId: cbKey
                } });
                return true;
            }

            if (permType === 'boolean' && permission === false) {
                parentPort?.postMessage({ id: e.id, type: 'invoke', data: 'Permission denied' });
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

    _invokeResponse = async (e: invokeDefinition) => {
        const result = await this.invoke(e.id, e.method, e.args);
        parentPort?.postMessage({ id: e.id, type: 'invoke', data: result });
    }

    parse = () => {
        parentPort?.on('message', async (e: any) => {
            try {
                if (e.type === 'info') {
                    const docs = this.methodDoc();
                    parentPort?.postMessage({ id: e.id, type: 'info', data: docs });
                } else if (e.type === 'invoke') {
                    // intercept auth
                    if (await this.handleAuthCb(e)) {
                        return;
                    }
                    await this._invokeResponse(e);
                } else if (e.type === 'auth') {
                    const cb = this.cbHandler[e.pId];
                    if (cb) cb(e.state);
                }
            } catch (err: any) {
                parentPort?.postMessage({ id: e.id, type: 'error', message: err.message });
            }
        });
    }

    methodDoc = () => {
        const definitions = Object.keys(this.methods).map(key => {
            const m = this.methods[key];
            return {
                name: `tool.${this.name}.${m.name}`,
                description: m.description,
                input_schema: m.parameters,
                output_schema: m.output
            }
        });

        return {
            definitions,
            name: this.name
        }
    }
}
