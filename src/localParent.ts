import { Module } from './tool.js';

/**
 * A local (in-process) runtime for Gneol tools.
 * 
 * Creates a `Module` that runs in the same process (no worker thread).
 * Tools are registered via `.tool()` and invoked directly via the returned `tools` proxy.
 * 
 * @example
 * ```typescript
 * const { tools, module } = createLocalRuntime('MyTools');
 * module.tool({
 *   name: 'greet',
 *   description: 'Say hello',
 *   parameters: z.object({ name: z.string() }),
 *   func: (args) => `Hello, ${args.name}!`,
 * });
 * 
 * const result = await tools.greet({ name: 'World' });
 * console.log(result); // "Hello, World!"
 * ```
 */
export function createLocalRuntime(name: string) {
  const module = new Module(name);

  // Replace the worker port with a no-op stub — we bypass all messaging
  module.setParentPort({
    postMessage() {
      // intentionally no-op: action logs are ignored in local mode
    },
    on() {
      // intentionally no-op
    },
  } as any);

  // Proxy that looks up the tool method by name and calls the func directly
  // We use the closure's `name` param since Module.name is private.
  const tools = new Proxy({} as Record<string, (args: any) => Promise<any>>, {
    get(_, prop: string) {
      return async (args: any) => {
        const key = `tool.${name}.${prop}`;
        const m = (module as any).methods?.[key];
        if (!m) throw new Error(`Tool "${prop}" not found in module "${name}"`);
        return m.func(args);
      };
    },
  });

  return { module, tools };
}
