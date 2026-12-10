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

export interface DailyQuestionScheduleItem {
  date: string;
  post_id: number | null;
  topic: string;
  title_en: string;
  title_si: string;
  question_en: string;
  question_si: string;
  hint_en: string;
  hint_si: string;
  solution_en: string;
  solution_si: string;
  solution_released: boolean;
}

export interface PublicAcademyContent {
  class_name: string;
  motto_en: string;
  motto_si: string;
  teacher_name: string;
  teacher_title: string;
  portrait_asset_id: number | null;
  hall_asset_id?: number | null;
  hall_focal_desktop?: string;
  hall_focal_mobile?: string;
  hero_subject_en?: string;
  hero_subject_si?: string;
  hero_headline_en?: string;
  hero_headline_si?: string;
  hero_sub_en?: string;
  hero_sub_si?: string;
  hero_byline_en?: string;
  hero_byline_si?: string;
  about_label_en?: string;
  about_label_si?: string;
  about_headline_en?: string;
  about_headline_si?: string;
  about_body_en?: string;
  about_body_si?: string;
  teacher_name_en?: string;
  teacher_name_si?: string;
  teacher_credential_1?: string;
  teacher_credential_2?: string;
  teacher_quote_en?: string;
  teacher_quote_si?: string;
  class_photos: ClassPhotoItem[];
  verified_results: VerifiedResultItem[];
  student_stories?: { student_name: string; batch: string; quote_en: string; quote_si: string }[];
  daily_questions?: DailyQuestionScheduleItem[];
  whatsapp_group_url: string;
  whatsapp_channel_url: string;
}

export function todayColomboDate(now?: Date): string;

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
  daily_question: DailyQuestionScheduleItem | null;
  daily_question_date: string;
  classes: { id: number; course_name: string; batch_name: string; month_count: number }[];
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
