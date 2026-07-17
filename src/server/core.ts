

export type callbackType = (method: string, params?: any) => Promise<any>;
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

    constructor(url: string, token_cb: () => Promise<string>) {
        RPCClient.token_cb = token_cb;
        RPCClient.url = url;
        RPCClient._scid = '';
    }

    static apiCallback: callbackType = async (method: string, params?: any) => {
        try {
            if (!RPCClient.token_cb) throw new Error('RPCClient.token_cb is not set');
            const token = await RPCClient.token_cb();
            const response = await fetch(`${RPCClient.url}/rpc`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}:${RPCClient._scid}`,
                },
                body: JSON.stringify({ method, params })
            });
            if (!response.ok) {
                throw new Error(`API error: ${response.status} ${response.statusText}`);
            }
            return await response.json();
        } catch (error) {
            console.error("Error calling API:", error);
            throw error;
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
