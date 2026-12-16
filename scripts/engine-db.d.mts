export interface EngineDb {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  exec(sql: string): Promise<unknown>;
  close(): Promise<void>;
}
export function createEngineDb(options?: { includePhase3?: boolean }): Promise<EngineDb>;
