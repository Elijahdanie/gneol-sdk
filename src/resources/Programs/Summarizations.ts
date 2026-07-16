import { IResource, IState, ISummarizationDirective } from "../../types/index.js";

export class Summarizations implements IResource<ISummarizationDirective> {
  private state: IState;

  constructor(state: IState) {
    this.state = state;
  }

  async create(payload: ISummarizationDirective): Promise<string> {
    const id = `summarization_${Date.now()}`;
    this.state.resources[id] = { type: 'summarization', data: payload };
    if (!this.state.resourceIds.includes(id)) {
      this.state.resourceIds.push(id);
    }
    return id;
  }

  async list(): Promise<ISummarizationDirective[]> {
    return this.state.resourceIds
      .filter(id => this.state.resources[id]?.type === 'summarization')
      .map(id => this.state.resources[id].data as ISummarizationDirective);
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
