import { IResource, IState, IModelDirective } from "../../types/index.js";

export class Models implements IResource<IModelDirective> {
  private state: IState;

  constructor(state: IState) {
    this.state = state;
  }

  async get(id: string): Promise<IModelDirective | undefined> {
    const resource = this.state.resources[id];
    if (resource?.type === 'model') return resource.data as IModelDirective;
    return undefined;
  }

  async clear(): Promise<void> {
    const keys = this.state.resourceIds.filter(id => this.state.resources[id]?.type === 'model');
    this.state.resourceIds = this.state.resourceIds.filter(id => !keys.includes(id));
    for (const key of keys) {
      delete this.state.resources[key];
    }
  }

  async create(payload: IModelDirective): Promise<string> {
    const id = this.nextId('model');
    this.state.resources[id] = { type: 'model', data: payload };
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

  async list(): Promise<(IModelDirective & { resourceId: string })[]> {
    return this.state.resourceIds
      .filter(id => this.state.resources[id]?.type === 'model')
      .map(id => ({ ...(this.state.resources[id].data as IModelDirective), resourceId: id }));
  }

  async delete(id: string): Promise<void> {
    this.state.resourceIds = this.state.resourceIds.filter((rid: string) => rid !== id);
    delete this.state.resources[id];
  }

  async update(id: string, payload: Partial<IModelDirective>): Promise<void> {
    const existing = this.state.resources[id];
    if (existing) {
      existing.data = { ...existing.data, ...payload };
    }
  }
}
