import { Module } from './dist/tool.js';
import { Server } from './dist/server/server.js';

const mod = new Module('TestModule');
mod.tool({
  name: 'greet',
  description: 'Greets the user',
  parameters: '{ name: string }',
  func: async (args) => {
    return { message: `Hello, ${args.name || 'world'}!` };
  },
});

const server = new Server();
await server.serve(3999, [mod]);
console.log('Server started on port 3999');

// Test via fetch
const response = await fetch('http://localhost:3999/invoke/TestModule.greet', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Dave' }),
});

if (!response.ok) {
  console.error('Request failed:', response.status, response.statusText);
  const text = await response.text();
  console.error('Body:', text);
  process.exit(1);
}

const reader = response.body.getReader();
const decoder = new TextDecoder();
let buffer = '';
while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  buffer += decoder.decode(value, { stream: true });
}

console.log('=== SSE events received ===');
console.log(buffer);

await server.close();
console.log('Test passed!');
process.exit(0);
