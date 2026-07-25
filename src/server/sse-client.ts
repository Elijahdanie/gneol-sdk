// Minimal EventSource interface
interface TTCEventSource {
    addEventListener(type: string, listener: (event: any) => void): void;
    removeEventListener(type: string, listener: (event: any) => void): void;
    close(): void;
    onopen: ((event: any) => void) | null;
    onmessage: ((event: any) => void) | null;
    onerror: ((event: any) => void) | null;
    readyState: number; // 0=CONNECTING, 1=OPEN, 2=CLOSED
}

type EventCallback = (data: any) => any;

export class SSEClient {

    private eventSource: TTCEventSource;
    private EventSourceClass: any;
    private callbackMap: Map<string, Map<EventCallback, (event: any) => void>> = new Map();
    private pingTimeoutId: NodeJS.Timeout | null = null;
    private lastPing: number = 0;
    private isConnected: boolean = false;
    private pingTimeout = 30000; // 30 seconds
    private pingCheckInterval = 5000; // Check every 5 seconds
    private isInitialized = false;

    constructor() {
        // Check if we're in a browser environment
        if (typeof window !== 'undefined' && 'EventSource' in window) {
            // Use native browser EventSource
            this.EventSourceClass = window.EventSource;
        } else {
            // Node.js environment - will dynamically import
            this.EventSourceClass = null;
        }
    }

    async connect(url: string, scid: string, token_cb: () => Promise<string>,
        socket_cb: (socket: SSEClient) => Promise<any>) {
        // For Node.js, dynamically import eventsource if not already available
        if (!this.EventSourceClass && typeof window === 'undefined') {
            try {
                // Dynamic import for Node.js
                const { EventSource } = await import('eventsource' as any);
                this.EventSourceClass = EventSource;
            } catch (error) {
                throw new Error('eventsource package is required for Node.js environments, Please install it with: npm install eventsource');
            }
        }

        const _url = `${url}/stream?scid=${scid}`;
        const token = await token_cb();
        // await fetch(`${_url}&auth=true&_tk=${token}`, {
        //     method: 'POST',
        //     headers: {
        //         'Content-Type': 'application/json',
        //         'Authorization': token
        //     }
        // });

        // Create EventSource connection
        this.eventSource = new this.EventSourceClass(`${_url}`, {
            fetch: (input, init) =>
                fetch(input, {
                    ...init,
                    headers: {
                        ...init.headers,
                        Authorization: token
                    },
                }),
        }) as TTCEventSource;

        // Set up standard EventSource handlers
        this.eventSource.onopen = () => {
            // console.log('[SSEClient] Connection established');
            this.handlePingReceived(); // Treat open as first ping
        };

        this.eventSource.onerror = (error) => {
            // console.error('[SSEClient] Connection error:', error);
            this.handleDisconnect('error', error);
        };

        // Wait for 'open' event before calling socket callback
        this.eventSource.addEventListener('connect', async () => {
            console.log('[SSEClient] SSE open event received');
            this.triggerConnectEvent();
            if(this.isInitialized) return;
            await socket_cb(this);
            this.isInitialized = true;
        });

        // Listen for server-sent ping events
        this.eventSource.addEventListener('ping', () => {
            this.handlePingReceived();
        });
    }

    on(event: string, cb: EventCallback) {
        // Create wrapper function that parses the data
        const wrapper = (eventObj: any) => {
            try {
                const data = eventObj.data ? JSON.parse(eventObj.data) : eventObj.data;
                cb(data);
            } catch (error) {
                // If parsing fails, pass the raw data
                cb(eventObj.data);
            }
        };

        // Store the mapping
        if (!this.callbackMap.has(event)) {
            this.callbackMap.set(event, new Map());
        }
        this.callbackMap.get(event)!.set(cb, wrapper);

        // Add the wrapper as listener
        this.eventSource.addEventListener(event, wrapper);
    }

    off(event: string, cb: EventCallback) {
        // Get the wrapper for this callback
        const eventCallbacks = this.callbackMap.get(event);
        if (eventCallbacks) {
            const wrapper = eventCallbacks.get(cb);
            if (wrapper) {
                // Remove the wrapper listener
                this.eventSource.removeEventListener(event, wrapper);
                // Clean up the mapping
                eventCallbacks.delete(cb);

                // Clean up empty event maps
                if (eventCallbacks.size === 0) {
                    this.callbackMap.delete(event);
                }
            }
        }
    }

    private handlePingReceived() {
        this.lastPing = Date.now();

        // If we were disconnected, now we're connected!
        if (!this.isConnected) {
            this.isConnected = true;
            this.triggerConnectEvent();
            // console.log('[SSEClient] Reconnected via ping');
        }

        // Reset/start ping timeout check
        this.startPingTimeoutCheck();
    }

    private startPingTimeoutCheck() {
        // Clear existing timeout
        if (this.pingTimeoutId) {
            clearTimeout(this.pingTimeoutId);
        }

        // Set new timeout
        this.pingTimeoutId = setTimeout(() => {
            this.checkPingTimeout();
        }, this.pingCheckInterval);
    }

    private checkPingTimeout() {
        if (!this.isConnected) return;

        const timeSinceLastPing = Date.now() - this.lastPing;
        if (timeSinceLastPing > this.pingTimeout) {
            // console.warn('[SSEClient] Ping timeout, assuming disconnect');
            this.handleDisconnect('timeout', `No ping for ${timeSinceLastPing}ms`);
        } else {
            // Check again later
            this.startPingTimeoutCheck();
        }
    }

    private stopPingTimeoutCheck() {
        if (this.pingTimeoutId) {
            clearTimeout(this.pingTimeoutId);
            this.pingTimeoutId = null;
        }
    }

    private triggerConnectEvent() {
        const connectCallbacks = this.callbackMap.get('connect');
        if (connectCallbacks) {
            const connectData = { timestamp: Date.now(), type: 'reconnected' };

            // Call each connect callback
            for (const [callback, wrapper] of connectCallbacks.entries()) {
                try {
                    callback(connectData);
                } catch (error) {
                    console.error('[SSEClient] Error in connect callback:', error);
                }
            }
        }
    }

    private handleDisconnect(reason: string, details?: any) {
        if (!this.isConnected) return;

        // console.log(`[SSEClient] Disconnected: ${reason}`, details);
        this.isConnected = false;
        this.stopPingTimeoutCheck();

        // Trigger disconnect event for all registered callbacks
        this.triggerDisconnectEvent(reason, details);
    }

    private triggerDisconnectEvent(reason: string, details?: any) {
        const disconnectCallbacks = this.callbackMap.get('disconnect');
        if (disconnectCallbacks) {
            const disconnectData = { reason, details, timestamp: Date.now() };

            // Call each disconnect callback
            for (const [callback, wrapper] of disconnectCallbacks.entries()) {
                try {
                    callback(disconnectData);
                } catch (error) {
                    console.error('[SSEClient] Error in disconnect callback:', error);
                }
            }
        }
    }

    close() {
        if (this.eventSource) {
            this.handleDisconnect('manual', 'Manual close called');
            this.eventSource.close();
            // Clear all callback mappings
            this.callbackMap.clear();
            this.stopPingTimeoutCheck();
        }
    }

    getConnectionState() {
        return {
            isConnected: this.isConnected,
            readyState: this.eventSource?.readyState ?? -1,
            lastPing: this.lastPing,
            timeSinceLastPing: Date.now() - this.lastPing,
            pingTimeout: this.pingTimeout
        };
    }
}