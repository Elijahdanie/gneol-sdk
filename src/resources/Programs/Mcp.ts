import { IResource, IState, IMcpDirective } from "../../types/index.js";

export class Mcp implements IResource<IMcpDirective> {
  private state: IState;

  constructor(state: IState) {
    this.state = state;
  }

  async create(payload: IMcpDirective): Promise<string> {
    const id = payload.name || `mcp_${Date.now()}`;
    this.state.resources[id] = { type: 'mcp', data: payload };
    if (!this.state.resourceIds.includes(id)) {
      this.state.resourceIds.push(id);
    }
    return id;
  }

  async list(): Promise<IMcpDirective[]> {
    return this.state.resourceIds
      .filter(id => this.state.resources[id]?.type === 'mcp')
      .map(id => this.state.resources[id].data as IMcpDirective);
  }

  async delete(id: string): Promise<void> {
    this.state.resourceIds = this.state.resourceIds.filter((rid: string) => rid !== id);
    delete this.state.resources[id];
  }

  async update(id: string, payload: Partial<IMcpDirective>): Promise<void> {
    const existing = this.state.resources[id];
    if (existing) {
      existing.data = { ...existing.data, ...payload };
    }
  }
}
