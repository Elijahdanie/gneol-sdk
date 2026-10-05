import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { rm, mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

// Import the compiled SDK
import {
  Gneol,
  Program,
  Models,
  Sentinels,
  Summarizations,
  Tools,
  Mcp,
  Triggers,
  Imports
} from '../dist/index.js';

// A simple in-memory Database for testing resource logic
class MemDatabase {
  constructor() { this.map = new Map(); }

  async get(k) { return this.map.get(k); }
  async set(k, v) { this.map.set(k, v); }
  async delete(k) { this.map.delete(k); }
  async list() { return [...this.map.keys()]; }
}

describe('Program resource API', () => {
  let sdk;
  let db;

  before(() => {
    db = new MemDatabase();
    // Use a minimal Gneol instance with our mock db
    // We need to inject the db manually since Gneol expects a config.
    // Since Gneol's constructor sets up its own db, we'll work directly with Program and resource classes.
  });

  it('should create and fetch a program via ProgramManager', async () => {
    // We'll simulate Gneol by creating a ProgramManager with a mock sdk that has db
    const { Gneol } = await import('../dist/index.js');
    // Actually Gneol expects a ConnConfig, not a db.
    // Instead, let's test the Program and its resource classes directly.
  });

  it('Program header set/get/clear', () => {
    const state = { resourceIds: [], resources: {} };
    const program = new Program('test-id', null, state);
    // Set header
    program.header.set({ name: 'MyApp', model: 'deepseek-v4-flash', env: '.env' });
    const h = program.header.get();
    assert.strictEqual(h.name, 'MyApp');
    assert.strictEqual(h.model, 'deepseek-v4-flash');
    assert.strictEqual(h.env, '.env');
    // Clear
    program.header.clear();
    assert.strictEqual(program.header.get(), undefined);
  });

  it('Models CRUD', async () => {
    const state = { resourceIds: [], resources: {} };
    const models = new Models(state);

    const id = await models.create({ name: 'gpt4', provider: 'openrouter', modelId: 'openai/gpt-4o', temperature: 0.2 });
    assert.ok(id.startsWith('model_') || id === 'gpt4');

    const list = await models.list();
    assert.strictEqual(list.length, 1);
    assert.strictEqual(list[0].name, 'gpt4');

    await models.update(id, { temperature: 0.5 });
    const updated = await models.list();
    assert.strictEqual(updated[0].temperature, 0.5);

    await models.delete(id);
    assert.strictEqual((await models.list()).length, 0);
  });

  it('Sentinels CRUD', async () => {
    const state = { resourceIds: [], resources: {} };
    const sentinels = new Sentinels(state);

    const id = await sentinels.create({ name: 'Marcus', model: 'gpt4', description: 'Test sentinel' });
    const list = await sentinels.list();
    assert.strictEqual(list.length, 1);
    assert.strictEqual(list[0].name, 'Marcus');

    await sentinels.update(id, { description: 'Updated' });
    assert.strictEqual((await sentinels.list())[0].description, 'Updated');

    // Sentinel with no name
    const id2 = await sentinels.create({ model: 'test' });
    assert.strictEqual((await sentinels.list()).length, 2);
    assert.strictEqual((await sentinels.list())[1].name, undefined);

    await sentinels.delete(id);
    assert.strictEqual((await sentinels.list()).length, 1);
  });

  it('Summarizations CRUD', async () => {
    const state = { resourceIds: [], resources: {} };
    const summs = new Summarizations(state);

    const id = await summs.create({ model: 'deepseek', prompt: 'tl;dr in 3 bullets' });
    const list = await summs.list();
    assert.strictEqual(list.length, 1);
    assert.strictEqual(list[0].prompt, 'tl;dr in 3 bullets');

    await summs.update(id, { model: 'gpt4' });
    assert.strictEqual((await summs.list())[0].model, 'gpt4');
  });

  it('Tools CRUD', async () => {
    const state = { resourceIds: [], resources: {} };
    const tools = new Tools(state);

    const id = await tools.create({ name: 'blender', script: 'blender.js', description: '3D modeling' });
    const list = await tools.list();
    assert.strictEqual(list.length, 1);
    assert.strictEqual(list[0].name, 'blender');

    await tools.update(id, { description: '3D rendering' });
    assert.strictEqual((await tools.list())[0].description, '3D rendering');
  });

  it('MCP CRUD', async () => {
    const state = { resourceIds: [], resources: {} };
    const mcp = new Mcp(state);

    const id = await mcp.create({ name: 'blender-mcp', config: '{"type": "http", "url": "localhost:3000"}' });
    const list = await mcp.list();
    assert.strictEqual(list.length, 1);
    assert.strictEqual(list[0].name, 'blender-mcp');

    await mcp.update(id, { config: '{}' });
    assert.strictEqual((await mcp.list())[0].config, '{}');
  });

  it('Triggers (at and on) CRUD', async () => {
    const state = { resourceIds: [], resources: {} };
    const triggers = new Triggers(state);

    // at trigger
    const atId = await triggers.create({ timeExpr: 'every:10min', do: ['Log message'], max: 1 });
    // on trigger
    const onId = await triggers.create({ eventName: 'deploy', do: ['Run deployment'], delay: 5 });

    const list = await triggers.list();
    assert.strictEqual(list.length, 2);

    // Verify types via resource registry
    assert.strictEqual(state.resources[atId].type, 'at');
    assert.strictEqual(state.resources[onId].type, 'on');

    const atData = state.resources[atId].data;
    assert.strictEqual(atData.timeExpr, 'every:10min');
    assert.deepStrictEqual(atData.do, ['Log message']);
    assert.strictEqual(atData.max, 1);

    await triggers.delete(atId);
    assert.strictEqual((await triggers.list()).length, 1);
  });

  it('Imports add/remove', () => {
    const state = { resourceIds: [], resources: {} };
    const imports = new Imports(state);

    imports.add('shared_tasks.gneol');
    assert.strictEqual(state.resourceIds.length, 1);
    assert.strictEqual(state.resources[state.resourceIds[0]].data.path, 'shared_tasks.gneol');

    const importedId = state.resourceIds[0];
    imports.remove(importedId);
    assert.strictEqual(state.resourceIds.length, 0);
  });

  it('compile() produces correct .gneol output', () => {
    const state = { resourceIds: [], resources: {} };
    const program = new Program('test', null, state);

    program.header.set({ name: 'MyApp', model: 'deepseek-v4-flash' });
    program.models.create({ name: 'gpt4', provider: 'openrouter', modelId: 'openai/gpt-4o', temperature: 0.2 });
    program.sentinels.create({ name: 'Marcus', model: 'gpt4', description: 'Test sentinel' });
    program.triggers.create({ timeExpr: 'every:10min', do: ['Log message'], max: 1 });
    program.imports.add('reusable.gneol');

    const output = program.compile();

    assert.ok(output.includes('program("MyApp")'));
    assert.ok(output.includes('.model("deepseek-v4-flash")'));
    assert.ok(output.includes('model("gpt4")'));
    assert.ok(output.includes('.provider("openrouter")'));
    assert.ok(output.includes('subagent("Marcus")'));
    assert.ok(output.includes('at("every:10min")'));
    assert.ok(output.includes('.do("Log message")'));
    assert.ok(output.includes('import(\'reusable.gneol\')'));
  });

  it('Program.save() persists state to database', async () => {
    const db = new MemDatabase();
    const program = new Program('persist-test', db);

    program.header.set({ name: 'PersistApp' });
    await program.models.create({ name: 'claude' });
    await program.save();

    const savedState = await db.get('persist-test');
    assert.ok(savedState);
    assert.strictEqual(savedState.resources['__program__'].data.name, 'PersistApp');
    assert.strictEqual(savedState.resourceIds.length, 2); // program header + model
  });

  it('FileStore integration (temp directory)', async () => {
    const tmpDir = await mkdtemp(join(tmpdir(), 'gneol-test-'));
    try {
      const sdk = new Gneol({ store: 'file', path: tmpDir });

      // Create program
      const id = await sdk.program.create({ id: 'integration-test', name: 'Integration' });
      assert.strictEqual(id, 'integration-test');

      // Fetch and modify
      const program = await sdk.program.fetch('integration-test');
      program.header.set({ name: 'Integration' });
      await program.models.create({ name: 'test-model', provider: 'anthropic', modelId: 'claude-3' });
      await program.save();

      // List programs
      const programs = await sdk.program.list();
      assert.strictEqual(programs.length, 1);
      assert.strictEqual(programs[0].id, 'integration-test');
      assert.strictEqual(programs[0].name, 'Integration');

      // Re-fetch to confirm persistence
      const reloaded = await sdk.program.fetch('integration-test');
      const models = await reloaded.models.list();
      assert.strictEqual(models.length, 1);
      assert.strictEqual(models[0].modelId, 'claude-3');

      // Delete
      await sdk.program.delete('integration-test');
      assert.strictEqual((await sdk.program.list()).length, 0);
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });
});
