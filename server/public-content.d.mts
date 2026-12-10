export interface ClassPhotoItem {
  asset_id: number;
  caption_en: string;
  caption_si: string;
}

export interface VerifiedResultItem {
  student_name: string;
  result: string;
  exam_year: number;
  context: string;
}

export interface PublicAcademyContent {
  class_name: string;
  motto_en: string;
  motto_si: string;
  teacher_name: string;
  teacher_title: string;
  portrait_asset_id: number | null;
  class_photos: ClassPhotoItem[];
  verified_results: VerifiedResultItem[];
  whatsapp_group_url: string;
  whatsapp_channel_url: string;
}

export function normalizePublicContent(
  raw: unknown,
  fallbackBrand?: { name: string; tagline: string },
): PublicAcademyContent;

export function getPublicContent(
  sql: unknown,
  opts?: { preview?: boolean; user?: { id: unknown; role: string } | null },
): Promise<{
  mode: "published" | "preview";
  content: PublicAcademyContent;
  published_at: string | null;
  has_unpublished_draft: boolean;
}>;

export function servePublicAsset(
  sql: unknown,
  assetIdRaw: string,
  user?: { id: unknown; role: string } | null,
): Promise<Response>;

export function publicContentAdminAction(
  sql: unknown,
  action: string,
  b: Record<string, unknown>,
  user: { id: unknown; role: string },
): Promise<unknown>;
