import { IResource, IState, ISentinelDirective } from "../../types/index.js";

export class Sentinels implements IResource<ISentinelDirective> {
  private state: IState;

  constructor(state: IState) {
    this.state = state;
  }

  async create(payload: ISentinelDirective): Promise<string> {
    const id = payload.name || `sentinel_${Date.now()}`;
    this.state.resources[id] = { type: 'sentinel', data: payload };
    if (!this.state.resourceIds.includes(id)) {
      this.state.resourceIds.push(id);
    }
    return id;
  }

  async list(): Promise<ISentinelDirective[]> {
    return this.state.resourceIds
      .filter(id => this.state.resources[id]?.type === 'sentinel')
      .map(id => this.state.resources[id].data as ISentinelDirective);
  }

  async delete(id: string): Promise<void> {
    this.state.resourceIds = this.state.resourceIds.filter((rid: string) => rid !== id);
    delete this.state.resources[id];
  }

  async update(id: string, payload: Partial<ISentinelDirective>): Promise<void> {
    const existing = this.state.resources[id];
    if (existing) {
      existing.data = { ...existing.data, ...payload };
    }
  }
}
