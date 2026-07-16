import { IResource, IState, IModelDirective } from "../../types/index.js";

export class Models implements IResource<IModelDirective> {
  private state: IState;

  constructor(state: IState) {
    this.state = state;
  }

  async create(payload: IModelDirective): Promise<string> {
    const id = payload.name || `model_${Date.now()}`;
    this.state.resources[id] = { type: 'model', data: payload };
    if (!this.state.resourceIds.includes(id)) {
      this.state.resourceIds.push(id);
    }
    return id;
  }

  async list(): Promise<IModelDirective[]> {
    return this.state.resourceIds
      .filter(id => this.state.resources[id]?.type === 'model')
      .map(id => this.state.resources[id].data as IModelDirective);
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
