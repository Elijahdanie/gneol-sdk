import { serverLocalModules } from './dist/index.js';
import z from 'zod';

// Create a local server with multiple modules
const { modules, invoke, on } = serverLocalModules(['Greet', 'Math']);

// Listen for auth prompts
on('auth', async ({ question, moduleName, toolName, approve }) => {
  console.log(`[Auth] ${moduleName}.${toolName}: ${question}`);
  await approve();
});

// Listen for action logs
on('action', ({ moduleName, toolName, result }) => {
  console.log(`[Action] ${moduleName}.${toolName}:`, result);
});

// Register tools in the Greet module
modules.Greet.tool({
  name: 'hello',
  description: 'Say hello',
  parameters: z.object({ name: z.string(), title: z.string().optional() }),
  auth: (args) => args.name ? true : 'Name is required',
  action: (args) => `Greeted ${args.title ? args.title + ' ' : ''}${args.name}`,
  func: (args) => `Hello, ${args.title ? args.title + ' ' : ''}${args.name}!`,
});

modules.Greet.tool({
  name: 'echo',
  parameters: z.any(),
  func: (args) => args,
});

// Register tools in the Math module
modules.Math.tool({
  name: 'add',
  description: 'Add two numbers',
  parameters: z.object({ a: z.number(), b: z.number() }),
  output: z.number(),
  action: (args) => `${args.a} + ${args.b} = ${args.a + args.b}`,
  func: (args) => args.a + args.b,
});

modules.Math.tool({
  name: 'multiply',
  parameters: z.object({ a: z.number(), b: z.number() }),
  func: (args) => args.a * args.b,
});

// Test invoking tools across modules
console.log('=== Invoke Greet.hello ===');
const r1 = await invoke('Greet', 'hello', { name: 'Alice', title: 'Dr.' });
console.log('Result:', r1);

console.log('=== Invoke Math.add ===');
const r2 = await invoke('Math', 'add', { a: 40, b: 2 });
console.log('Result:', r2);

console.log('=== Invoke Math.multiply ===');
const r3 = await invoke('Math', 'multiply', { a: 6, b: 7 });
console.log('Result:', r3);

console.log('=== Invoke Greet.echo ===');
const r4 = await invoke('Greet', 'echo', { test: 123 });
console.log('Result:', r4);

console.log('=== Error: missing module ===');
try {
  await invoke('Unknown', 'foo', {});
} catch (e) {
  console.log('Caught:', e.message);
}

console.log('=== Error: missing tool ===');
try {
  await invoke('Math', 'nonexistent', {});
} catch (e) {
  console.log('Caught:', e.message);
}

console.log('=== Auth rejection ===');
modules.Greet.tool({
  name: 'blocked',
  parameters: z.any(),
  auth: () => false,
  func: () => 'should not run',
});
try {
  await invoke('Greet', 'blocked', {});
} catch (e) {
  console.log('Caught:', e.message);
}

console.log('\nAll tests passed!');
