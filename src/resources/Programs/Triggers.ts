import { IResource, IState, IAtDirective, IOnDirective } from "../../types/index.js";

export class Triggers implements IResource<IAtDirective | IOnDirective> {
  private state: IState;

  constructor(state: IState) {
    this.state = state;
  }

  async get(id: string): Promise<IAtDirective | IOnDirective | undefined> {
    const resource = this.state.resources[id];
    if (resource?.type === 'at' || resource?.type === 'on') return resource.data as IAtDirective | IOnDirective;
    return undefined;
  }

  async clear(): Promise<void> {
    const keys = this.state.resourceIds.filter(id => {
      const t = this.state.resources[id]?.type;
      return t === 'at' || t === 'on';
    });
    this.state.resourceIds = this.state.resourceIds.filter(id => !keys.includes(id));
    for (const key of keys) {
      delete this.state.resources[key];
    }
  }

  async create(payload: IAtDirective | IOnDirective): Promise<string> {
    const isAt = 'timeExpr' in payload;
    const prefix = isAt ? 'at' : 'on';
    const id = this.nextId(prefix);
    this.state.resources[id] = { type: prefix, data: payload };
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

  async list(): Promise<((IAtDirective | IOnDirective) & { resourceId: string })[]> {
    return this.state.resourceIds
      .filter(id => {
        const t = this.state.resources[id]?.type;
        return t === 'at' || t === 'on';
      })
      .map(id => ({ ...(this.state.resources[id].data as IAtDirective | IOnDirective), resourceId: id }));
  }

  async delete(id: string): Promise<void> {
    this.state.resourceIds = this.state.resourceIds.filter((rid: string) => rid !== id);
    delete this.state.resources[id];
  }

  async update(id: string, payload: Partial<IAtDirective | IOnDirective>): Promise<void> {
    const existing = this.state.resources[id];
    if (existing) {
      existing.data = { ...existing.data, ...payload };
    }
  }
}
