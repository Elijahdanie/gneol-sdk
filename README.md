# Gneol SDK

> **Build and manage multi‑agent orchestration programs with TypeScript.**

[Gneol](https://gneol.ai) is a multi‑agent orchestration framework. A **`.gneol` program** is a declarative script that defines *agents*, *models*, *triggers*, *tools*, and *integrations* — instructing the runtime how to coordinate autonomous AI agents to accomplish complex tasks.

The **Gneol SDK** lets you create, edit, compile, and deploy `.gneol` programs from TypeScript or JavaScript. Instead of writing raw script files, you use a typed, fluent API — then compile to `.gneol` and deploy via the Gneol CLI.

```bash
npm install gneol-sdk
```

---

## Prerequisites

- **Node.js** v16 or later
- **Gneol CLI** – required for `deploy()`. Gneol ships as a single self-contained binary (no npm package). Install it with:
  ```bash
  curl -sSL https://raw.githubusercontent.com/Gneol/Gneol/main/install.sh | bash
  ```
  The runtime handles execution of compiled `.gneol` programs — run `gneol --help` for details.

---

## Quick Start (30 seconds)

Create a minimal program, compile it, and see the output:

```typescript
import { Gneol } from 'gneol-sdk';

async function main() {
  const sdk = new Gneol({ store: 'file', path: './programs' });
  await sdk.program.create({ id: 'hello', name: 'Hello World' });
  const program = await sdk.program.fetch('hello');
  program.header.set({ name: 'Hello World', model: 'deepseek-v4-flash' });
  await program.subagents.create({
    name: 'HealthBot',
    model: 'deepseek-v4-flash',
    description: 'Runs periodic health checks.',
  });
  await program.triggers.create({
    timeExpr: 'every:10min',
    do: ['Log health check.'],
    subagent: 'HealthBot',
  });
  console.log(program.compile());
  await program.save();
  // Requires Gneol CLI — see prerequisites
  await program.deploy();
}

main().catch(console.error);
```

---

## The Problem It Solves

Imagine you run a SaaS product and want an autonomous **customer support triage system**:

- Users submit tickets via a webhook.
- A *billing specialist agent* handles payment issues using a fast, cheap model.
- A *technical support agent* troubleshoots bugs and escalates complex cases to senior engineers.
- A *summarization step* condenses resolved tickets into a daily report.
- A *scheduled trigger* escalates tickets that have been open for more than 4 hours.
- An *external API* (via MCP) looks up account details to enrich the context.

Without an orchestration framework, you’d need to build a custom state machine, manage retries, handle agent switching, and wire everything together. With Gneol and this SDK, you **declare the system** in a few dozen lines of code, compile it to a `.gneol` script, and deploy it to the Gneol runtime.

---

## Example: Customer Support Triage System

This example builds the system described above. It demonstrates **every major directive type**: header, models, subagents, summarization, tools, MCP, triggers, and imports.

### 1. Initialize the SDK

```typescript
import { Gneol } from 'gneol-sdk';

const sdk = new Gneol({ store: 'file', path: './programs' });
```

The directory is created automatically. Each program is stored as `<id>.json`.

### 2. Create the Program

```typescript
await sdk.program.create({ id: 'support-triage', name: 'Support Triage' });
const program = await sdk.program.fetch('support-triage');
```

### 3. Define Models

```typescript
// Fast, cheap model for billing
await program.models.create({
  name: 'billing-model',
  provider: 'openrouter',
  modelId: 'openai/gpt-4o-mini',
  apiKey: 'OPENROUTER_API_KEY',
  temperature: 0.1,
  maxTokens: 1024,
});

// Powerful model for technical deep dives
await program.models.create({
  name: 'tech-model',
  provider: 'openrouter',
  modelId: 'openai/gpt-4o',
  apiKey: 'OPENROUTER_API_KEY',
  temperature: 0.3,
  maxTokens: 4096,
});

// Model for summarization
await program.models.create({
  name: 'summary-model',
  provider: 'openrouter',
  modelId: 'anthropic/claude-3-haiku',
  apiKey: 'ANTHROPIC_API_KEY',
  temperature: 0.0,
  maxTokens: 2048,
});
```

### 4. Add an MCP Server (Account Lookup)

MCP servers connect external tools directly into the agent runtime.

```typescript
await program.mcp.create({
  name: 'account-db',
  config: JSON.stringify({
    type: 'http',
    url: 'https://internal-api.example.com/mcp',
  }),
});
```

### 5. Add a Custom Tool Script

A local script that runs on the agent’s machine to perform ticket lookup.

```typescript
await program.tools.create({
  name: 'ticket-lookup',
  script: './tools/ticket-lookup.js',
  description: 'Search and retrieve customer support tickets by ID or email.',
});
```

### 6. Define Subagents (Specialized Agents)

Subagents are autonomous agents each with their own model and specialty. They compile to `subagent("Name")` directives.

Each subagent gets its own model and specialty. Route a trigger to a specific subagent with the `subagent` field.

```typescript
await program.subagents.create({
  name: 'BillingBot',
  model: 'billing-model',
  description: 'Handles payment, refund, and invoice inquiries.',
});

await program.subagents.create({
  name: 'TechBot',
  model: 'tech-model',
  description: 'Diagnoses technical issues and escalates to senior engineers.',
});

await program.subagents.create({
  name: 'EscalationManager',
  model: 'tech-model',
  description: 'Monitors open tickets and escalates stalled ones.',
});
```

### 7. Configure Summarization

```typescript
await program.summarizations.create({
  model: 'summary-model',
  prompt: 'Summarize all resolved tickets in the last 24 hours. Group by category (billing, technical, other) and include resolution time.',
});
```

### 8. Add Triggers

```typescript
// Scheduled escalation check every 30 minutes
await program.triggers.create({
  timeExpr: 'every:30min',
  do: ['Run escalation check for tickets older than 4 hours.'],
  subagent: 'EscalationManager',
  max: 48, // 48 runs × 30min interval = 24 hours of coverage
});

// Event-driven trigger: new ticket arrives via webhook
await program.triggers.create({
  eventName: 'new-ticket',
  do: ['Classify ticket by category.', 'Route to appropriate subagent.'],
  maxSize: 10,  // fire when 10 pending jobs accumulate
  delay: 5,     // debounce 5 seconds
});

// Daily summary report
await program.triggers.create({
  timeExpr: '9am',
  do: ['Generate daily support summary.'],
});
```

### 9. Import Shared Utilities

```typescript
program.imports.add('shared/escalation-policies.gneol');
program.imports.add('shared/notification-templates.gneol');
```

### 10. Compile and Save

```typescript
console.log(program.compile());
await program.save();
```

### 11. Deploy to the Gneol Runtime

Deployment requires the [Gneol CLI](https://gneol.ai) to be installed and on your `PATH`. The SDK writes the compiled `.gneol` file to disk and runs `gneol deploy -f <file>`.

```typescript
await program.deploy();
// Writes ./support-triage.gneol and runs:
//   gneol deploy -f ./support-triage.gneol
```

The Gneol runtime (separate from this SDK) handles execution, monitoring, debugging, and rollback — see its documentation for details. For versioning, keep your SDK source files and compiled `.gneol` output under version control (e.g., git). To roll back to a previous deployment, check out the desired version and re-run `program.deploy()`.

### Generated Output

The compiled `.gneol` script looks like this:

```gneol
program("Support Triage")
  .model("billing-model")
model("billing-model")
  .provider("openrouter")
  .modelId("openai/gpt-4o-mini")
  .apiKey("OPENROUTER_API_KEY")
  .temperature(0.1)
  .maxTokens(1024)
model("tech-model")
  .provider("openrouter")
  .modelId("openai/gpt-4o")
  .apiKey("OPENROUTER_API_KEY")
  .temperature(0.3)
  .maxTokens(4096)
model("summary-model")
  .provider("openrouter")
  .modelId("anthropic/claude-3-haiku")
  .apiKey("ANTHROPIC_API_KEY")
  .temperature(0.0)
  .maxTokens(2048)
mcp("account-db")
  .config('{"type":"http","url":"https://internal-api.example.com/mcp"}')
tool("ticket-lookup")
  .script("./tools/ticket-lookup.js")
  .description("Search and retrieve customer support tickets by ID or email.")
subagent("BillingBot")
  .model("billing-model")
  .description("Handles payment, refund, and invoice inquiries.")
subagent("TechBot")
  .model("tech-model")
  .description("Diagnoses technical issues and escalates to senior engineers.")
subagent("EscalationManager")
  .model("tech-model")
  .description("Monitors open tickets and escalates stalled ones.")
summarization()
  .model("summary-model")
  .prompt("Summarize all resolved tickets in the last 24 hours.")
at("every:30min")
  .do("Run escalation check for tickets older than 4 hours.")
  .subagent("EscalationManager")
  .max(48)
on("new-ticket")
  .do("Classify ticket by category.")
  .do("Route to appropriate subagent.")
  .maxSize(10)
  .delay(5)
at("9am")
  .do("Generate daily support summary.")
import('shared/escalation-policies.gneol')
import('shared/notification-templates.gneol')
```

---

## Quick Reference

| Directive | SDK Accessor | Key Methods |
|-----------|--------------|-------------|
| **Header** | `program.header` | `.set()`, `.get()`, `.clear()` |
| **Model** | `program.models` | `.create()`, `.list()`, `.update()`, `.delete()` |
| **Subagent** | `program.subagents` | `.create()`, `.list()`, `.update()`, `.delete()` |
| **Summarization** | `program.summarizations` | `.create()`, `.list()`, `.update()`, `.delete()` |
| **Tool** | `program.tools` | `.create()`, `.list()`, `.update()`, `.delete()` |
| **MCP** | `program.mcp` | `.create()`, `.list()`, `.update()`, `.delete()` |
| **Trigger** (at / on) | `program.triggers` | `.create()`, `.list()`, `.update()`, `.delete()` |
| **Import** | `program.imports` | `.add()`, `.list()`, `.remove()` |

Once you’ve composed your program, call:
- `program.compile()` → get the `.gneol` source.
- `program.save()` → persist to the store.
- `program.deploy()` → write to disk and invoke `gneol deploy -f`.

## Debugging

Before deploying, inspect the generated script by calling `program.compile()` and logging the output — this is the best way to catch issues early. For runtime debugging (execution logs, agent traces, trigger history), refer to the [Gneol runtime documentation](https://gneol.ai/docs) — the SDK compiles and deploys but does not manage runtime diagnostics.

## Storage

Programs are persisted as JSON files (`<id>.json`) in the configured directory. The directory is auto‑created on initialization.

To use a custom backend (Redis, SQLite, Postgres, etc.), implement the `Database` interface:

```typescript
interface Database {
  get(key: string): Promise<any>;
  set(key: string, value: any): Promise<void>;
  delete(key: string): Promise<void>;
  list(): Promise<string[]>;
}
```

Pass your implementation directly:

```typescript
const sdk = new Gneol({ store: myDatabase });
```

To test SDK logic without persistence, create a mock `Database`. The interface uses `any` for flexibility — you can type it strictly in your implementation.

## Run the Example

```bash
npx tsx examples/basic-usage.ts
```

---

## Custom Tools

A **custom tool** is a worker script that exposes functions to your agents. Rather than reasoning abstractly, agents get real, typed capabilities: read a database, call an internal API, hit a file, query Stripe — anything you can write in JavaScript. Tools run in an isolated worker thread and are invoked by name.

Two flavors exist:

| Flavor | Class | Runs in | Use for |
|--------|-------|---------|---------|
| **Worker tool** | `Module` | Node worker thread | Backend work — DB, files, HTTP, secrets |
| **Client tool** | `ClientModule` | Browser / frontend | UI work — DOM, forms, client-side state |

---

### 1. Writing a Worker Tool

A worker tool is a `.js` (or `.ts`) file that imports `Module` from `gneol-sdk`, registers functions, and calls `parse()` to start listening.

```js
import { Module } from 'gneol-sdk';
import { z } from 'zod';

const mod = new Module('TicketTool');

mod.tool({
  name: 'lookup',
  description: 'Search and retrieve customer support tickets by ID or email.',
  parameters: z.object({
    query: z.string().describe('Ticket ID or customer email'),
    limit: z.number().optional().describe('Max results (default 10)'),
  }),
  output: z.object({
    tickets: z.array(z.object({
      id: z.string(),
      subject: z.string(),
      status: z.string(),
    })),
  }),
  action: async (args) => `Searching tickets for "${args.query}"`,
  func: async (args, id, apiKeys) => {
    const res = await fetch(`https://api.example.com/tickets?q=${encodeURIComponent(args.query)}`);
    const data = await res.json();
    return { tickets: data.slice(0, args.limit ?? 10) };
  },
});

mod.parse();
```

Once deployed, the function is callable by agents as:

```
tool.TicketTool.lookup({ query: 'customer@example.com' })
```

---

### 2. The `tool()` Definition

Every `mod.tool({...})` call accepts a definition object with the following fields:

| Field | Type | Required | Purpose |
|-------|------|----------|---------|
| `name` | `string` | ✅ | The function name as agents see it. |
| `func` | `(args, id?, apiKeys?) => Promise<any>` | ✅ | The implementation. Its return value is sent back to the agent. |
| `description` | `string` | — | Tells the agent *when* to use this tool. Be specific — this is what the LLM reads. |
| `parameters` | `z.ZodTypeAny` | — | **Zod schema** (not a string) for the input. Converted to a TypeScript type string for the agent. |
| `output` | `z.ZodTypeAny` | — | **Zod schema** for the return value. Converted to a TypeScript type string. |
| `action` | `(args, id?) => Promise<string>` | — | Human-readable log line streamed to the session *before* `func` runs. |
| `auth` | `(args, id?) => Promise<boolean \| string>` | — | Permission gate. See [Permissions](#4-permissions-with-auth). |
| `hide` | `boolean` | — | Hide the function from the agent's tool list (`methodDoc()` filters it out). Useful for internal helpers. |

---

### 3. Schemas: Zod In, TypeScript Out

`parameters` and `output` **must be Zod schemas** — not JSON schema strings, not plain objects. The SDK converts them to TypeScript type strings via `zodToTs()` before handing them to the model.

```js
import { z } from 'zod';

parameters: z.object({
  email: z.string(),                 // email: string;
  limit: z.number().optional(),      // limit?: number;
  status: z.enum(['open', 'closed']), // status: 'open' | 'closed';
  tags: z.array(z.string()),         // tags: string[];
})
```

Optional fields become `?` in the generated type. The agent sees the TypeScript signature and infers how to call you.

---

### 4. Permissions with `auth`

`auth` runs before `func` and lets you gate expensive or destructive actions behind human (or agent) approval. It returns one of three shapes:

```js
mod.tool({
  name: 'deleteUser',
  description: 'Permanently deletes a user account.',
  parameters: z.object({ userId: z.string() }),
  auth: async (args, id) => {
    // (a) true  → proceed immediately, no prompt
    // (b) false → deny; func never runs, agent gets 'Permission denied'
    // (c) string → pause and ask; the string is the question shown to the user
    return `Delete user ${args.userId}? This cannot be undone.`;
  },
  func: async (args) => { /* ... */ },
});
```

| Return | Behavior |
|--------|----------|
| `true` | Run `func` immediately. |
| `false` | Deny the call. The agent receives the string `'Permission denied'`. |
| `string` | Emit an `auth` permission request whose `question` is that string. The call resumes only after explicit approval. |

---

### 5. Return Values and Errors

`func` returns a value that is posted back to the agent as the invocation result. **Errors are caught and returned as a string** rather than thrown — a rejected `func` comes back to the agent as the `error.message` string, which the model can read and retry around.

```js
func: async (args) => {
  if (!args.query) throw new Error('query is required');
  return { tickets: [] };
}
// On failure, the agent receives: "query is required"
```

> ⚠️ Because a thrown error and a legitimate string return are indistinguishable to the caller, prefer returning structured objects (e.g. `{ ok: false, error: '...' }`) for failures you expect the agent to branch on.

---

### 6. Registering the Tool in a Program

Declare the tool in your `.gneol` program with `tool()`:

```gneol
tool("TicketTool")
  .script("./tools/ticket-lookup.js")
  .description("Search and retrieve customer support tickets by ID or email.")
```

Or via the SDK:

```typescript
await program.tools.create({
  name: 'ticket-lookup',
  script: './tools/ticket-lookup.js',
  description: 'Search and retrieve customer support tickets by ID or email.',
});
```

| Function | Purpose |
|----------|---------|
| `.script("path")` | Path to the worker script. Relative paths resolve **relative to the `.gneol` file**, not the process CWD. |
| `.description("text")` | Human-readable description of the module. |

After `gneol-cli deploy -f your.gneol`, the agent's function list is rebuilt and `tool.<ModuleName>.<toolName>()` becomes callable. Reload the server if tools don't appear immediately.

---

### 7. Action Logs

The optional `action` hook streams a readable line to the session before `func` runs — useful for surfacing *what the agent is about to do* to a UI:

```js
action: async (args) => `Fetching invoices for ${args.customerId}`,
```

If `action` throws, the SDK falls back to a default log of `${method} (${JSON.stringify(args)})`. If you omit `action` entirely, that same default is used.

---

### 8. Prefixing and Naming

`Module` accepts an optional second argument — a prefix — which namespaces all of its functions:

```js
const mod = new Module('Tool', 'internal');
// → tool.internal.Tool.lookup()
```

Without a prefix, the name is `tool.<ModuleName>.<toolName>()`. Choose a name that won't collide with built-in platform tools.

---

### 9. Client Tools (Browser Side)

`ClientModule` mirrors `Module` but runs in the browser, so a frontend can expose its own functions to the agent — open a modal, fill a form, read client-side state.

```typescript
import { ClientModule } from 'gneol-sdk';
import { z } from 'zod';

const mod = new ClientModule('UI', 'https://localhost:3999');

mod.tool({
  name: 'openPanel',
  description: 'Opens a side panel showing the given section.',
  parameters: z.object({ section: z.string() }),
  func: async (args) => {
    document.querySelector(`#${args.section}`)?.classList.add('open');
    return { opened: args.section };
  },
});

// Pass this agent's id to bind the bridge
mod.parse('gneol_soul_<your-agent-id>');
```

The differences from `Module`:

- The bridge is **SSE** (`GneolEventEmitter` on a `client` event) rather than a worker thread.
- `parse(agentId)` takes an **agent id** and immediately calls `sync()` to register the tool definitions with the server.
- `methodDoc()` returns a plain array of definitions (the worker `Module` returns `{ definitions, name }`).
- An invocation is another **bridged** invocation: the server's `info` / `invoke` events are handled, and the result is posted back tagged with the original `requestId`.

---

### 10. Troubleshooting

| Symptom | Cause / Fix |
|---------|-------------|
| Tool not in the agent's list | Server not reloaded after deploy — restart it. |
| `function does not exist` | Script-name mismatch: the registered name is `module.toolName`, not the file name. |
| `eventsource` import error | Node runtime: `npm install eventsource` (it is a runtime dependency of the SDK). |
| Permission prompt never resolves | `auth` returned a string and approval wasn't granted — the call is paused until the user answers. |
| Agent never calls your tool | `description` too vague, or `parameters` schema absent. LLMs pick tools by their descriptions. |

---

## License

MIT © Gneol AI Platform
