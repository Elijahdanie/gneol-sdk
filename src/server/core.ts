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

    constructor(url: string, token_cb: () => Promise<string>,  socket_cb: (socket: SSEClient) => Promise<any>, _scid: string, gio: GneolEventEmitter) {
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


    GneolCLI = {
        /**
         * get convsersation history
         *
         * @param {id: any, message: any}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async message(id: any, message: any): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolCLI.message', [id, message]);
        },
        /**
         * get chat history
         *
         * @param {id: string, limit: number, page: number}
         * @returns {Promise<rpcResponseType<{ role: string; content: string }[]>>}
         */
        async history(id: string, limit: number, page: number): Promise<rpcResponseType<{ role: string; content: string }[]>> {
            return await RPCClient.apiCallback('GneolCLI.history', [id, limit, page]);
        },
        /**
         * Trigger the ai to act based on a trigger message
         *
         * @param {id: any, message: any}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async trigger(id: any, message: any): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolCLI.trigger', [id, message]);
        },
        /**
         * approve permission request
         *
         * @param {id: any, state: any, message: any}
         * @returns {Promise<rpcResponseType<any>>}
         */
        async approveFunction(id: string, state: boolean, message: string): Promise<rpcResponseType<any>> {
            return await RPCClient.apiCallback('GneolCLI.approveFunction', [id, state, message]);
        },
    }

}
