export declare function runRestore(opts?: {
  fromDir?: string;
  dbName?: string;
  force?: boolean;
}): Promise<{
  targetDb: string;
  elapsedMs: number;
  restoredCounts: Record<string, number>;
  restoredFiles: number;
  manifest: Record<string, unknown>;
}>;
