import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const workerPath = resolve(__dirname, 'auth.worker.mjs');

describe('Auth Flow', () => {
  let worker;
  let nextId = 1;

  function sendMessage(msg) {
    return new Promise((resolve) => {
      worker.once('message', resolve);
      worker.postMessage(msg);
    });
  }

  before(async () => {
    worker = new Worker(workerPath);
    const ready = await new Promise((resolve) => {
      worker.once('message', resolve);
    });
    assert.strictEqual(ready.type, 'ready');
  });

  after(() => {
    worker.terminate();
  });

  it('should request auth when auth returns a string', async () => {
    const id = String(nextId++);
    worker.postMessage({
      type: 'invoke',
      id,
      method: 'tool.AuthTest.approveMe',
      args: { task: 'delete database', urgent: true }
    });

    const response = await new Promise((resolve) => {
      worker.once('message', resolve);
    });

    assert.strictEqual(response.type, 'auth');
    assert.strictEqual(response.id, id);
    assert.ok(response.permission.pId, 'should have a pId');
    assert.strictEqual(response.permission.question, 'Do you confirm?');
  });

  it('should request auth when auth returns boolean true', async () => {
    const id = String(nextId++);
    worker.postMessage({
      type: 'invoke',
      id,
      method: 'tool.AuthTest.approveMe',
      args: { task: 'list files', urgent: false }
    });

    const response = await new Promise((resolve) => {
      worker.once('message', resolve);
    });

    // Should get an auth request with auto-generated question
    assert.strictEqual(response.type, 'auth');
    assert.strictEqual(response.id, id);
    assert.ok(response.permission.pId, 'should have a pId');
    assert.ok(response.permission.question.startsWith('Agent is seeking permission to execute'));
    assert.ok(response.permission.question.includes('approveMe'));
  });

  it('should deny when auth returns false', async () => {
    const id = String(nextId++);
    worker.postMessage({
      type: 'invoke',
      id,
      method: 'tool.AuthTest.denyMe',
      args: {}
    });

    const response = await new Promise((resolve) => {
      worker.once('message', resolve);
    });

    assert.strictEqual(response.type, 'invoke');
    assert.strictEqual(response.id, id);
    assert.strictEqual(response.data, 'Permission denied');
  });

  it('should execute callback after auth approval', async () => {
    const id = String(nextId++);
    worker.postMessage({
      type: 'invoke',
      id,
      method: 'tool.AuthTest.approveMe',
      args: { task: 'restart server', urgent: true }
    });

    // Wait for the auth request
    const authMsg = await new Promise((resolve) => {
      worker.once('message', resolve);
    });

    assert.strictEqual(authMsg.type, 'auth');
    const pId = authMsg.permission.pId;

    // Send approval
    worker.postMessage({
      type: 'auth',
      id,
      pId
    });

    // The invoke() method sends an 'action' message first, then the 'invoke' result
    const actionMsg = await new Promise((resolve) => {
      worker.once('message', resolve);
    });
    assert.strictEqual(actionMsg.type, 'action');

    const result = await new Promise((resolve) => {
      worker.once('message', resolve);
    });

    assert.strictEqual(result.type, 'invoke');
    assert.strictEqual(result.data.result, 'Approved: restart server');
  });
});
