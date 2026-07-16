# SDK Refactor Implementation Plan

## Core Concept

The `.gneol` script **is the final data** — it's what gets installed via `Program.installProgram()`. The resource classes are **fluent script mutators** — they build up `state.resourceIds[]` (ordered list of directive IDs) and `state.resources{}` (key-value record of directive data). When `compile()` is called, the Program iterates `resourceIds` in insertion order and emits the `.gneol` script string.

This is a direct replacement of the existing `gneolBuilder()` fluent API, but with `IResource<T>` interface so every directive type follows the same CRUD-shaped contract: `create`, `list`, `delete`, `update` all operate on **the script state**, not a database.

---

## 1. Full Canonical List of Directives (from `src/index.ts`)

| # | Directive     | Sub-functions                                                                 | Notes                          |
|---|---------------|-------------------------------------------------------------------------------|--------------------------------|
| 1 | **program**   | name, traits, backstory, id, model, env, context(label).text()/resource()     | Singular header (one per .gneol)|
| 2 | **model**     | provider, modelId, apiKey, temperature, maxTokens, rateLimit                  | Multiple allowed               |
| 3 | **sentinel**  | model, id, description                                                        | Multiple allowed               |
| 4 | **summarization** | model, prompt                                                             | One per program                |
| 5 | **mcp**       | config                                                                       | MCP config mapping             |
| 6 | **tool**      | script, description                                                           | Custom tool worker             |
| 7 | **at**        | do, if, ifExec, resource, max, maxSize, delay, sentinel, modify              | Time-based triggers            |
| 8 | **on**        | do, if, resource, maxSize, delay, max, sentinel, modify                      | Event-based triggers           |
| 9 | **import**    | (no sub-functions — just path)                                                | Compile-time include           |
| 10 | *context/env* not a directive | (sub-functions of program)                                     |                             |

## 1. Directory Structure

```
src/
  sdk.ts                    # Gneol main class — owns db + top-level ProgramManager
  types/
    index.ts                # IResource<T>, IState, IDirective, Database, ConnConfig
  database/
    index.ts                # Barrel re-export
    FileStore.ts            # File-based persistence for Program state (read/write .gneol)
  resources/
    ProgramManager.ts       # implements IResource<Program> — loads/saves Program entities
    Programs/
      Program.ts            # Entity: owns state + all sub-resource instances + compile()
      Models.ts             # implements IResource<IModelDirective>
      Sentinels.ts          # implements IResource<ISentinelDirective>
      Summarizations.ts     # implements IResource<ISummarizationDirective>
      Tools.ts              # implements IResource<IToolDirective>
      Mcp.ts                # implements IResource<IMcpDirective>
      Triggers.ts           # implements IResource<IAtDirective | IOnDirective>
      Imports.ts            # simple add/remove for import lines
  index.ts                  # Barrel: re-exports Gneol, Module, Program
```

## 2. Existing Classes & New Files

| Class/Interface      | Current File | New File                          | Notes                                              |
|----------------------|--------------|-----------------------------------|----------------------------------------------------|
| gneolBuilder()      | src/index.ts | REPLACED by Program fluent API    | The builder logic moves into Program + sub-resources|
| IResource<T>        | (new)        | src/types/index.ts                | CRUD on **script directives** not DB records       |
| IState              | (new)        | src/types/index.ts                | `resourceIds: string[]` (ordered) + `resources: Record<string, IDirective>` |
| IDirective          | (new)        | src/types/index.ts                | `{ type: string; id: string; data: any }`          |
| Database            | (new)        | src/types/index.ts                | Persistence for Program state (save/load .gneol)   |
| ConnConfig          | (new)        | src/types/index.ts                | store type + path                                  |
| Gneol               | (new)        | src/sdk.ts                        | Entry point — `new Gneol({ store: 'file', path })` |
| ProgramManager      | (new)        | src/resources/ProgramManager.ts   | Implements IResource<Program> — creates/loads/saves programs |
| Program             | (new)        | src/resources/Programs/Program.ts | Entity: state + compile() → .gneol string          |
| Models              | (new)        | src/resources/Programs/Models.ts  | Mutates state with model directives                |
| Sentinels           | (new)        | src/resources/Programs/Sentinels.ts | Mutates state with sentinel directives           |
| Summarizations      | (new)        | src/resources/Programs/Summarizations.ts | Mutates state with summarization directives |
| Tools               | (new)        | src/resources/Programs/Tools.ts   | Mutates state with tool directives                 |
| Mcp                 | (new)        | src/resources/Programs/Mcp.ts     | Mutates state with mcp directives                  |
| Triggers            | (new)        | src/resources/Programs/Triggers.ts | Mutates state with at()/on() directives           |
| Imports             | (new)        | src/resources/Programs/Imports.ts | Simple add/remove for import lines                 |
| Module (toolEngine) | toolEngine.ts| src/toolEngine.ts                 | Keep as-is                                         |

## 3. How the State Object Works

Every Program has a `state: IState`:

```typescript
interface IState {
  resourceIds: string[]       // ordered list — determines .gneol line order
  resources: Record<string, IDirective>  // id → directive data
}

interface IDirective {
  type: string    // 'program', 'model', 'sentinel', 'summarization', 'mcp', 'tool', 'at', 'on', 'import'
  data: any       // the directive's payload (name, provider, modelId, etc.)
}
```

When `program.models.create({ name: 'gpt4', provider: 'openai', ... })` is called:
1. An ID is generated from the name or provided explicitly
2. The directive data is stored in `state.resources[id]` with its type
3. The id is pushed to `state.resourceIds[]` — maintaining insertion order
4. `.list()` returns all model directives from `state`
5. `.delete(id)` removes from both `resourceIds` and `resources`
6. `.update(id, payload)` replaces the directive data in-place

When `program.compile()` is called:
1. Iterate `state.resourceIds` in order
2. For each id, lookup `state.resources[id]`
3. Format the directive + its sub-properties as `.gneol` text
4. Return the complete script string

This is **exactly** what `gneolBuilder()` does with `parts[]` + `pending` — but now structured as typed resource objects with CRUD methods instead of chained function calls.

## 4. File Breakdown

### src/types/index.ts
```typescript
export interface IDirective {
  type: string
  data: Record<string, any>
}

export interface IState {
  resourceIds: string[]
  resources: Record<string, IDirective>
}

// IResource operates on script state, not a database
export interface IResource<T> {
  create: (payload: T) => string          // returns the generated id
  list: () => T[]
  delete: (id: string) => void
  update: (id: string, payload: Partial<T>) => void
}

export interface Database {
  get: (key: string) => Promise<any>
  set: (key: string, value: any) => Promise<any>
  delete: (key: string) => Promise<any>
  list: () => Promise<string[]>
}

export type ConnConfig = {
  store: 'file' | 'redis' | 'sqlite'
  path: string
}

// Directive payload types (all sub-functions from src/index.ts)
export interface IProgramDirective {
  name: string
  traits?: string
  backstory?: string
  id?: string
  model?: string
  env?: string
  contexts?: { label: string; text?: string; resource?: string }[]
}

export interface IModelDirective {
  name: string
  provider?: string
  modelId?: string
  apiKey?: string
  temperature?: number
  maxTokens?: number
  rateLimit?: number
}

export interface ISentinelDirective {
  name?: string
  model?: string
  id?: string
  description?: string
}

export interface ISummarizationDirective {
  model?: string
  prompt?: string
}

export interface IMcpDirective {
  config: string
}

export interface IToolDirective {
  name: string
  script?: string
  description?: string
}

export interface IAtDirective {
  timeExpr: string
  do?: string[]
  if?: string
  ifExec?: string
  resource?: string
  max?: number
  maxSize?: number
  delay?: number
  sentinel?: string
  modify?: boolean
}

export interface IOnDirective {
  eventName: string
  do?: string[]
  if?: string
  resource?: string
  maxSize?: number
  delay?: number
  max?: number
  sentinel?: string
  modify?: boolean
}

export interface IImportDirective {
  path: string
}
```

### src/database/FileStore.ts
```typescript
import { Database, ConnConfig } from '../types'
import { readFile, writeFile, unlink, readdir } from 'fs/promises'
import { join } from 'path'

export class FileStore implements Database {
  private basePath: string

  constructor(config: ConnConfig) {
    this.basePath = config.path
  }

  async get(key: string): Promise<any> {
    const data = await readFile(join(this.basePath, key), 'utf-8')
    return JSON.parse(data)
  }
  async set(key: string, value: any): Promise<any> {
    await writeFile(join(this.basePath, key), JSON.stringify(value, null, 2))
  }
  async delete(key: string): Promise<any> {
    await unlink(join(this.basePath, key))
  }
  async list(): Promise<string[]> {
    return (await readdir(this.basePath)).filter(f => f.endsWith('.json'))
  }
}
```

### src/sdk.ts
```typescript
import { Database, ConnConfig } from './types'
import { FileStore } from './database/FileStore'
import { ProgramManager } from './resources/ProgramManager'

export class Gneol {
  config: ConnConfig
  db!: Database
  program: ProgramManager

  constructor(config: ConnConfig) {
    this.config = config
    this.db = this.createDatabase()
    this.program = new ProgramManager(this)
  }

  createDatabase(): Database {
    switch (this.config.store) {
      case 'file': return new FileStore(this.config)
      case 'redis': throw new Error('Not implemented')
      case 'sqlite': throw new Error('Not implemented')
    }
  }
}
```

### src/resources/ProgramManager.ts
```typescript
import { IResource } from '../types'
import { Gneol } from '../sdk'
import { Program } from './Programs/Program'

// ProgramManager persists/loads Program entities via Database
export class ProgramManager implements IResource<{ id: string; name: string }> {
  _sdk: Gneol

  constructor(sdk: Gneol) {
    this._sdk = sdk
  }

  create = async (payload: { id: string; name: string }): Promise<string> => {
    const program = new Program(payload.id, this._sdk.db)
    await this._sdk.db.set(payload.id, program.state)
    return payload.id
  }

  fetch = async (id: string): Promise<Program> => {
    const state = await this._sdk.db.get(id)
    return new Program(id, this._sdk.db, state)
  }

  list = async (): Promise<string[]> => {
    return this._sdk.db.list()
  }

  delete = async (id: string): Promise<void> => {
    await this._sdk.db.delete(id)
  }

  update = async (payload: { id: string; name: string }): Promise<void> => {
    // Program mutations happen through sub-resources — ProgramManager update just renames
  }
}
```

### src/resources/Programs/Program.ts
```typescript
import { Database, IState, IDirective } from '../../types'
import { Models } from './Models'
import { Sentinels } from './Sentinels'
import { Summarizations } from './Summarizations'
import { Tools } from './Tools'
import { Mcp } from './Mcp'
import { Triggers } from './Triggers'
import { Imports } from './Imports'

export class Program {
  id: string
  db: Database
  state: IState
  
  // Sub-resource instances — each mutates this.state
  program: ProgramHeader        // singular, not CRUD
  models: Models
  sentinels: Sentinels
  summarizations: Summarizations
  tools: Tools
  mcp: Mcp
  triggers: Triggers
  imports: Imports

  constructor(id: string, db: Database, existingState?: IState) {
    this.id = id
    this.db = db
    this.state = existingState || { resourceIds: [], resources: {} }
    
    this.program = new ProgramHeader(this.state)
    this.models = new Models(this.state)
    this.sentinels = new Sentinels(this.state)
    this.summarizations = new Summarizations(this.state)
    this.tools = new Tools(this.state)
    this.mcp = new Mcp(this.state)
    this.triggers = new Triggers(this.state)
    this.imports = new Imports(this.state)
  }

  async save(): Promise<void> {
    await this.db.set(this.id, this.state)
  }

  compile(): string {
    const lines: string[] = []
    for (const id of this.state.resourceIds) {
      const dir = this.state.resources[id]
      lines.push(this.formatDirective(dir))
    }
    return lines.join('\n') + '\n'
  }

  private formatDirective(dir: IDirective): string {
    switch (dir.type) {
      case 'model': return this.formatModel(dir.data)
      case 'sentinel': return this.formatSentinel(dir.data)
      case 'summarization': return this.formatSummarization(dir.data)
      case 'tool': return this.formatTool(dir.data)
      case 'mcp': return this.formatMcp(dir.data)
      case 'at': return this.formatAt(dir.data)
      case 'on': return this.formatOn(dir.data)
      case 'import': return `import('${dir.data.path}')`
      default: return ''
    }
  }

  private formatModel(d: any): string {
    let out = `model("${d.name}")`
    if (d.provider) out += `\n  .provider("${d.provider}")`
    if (d.modelId) out += `\n  .modelId("${d.modelId}")`
    if (d.apiKey) out += `\n  .apiKey("${d.apiKey}")`
    if (d.temperature) out += `\n  .temperature(${d.temperature})`
    if (d.maxTokens) out += `\n  .maxTokens(${d.maxTokens})`
    if (d.rateLimit) out += `\n  .rateLimit(${d.rateLimit})`
    return out
  }

  private formatSentinel(d: any): string {
    let out = d.name ? `sentinel("${d.name}")` : 'sentinel()'
    if (d.model) out += `\n  .model("${d.model}")`
    if (d.id) out += `\n  .id("${d.id}")`
    if (d.description) out += `\n  .description("${d.description}")`
    return out
  }

  private formatSummarization(d: any): string {
    let out = 'summarization()'
    if (d.model) out += `\n  .model("${d.model}")`
    if (d.prompt) out += `\n  .prompt("${d.prompt}")`
    return out
  }

  private formatTool(d: any): string {
    let out = `tool("${d.name}")`
    if (d.script) out += `\n  .script("${d.script}")`
    if (d.description) out += `\n  .description("${d.description}")`
    return out
  }

  private formatMcp(d: any): string {
    let out = `mcp("${d.name}")`
    if (d.config) out += `\n  .config("${d.config}")`
    return out
  }

  private formatAt(d: any): string {
    let out = `at("${d.timeExpr}")`
    if (d.do) d.do.forEach((a: string) => out += `\n  .do("${a}")`)
    if (d.if) out += `\n  .if("${d.if}")`
    if (d.ifExec) out += `\n  .ifExec("${d.ifExec}")`
    if (d.resource) out += `\n  .resource("${d.resource}")`
    if (d.max !== undefined) out += `\n  .max(${d.max})`
    if (d.maxSize !== undefined) out += `\n  .maxSize(${d.maxSize})`
    if (d.delay !== undefined) out += `\n  .delay(${d.delay})`
    if (d.sentinel) out += `\n  .sentinel("${d.sentinel}")`
    if (d.modify) out += '\n  .modify()'
    return out
  }

  private formatOn(d: any): string {
    let out = `on("${d.eventName}")`
    if (d.do) d.do.forEach((a: string) => out += `\n  .do("${a}")`)
    if (d.if) out += `\n  .if("${d.if}")`
    if (d.resource) out += `\n  .resource("${d.resource}")`
    if (d.maxSize !== undefined) out += `\n  .maxSize(${d.maxSize})`
    if (d.delay !== undefined) out += `\n  .delay(${d.delay})`
    if (d.max !== undefined) out += `\n  .max(${d.max})`
    if (d.sentinel) out += `\n  .sentinel("${d.sentinel}")`
    if (d.modify) out += '\n  .modify()'
    return out
  }
}

// ProgramHeader is singular — set() once, get()
export class ProgramHeader {
  private state: IState

  constructor(state: IState) {
    this.state = state
  }

  set(payload: any): void {
    this.state.resources['__program__'] = { type: 'program', data: payload }
    if (!this.state.resourceIds.includes('__program__')) {
      this.state.resourceIds.unshift('__program__')  // always first
    }
  }

  get(): any {
    return this.state.resources['__program__']?.data
  }

  clear(): void {
    delete this.state.resources['__program__']
    this.state.resourceIds = this.state.resourceIds.filter(id => id !== '__program__')
  }
}
```

### src/resources/Programs/Models.ts
*(Same pattern — only changes are directive type and payload interface)*
```typescript
import { IResource, IState, IModelDirective } from '../../types'

export class Models implements IResource<IModelDirective> {
  private state: IState

  constructor(state: IState) {
    this.state = state
  }

  create(payload: IModelDirective): string {
    const id = payload.name || `model_${Date.now()}`
    this.state.resources[id] = { type: 'model', data: payload }
    if (!this.state.resourceIds.includes(id)) {
      this.state.resourceIds.push(id)
    }
    return id
  }

  list(): IModelDirective[] {
    return this.state.resourceIds
      .filter(id => this.state.resources[id]?.type === 'model')
      .map(id => this.state.resources[id].data as IModelDirective)
  }

  delete(id: string): void {
    this.state.resourceIds = this.state.resourceIds.filter(rid => rid !== id)
    delete this.state.resources[id]
  }

  update(id: string, payload: Partial<IModelDirective>): void {
    const existing = this.state.resources[id]
    if (existing) existing.data = { ...existing.data, ...payload }
  }
}
```
*(Same structure for Sentinels.ts, Summarizations.ts, Tools.ts, Mcp.ts)*

### src/resources/Programs/Triggers.ts
Handles both `at` and `on` directives, but they share the same IResource interface with union payload type.
```typescript
import { IResource, IState, IAtDirective, IOnDirective } from '../../types'

export class Triggers implements IResource<IAtDirective | IOnDirective> {
  private state: IState

  constructor(state: IState) { this.state = state }

  create(payload: IAtDirective | IOnDirective): string {
    const isAt = 'timeExpr' in payload
    const id = `trigger_${Date.now()}`
    const type = isAt ? 'at' : 'on'
    this.state.resources[id] = { type, data: payload }
    this.state.resourceIds.push(id)
    return id
  }

  list(): (IAtDirective | IOnDirective)[] {
    return this.state.resourceIds
      .filter(id => this.state.resources[id]?.type === 'at' || this.state.resources[id]?.type === 'on')
      .map(id => this.state.resources[id].data as IAtDirective | IOnDirective)
  }

  delete(id: string): void {
    this.state.resourceIds = this.state.resourceIds.filter(rid => rid !== id)
    delete this.state.resources[id]
  }

  update(id: string, payload: Partial<IAtDirective | IOnDirective>): void {
    const existing = this.state.resources[id]
    if (existing) existing.data = { ...existing.data, ...payload }
  }
}
```

### src/resources/Programs/Imports.ts
Import is simpler — just add/remove a path.
```typescript
export class Imports {
  private state: IState
  constructor(state: IState) { this.state = state }

  add(path: string): string {
    const id = `import_${Date.now()}`
    this.state.resources[id] = { type: 'import', data: { path } }
    this.state.resourceIds.push(id)
    return id
  }

  list(): string[] {
    return this.state.resourceIds
      .filter(id => this.state.resources[id]?.type === 'import')
      .map(id => this.state.resources[id].data.path)
  }

  remove(id: string): void {
    this.state.resourceIds = this.state.resourceIds.filter(rid => rid !== id)
    delete this.state.resources[id]
  }
}
```

## 5. Key Design Decisions

1. **IState is the source of truth** — `resourceIds` preserves insertion order; `resources` stores the data. Sub-resources mutate this shared state object.

2. **IResource<T> is NOT database CRUD** — it's a **script directive CRUD** interface. `create()` appends a new directive to the script; `list()` returns directives; `delete()` removes one; `update()` modifies in place.

3. **Program.compile() replaces gneolBuilder().compile()** — same output format, same directives, but driven by structured state rather than string concatenation.

4. **ProgramHeader is singular** — `program.header.set({...})` sets the program header directive (always first in resourceIds). Not CRUD — just `set/get/clear`.

5. **Triggers handles both at and on** — determined by presence of `timeExpr` vs `eventName`.

6. **Imports is simple** — just add/remove path strings; no CRUD interface needed.

7. **Database is only for persistence of Program state** — save/load the `IState` object so programs survive restarts.

8. **SDK usage pattern**:
   ```typescript
   const sdk = new Gneol({ store: 'file', path: '/data/programs' })

   // Create a new program
   await sdk.program.create({ id: 'my-app', name: 'My App' })
   const program = await sdk.program.fetch('my-app')

   // Set program header
   program.header.set({
     name: 'My App',
     model: 'deepseek-v4-flash',
     env: '.env',
     contexts: [{ label: 'Policy', text: 'Never share keys' }]
   })

   // Add directives via fluent sub-resources
   program.models.create({ name: 'gpt4', provider: 'openai', modelId: 'gpt-4o' })
   program.sentinels.create({ name: 'Marcus', model: 'gpt4' })
   program.summarizations.create({ model: 'deepseek-v4-flash', prompt: 'tl;dr' })
   program.tools.create({ name: 'myTool', script: './my-tool.ts', description: '...' })
   program.mcp.create({ name: 'blender', config: './blender-config.json' })
   program.triggers.create({ timeExpr: 'every:10min', do: ['Check health'], max: 3 })
   program.imports.add('./reusable_tasks.gneol')

   // Compile to .gneol script string
   const script = program.compile()

   // Save state to disk
   await program.save()
   ```

## 6. Migration Steps

1. Create `src/types/index.ts` — IResource, IState, IDirective, Database, ConnConfig, all payload interfaces
2. Create `src/database/FileStore.ts` — implements Database
3. Create `src/resources/Programs/Program.ts` — entity with state + compile() + all sub-resources
4. Create `src/resources/Programs/Models.ts` — IResource<IModelDirective>
5. Create `src/resources/Programs/Sentinels.ts` — IResource<ISentinelDirective>
6. Create `src/resources/Programs/Summarizations.ts` — IResource<ISummarizationDirective>
7. Create `src/resources/Programs/Tools.ts` — IResource<IToolDirective>
8. Create `src/resources/Programs/Mcp.ts` — IResource<IMcpDirective>
9. Create `src/resources/Programs/Triggers.ts` — IResource<IAtDirective | IOnDirective>
10. Create `src/resources/Programs/Imports.ts` — simple add/remove
11. Create `src/resources/ProgramManager.ts` — loads/saves Program entities
12. Create `src/sdk.ts` — Gneol class
13. Update `src/index.ts` — re-export Gneol, keep Module export, remove gneolBuilder
14. Update tests — replace gneolBuilder tests with Program fluent API tests
15. Keep `src/toolEngine.ts` unchanged

## 7. Testing

- **Program.compile()** — add all directive types; compile; assert correct .gneol format with sub-functions
- **IState mutation** — create/list/delete/update models, sentinels, summarizations, tools, mcp, triggers; verify state.resourceIds and state.resources
- **Imports** — add/remove/list import paths
- **ProgramHeader** — set/get/clear program header; verify it's always first
- **FileStore** — get/set/delete/list operations on filesystem
- **ProgramManager** — create → fetch → compile roundtrip
- **Module + toolEngine** — existing tests unchanged
