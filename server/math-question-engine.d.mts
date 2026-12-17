export const ALL_TEMPLATES: {
  id: string;
  version?: string;
  subject: "pure" | "applied";
  chapter: string;
  subtopic?: string;
  difficulties?: string[];
  estimated_minutes?: number;
}[];

export function computeQuestionFingerprint(q: Record<string, unknown>): string;
export function validateQuestionIndependently(q: Record<string, unknown>): {
  ok: boolean;
  validation_status: string;
  validation_method: string;
  report: { checked_at: string; checks: string[]; errors: string[] };
  errors: string[];
};
export function generateFromTemplate(
  templateId: string,
  seedStr: string,
  difficultyOverride?: string | null,
): { record: Record<string, any>; validation: { ok: boolean; validation_status: string; errors: string[] } };
export function generateVerifiedQuestionPool(opts?: {
  targetCount?: number;
  baseSeed?: string;
}): {
  pool: any[];
  failures: any[];
  stats: {
    total: number;
    pure: number;
    applied: number;
    curated: number;
    emergency_fallback: number;
    template_instances: number;
    total_templates: number;
    active_templates: number;
    failure_count: number;
  };
};
