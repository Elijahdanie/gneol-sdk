import { IResource, IState, ISummarizationDirective } from "../../types/index.js";

export class Summarizations implements IResource<ISummarizationDirective> {
  private state: IState;

  constructor(state: IState) {
    this.state = state;
  }

  async get(id: string): Promise<ISummarizationDirective | undefined> {
    const resource = this.state.resources[id];
    if (resource?.type === 'summarization') return resource.data as ISummarizationDirective;
    return undefined;
  }

  async clear(): Promise<void> {
    const keys = this.state.resourceIds.filter(id => this.state.resources[id]?.type === 'summarization');
    this.state.resourceIds = this.state.resourceIds.filter(id => !keys.includes(id));
    for (const key of keys) {
      delete this.state.resources[key];
    }
  }

  async create(payload: ISummarizationDirective): Promise<string> {
    const id = this.nextId('summarization');
    this.state.resources[id] = { type: 'summarization', data: payload };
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

  async list(): Promise<(ISummarizationDirective & { resourceId: string })[]> {
    return this.state.resourceIds
      .filter(id => this.state.resources[id]?.type === 'summarization')
      .map(id => ({ ...(this.state.resources[id].data as ISummarizationDirective), resourceId: id }));
  }

  async delete(id: string): Promise<void> {
    this.state.resourceIds = this.state.resourceIds.filter((rid: string) => rid !== id);
    delete this.state.resources[id];
  }

  async update(id: string, payload: Partial<ISummarizationDirective>): Promise<void> {
    const existing = this.state.resources[id];
    if (existing) {
      existing.data = { ...existing.data, ...payload };
    }
  }
}
