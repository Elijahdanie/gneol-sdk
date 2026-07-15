





import { parentPort } from 'worker_threads';

export type toolDefinition = {
    name: string;
    description?: string;
    parameters?: string;
    output?: string;
    action?: (input: any) => any
    func: (input: any) => void
}


export class Module {

    private name!: string;
    private methods!: Record<string, toolDefinition>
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
        console.log(JSON.stringify(args));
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

    parse = () => {
        parentPort?.on('message', async (e: any) => {
            try {
                if (e.type === 'info') {
                    const docs = this.methodDoc();
                    parentPort?.postMessage({ id: e.id, type: 'info', data: docs });
                } else if (e.type === 'invoke') {
                    const result = await this.invoke(e.id, e.method, e.args);
                    parentPort?.postMessage({ id: e.id, type: 'invoke', data: result });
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
