import { IResource, IState, ISubagentDirective } from "../../types/index.js";

export class Subagents implements IResource<ISubagentDirective> {
  private state: IState;

  constructor(state: IState) {
    this.state = state;
  }

  async get(id: string): Promise<ISubagentDirective | undefined> {
    const resource = this.state.resources[id];
    if (resource?.type === 'subagent') return resource.data as ISubagentDirective;
    return undefined;
  }

  async clear(): Promise<void> {
    const keys = this.state.resourceIds.filter(id => this.state.resources[id]?.type === 'subagent');
    this.state.resourceIds = this.state.resourceIds.filter(id => !keys.includes(id));
    for (const key of keys) {
      delete this.state.resources[key];
    }
  }

  async create(payload: ISubagentDirective): Promise<string> {
    const id = this.nextId('subagent');
    this.state.resources[id] = { type: 'subagent', data: payload };
    this.state.resourceIds.push(id);
    return id;
  }

  private nextId(prefix: string): string {
    let max = -1;
    for (const id of this.state.resourceIds) {
      const match = id.match(new RegExp(`^${prefix}_(\\d+)$`));
      if (match) {
        const n = parseInt(match[1], 10);
        if (n > max) max = n;
      }
    }
    return `${prefix}_${max + 1}`;
  }

  async list(): Promise<(ISubagentDirective & { resourceId: string })[]> {
    return this.state.resourceIds
      .filter(id => this.state.resources[id]?.type === 'subagent')
      .map(id => ({ ...(this.state.resources[id].data as ISubagentDirective), resourceId: id }));
  }

  async delete(id: string): Promise<void> {
    this.state.resourceIds = this.state.resourceIds.filter((rid: string) => rid !== id);
    delete this.state.resources[id];
  }

  async update(id: string, payload: Partial<ISubagentDirective>): Promise<void>{
    const existing = this.state.resources[id];
    if (existing) {
      existing.data = { ...existing.data, ...payload };
    }
  }
}
