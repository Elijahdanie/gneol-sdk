import { IState } from "../../types/index.js";

export class Imports {
  private state: IState;

  constructor(state: IState) {
    this.state = state;
  }

  add(path: string): string {
    const id = `import_${Date.now()}`;
    this.state.resources[id] = { type: 'import', data: { path } };
    this.state.resourceIds.push(id);
    return id;
  }

  list(): string[] {
    return this.state.resourceIds
      .filter(id => this.state.resources[id]?.type === 'import')
      .map(id => this.state.resources[id].data.path);
  }

  remove(id: string): void {
    this.state.resourceIds = this.state.resourceIds.filter((rid: string) => rid !== id);
    delete this.state.resources[id];
  }
}
