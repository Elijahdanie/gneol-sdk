import { IResource, IState, IImportDirective } from "../../types/index.js";

export class Imports implements IResource<IImportDirective> {
  private state: IState;

  constructor(state: IState) {
    this.state = state;
  }

  async create(payload: IImportDirective): Promise<string> {
    const id = this.nextId('import');
    this.state.resources[id] = { type: 'import', data: { path: payload.path } };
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

  async get(id: string): Promise<IImportDirective | undefined> {
    const resource = this.state.resources[id];
    if (resource?.type === 'import') return resource.data as IImportDirective;
    return undefined;
  }

  async list(): Promise<(IImportDirective & { resourceId: string })[]> {
    return this.state.resourceIds
      .filter(id => this.state.resources[id]?.type === 'import')
      .map(id => ({ ...(this.state.resources[id].data as IImportDirective), resourceId: id }));
  }

  async delete(id: string): Promise<void> {
    this.state.resourceIds = this.state.resourceIds.filter((rid: string) => rid !== id);
    delete this.state.resources[id];
  }

  async update(id: string, payload: Partial<IImportDirective>): Promise<void> {
    const existing = this.state.resources[id];
    if (existing) {
      existing.data = { ...existing.data, ...payload };
    }
  }

  async clear(): Promise<void> {
    const keys = this.state.resourceIds.filter(id => this.state.resources[id]?.type === 'import');
    this.state.resourceIds = this.state.resourceIds.filter(id => !keys.includes(id));
    for (const key of keys) {
      delete this.state.resources[key];
    }
  }

  // Backward compatibility alias
  add(path: string): string {
    const id = this.nextId('import');
    this.state.resources[id] = { type: 'import', data: { path } };
    this.state.resourceIds.push(id);
    return id;
  }

  remove(id: string): void {
    this.state.resourceIds = this.state.resourceIds.filter((rid: string) => rid !== id);
    delete this.state.resources[id];
  }
}
