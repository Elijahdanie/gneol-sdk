import { Module } from './tool.js';
import { EventEmitter } from 'events';

/**
 * A local (in-process) runtime that serves multiple pre‑created Modules.
 *
 * Uses a `pId`‑based auth approval pattern: when a tool requires auth,
 * it emits an `'auth'` event with a unique `pId`. The host calls
 * `approve(pId, state, message?)` to approve or reject.
 *
 * Accepts an array of already‑instantiated `Module` objects.
 * Returns `{ modules, invoke, approve, on, off, removeAllListeners }`.
 *
 * @example
 * ```typescript
 * const greetMod = new Module('Greet');
 * greetMod.tool({ name: 'hello', … });
 *
 * const { invoke, on, approve } = serverLocalModules([greetMod]);
 *
 * on('auth', ({ pId, question }) => {
 *   // Ask user, then: approve(pId, true) or approve(pId, false)
 * });
 *
 * const result = await invoke('Greet', 'hello', { name: 'Alice' });
 * ```
 */
export function serverLocalModules(modules: Module[]) {
  const emitter = new EventEmitter();
  const registry: Record<string, Module> = {};
  const pendingAuth = new Map<string, { resolve: () => void; reject: (err: Error) => void; toolName: string; moduleName: string }>();

const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
function generateRandomString(length: number): string {
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}



  for (const module of modules) {
    const name = (module as any).name;
    registry[name] = module;
    // Stub out the worker port — we don't use messaging
    module.setParentPort({
      postMessage() {},
      on() {},
    } as any);
  }

  /**
   * Invoke a tool by module name and tool name.
   */
  async function invoke(id: string, method: string, args: any, appKeys: Record<string, string> = {}): Promise<any> {
    const [moduleName, toolName] = method.split('.');
    const module = registry[moduleName];
    if (!module) throw new Error(`Module "${moduleName}" not found`);

    const key = `${moduleName}.${toolName}`;
    const m = (module as any).methods?.[key];
    if (!m) throw new Error(`Tool "${toolName}" not found in module "${moduleName}"`);

    // ---- Auth phase (matching tool.ts handleAuthCb) ----
    if (m.auth) {
      const permission = await m.auth(args, id);
      const permType = typeof permission;

      // string or true → emit auth prompt, wait for approval
      if (permType === 'string' || (permType === 'boolean' && permission === true)) {
        const pId = `${generateRandomString(16)}`;
        const question = permType === 'string'
          ? permission as string
          : `Agent is seeking permission to execute - ${toolName}({${JSON.stringify(args, null, 2)}})`;

        await new Promise<void>((resolve, reject) => {
          pendingAuth.set(pId, { resolve, reject, toolName, moduleName });
          emitter.emit('auth', {
            id,
            type: 'auth',
            permission: { question, pId, method}
          });
        });

        // false → immediate rejection
      } else if (permType === 'boolean' && permission === false) {
        throw new Error('Permission denied');
      }
    }

    // ---- Execute ----
    const result = await m.func(args, id, appKeys);

    // ---- Action log phase ----
    if (m.action) {
      try {
        const actionResult = await m.action(args, id);
        emitter.emit('action', { id, type: 'action', action: actionResult ?? result });
      } catch {
        // action failures are non-fatal
      }
    }

    return result;
  }

  /**
   * Approve or reject a pending auth request.
   * Mimics the postMessage pattern: approve(pId, true/false, message?)
   */
  function approve(pId: string, state: boolean, message?: string) {
    const pending = pendingAuth.get(pId);
    if (!pending) return;
    if (state) {
      pending.resolve();
    } else {
      pending.reject(new Error(message || 'Permission denied'));
    }
    pendingAuth.delete(pId);
  }

  const on = emitter.on.bind(emitter);
  const off = emitter.off.bind(emitter);
  const removeAllListeners = emitter.removeAllListeners.bind(emitter);

  return { modules: registry, invoke, approve, on, off, removeAllListeners };
}
