export declare const TABLE_ORDER: string[];
export declare function runBackup(opts?: {
  outDir?: string;
  dbName?: string;
}): Promise<{
  destDir: string;
  manifest: {
    format: string;
    created_at: string;
    source_database: string;
    snapshot_file: string;
    snapshot_bytes: number;
    snapshot_sha256: string;
    table_count: number;
    row_counts: Record<string, number>;
    assets: {
      bank_slips: { count: number; bytes: number };
      paper_pdfs: { count: number; bytes: number };
      marking_schemes: { count: number; bytes: number };
      profile_images: { count: number; bytes: number };
      community_media: { count: number; bytes: number };
      extra_files: { count: number; bytes: number };
    };
    elapsed_ms: number;
  };
}>;
