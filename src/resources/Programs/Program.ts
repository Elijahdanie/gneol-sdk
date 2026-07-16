import { writeFile } from 'fs/promises';
import { Database, IState, IDirective } from "../../types/index.js";
import { Models } from './Models.js';
import { Sentinels } from './Sentinels.js';
import { Summarizations } from './Summarizations.js';
import { Tools } from './Tools.js';
import { Mcp } from './Mcp.js';
import { Triggers } from './Triggers.js';
import { Imports } from './Imports.js';
import { execAsync } from '../../utils/exec.js';

export class ProgramHeader {
  private state: IState;

  constructor(state: IState) {
    this.state = state;
  }

  set(payload: any): void {
    this.state.resources['__program__'] = { type: 'program', data: payload };
    if (!this.state.resourceIds.includes('__program__')) {
      this.state.resourceIds.unshift('__program__');
    }
  }

  get(): any {
    return this.state.resources['__program__']?.data;
  }

  clear(): void {
    delete this.state.resources['__program__'];
    this.state.resourceIds = this.state.resourceIds.filter(id => id !== '__program__');
  }
}

export class Program {
  id: string;
  db: Database;
  state: IState;
  header: ProgramHeader;
  models: Models;
  sentinels: Sentinels;
  summarizations: Summarizations;
  tools: Tools;
  mcp: Mcp;
  triggers: Triggers;
  imports: Imports;

  constructor(id: string, db: Database, existingState?: IState) {
    this.id = id;
    this.db = db;
    this.state = existingState || { resourceIds: [], resources: {} };
    this.header = new ProgramHeader(this.state);
    this.models = new Models(this.state);
    this.sentinels = new Sentinels(this.state);
    this.summarizations = new Summarizations(this.state);
    this.tools = new Tools(this.state);
    this.mcp = new Mcp(this.state);
    this.triggers = new Triggers(this.state);
    this.imports = new Imports(this.state);
  }

  async save(): Promise<void> {
    await this.db.set(this.id, this.state);
  }

  async deploy(): Promise<void> {
    const compiled = this.compile();
    const filePath = `./${this.id}.gneol`;
    await writeFile(filePath, compiled, 'utf-8');
    await execAsync(`gneol deploy -f "${filePath}"`);
  }

  compile(): string {
    const lines: string[] = [];
    for (const id of this.state.resourceIds) {
      const dir = this.state.resources[id];
      if (dir) {
        const formatted = this.formatDirective(dir);
        if (formatted) lines.push(formatted);
      }
    }
    return lines.join('\n') + '\n';
  }

  private formatDirective(dir: IDirective): string {
    switch (dir.type) {
      case 'model':          return this.formatModel(dir.data);
      case 'sentinel':       return this.formatSentinel(dir.data);
      case 'summarization':  return this.formatSummarization(dir.data);
      case 'tool':           return this.formatTool(dir.data);
      case 'mcp':            return this.formatMcp(dir.data);
      case 'at':             return this.formatAt(dir.data);
      case 'on':             return this.formatOn(dir.data);
      case 'import':         return `import('${dir.data.path}')`;
      case 'program':        return this.formatProgram(dir.data);
      default:               return '';
    }
  }

  private formatProgram(d: any): string {
    let out = `program("${d.name}")`;
    if (d.traits) out += `\n  .traits("${d.traits}")`;
    if (d.backstory) out += `\n  .backstory("${d.backstory}")`;
    if (d.id) out += `\n  .id("${d.id}")`;
    if (d.model) out += `\n  .model("${d.model}")`;
    if (d.env) out += `\n  .env("${d.env}")`;
    if (d.contexts) {
      for (const ctx of d.contexts) {
        out += `\n  .context("${ctx.label}")`;
        if (ctx.text) out += `.text("${ctx.text}")`;
        if (ctx.resource) out += `.resource("${ctx.resource}")`;
      }
    }
    return out;
  }

  private formatModel(d: any): string {
    let out = `model("${d.name}")`;
    if (d.provider) out += `\n  .provider("${d.provider}")`;
    if (d.modelId) out += `\n  .modelId("${d.modelId}")`;
    if (d.apiKey) out += `\n  .apiKey("${d.apiKey}")`;
    if (d.temperature !== undefined) out += `\n  .temperature(${d.temperature})`;
    if (d.maxTokens !== undefined) out += `\n  .maxTokens(${d.maxTokens})`;
    if (d.rateLimit !== undefined) out += `\n  .rateLimit(${d.rateLimit})`;
    return out;
  }

  private formatSentinel(d: any): string {
    let out = d.name ? `sentinel("${d.name}")` : 'sentinel()';
    if (d.model) out += `\n  .model("${d.model}")`;
    if (d.id) out += `\n  .id("${d.id}")`;
    if (d.description) out += `\n  .description("${d.description}")`;
    return out;
  }

  private formatSummarization(d: any): string {
    let out = 'summarization()';
    if (d.model) out += `\n  .model("${d.model}")`;
    if (d.prompt) out += `\n  .prompt("${d.prompt}")`;
    return out;
  }

  private formatTool(d: any): string {
    let out = `tool("${d.name}")`;
    if (d.script) out += `\n  .script("${d.script}")`;
    if (d.description) out += `\n  .description("${d.description}")`;
    return out;
  }

  private formatMcp(d: any): string {
    let out = `mcp("${d.name}")`;
    if (d.config) out += `\n  .config("${d.config}")`;
    return out;
  }

  private formatAt(d: any): string {
    let out = `at("${d.timeExpr}")`;
    if (d.do) d.do.forEach((a: string) => out += `\n  .do("${a}")`);
    if (d.if) out += `\n  .if("${d.if}")`;
    if (d.ifExec) out += `\n  .ifExec("${d.ifExec}")`;
    if (d.resource) out += `\n  .resource("${d.resource}")`;
    if (d.max !== undefined) out += `\n  .max(${d.max})`;
    if (d.maxSize !== undefined) out += `\n  .maxSize(${d.maxSize})`;
    if (d.delay !== undefined) out += `\n  .delay(${d.delay})`;
    if (d.sentinel) out += `\n  .sentinel("${d.sentinel}")`;
    if (d.modify) out += '\n  .modify()';
    return out;
  }

  private formatOn(d: any): string {
    let out = `on("${d.eventName}")`;
    if (d.do) d.do.forEach((a: string) => out += `\n  .do("${a}")`);
    if (d.if) out += `\n  .if("${d.if}")`;
    if (d.resource) out += `\n  .resource("${d.resource}")`;
    if (d.maxSize !== undefined) out += `\n  .maxSize(${d.maxSize})`;
    if (d.delay !== undefined) out += `\n  .delay(${d.delay})`;
    if (d.max !== undefined) out += `\n  .max(${d.max})`;
    if (d.sentinel) out += `\n  .sentinel("${d.sentinel}")`;
    if (d.modify) out += '\n  .modify()';
    return out;
  }
}
