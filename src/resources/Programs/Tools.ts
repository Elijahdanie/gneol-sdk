import { IResource, IState, IToolDirective } from "../../types/index.js";

export class Tools implements IResource<IToolDirective> {
  private state: IState;

  constructor(state: IState) {
    this.state = state;
  }

  async create(payload: IToolDirective): Promise<string> {
    const id = payload.name || `tool_${Date.now()}`;
    this.state.resources[id] = { type: 'tool', data: payload };
    if (!this.state.resourceIds.includes(id)) {
      this.state.resourceIds.push(id);
    }
    return id;
  }

  async list(): Promise<IToolDirective[]> {
    return this.state.resourceIds
      .filter(id => this.state.resources[id]?.type === 'tool')
      .map(id => this.state.resources[id].data as IToolDirective);
  }

  async delete(id: string): Promise<void> {
    this.state.resourceIds = this.state.resourceIds.filter((rid: string) => rid !== id);
    delete this.state.resources[id];
  }

  async update(id: string, payload: Partial<IToolDirective>): Promise<void> {
    const existing = this.state.resources[id];
    if (existing) {
      existing.data = { ...existing.data, ...payload };
    }
  }
}
