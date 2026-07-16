import { Database, ConnConfig } from './types/index.js';
import { FileStore } from './database/FileStore.js';
import { ProgramManager } from './resources/ProgramManager.js';

export class Gneol {
  config: ConnConfig;
  db!: Database;
  program: ProgramManager;

  constructor(config: ConnConfig) {
    this.config = config;
    this.db = this.createDatabase();
    this.program = new ProgramManager(this);
  }

  createDatabase(): Database {
    switch (this.config.store) {
      case 'file': return new FileStore(this.config);
      case 'redis': throw new Error('Not implemented');
      case 'sqlite': throw new Error('Not implemented');
      default: throw new Error(`Unknown store: ${this.config.store}`);
    }
  }
}
