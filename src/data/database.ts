/**
 * STAGE 2.12 — DATABASE PROVIDER ABSTRACTION (SQLite WAL & PostgreSQL Ready)
 */

import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

export interface DatabaseExecuteResult {
  changes: number;
  lastInsertRowid?: number | bigint;
}

export interface DatabaseProvider {
  readonly dialect: 'sqlite' | 'postgresql';
  readonly dbPath: string;
  execute(sql: string, params?: unknown[]): DatabaseExecuteResult;
  query<T = Record<string, any>>(sql: string, params?: unknown[]): T[];
  queryOne<T = Record<string, any>>(sql: string, params?: unknown[]): T | null;
  transaction<T>(fn: () => T): T;
  close(): void;
}

export class SqliteDatabaseProvider implements DatabaseProvider {
  public readonly dialect = 'sqlite' as const;
  public readonly dbPath: string;
  private readonly db: Database.Database;

  constructor(dbPath: string = ':memory:') {
    this.dbPath = dbPath;
    if (dbPath !== ':memory:') {
      const dir = path.dirname(dbPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.db.pragma('synchronous = NORMAL');
  }

  public execute(sql: string, params: unknown[] = []): DatabaseExecuteResult {
    const stmt = this.db.prepare(sql);
    const info = stmt.run(...params);
    return {
      changes: info.changes,
      lastInsertRowid: info.lastInsertRowid,
    };
  }

  public query<T = Record<string, any>>(sql: string, params: unknown[] = []): T[] {
    const stmt = this.db.prepare(sql);
    return stmt.all(...params) as T[];
  }

  public queryOne<T = Record<string, any>>(sql: string, params: unknown[] = []): T | null {
    const stmt = this.db.prepare(sql);
    const row = stmt.get(...params);
    return (row as T) ?? null;
  }

  public transaction<T>(fn: () => T): T {
    const tx = this.db.transaction(fn);
    return tx();
  }

  public close(): void {
    this.db.close();
  }
}
