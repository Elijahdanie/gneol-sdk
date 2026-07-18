import { Module } from './tool.js';
import { EventEmitter } from 'events';

type AuthPayload = {
  question: string;
  toolName: string;
  moduleName: string;
  args: any;
  approve: () => void;
  reject: (err?: any) => void;
};

type ActionPayload = {
  toolName: string;
  moduleName: string;
  args: any;
  result: any;
};

/**
 * A local (in-process) runtime that serves multiple pre‑created Modules.
 * 
 * Accepts an array of already‑instantiated `Module` objects (tools can be
 * registered on them before or after). Returns:
 * - `modules` – same array keyed by module name for convenience.
 * - `on` – listen for 'auth' and 'action' events.
 * - `invoke(moduleName, toolName, args)` – call any tool from any module.
 * 
 * @example
 * ```typescript
 * const greetMod = new Module('Greet');
 * greetMod.tool({ name: 'hello', … });
 * 
 * const mathMod = new Module('Math');
 * mathMod.tool({ name: 'add', … });
 * 
 * const { invoke, on } = serverLocalModules([greetMod, mathMod]);
 * 
 * on('auth', async ({ question, approve }) => {
 *   console.log('Auth:', question);
 *   await approve();
 * });
 * 
 * const r = await invoke('Greet', 'hello', { name: 'Alice' });
 * ```
 */
export function serverLocalModules(modules: Module[]) {
  const emitter = new EventEmitter();
  const registry: Record<string, Module> = {};

  for (const module of modules) {
    const name = (module as any).name; // private, but we know it's set
    registry[name] = module;
    // Stub out the worker port — we don't use messaging
    module.setParentPort({
      postMessage() {},
      on() {},
    } as any);
    // Ensure tools can be registered after calling serverLocalModules
  }

  /**
   * Invoke a tool by module name and tool name.
   * Dispatches to the correct module, handles auth and action lifecycle.
   */
  async function invoke(moduleName: string, toolName: string, args: any): Promise<any> {
    const module = registry[moduleName];
    if (!module) throw new Error(`Module "${moduleName}" not found`);

    const key = `tool.${moduleName}.${toolName}`;
    const m = (module as any).methods?.[key];
    if (!m) throw new Error(`Tool "${toolName}" not found in module "${moduleName}"`);

    // ---- Auth phase ----
    if (m.auth) {
      const permission = await m.auth(args);
      const permType = typeof permission;
      if (permType === 'boolean') {
        if (permission === false) throw new Error('Permission denied');
      } else if (permType === 'string') {
        await new Promise<void>((resolve, reject) => {
          emitter.emit('auth', {
            question: permission as string,
            toolName,
            moduleName,
            args,
            approve: () => resolve(),
            reject: (err?: any) => reject(new Error(err || 'Permission denied')),
          } as AuthPayload);
        });
      }
    }

    // ---- Execute ----
    const result = await m.func(args);

    // ---- Action log phase ----
    if (m.action) {
      try {
        const actionResult = await m.action(args);
        emitter.emit('action', {
          toolName,
          moduleName,
          args,
          result: actionResult ?? result,
        } as ActionPayload);
      } catch {
        // action failures are non-fatal
      }
    }

    return result;
  }

  const on = emitter.on.bind(emitter);
  const off = emitter.off.bind(emitter);
  const removeAllListeners = emitter.removeAllListeners.bind(emitter);

  return { modules: registry, invoke, on, off, removeAllListeners };
}
