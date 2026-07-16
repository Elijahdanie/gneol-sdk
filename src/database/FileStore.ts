import { Database, ConnConfig } from '../types/index.js';
import { readFile, writeFile, unlink, readdir } from 'fs/promises';
import { mkdirSync } from 'fs';
import { join } from 'path';

export class FileStore implements Database {
  private basePath: string;

  constructor(config: ConnConfig) {
    this.basePath = config.path;
    mkdirSync(this.basePath, { recursive: true });
  }

  async get(key: string): Promise<any> {
    const data = await readFile(join(this.basePath, `${key}.json`), 'utf-8');
    return JSON.parse(data);
  }

  async set(key: string, value: any): Promise<any> {
    await writeFile(join(this.basePath, `${key}.json`), JSON.stringify(value, null, 2));
  }

  async delete(key: string): Promise<any> {
    await unlink(join(this.basePath, `${key}.json`));
  }

  async list(): Promise<string[]> {
    const files = await readdir(this.basePath);
    return files.filter(f => f.endsWith('.json')).map(f => f.replace('.json', ''));
  }
}
