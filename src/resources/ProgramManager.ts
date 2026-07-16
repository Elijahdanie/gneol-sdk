import { Gneol } from '../sdk.js';
import { IResource } from '../types/index.js';
import { Program } from './Programs/Program.js';

export class ProgramManager implements IResource<{ id: string; name: string }> {
  _sdk: Gneol;

  constructor(sdk: Gneol) {
    this._sdk = sdk;
  }

  create = async (payload: { id: string; name: string }): Promise<string> => {
    const program = new Program(payload.id, this._sdk.db);
    await this._sdk.db.set(payload.id, program.state);
    return payload.id;
  }

  fetch = async (id: string): Promise<Program> => {
    const state = await this._sdk.db.get(id);
    return new Program(id, this._sdk.db, state);
  }

  list = async (): Promise<{ id: string; name: string }[]> => {
    const keys = await this._sdk.db.list();
    const programs: { id: string; name: string }[] = [];
    for (const key of keys) {
      const state = await this._sdk.db.get(key);
      if (state && state.resources['__program__']) {
        programs.push({ id: key, name: state.resources['__program__'].data.name });
      } else {
        programs.push({ id: key, name: key });
      }
    }
    return programs;
  }

  delete = async (id: string): Promise<void> => {
    await this._sdk.db.delete(id);
  }

  update = async (id: string, payload: Partial<{ id: string; name: string }>): Promise<void> => {
    const program = await this.fetch(id);
    if (payload.name) {
      const header = program.header.get();
      if (header) {
        program.header.set({ ...header, name: payload.name });
        await program.save();
      }
    }
  }
}