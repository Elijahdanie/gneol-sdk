import { writeFile } from 'fs/promises';
import { existsSync, readFileSync, unlinkSync } from 'fs';
import { execSync } from 'child_process';
import path from 'path';
import { IState, IProgramDirective } from "../../types/index.js";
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
  filePath: string;
  state: IState;
  header: ProgramHeader;
  models: Models;
  sentinels: Sentinels;
  summarizations: Summarizations;
  tools: Tools;
  mcp: Mcp;
  triggers: Triggers;
  imports: Imports;

  constructor(filePath: string) {
    this.filePath = filePath;
    this.state = this.loadSync(filePath);
    this.header = new ProgramHeader(this.state);
    this.models = new Models(this.state);
    this.sentinels = new Sentinels(this.state);
    this.summarizations = new Summarizations(this.state);
    this.tools = new Tools(this.state);
    this.mcp = new Mcp(this.state);
    this.triggers = new Triggers(this.state);
    this.imports = new Imports(this.state);
  }

  private loadSync(filePath: string): IState {
    if (!existsSync(filePath)) {
      return { resourceIds: [], resources: {} };
    }
    const tmpPath = path.join(path.dirname(filePath), `${path.basename(filePath)}_.json`);
    try {
      execSync(`gneol-cli convert -f "${filePath}" -t json -o "${tmpPath}"`, { stdio: 'pipe' });
      const content = readFileSync(tmpPath, 'utf-8');
      return JSON.parse(content) as IState;
    } catch (err: any) {
      throw new Error(`Failed to load "${filePath}": ${err?.message || err}`);
    } finally {
      if (existsSync(tmpPath)) {
        try { unlinkSync(tmpPath); } catch {}
      }
    }
  }

  async save(): Promise<void> {
    const jsonState = JSON.stringify(this.state);
    const tmpExt = `${path.basename(this.filePath)}_.json`;
    const tmpPath = path.join(path.dirname(this.filePath), tmpExt);
    await writeFile(tmpPath, jsonState, 'utf-8');
    try {
      await execAsync(`gneol-cli convert -f "${tmpPath}" -t gneol -o "${this.filePath}"`);
    } catch (err: any) {
      throw new Error(`Save failed for "${this.filePath}": ${err?.message || err}`);
    } finally {
      await execAsync(`rm -f "${tmpPath}"`).catch(() => {});
    }
  }

  async deploy(outputPath?: string): Promise<void> {
    const jsonState = JSON.stringify(this.state);
    const outPath = outputPath || this.filePath;
    const tmpExt = `${path.basename(outPath)}_.json`;
    const tmpPath = path.join(path.dirname(outPath), tmpExt);
    await writeFile(tmpPath, jsonState, 'utf-8');
    try {
      await execAsync(`gneol-cli convert -f "${tmpPath}" -t gneol -o "${outPath}"`);
      await execAsync(`gneol-cli deploy -f "${outPath}"`);
    } catch (err: any) {
      throw new Error(`Deploy failed for "${outPath}": ${err?.message || err}`);
    } finally {
      await execAsync(`rm -f "${tmpPath}"`).catch(() => {});
    }
  }
}
