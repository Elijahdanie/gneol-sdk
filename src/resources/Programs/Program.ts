import { writeFile } from 'fs/promises';
import { Database, IState, IProgramDirective } from "../../types/index.js";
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

  set(payload: IProgramDirective): void {
    this.state.resources['__program__'] = { type: 'program', data: payload };
    if (!this.state.resourceIds.includes('__program__')) {
      this.state.resourceIds.unshift('__program__');
    }
  }

  get(): IProgramDirective | undefined {
    return this.state.resources['__program__']?.data as IProgramDirective | undefined;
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
  filePath?: string;
  header: ProgramHeader;
  models: Models;
  sentinels: Sentinels;
  summarizations: Summarizations;
  tools: Tools;
  mcp: Mcp;
  triggers: Triggers;
  imports: Imports;

  constructor(id: string, db: Database, existingState?: IState, filePath?: string) {
    this.id = id;
    this.db = db;
    this.state = existingState || { resourceIds: [], resources: {} };
    this.filePath = filePath;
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
    if (this.filePath) {
      // Write back to .gneol file via CLI conversion
      const jsonState = JSON.stringify(this.state);
      const tmpPath = `/tmp/gneol_sdk_${Date.now()}.json`;
      await writeFile(tmpPath, jsonState, 'utf-8');
      await execAsync(`gneol-cli convert -f "${tmpPath}" -t gneol -o "${this.filePath}"`);
    } else {
      await this.db.set(this.id, this.state);
    }
  }

  async deploy(): Promise<void> {
    const jsonState = JSON.stringify(this.state);
    const tmpJson = `/tmp/gneol_sdk_${Date.now()}.json`;
    const outputPath = `./${this.id}.gneol`;
    await writeFile(tmpJson, jsonState, 'utf-8');
    await execAsync(`gneol-cli convert -f "${tmpJson}" -t gneol -o "${outputPath}"`);
    await execAsync(`gneol-cli deploy -f "${outputPath}"`);
  }
}
