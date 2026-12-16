import { GneolEventEmitter } from './event.js';
import { SSEClient } from './sse-client.js'

export type callbackType = (method: string, params?: any, retries?: number) => Promise<any>;
export type mediaCallbackType = (method: string, params?: any, file?: any) => Promise<any>;

export type rpcResponseType<T = any> = {
    status: 'success' | 'error';
    data?: T;
}




export class RPCClient {
    // keep static aliases for backward compatibility with existing calls
    static token_cb: () => Promise<string>;
    static url = 'http://localhost:3000/rpc';
    static _scid: string;
    static socket: SSEClient;
    private static gio: GneolEventEmitter;

    constructor(url: string, token_cb: () => Promise<string>, socket_cb: (socket: SSEClient) => Promise<any>, _scid: string, gio: GneolEventEmitter) {
        RPCClient.token_cb = token_cb;
        RPCClient.url = url;
        RPCClient._scid = _scid;
        RPCClient.gio = gio;
        if (socket_cb) this.connectSocket(url, socket_cb);
    }

    static apiCallback: callbackType = async (method: string, params: any, retries: number = 0) => {
        try {

            if (!RPCClient.token_cb) throw new Error('RPCClient.token_cb is not set');
            const token = await RPCClient.token_cb();

            const response = await fetch(`${RPCClient.url}/rpc`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}:${await this._scid}`,
                },
                body: JSON.stringify({ method, params })
            });

            if (!response.ok) {
                // console.log(`API error: ${response.status} ${response.statusText}`);
                if (response.status >= 500) {
                    throw new Error(`${response.statusText}`);
                }

                console.log(`API error: ${response.status} ${response.statusText}`);

                return {
                    status: 'network',
                    data: `${response.statusText} ${response.status}`
                }
            }
            if (retries > 0) {
                this.gio.emit('network', {
                    id: 'network',
                    payload: {
                        type: 'api',
                        status: 'connected',
                        message: ``
                    }
                });
            }
            return await response.json();
        } catch (error) {
            retries += 1;
            this.gio.emit('network', {
                id: 'network',
                payload: {
                    type: 'api',
                    status: 'connecting',
                    message: `${error.message}, retrying... ${retries}/20`
                }
            });
            if (retries >= 20) {
                retries = 1;
            }
            await new Promise((resolve) => setTimeout(resolve, 2000));
            return await RPCClient.apiCallback(method, params, retries);
        }
    }

    static mediaCallback: mediaCallbackType = async (method: string, params?: any, file?: any) => {
        try {
            if (!RPCClient.token_cb) throw new Error('RPCClient.token_cb is not set');
            const token = await RPCClient.token_cb();
            const formData = new FormData();
            formData.append('method', method);
            if (params) formData.append('params', JSON.stringify(params));
            if (file) formData.append('file', file);

            const response = await fetch(`${RPCClient.url}/rpc`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}:${RPCClient._scid}`,
                },
                body: formData
            });
            if (!response.ok) {
                throw new Error(`Media API error: ${response.status} ${response.statusText}`);
            }
            return await response.json();
        } catch (error) {
            console.error("Error calling Media API:", error);
            throw error;
        }
    }

    async connectSocket(url: string, socket_cb: (socket: SSEClient) => Promise<any>) {
        try {
            const socket = new SSEClient()
            await socket.connect(url, await RPCClient._scid, RPCClient.token_cb, socket_cb);
            RPCClient.socket = socket;
        } catch (error: any) {
            console.error('Error initializing socket:', error.message);
        }
    }

    GneolServer = {
        /**
         * Clears the agent session history
         *
         * @param {id: string}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async clearSession(id: string): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.clearSession', [id]);
        },
        /**
         * This registers a web client
         *
         * @param {id: string, animations: string}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async registerWebClient(id: string, animations: string): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.registerWebClient', [id, animations]);
        },
        /**
         * list available template resources
         *
         * @param {}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async listResources(): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.listResources');
        },
        /**
         * list resources
         *
         * @param {resource: string, page: number, limit: number, id: string}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async list(resource: string, page: number, limit: number, id: string): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.list', [resource, page, limit, id]);
        },
        /**
         * prune hanging subagents and models not declared in a .gneol program
         *
         * @param {filePath: string, commit: boolean, ids: any[]}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async prune(filePath: string, commit: boolean, ids: any[]): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.prune', [filePath, commit, ids]);
        },
        /**
         * stop a program runtime by its .gneol file path
         *
         * @param {filePath: string}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async stopProgram(filePath: string): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.stopProgram', [filePath]);
        },
        /**
         * fire a program event trigger on demand (by event name, optionally scoped to a .gneol file path)
         *
         * @param {event: string, filePath: string, args: any}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async fireEvent(event: string, filePath: string, args: any): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.fireEvent', [event, filePath, args]);
        },
        /**
         * get chat history
         *
         * @param {id: string, limit: number, page: number}
         * @returns {Promise<rpcResponseType<{ role: string; content: string }[]>>}
         */
        async history(id: string, limit: number, page: number): Promise<rpcResponseType<{ role: string; content: string }[]>> {
            return await RPCClient.apiCallback('GneolServer.history', [id, limit, page]);
        },
        /**
         * trigger an agent with a message (for schedules/automations)
         *
         * @param {id: string, message: string}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async trigger(id: string, message: string): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.trigger', [id, message]);
        },
        /**
         * store a secret (API key or token)
         *
         * @param {key: string, value: string}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async storeSecret(key: string, value: string): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.storeSecret', [key, value]);
        },
        /**
         * retrieve a secret (returns masked confirmation, not the actual value)
         *
         * @param {key: string}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async getSecret(key: string): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.getSecret', [key]);
        },
        /**
         * remove a secret
         *
         * @param {key: string}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async removeSecret(key: string): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.removeSecret', [key]);
        },
        /**
         * list all stored secret keys
         *
         * @param {}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async listSecrets(): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.listSecrets');
        },
        /**
         * deploy a .gneol program file
         *
         * @param {programPath: string, watch: boolean}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async deploy(programPath: string, watch: boolean): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.deploy', [programPath, watch]);
        },
        /**
         * approve permission
         *
         * @param {pId: string, state: boolean, message: string}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async approveFunction(pId: string, state: boolean, message: string): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.approveFunction', [pId, state, message]);
        },
        /**
         * set workspace for agent
         *
         * @param {id: string, workSpace: string}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async setWorkspace(id: string, workSpace: string): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.setWorkspace', [id, workSpace]);
        },
        /**
         * @param {command: string, options: Partial<{ key: string }> }
         * @returns {Promise<rpcResponseType<any>>}
         */
        async license(command: string, options: Partial<{ key: string }> ): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.license', [command, options]);
        },
        /**
         * chat an agent
         *
         * @param {id: string, message: string, image_urls: any[]}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async chat(id: string, message: string, image_urls: any[]): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.chat', [id, message, image_urls]);
        },
        /**
         * Client event
         *
         * @param {data: Partial<{ id: string, type: string, data: any }> }
         * @returns {Promise<rpcResponseType<any>>}
         */
        async clientEvent(data: Partial<{ id: string, type: string, data: any }> ): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.clientEvent', [data]);
        },
        /**
         * submit form
         *
         * @param {message: string, selection: string, id: string}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async submitForm(message: string, selection: string, id: string): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolServer.submitForm', [message, selection, id]);
        },
    }

}
