import { Program } from '../dist/index.js';

async function main() {
  // 1. Point to a .gneol file — loads if exists, else starts empty
  const program = new Program('./examples/my-app.gneol');

  // 2. Set the program header (synchronous)
  program.header.set({
    name: 'MyApp',
    model: 'deepseek-v4-flash',
    env: '.env',
    contexts: [
      { label: 'Policy', text: 'Never share keys.' },
      { label: 'FAQ', resource: '/docs/faq.md' },
    ],
  });

  // 3. Add a model directive (async I/O — mutates in-memory state)
  await program.models.create({
    name: 'eagle-eye',
    provider: 'openrouter',
    modelId: 'openai/gpt-4o',
    apiKey: 'OPENROUTER_API_KEY',
    temperature: 0.2,
    maxTokens: 4000,
  });

  // 4. Add a subagent directive
  await program.subagents.create({
    name: 'Marcus',
    model: 'eagle-eye',
    id: 'ttc_subagent_marcus_001',
    description: 'Handles complex queries',
  });

  // 5. Add a time-based trigger
  await program.triggers.create({
    timeExpr: 'every:10min',
    do: ['Health check'],
    max: 5,
  });

  // 6. Add an import (synchronous)
  program.imports.add('shared_tasks.gneol');

  // 7. List models (in-memory, no I/O)
  console.log('Models:', await program.models.list());

  // 8. Persist to disk — writes .gneol file via CLI
  await program.save();
  console.log('Saved to', program.filePath);

  // 9. Deploy via Gneol CLI (requires `gneol` in PATH)
  await program.deploy();
  console.log('Deployed.');
}

main().catch(console.error);
