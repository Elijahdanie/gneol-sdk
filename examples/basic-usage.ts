import { Gneol } from '../dist/index.js';

async function main() {
  // 1. Initialize the SDK with a file-backed store (directory auto-created)
  const sdk = new Gneol({ store: 'file', path: './data' });

  // 2. Create a new program
  const programId = await sdk.program.create({
    id: 'my-app',
    name: 'MyApp',
  });

  // 4. Fetch the program object (loads state from disk)
  const program = await sdk.program.fetch('my-app');

  // 5. Set the program header
  program.header.set({
    name: 'MyApp',
    model: 'deepseek-v4-flash',
    env: '.env',
    contexts: [
      { label: 'Policy', text: 'Never share keys.' },
      { label: 'FAQ', resource: '/docs/faq.md' },
    ],
  });

  // 6. Add a model directive
  await program.models.create({
    name: 'eagle-eye',
    provider: 'openrouter',
    modelId: 'openai/gpt-4o',
    apiKey: 'OPENROUTER_API_KEY',
    temperature: 0.2,
    maxTokens: 4000,
  });

  // 7. Add a sentinel directive
  await program.sentinels.create({
    name: 'Marcus',
    model: 'eagle-eye',
    id: 'ttc_sentinel_marcus_001',
    description: 'Handles complex queries',
  });

  // 8. Add a time-based trigger
  await program.triggers.create({
    timeExpr: 'every:10min',
    do: ['Health check'],
    max: 5,
  });

  // 9. Add an import
  program.imports.add('shared_tasks.gneol');

  // 10. Compile to .gneol string
  const compiled = program.compile();
  console.log('Compiled .gneol:');
  console.log(compiled);

  // 11. Persist to disk
  await program.save();

  // 12. Later: re‑fetch and list models
  const fetched = await sdk.program.fetch('my-app');
  const models = await fetched.models.list();
  console.log('Models:', models);

  // 13. Deploy via Gneol CLI (requires `gneol` in PATH)
  // await program.deploy();
}

main().catch(console.error);

main().catch(console.error);
