export { Module } from './toolEngine.js';
export type { toolDefinition } from './toolEngine.js';

// Type definitions for sub-builders

interface ProgramSubBuilder {
  name(v: string): this;
  traits(v: string): this;
  backstory(v: string): this;
  id(v: string): this;
  model(v: string): this;
  env(v: string): this;
  context(label: string): {
    text(v: string): ProgramSubBuilder;
    resource(v: string): ProgramSubBuilder;
  };
}

interface ModelSubBuilder {
  provider(v: string): this;
  modelId(v: string): this;
  apiKey(v: string): this;
  temperature(v: number): this;
  maxTokens(v: number): this;
  rateLimit(v: number): this;
}

interface SentinelSubBuilder {
  model(v: string): this;
  id(v: string): this;
  description(v: string): this;
}

interface SummarizationSubBuilder {
  model(v: string): this;
  prompt(v: string): this;
}

interface McpSubBuilder {
  config(v: string): this;
}

interface ToolSubBuilder {
  script(v: string): this;
  description(v: string): this;
}

interface AtSubBuilder {
  do(v: string): this;
  if(v: string): this;
  ifExec(v: string): this;
  resource(v: string): this;
  max(v: number): this;
  maxSize(v: number): this;
  delay(v: number): this;
  sentinel(v: string): this;
  modify(): this;
}

interface OnSubBuilder {
  do(v: string): this;
  if(v: string): this;
  resource(v: string): this;
  maxSize(v: number): this;
  delay(v: number): this;
  max(v: number): this;
  sentinel(v: string): this;
  modify(): this;
}

interface GneolBuilderRoot {
  compile(): string;
  program(v: string): ProgramSubBuilder;
  model(v: string): ModelSubBuilder;
  sentinel(v?: string | null): SentinelSubBuilder;
  summarization(): SummarizationSubBuilder;
  mcp(v: string): McpSubBuilder;
  tool(v: string): ToolSubBuilder;
  at(v: string): AtSubBuilder;
  on(v: string): OnSubBuilder;
}

export default function gneolBuilder(): GneolBuilderRoot {

  const parts: string[] = [];
  let pending: string | null = null;

  function esc(v: any): string {
    return typeof v === 'string' ? `"${v.replace(/"/g, '\\"')}"` : String(v);
  }

  function flush(): void {
    if (pending !== null) {
      parts.push(pending);
      pending = null;
    }
  }

  // Helper to create sub-builders based on method definitions
  function createSubBuilder(starter: string, subs: (string | { name: string; type: string })[]): any {
    const builder: Record<string, Function> = {};

    for (const s of subs) {
      const def = typeof s === 'string' ? { name: s, type: 'val' } : s;
      const { name, type } = def;

      if (type === 'context') {
        builder[name] = function (label: string) {
          const ctxPrefix = `\n    .context(${esc(label)})`;
          return {
            text: (v: string) => { pending += `${ctxPrefix}.text(${esc(v)})`; return builder; },
            resource: (v: string) => { pending += `${ctxPrefix}.resource(${esc(v)})`; return builder; }
          };
        };
      } else if (type === 'raw') {
        builder[name] = function () {
          pending += `\n    .${name}()`;
          return builder;
        };
      } else if (type === 'num') {
        builder[name] = function (v: number) {
          pending += `\n    .${name}(${v})`;
          return builder;
        };
      } else {
        builder[name] = function (v: any) {
          pending += `\n    .${name}(${esc(v)})`;
          return builder;
        };
      }
    }

    return builder as any;
  }

  // Define method signatures for each top-level directive
  const builders: Record<string, (string | { name: string; type: string })[]> = {
    program: ['name', 'traits', 'backstory', 'id', 'model', 'env', { name: 'context', type: 'context' }],
    model: ['provider', 'modelId', 'apiKey', { name: 'temperature', type: 'num' }, { name: 'maxTokens', type: 'num' }, { name: 'rateLimit', type: 'num' }],
    sentinel: ['model', 'id', 'description'],
    summarization: ['model', 'prompt'],
    mcp: ['config'],
    tool: ['script', 'description'],
    at: ['do', 'if', 'ifExec', 'resource', { name: 'max', type: 'num' }, { name: 'maxSize', type: 'num' }, { name: 'delay', type: 'num' }, { name: 'sentinel', type: 'val' }, { name: 'modify', type: 'raw' }],
    on: ['do', 'if', 'resource', { name: 'maxSize', type: 'num' }, { name: 'delay', type: 'num' }, { name: 'max', type: 'num' }, { name: 'sentinel', type: 'val' }, { name: 'modify', type: 'raw' }]
  };

  const root: GneolBuilderRoot = {
    compile: () => { flush(); return parts.join('\n') + '\n'; }
  } as GneolBuilderRoot;

  function defineTopLevel(name: string, starterFn: (arg?: any) => string): void {
    (root as any)[name] = function (arg?: any) {
      flush();
      const starter = starterFn(arg);
      const subDefs = builders[name];
      pending = starter;
      return createSubBuilder(starter, subDefs);
    };
  }

  defineTopLevel('program',    (v) => `program(${esc(v)})`);
  defineTopLevel('model',      (v) => `model(${esc(v)})`);
  defineTopLevel('sentinel',   (v) => v != null ? `sentinel(${esc(v)})` : 'sentinel()');
  defineTopLevel('summarization', () => 'summarization()');
  defineTopLevel('mcp',        (v) => `mcp(${esc(v)})`);
  defineTopLevel('tool',       (v) => `tool(${esc(v)})`);
  defineTopLevel('at',         (v) => `at(${esc(v)})`);
  defineTopLevel('on',         (v) => `on(${esc(v)})`);

  return root;
}
