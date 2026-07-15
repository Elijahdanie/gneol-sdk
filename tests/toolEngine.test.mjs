import { describe, it } from 'node:test';
import assert from 'node:assert';

// Module uses worker_threads which is not available in test runner context.
// We test the public API and methodDoc only.
import { Module } from '../dist/toolEngine.js';

describe('Module', () => {
  it('should register and document tools', () => {
    const mod = new Module('MyTool');
    mod.tool({
      name: 'hello',
      description: 'Say hello',
      parameters: '{ name: string }',
      output: '{ greeting: string }',
      func: async (args) => ({ greeting: `Hello ${args.name}` })
    });

    const docs = mod.methodDoc();
    assert.strictEqual(docs.name, 'MyTool');
    assert.strictEqual(docs.definitions.length, 1);
    assert.strictEqual(docs.definitions[0].name, 'tool.MyTool.hello');
    assert.strictEqual(docs.definitions[0].description, 'Say hello');
  });

  it('should reject invoke on missing method', async () => {
    const mod = new Module('Empty');
    try {
      await mod.invoke('id1', 'tool.Empty.notfound', {});
      assert.fail('Should have thrown');
    } catch (err) {
      assert.ok(err instanceof Error);
      assert.strictEqual(err.message, 'function does not exist');
    }
  });

  it('should invoke registered tool func', async () => {
    const mod = new Module('Calc');
    mod.tool({
      name: 'add',
      func: async ({ a, b }) => a + b
    });
    const result = await mod.invoke('id2', 'tool.Calc.add', { a: 2, b: 3 });
    assert.strictEqual(result, 5);
  });
});
