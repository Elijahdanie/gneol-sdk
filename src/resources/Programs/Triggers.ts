import { IResource, IState, IAtDirective, IOnDirective } from "../../types/index.js";

export class Triggers implements IResource<IAtDirective | IOnDirective> {
  private state: IState;

  constructor(state: IState) {
    this.state = state;
  }

  async create(payload: IAtDirective | IOnDirective): Promise<string> {
    const isAt = 'timeExpr' in payload;
    const id = `trigger_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const type = isAt ? 'at' : 'on';
    this.state.resources[id] = { type, data: payload };
    if (!this.state.resourceIds.includes(id)) {
      this.state.resourceIds.push(id);
    }
    return id;
  }

  async list(): Promise<(IAtDirective | IOnDirective)[]> {
    return this.state.resourceIds
      .filter(id => {
        const t = this.state.resources[id]?.type;
        return t === 'at' || t === 'on';
      })
      .map(id => this.state.resources[id].data as IAtDirective | IOnDirective);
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
