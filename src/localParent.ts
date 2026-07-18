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
 * A local (in-process) runtime that serves multiple tool modules.
 * 
 * Accepts an array of module names. Returns:
 * - `modules` – an object of { [moduleName]: Module } to register tools.
 * - `on` – listen for 'auth' and 'action' events.
 * - `invoke(moduleName, toolName, args)` – call any tool from any module.
 * 
 * @example
 * ```typescript
 * const { modules, on, invoke } = serverLocalModules(['Math', 'Greet']);
 * 
 * on('auth', async ({ question, approve }) => {
 *   console.log('Auth:', question);
 *   await approve();
 * });
 * on('action', ({ result }) => console.log('Action:', result));
 * 
 * modules.Greet.tool({
 *   name: 'hello',
 *   parameters: z.object({ name: z.string() }),
 *   func: (args) => `Hello ${args.name}!`,
 * });
 * 
 * const r = await invoke('Greet', 'hello', { name: 'Alice' });
 * console.log(r); // "Hello Alice!"
 * ```
 */
export function serverLocalModules(moduleNames: string[]) {
  const emitter = new EventEmitter();
  const modules: Record<string, Module> = {};

  for (const name of moduleNames) {
    const module = new Module(name);
    // Stub out the worker port — we don't use messaging
    module.setParentPort({
      postMessage() {},
      on() {},
    } as any);
    modules[name] = module;
  }

  /**
   * Invoke a tool by module name and tool name.
   * Dispatches to the correct module, handles auth and action lifecycle.
   */
  async function invoke(moduleName: string, toolName: string, args: any): Promise<any> {
    const module = modules[moduleName];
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

  return { modules, invoke, on, off, removeAllListeners };
}
