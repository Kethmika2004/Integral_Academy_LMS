export function validateApprovedSourceUrl(
  rawUrl: string,
  expectedAllowedHost?: string | null,
): { url: string; host: string };

export function parseFeedDocument(
  kind: "rss" | "atom" | "json_api",
  rawText: string,
): {
  source_item_id: string;
  canonical_url: string;
  title: string;
  summary: string;
  author: string;
  published_at: string | null;
  external_rank_label: string;
  external_rank_window: string;
}[];

export function importDiscoverySources(
  sql: unknown,
  opts?: { sourceId?: number | null; timeoutMs?: number; fetchImpl?: typeof fetch },
): Promise<{
  ok: true;
  results: {
    source_id: number;
    name: string;
    status: "ok" | "error";
    imported: number;
    duplicates: number;
    removed: number;
    missing_upstream: number;
    error: string;
  }[];
}>;

export function startDiscoveryRefreshWorker(
  sql: unknown,
  opts?: {
    intervalMs?: number;
    timeoutMs?: number;
    fetchImpl?: typeof fetch;
    forceInTest?: boolean;
    onTick?: ((res: {
      ok: true;
      results: {
        source_id: number;
        name: string;
        status: "ok" | "error";
        imported: number;
        duplicates: number;
        removed: number;
        missing_upstream: number;
        error: string;
      }[];
    }) => void) | null;
  },
): boolean;

export function stopDiscoveryRefreshWorker(): void;

export function discoveryAdminAction(
  sql: unknown,
  action: string,
  b: Record<string, unknown>,
  user: { id: unknown; role: string },
): Promise<unknown>;
