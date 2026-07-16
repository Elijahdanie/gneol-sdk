import { parentPort } from 'worker_threads';
import { Module } from '../dist/toolEngine.js';

const mod = new Module('AuthTest');

// Tool with auth returning a permission string
mod.tool({
  name: 'approveMe',
  description: 'Needs user approval',
  parameters: '{ task: string }',
  func: async (args) => ({ result: `Approved: ${args.task}` }),
  auth: async (args) => args.urgent ? 'Do you confirm?' : true
});

// Tool with auth returning false
mod.tool({
  name: 'denyMe',
  description: 'Always denied',
  func: async () => ({ result: 'never' }),
  auth: async () => false
});

mod.parse();

// Signal ready
parentPort.postMessage({ type: 'ready' });
