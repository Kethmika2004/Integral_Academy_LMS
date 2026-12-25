export async function call<T = Record<string, string>>(
  action: string,
  data?: unknown,
  opts?: { signal?: AbortSignal },
): Promise<T> {
  const response = await fetch("/api/" + action, {
    method: data === undefined ? "GET" : "POST",
    credentials: "same-origin",
    cache: "no-store",
    ...(opts?.signal ? { signal: opts.signal } : {}),
    ...(data === undefined
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
  });
  const value = await response.json();
  if (!response.ok) throw Error(value.error || "unavailable");
  return value;
}

export async function callRaw<T = Record<string, unknown>>(
  action: string,
  data?: unknown,
): Promise<{ ok: boolean; status: number; data: T }> {
  const response = await fetch("/api/" + action, {
    method: data === undefined ? "GET" : "POST",
    credentials: "same-origin",
    cache: "no-store",
    ...(data === undefined
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
  });
  const value = (await response.json().catch(() => ({}))) as T;
  return { ok: response.ok, status: response.status, data: value };
}
export type Viewer = {
  id?: string;
  name: string;
  role: string;
  login: string;
  username?: string | null;
  batch_label?: string;
  exam_year?: number | null;
  has_avatar?: boolean;
  session_started_at?: string;
};
export type Month = {
  id: number;
  name: string;
  course_name: string;
  batch_name: string;
  price: number;
  instructions: string;
  starts: string;
  ends: string;
};
export type Review = {
  id: number;
  name: string;
  month: number;
  month_name: string;
  amount: number;
  status: string;
  note: string;
  login: string;
  reviewer_name: string;
  reviewed: string;
  instructions: string;
};
export type LessonDetail = {
  id?: number;
  month?: number;
  month_name?: string;
  title: string;
  body: string;
  video_url: string;
  video_id: string;
  embed_url?: string;
};
export type AdminLesson = {
  id: number;
  month: number;
  month_name: string;
  title: string;
  body: string;
  video_url: string;
};
export type StudentData = {
  catalog: Month[];
  requests: Review[];
  lessons: { id: number; title: string; month_name: string; has_video: boolean }[];
};
export type EmailJob = {
  id: number;
  recipient: string;
  kind: string;
  subject: string;
  transport: "local" | "smtp";
  status: "pending" | "sent" | "failed";
  attempts: number;
  max_attempts: number;
  last_error: string;
  created: string;
  updated: string;
  sent_at: string | null;
};
export type AdminData = {
  batches: { id: number; name: string }[];
  courses: { id: number; name: string }[];
  months: Month[];
  lessons: AdminLesson[];
  requests: Review[];
  history: { enrollment: number; action: string; note: string; created: string; actor: string }[];
  mailMode?: "local" | "smtp";
  emailJobs?: EmailJob[];
};
export type StudentPaperBatch = {
  id: number;
  exam_year: number;
  class_name: string;
  title: string;
  bundled_month: number | null;
  bundled_month_name: string | null;
  active_window: string;
  status: "none" | "pending" | "approved" | "rejected" | "revoked" | "bundled";
  note: string;
  reviewed: string | null;
};
export type StudentPaperItem = {
  id: number;
  paper_batch: number;
  batch_title: string;
  exam_year: number;
  class_name: string;
  title: string;
  assessment_window: string;
  max_marks: number;
  paper_release_at: string;
  paper_status: "awaiting_approval" | "upcoming" | "available";
  scheme_uploaded: boolean;
  scheme_release_at: string | null;
  scheme_status: "none" | "awaiting_approval" | "upcoming" | "available";
};
export type PapersData = {
  batches: StudentPaperBatch[];
  papers: StudentPaperItem[];
};
export type TopicMarkItem = {
  topic: string;
  earned: number;
  available: number;
};
export type ProfileMark = {
  id: number;
  paper_id: number;
  paper_title: string;
  topic?: string;
  topic_marks?: TopicMarkItem[];
  batch_title: string;
  assessment_window: string;
  paper_release_at: string;
  max_marks: number;
  status: "scored" | "absent" | "exempt" | "ungraded";
  score: number | null;
  percentage: number | null;
  note: string;
  updated_at: string;
  batch_avg_pct: number | null;
  cohort_min: number;
  cohort_eligible: boolean;
};
export type ProfileTopicAccuracy = {
  topic: string;
  earned_total: number;
  available_total: number;
  avg_pct: number;
  papers_counted: number;
  best_pct: number;
  latest_pct: number;
};
export type ProfileMilestone = {
  id: string;
  code: string;
  title_en: string;
  title_si: string;
  description_en: string;
  description_si: string;
  earned: boolean;
  progress: number;
  target: number;
  earned_at: string | null;
};
export type MonthlySolverBadge = {
  id: string;
  month_key: string;
  year: number;
  month: number;
  qualifying_count: number;
  title_en: string;
  title_si: string;
  awarded_at: string;
};
export type ProfileData = {
  profile: {
    name: string;
    login: string;
    has_avatar: boolean;
    has_cover: boolean;
    leaderboard_opt_in: boolean;
    leaderboard_alias: string;
  };
  marks: ProfileMark[];
  topic_radar_ready: boolean;
  topic_accuracy: ProfileTopicAccuracy[];
  milestones: ProfileMilestone[];
  monthly_solver_badges?: MonthlySolverBadge[];
};
export type LeaderboardEntry = {
  rank: number;
  student_id?: string;
  username?: string;
  batch_label?: string;
  has_avatar?: boolean;
  avatar_position?: string;
  label: string;
  avg_pct: number;
  paper_avg_pct?: number | null;
  quiz_avg_pct?: number | null;
  papers_counted: number;
  quizzes_counted?: number;
  is_me: boolean;
};
export type LeaderboardBoard = {
  batch_id: number;
  batch_title: string;
  exam_year?: number;
  active_window: string;
  min_papers: number;
  min_assessments?: number;
  paper_weight?: number;
  quiz_weight?: number;
  ranking_mode?: "weighted" | "paper_only";
  leaderboard_enabled: boolean;
  comparable_paper_count: number;
  comparable_quiz_count?: number;
  eligible_student_count: number;
  entries: LeaderboardEntry[];
};
export type LeaderboardData = {
  opt_in: boolean;
  alias: string;
  boards: LeaderboardBoard[];
};
export type CsvPreviewRow = {
  rowNumber: number;
  login: string;
  student_id: string | null;
  student_name: string;
  status: string;
  score: number | null;
  note: string;
  duplicate: boolean;
  valid: boolean;
  errors: string[];
  change: "new" | "correction";
  old_status: string | null;
  old_score: number | null;
};
export type CsvPreview = {
  paper_id: number;
  paper_title: string;
  max_marks: number;
  total: number;
  valid_count: number;
  invalid_count: number;
  duplicate_count: number;
  rows: CsvPreviewRow[];
};
export type AdminPapersData = {
  batches: {
    id: number;
    exam_year: number;
    class_name: string;
    title: string;
    bundled_month: number | null;
    bundled_month_name: string | null;
    leaderboard_enabled: boolean;
    min_papers: number;
    cohort_min: number;
    active_window: string;
    preview: LeaderboardBoard;
  }[];
  accessRequests: {
    id: number;
    paper_batch: number;
    status: string;
    note: string;
    reviewed: string | null;
    created: string;
    login: string;
    name: string;
    batch_title: string;
    reviewer_name: string | null;
  }[];
  accessHistory: {
    access_id: number;
    action: string;
    note: string;
    created: string;
    actor: string;
  }[];
  papers: {
    id: number;
    paper_batch: number;
    title: string;
    assessment_window: string;
    max_marks: number;
    paper_filename: string;
    paper_release_at: string;
    paper_released: boolean;
    scheme_uploaded: boolean;
    scheme_filename: string;
    scheme_release_at: string | null;
    scheme_released: boolean;
    batch_title: string;
  }[];
  students: { id: string; login: string; name: string }[];
  marks: {
    id: number;
    paper: number;
    student: string;
    status: "scored" | "absent" | "exempt" | "ungraded";
    score: number | null;
    note: string;
    updated_at: string;
    login: string;
    name: string;
    paper_title: string;
    max_marks: number;
    updated_by_login: string;
    topic_marks?: TopicMarkItem[];
  }[];
  markHistory: {
    id: number;
    paper: number;
    old_status: string | null;
    old_score: number | null;
    new_status: string;
    new_score: number | null;
    old_topics?: TopicMarkItem[];
    new_topics?: TopicMarkItem[];
    reason: string;
    created: string;
    student_login: string;
    student_name: string;
    actor_login: string;
    paper_title: string;
  }[];
};
export type CommunityReply = {
  id: number;
  post: number;
  parent_reply_id?: number | null;
  author_id?: string;
  author_name: string;
  author_username?: string;
  author_batch_label?: string;
  author_has_avatar?: boolean;
  author_role: string;
  is_mine: boolean;
  body: string;
  language: "en" | "si" | "both";
  is_worked_solution: boolean;
  endorsed: boolean;
  accepted_solution?: boolean;
  endorsed_by_login: string | null;
  endorsed_at: string | null;
  needs_re_review: boolean;
  has_media?: boolean;
  media_mime?: string;
  status: string;
  staff_edited: boolean;
  edited_at: string | null;
  created: string;
  updated: string;
  reactions?: {
    like: { count: number; mine: boolean };
    helpful: { count: number; mine: boolean };
    insightful: { count: number; mine: boolean };
  };
};
export type PostVisualSpec = {
  template?:
    | "math_graph"
    | "formula_card"
    | "math_puzzle"
    | "physics_diagram"
    | "chemistry_card"
    | "engineering_card"
    | "scholarship_card"
    | "university_ranking"
    | "financial_chart"
    | "poll_card";
  aspect?: "1:1" | "4:5" | "16:9" | "9:16";
  curve?: string;
  equation?: string;
  accent?: "blue" | "amber" | "navy" | "emerald";
  badge?: string;
  subtitle?: string;
  highlights?: string[];
  deadline?: string | null;
  ranking_publisher?: string;
  ranking_year?: string;
};
export type CommunityPoll = {
  options: { index: number; label: string; votes: number; pct: number }[];
  total_votes: number;
  my_vote: number | null;
};
export type CommunityPost = {
  id: number;
  kind: "challenge" | "question" | "solution" | "tip" | "article" | "image" | "video" | "curated" | "poll";
  content_format?: string;
  subject_category?: string;
  media_format?: string;
  cached_media_id?: number | null;
  cached_media_url?: string;
  external_media_url?: string;
  media_credit?: {
    photographer?: string;
    publisher?: string;
    license?: string;
    attribution_text?: string;
    alt_text?: string;
    is_illustrative?: boolean;
    width?: number | null;
    height?: number | null;
  };
  summary_en?: string;
  summary_si?: string;
  translation_source?: "original" | "teacher" | "reviewed" | "auto";
  discussion_prompt?: string;
  guess_prompt?: string;
  guess_reveal?: string;
  video_duration_label?: string;
  visual_spec?: PostVisualSpec;
  metadata?: Record<string, unknown>;
  poll?: CommunityPoll | null;
  source_published_at?: string | null;
  expires_at?: string | null;
  is_evergreen?: boolean;
  pinned?: boolean;
  audience: "public" | "academy" | "batch";
  paper_batch: number | null;
  batch_title: string | null;
  topic: string;
  language: "en" | "si" | "both";
  title: string;
  body: string;
  hint: string;
  solution: string;
  has_media: boolean;
  media_mime: string;
  media_size: number;
  video_duration_sec: number | null;
  has_poster: boolean;
  media_status: "ready" | "processing";
  external_url: string;
  external_youtube_id: string;
  external_creator: string;
  external_source_name?: string;
  external_rank_label?: string;
  external_rank_window?: string;
  source_badge?: string;
  external_popularity_badge?: string;
  source_verified: boolean;
  source_available: boolean;
  status: string;
  moderation_note: string;
  staff_edited: boolean;
  edited_at: string | null;
  author_id: string;
  author_name: string;
  author_username?: string;
  author_batch_label?: string;
  author_has_avatar?: boolean;
  author_follow_status?: "none" | "following" | "requested";
  author_role: string;
  is_mine: boolean;
  created: string;
  updated: string;
  bookmarked: boolean;
  trending_in_batch?: boolean;
  why_recommended?: string;
  why_factors?: string[];
  reactions: {
    like: { count: number; mine: boolean };
    insightful: { count: number; mine: boolean };
    helpful: { count: number; mine: boolean };
  };
  replies: CommunityReply[];
};
export type FeedSidebarData = {
  upcoming_assessments: {
    id: number;
    type: "quiz" | "assignment";
    title: string;
    topic: string;
    due_at: string | null;
    duration_minutes: number | null;
  }[];
  trending_topics: { topic: string; count: number; subject_category: string }[];
  suggested_discussions: {
    id: number;
    title: string;
    topic: string;
    reply_count: number;
    has_endorsed: boolean;
    created: string;
  }[];
};
export type FeedData = {
  tab?: "for_you" | "following" | "latest" | "problems" | "saved";
  sort: "latest" | "recommended";
  eligible_batches: { id: number; title: string }[];
  trending_supported: boolean;
  posts: CommunityPost[];
  next_cursor?: string | null;
  has_more?: boolean;
  total_available?: number;
  session_id?: string;
  snapshot_at?: string;
  server_time?: string;
  sidebar?: FeedSidebarData;
};
export type PublicPostResponse = {
  public_only: boolean;
  post: CommunityPost;
};
export type AdminCommunityData = {
  posts: CommunityPost[];
  reports: {
    id: number;
    target_type: "post" | "reply";
    target_id: number;
    reason: string;
    status: string;
    resolution_note: string;
    resolved_at: string | null;
    created: string;
    reporter_login: string;
    reporter_name: string;
    resolver_login: string | null;
  }[];
  audit: {
    id: number;
    target_type: string;
    target_id: number;
    action: string;
    reason: string;
    snapshot: string;
    created: string;
    actor_login: string;
  }[];
  reReviewReplies: {
    id: number;
    post: number;
    body: string;
    updated: string;
    author_login: string;
    author_name: string;
    post_title: string;
  }[];
};
export type GroupItem = {
  id: number;
  paper_batch: number;
  name: string;
  mode: "announcement" | "discussion";
  batch_title: string;
  muted: boolean;
  unread_count: number;
  last_message: string | null;
  last_at: string | null;
};
export type GroupMessagesData = {
  group: {
    id: number;
    name: string;
    mode: "announcement" | "discussion";
    batch_title: string;
    paper_batch: number;
    muted: boolean;
    can_post: boolean;
  };
  highlighted_notice_id?: number | null;
  pinned: { id: number; body: string; created: string; author_name: string }[];
  messages: {
    id: number;
    group_id: number;
    body: string;
    pinned: boolean;
    created: string;
    author_name: string;
    author_role: string;
    is_mine: boolean;
  }[];
};
export type NotificationsData = {
  unread: number;
  push_registered: boolean;
  push_devices?: { id: number; platform: "web" | "android" | "ios"; device_id: string; updated_at: string }[];
  items: {
    id: number;
    kind: string;
    title: string;
    body: string;
    link: string;
    group_id: number | null;
    message_id?: number | null;
    read: boolean;
    created: string;
  }[];
};

export type ClassPhotoItem = {
  asset_id: number;
  caption_en: string;
  caption_si: string;
};
export type VerifiedResultItem = {
  student_name: string;
  result: string;
  exam_year: number;
  context: string;
};
export type StudentStoryItem = {
  student_name: string;
  batch: string;
  quote_en: string;
  quote_si: string;
};
export type PublicClassSummary = {
  id: number;
  course_name: string;
  batch_name: string;
  month_count: number;
};
export type DailyQuestionScheduleItem = {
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
};
export type PublicChallengeOption = {
  id: number;
  topic: string;
  title: string;
  created: string;
};
export type PublicAcademyContent = {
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
  student_stories?: StudentStoryItem[];
  daily_questions?: DailyQuestionScheduleItem[];
  whatsapp_group_url: string;
  whatsapp_channel_url: string;
};
export type DailyAttemptStatus =
  | "unattempted"
  | "first_attempt_correct"
  | "practice_solved"
  | "attempted";

export type DailyAttemptItem = {
  id: number;
  attempt_number: number;
  is_first_attempt: boolean;
  is_live_day: boolean;
  submitted_raw: string;
  is_correct: boolean;
  earned_tick: boolean;
  created_at: string;
};

export type DailyStudentProgress = {
  status: DailyAttemptStatus;
  attempt_count: number;
  earned_tick: boolean;
  first_attempt_correct: boolean;
  solved_in_practice: boolean;
  latest_attempts: DailyAttemptItem[];
};

export type DailyHintItem = {
  level: number;
  kind?: string;
  label_en: string;
  label_si: string;
  text_en: string;
  text_si: string;
};

export type DailySolutionSteps = {
  understanding_en?: string;
  understanding_si?: string;
  concept_en?: string;
  concept_si?: string;
  method_en?: string;
  method_si?: string;
  steps_en?: string;
  steps_si?: string;
  final_answer_en?: string;
  final_answer_si?: string;
  verification_en?: string;
  verification_si?: string;
  alternative_en?: string;
  alternative_si?: string;
  common_mistakes_en?: string;
  common_mistakes_si?: string;
  takeaway_en?: string;
  takeaway_si?: string;
};

export type DailyMidnightCountdown = {
  today_colombo: string;
  next_date_colombo: string;
  server_now: string;
  next_midnight_iso: string;
  seconds_until_next_challenge: number;
};

export type DailyStreakSummary = {
  first_attempt: { current: number; longest: number };
  practice: { current: number; longest: number };
};

export type DailyAchievementItem = {
  code: string;
  category: string;
  icon: string;
  title_en: string;
  title_si: string;
  desc_en: string;
  desc_si: string;
  target: number;
  unlocked: boolean;
  unlocked_at: string | null;
  progress: number;
  current_value: number;
  pct: number;
};

export type DailyChallengePublic = {
  id: number;
  challenge_number?: number;
  version?: number;
  scheduled_date: string;
  is_today: boolean;
  is_live_day: boolean;
  is_paused?: boolean;
  is_invalidated?: boolean;
  is_archived: boolean;
  subject?: "pure" | "applied";
  chapter?: string;
  subtopic?: string;
  syllabus_scope?: "syllabus" | "enrichment";
  topic: string;
  difficulty: "foundation" | "medium" | "hard" | "very_hard" | "supreme" | "standard" | "challenge";
  estimated_minutes?: number;
  is_sunday_supreme?: boolean;
  title_en: string;
  title_si: string;
  prompt_en: string;
  prompt_si: string;
  equation_latex: string;
  diagram_spec?: Record<string, unknown> | null;
  assumptions_en?: string;
  assumptions_si?: string;
  domain_restrictions?: string;
  notation_hint_en: string;
  notation_hint_si: string;
  required_unit?: string;
  answer_type?: "exact" | "numeric" | "unit_numeric" | "pair" | "roots" | "set" | "interval" | "vector" | "mcq";
  exact_required?: boolean;
  mcq_options?: { key: string; label_en: string; label_si?: string }[] | null;
  hint_en: string;
  hint_si: string;
  hints_count?: number;
  unlocked_hint_levels?: number[];
  unlocked_hints?: DailyHintItem[];
  hints_qualify_for_award?: boolean;
  bookmarked?: boolean;
  solution_released: boolean;
  solution_en: string;
  solution_si: string;
  solution_steps?: DailySolutionSteps | null;
  post_id: number | null;
  my_progress: DailyStudentProgress | null;
};

export type DailyCalendarDay = {
  date: string;
  day: number;
  is_today: boolean;
  is_future: boolean;
  selectable: boolean;
  state: DailyAttemptStatus | "unscheduled" | "future";
  question_id: number | null;
  challenge_number?: number | null;
  topic: string;
  subject?: string;
  difficulty: string;
  is_sunday_supreme?: boolean;
};

export type DailyCalendarData = {
  today_colombo: string;
  countdown?: DailyMidnightCountdown;
  month_key: string;
  year: number;
  month: number;
  month_status: "in_progress" | "closed";
  selected_date: string;
  days: DailyCalendarDay[];
  streaks?: DailyStreakSummary;
  summary: {
    first_attempt_solves: number;
    practice_solves: number;
    attempted_days: number;
    scheduled_days: number;
  };
  my_badge: (Omit<MonthlySolverBadge, "id"> & { id?: string; certificate_code?: string }) | null;
  month_winners: {
    label: string;
    is_me: boolean;
    is_private: boolean;
    qualifying_count: number;
    certificate_code?: string;
  }[];
  selected_question: DailyChallengePublic | null;
};

export type DailySubmitResult = {
  ok: boolean;
  error?: string;
  format_code?: string;
  attempt_consumed: boolean;
  idempotent_replay?: boolean;
  question_id?: number;
  scheduled_date?: string;
  attempt_id?: number;
  attempt_number?: number;
  is_first_attempt?: boolean;
  is_live_day?: boolean;
  is_correct?: boolean;
  earned_tick?: boolean;
  assisted?: boolean;
  hints_used_count?: number;
  status?: DailyAttemptStatus;
  my_progress?: DailyStudentProgress;
  month_first_attempt_solves?: number;
  streaks?: DailyStreakSummary;
  newly_unlocked_achievements?: DailyAchievementItem[];
  feedback_en?: string;
  feedback_si?: string;
  message_en?: string;
  message_si?: string;
  solution_released?: boolean;
  solution_en?: string;
  solution_si?: string;
  solution_steps?: DailySolutionSteps | null;
};

export type DailyArchiveItem = {
  id: number;
  challenge_number: number;
  scheduled_date: string;
  is_today: boolean;
  subject: "pure" | "applied";
  chapter: string;
  subtopic: string;
  difficulty: string;
  estimated_minutes: number;
  title_en: string;
  title_si: string;
  prompt_en: string;
  prompt_si: string;
  equation_latex: string;
  is_sunday_supreme: boolean;
  solution_released: boolean;
  post_id: number | null;
  state: DailyAttemptStatus;
  attempt_count: number;
  bookmarked: boolean;
};

export type DailyArchiveData = {
  today_colombo: string;
  total: number;
  items: DailyArchiveItem[];
  filters: {
    chapters: string[];
    years: string[];
  };
};

export type DailyStudentAnalyticsData = {
  today_colombo: string;
  overview: {
    total_attempted: number;
    total_solved: number;
    total_first_attempt_correct: number;
    total_ticks: number;
    first_attempt_accuracy_pct: number;
    avg_solve_seconds: number | null;
    hints_used_total: number;
    current_first_attempt_streak: number;
    longest_first_attempt_streak: number;
    current_practice_streak: number;
    longest_practice_streak: number;
  };
  subject_breakdown: {
    pure: { attempted: number; solved: number; first_correct: number };
    applied: { attempted: number; solved: number; first_correct: number };
  };
  difficulty_breakdown: Record<string, { attempted: number; solved: number; first_correct: number }>;
  monthly_trend: { month_key: string; attempted: number; solved: number; ticks: number }[];
  strongest_chapters: { chapter: string; subject: string; attempted: number; solved: number; first_correct: number; accuracy_pct: number }[];
  weakest_chapters: { chapter: string; subject: string; attempted: number; solved: number; first_correct: number; accuracy_pct: number }[];
  recommendations: { kind: string; title_en: string; title_si: string; body_en: string; body_si: string }[];
  heatmap: { date: string; level: number; status: string; chapter: string; subject: string }[];
  achievements: DailyAchievementItem[];
  certificates: { month_key: string; year: number; month: number; qualifying_count: number; certificate_code: string; awarded_at: string }[];
};

export type AdminDailyQuestionRow = {
  id: number;
  scheduled_date: string;
  status: "draft" | "published" | "archived";
  topic: string;
  difficulty: "foundation" | "standard" | "challenge";
  title_en: string;
  title_si: string;
  prompt_en: string;
  prompt_si: string;
  equation_latex: string;
  notation_hint_en: string;
  notation_hint_si: string;
  hint_en: string;
  hint_si: string;
  answer_key: string;
  accepted_forms: string[];
  solution_en: string;
  solution_si: string;
  solution_released: boolean;
  linked_post_id: number | null;
  is_fixture: boolean;
  attempt_count: number;
  tick_count: number;
};

export type AdminDailyQuestionsData = {
  today_colombo: string;
  questions: AdminDailyQuestionRow[];
  closures: {
    month_key: string;
    year: number;
    month: number;
    winning_count: number;
    winner_count: number;
    finalized_at: string;
  }[];
};

export type PublicContentResponse = {
  mode: "published" | "preview";
  content: PublicAcademyContent;
  daily_question?: DailyQuestionScheduleItem | null;
  daily_question_date?: string;
  daily_challenge?: DailyChallengePublic | null;
  daily_challenge_date?: string;
  viewer_role?: string | null;
  classes?: PublicClassSummary[];
  published_at: string | null;
  has_unpublished_draft: boolean;
};
export type AdminPublicContentData = {
  published: PublicAcademyContent;
  draft: PublicAcademyContent;
  public_challenges?: PublicChallengeOption[];
  today_colombo?: string;
  has_unpublished_draft: boolean;
  published_at: string | null;
  updated_at: string | null;
};

export type InteractivePlotSlider = {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
};

export type TutorDiagramData =
  | {
      kind: "velocity-time";
      title: string;
      xLabel: string;
      yLabel: string;
      highlight: "positive" | "negative" | "both" | "none";
      points: { t: number; v: number; label: string }[];
      areas: { interval: string; value: string; sign: "positive" | "negative" }[];
      textEquivalent: string;
    }
  | {
      kind: "inclined-plane";
      title: string;
      angleLabel: string;
      assumptions?: string;
      forces: { symbol: string; label: string }[];
      textEquivalent: string;
    }
  | {
      kind: "interactive_plot";
      preset:
        | "quadratic_tangent"
        | "integral_power"
        | "integral_arctan"
        | "projectile"
        | "trig_wave"
        | "complex_plane";
      title_en: string;
      title_si: string;
      xLabel: string;
      yLabel: string;
      domain: [number, number];
      range: [number, number];
      shade?: { from: number; to: number };
      sliders: InteractivePlotSlider[];
      hint_only?: boolean;
    }
  | {
      kind: "dynamic_graph";
      title_en: string;
      title_si: string;
      xLabel: string;
      yLabel: string;
      domain: [number, number];
      range: [number, number];
      curves: {
        id: string;
        label: string;
        expr: string;
        expr_latex?: string;
        factored_str?: string;
        color: string;
        branches: [number, number][][];
        markers: { x: number; y: number; kind: string; label: string }[];
        holes: { x: number; y: number; x_str?: string; y_str?: string; label: string }[];
        vertical_asymptotes: { x: number; x_str?: string; label: string }[];
        horizontal_asymptotes?: { y: number; y_str?: string; label: string }[];
        domain_str?: string;
      }[];
      extra_markers?: { x: number; y: number; kind: string; label: string }[];
      summary_note?: string;
    }
  | {
      kind: "vertical_circle_diagram";
      title_en: string;
      title_si: string;
      u_label: string;
      theta_deg: number;
      cos_theta_label: string;
      q_norm: [number, number];
      h_norm: [number, number];
      vx_norm: number;
      vy_norm: number;
      h_max_label: string;
      delta_x_label: string;
      v_q_label: string;
      projectile_points: [number, number][];
    }
  | {
      kind: "unit_circle_diagram";
      title_en: string;
      title_si: string;
      radius: number;
      angle_deg: number;
      angle_label: string;
      cos_val: number;
      sin_val: number;
      identity_latex: string;
      textEquivalent: string;
    };

export type WorkingStepVerdict = {
  index: number;
  raw: string;
  status: "correct" | "clarify" | "error" | "unverified";
  note_en: string;
  note_si: string;
};

export type TutorCitation = {
  source_id: number;
  chunk_id?: number;
  title: string;
  subject_area: "pure" | "applied" | "general";
  topic: string;
  syllabus_version: string;
  language?: "en" | "si" | "both";
  page_or_section: string;
  page_number?: number;
  synthetic_example: boolean;
  relevance?: number;
  excerpt?: string;
};

export type TutorVerification = {
  status?: "verified" | "partial" | "explanation_only" | "unverified";
  auto_verified?: boolean;
  op?: string | null;
  method?: string;
  label_en?: string;
  label_si?: string;
  response_status?: "preparing" | "generating" | "continuing" | "complete" | "interrupted" | "cancelled" | "failed";
  done_reason?: string;
  continuation_segments?: number;
  incomplete_reasons?: string[];
  details?: {
    checked_operations?: string[];
    assumptions?: string[];
    roots_checked?: boolean;
    graph_matched?: boolean;
    verified_claims_count?: number;
    failed_claims_count?: number;
    unverified_note_en?: string;
    unverified_note_si?: string;
  } | null;
  result_latex?: string | null;
  domain?: string;
  units?: Record<string, string>;
  hint_only_guarded?: boolean;
  integrity_reason?: string | null;
  clarification_required?: boolean;
  missing_fields?: string[];
  first_unsupported_step?: string;
  teacher_judgment_note?: string;
  [key: string]: unknown;
};

export type TutorTurnDiagnostics = {
  request_id?: string;
  selected_provider?: string;
  actual_provider: string;
  actual_provider_label: string;
  actual_model_id: string;
  selected_route_target: string;
  route_reason: string;
  http_status?: number | null;
  error_category?: string;
  fallback_attempted?: boolean;
  fallback_result?: "not_needed" | "succeeded" | "failed" | string;
  fallback_reason: string;
  translation_pipeline: string;
  verification_status: string;
  continuation_segments: number;
  latency_ms: number;
  ttft_ms: number;
  input_tokens: number;
  output_tokens: number;
  tokens_per_sec: number;
  done_reason: string;
  quota_status?: string;
  suggested_recovery_action?: string;
  monetary_cost_usd: number;
  free_quota_remaining: {
    remaining_requests: number | null;
    limit_requests: number | null;
    remaining_tokens: number | null;
    limit_tokens: number | null;
    reset_requests: string | null;
  } | null;
};

export type TutorTurn = {
  id: number;
  role: "student" | "tutor";
  action: string;
  teaching_mode?: string;
  language: "auto" | "en" | "si" | "singlish" | "both";
  detected_language?: string;
  content: string;
  diagram: TutorDiagramData | null;
  verification: TutorVerification | null;
  verification_status?: "verified" | "partial" | "explanation_only" | "unverified";
  working_steps?: WorkingStepVerdict[];
  attachment_id?: number | null;
  feedback?: "" | "up" | "down";
  saved?: boolean;
  latency_ms?: number;
  ttft_ms?: number;
  tokens_per_sec?: number;
  model_used?: string;
  citations: TutorCitation[];
  provider_mode: string;
  hint_only_applied: boolean;
  response_status?: "preparing" | "generating" | "continuing" | "complete" | "interrupted" | "cancelled" | "failed";
  done_reason?: string;
  continuation_segments?: number;
  tokens_out?: number;
  prompt_tokens?: number;
  incomplete_reasons?: string[];
  unavailable?: boolean;
  original_prompt?: string;
  diagnostics?: TutorTurnDiagnostics | null;
  created: string;
};

export type TutorThreadSummary = {
  id: number;
  post_id: number | null;
  context_key: string;
  title: string;
  language: "auto" | "en" | "si" | "singlish" | "both";
  pinned?: boolean;
  teaching_mode?: string;
  response_lang?: string;
  daily_question_id?: number | null;
  created: string;
  updated: string;
};

export type TutorThreadsData = {
  provider: "local-demo" | "ollama" | "anthropic" | "openai" | "gemini";
  ai_mode?: "local" | "hybrid" | "cloud";
  text_model?: string;
  vision_model?: string;
  rag_enabled?: boolean;
  vision_enabled?: boolean;
  math_verify_enabled?: boolean;
  maintenance_mode?: boolean;
  hint_only_active: boolean;
  daily_used: number;
  daily_limit: number;
  threads: TutorThreadSummary[];
};

export type TutorThreadDetail = {
  thread: TutorThreadSummary;
  turns: TutorTurn[];
};

export type TutorAskResponse = {
  thread_id: number | null;
  request_id?: string;
  is_temporary?: boolean;
  student_turn_id: number | null;
  turn: TutorTurn;
};

export type AiAttachment = {
  id: number;
  filename: string;
  mime: string;
  byte_size: number;
  ocr_status: "pending" | "extracted" | "confirmed" | "failed";
  ocr_text: string;
  ocr_latex: string;
  ocr_notes: string;
  preview_url: string;
  created_at: string;
};

export type TutorMemoryBundle = {
  memory: {
    personalization_enabled: boolean;
    preferred_language: "auto" | "en" | "si" | "singlish" | "both";
    default_mode: string;
    remembered_notes: { id: string; text: string }[];
    weak_topics: string[];
  };
  stats: {
    total_threads: number;
    saved_count: number;
  };
  teaching_modes: { id: string; label_en: string; label_si: string; instruction: string }[];
  local_ai_online: boolean;
};

export type AdminAiDashboard = {
  env: {
    aiMode: string;
    aiProvider: string;
    cloudEnabled: boolean;
    spendingCapUsd: number;
    textModel: string;
    visionModel: string;
    maxConcurrency: number;
    numCtx: number;
    ollamaHost: string;
  };
  config: {
    provider: "local-demo" | "ollama" | "anthropic" | "openai" | "gemini";
    ai_mode: "local" | "hybrid" | "cloud";
    text_model: string;
    sinhala_model?: string;
    multilingual_strategy?: "auto_best" | "direct_multilingual" | "two_stage_translate";
    default_teaching_lang?: "auto" | "en" | "si" | "singlish";
    response_verbosity?: "concise" | "balanced" | "detailed";
    preferred_notation?: "sri_lankan_al" | "international_si" | "mixed_bilingual";
    vision_model: string;
    embed_model: string;
    max_concurrency: number;
    num_ctx: number;
    max_tokens: number;
    hint_only_global: boolean;
    maintenance_mode: boolean;
    math_verify_enabled: boolean;
    rag_enabled: boolean;
    vision_enabled: boolean;
    cloud_enabled: boolean;
    spending_cap_usd: number;
    monthly_cap_usd: number;
    per_student_daily_limit: number;
    timeout_ms: number;
    system_prompt_extra: string;
  };
  ollama: {
    reachable: boolean;
    host: string;
    models: { name: string; size_gb: number; parameter_size: string; quantization: string; family: string; digest: string }[];
    running: { name: string; size_vram_mb: number; expires_at: string }[];
    error?: string;
  };
  gpu: {
    available: boolean;
    name: string;
    memory_total_mib: number;
    memory_used_mib: number;
    memory_free_mib: number;
    utilization_pct: number;
    temperature_c: number;
  };
  sympy: { ok: boolean; sympy_version?: string; pypdf_version?: string; error?: string };
  nmtStatus?: { ok?: boolean; available?: boolean; loaded?: boolean; model?: string };
  providerDashboard?: {
    day: string;
    monetary_expenditure_usd: number;
    spending_cap_usd: number;
    paid_fallback_enabled: boolean;
    paid_cloud_enabled?: boolean;
    free_external_enabled?: boolean;
    provider_mode: "local_only" | "free_cloud" | "auto_free_hybrid";
    effective_config?: {
      provider_mode: "local_only" | "free_cloud" | "auto_free_hybrid";
      config_source: "database" | "environment" | "default";
      db_provider_mode: string | null;
      env_provider_mode: string | null;
      preferred_sinhala_provider: string;
      preferred_english_provider: string;
      emergency_external_disabled: boolean;
      paid_cloud_enabled: boolean;
      free_external_enabled: boolean;
      updated_at: string | null;
    };
    emergency_external_disabled: boolean;
    preferred_sinhala_provider: string;
    preferred_english_provider: string;
    student_free_daily_limit: number;
    student_free_minute_limit: number;
    global_free_daily_cap: number;
    max_prompt_chars: number;
    max_response_tokens: number;
    allowed_external_categories: string[];
    total_daily_requests: number;
    total_external_daily_requests: number;
    providers: {
      id: string;
      label: string;
      tier: string;
      cost_usd: number;
      configured: boolean;
      requires_api_key: boolean;
      env_var: string | null;
      requires_payment_method: boolean;
      auto_charges: boolean;
      sri_lanka_available: boolean;
      allow_under_18: boolean;
      trains_on_data: boolean;
      data_retention: string;
      docs_url: string;
      console_url: string | null;
      reset_period: string;
      active_model: string;
      connection_status: string;
      provider_available?: boolean;
      provider_enabled?: boolean;
      provider_selected?: boolean;
      provider_actually_used_today?: boolean;
      quota_status?: string;
      privacy_policy_status?: string;
      backoff_remaining_ms: number;
      daily_requests: number;
      daily_cap_conservative: number;
      remaining_daily_quota: number;
      live_rate_limits?: {
        limit_requests: number | null;
        remaining_requests: number | null;
        reset_requests: string | null;
        limit_tokens: number | null;
        remaining_tokens: number | null;
        reset_tokens: string | null;
        observed_at: string;
        model?: string;
      } | null;
      daily_input_tokens: number;
      daily_output_tokens: number;
      daily_rate_limit_hits: number;
      daily_errors: number;
      avg_latency_ms: number;
      last_success_at: string | null;
      last_error_at: string | null;
      last_error_code: string;
    }[];
    recent_failures: {
      id: number;
      provider_id: string;
      model: string;
      status: string;
      error_code: string;
      error_message: string;
      route_reason: string;
      created_at: string;
    }[];
  };
  queue: {
    active: number;
    queued: number;
    max_concurrency: number;
    active_model: string | null;
    completed: number;
    failed: number;
    cancelled: number;
    timeouts: number;
    peakQueueDepth: number;
  };
  metrics: {
    total_requests: number;
    requests_24h: number;
    ok_count: number;
    fallback_count: number;
    error_count: number;
    avg_latency_ms: number;
    avg_ttft_ms: number;
    avg_tok_per_sec: number;
    verified_count: number;
    rag_grounded_count: number;
    total_cost_usd: number;
  };
  feedbackSummary: { thumbs_up: number; thumbs_down: number; saved_total: number };
  recentFeedback: {
    id: number;
    feedback: "up" | "down";
    feedback_note: string;
    teaching_mode: string;
    language: string;
    verification_status: string;
    model_used: string;
    snippet: string;
    created: string;
    student_login: string;
    student_name: string;
  }[];
  modeBreakdown: { teaching_mode: string; n: number }[];
  langBreakdown: { language: string; n: number }[];
  ragStats: { total_chunks: number; indexed_sources: number };
  glossary: {
    id: number;
    category: string;
    subject?: string;
    chapter?: string;
    term_en: string;
    term_si: string;
    alt_terms?: string;
    singlish_aliases: string;
    symbol: string;
    explanation_en: string;
    explanation_si: string;
    usage_example_si?: string;
    provenance?: string;
    review_status?: "approved" | "pending_review" | "rejected";
  }[];
  teachingExamples?: {
    id: number;
    topic: string;
    language: "si" | "en" | "singlish" | "both";
    style_tag: string;
    prompt_sample: string;
    approved_response: string;
    notes: string;
    approved: boolean;
    author_login?: string | null;
    updated_at: string;
  }[];
  singlishPhrases?: {
    id: number;
    phrase: string;
    normalized_en: string;
    intent_hint: string;
    example_si: string;
    active: boolean;
  }[];
  languageReviews?: {
    id: number;
    turn_id: number | null;
    student_prompt: string;
    generated_response: string;
    corrected_response: string;
    language: string;
    model_used: string;
    issue_type: string;
    reported_term: string;
    preferred_term: string;
    quality_flags_json: { code: string; detail: string }[];
    status: "open" | "reviewed" | "saved_as_example" | "dismissed";
    review_note: string;
    reviewer_login?: string | null;
    created_at: string;
  }[];
  recentSinhalaTurns?: {
    id: number;
    language: string;
    model_used: string;
    verification_status: string;
    latency_ms: number;
    created: string;
    content_preview: string;
    student_prompt: string | null;
  }[];
  recentLogs: {
    id: number;
    provider: string;
    model: string;
    teaching_mode: string;
    language: string;
    status: string;
    ttft_ms: number;
    latency_ms: number;
    tokens_out: number;
    tokens_per_sec: number;
    verification_status: string;
    rag_hits: number;
    cost_usd: number;
    error_code: string;
    student_login: string | null;
    created_at: string;
  }[];
};

export async function streamTutor(
  body: Record<string, unknown>,
  handlers: {
    onMeta?: (data: Record<string, unknown>) => void;
    onStage?: (stage: { stage: string; label_en: string; label_si: string }) => void;
    onCitations?: (citations: TutorCitation[]) => void;
    onDiagram?: (diagram: TutorDiagramData) => void;
    onVerification?: (data: Record<string, unknown>) => void;
    onToken?: (token: string) => void;
    onDone?: (data: TutorAskResponse) => void;
    onError?: (err: { code: string; message: string }) => void;
  },
  signal?: AbortSignal,
): Promise<TutorAskResponse | null> {
  const res = await fetch("/api/tutor-stream", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    ...(signal ? { signal } : {}),
  });
  if (!res.ok || !res.body) {
    const errJson = await res.json().catch(() => ({ error: "unavailable" }));
    throw Error(errJson.error || errJson.code || "unavailable");
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let finalData: TutorAskResponse | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let sep;
    while ((sep = buf.indexOf("\n\n")) !== -1) {
      const block = buf.slice(0, sep);
      buf = buf.slice(sep + 2);
      let evt = "message";
      let dataStr = "";
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) evt = line.slice(6).trim();
        else if (line.startsWith("data:")) dataStr += line.slice(5).trim();
      }
      if (!dataStr) continue;
      try {
        const parsed = JSON.parse(dataStr);
        if (evt === "meta") handlers.onMeta?.(parsed);
        else if (evt === "stage") handlers.onStage?.(parsed);
        else if (evt === "citations") handlers.onCitations?.(parsed.citations || []);
        else if (evt === "diagram") handlers.onDiagram?.(parsed.diagram);
        else if (evt === "verification") handlers.onVerification?.(parsed);
        else if (evt === "token") handlers.onToken?.(parsed.token || "");
        else if (evt === "done") {
          finalData = parsed as TutorAskResponse;
          handlers.onDone?.(finalData);
        } else if (evt === "error") {
          handlers.onError?.(parsed);
        }
      } catch {
        // ignore malformed SSE chunk
      }
    }
  }
  return finalData;
}

export type TutorSourceDetail = {
  id: number;
  title: string;
  subject_area: "pure" | "applied";
  topic: string;
  syllabus_version: string;
  language: "en" | "si" | "both";
  page_or_section: string;
  synthetic_example: boolean;
  content: string;
};

export type AdminTutorSource = {
  id: number;
  title: string;
  subject_area: "pure" | "applied";
  topic: string;
  syllabus_version: string;
  language: "en" | "si" | "both";
  page_or_section: string;
  access_scope: "public" | "academy" | "course_month" | "paper_batch";
  course_month: number | null;
  paper_batch: number | null;
  paper_id: number | null;
  is_marking_scheme: boolean;
  release_at: string;
  synthetic_example: boolean;
  content: string;
  ocr_uncertain: boolean;
  ocr_notes: string;
  status: "draft" | "published" | "withdrawn";
  created_by_login: string;
  reviewed_by_login: string | null;
  month_name: string | null;
  batch_title: string | null;
  updated_at: string;
};

export type AdminTutorData = {
  config: {
    provider: "local-demo" | "anthropic" | "openai";
    hint_only_global: boolean;
    monthly_cap_usd: number;
    per_student_daily_limit: number;
    timeout_ms: number;
  };
  usage: {
    total_requests: number;
    month_spend_usd: number;
  };
  sources: AdminTutorSource[];
  sourceHistory: {
    id: number;
    source_id: number;
    actor_login: string;
    action: string;
    note: string;
    created: string;
  }[];
  errorReports: {
    id: number;
    turn_id: number;
    student_login: string;
    student_name: string;
    reason: string;
    student_prompt: string;
    tutor_response: string;
    verification_snapshot: string;
    status: "open" | "reviewed" | "corrected" | "dismissed";
    reviewer_login: string | null;
    resolution_note: string;
    created: string;
  }[];
  paperBatches: {
    id: number;
    title: string;
    tutor_hint_only: boolean;
  }[];
};

export type StudentSettingsRecord = {
  theme_mode: "light" | "dark" | "system";
  language: "en" | "si";
  reduce_motion: boolean;
  data_saver: boolean;
  density: "comfortable" | "compact";
  is_private_account: boolean;
  allow_search_discovery: boolean;
  allow_follow_requests: boolean;
  show_school: boolean;
  show_batch: boolean;
  show_followers_list: boolean;
  show_achievements: boolean;
  allow_academic_comparison: boolean;
  show_activity_status: boolean;
  notify_announcements: boolean;
  notify_lessons: boolean;
  notify_papers: boolean;
  notify_schemes: boolean;
  notify_results: boolean;
  notify_messages: boolean;
  notify_daily_challenge: boolean;
  notify_followers: boolean;
  notify_follow_requests: boolean;
  notify_reactions_comments: boolean;
  notify_achievements: boolean;
};

export type ProfileCredentialItem = {
  id: string;
  title: string;
  issuer: string;
  year: string;
  note: string;
};

export type SettingsBundle = {
  account: {
    id: string;
    login: string;
    role: string;
    name: string;
    email: string;
    verified: boolean;
    username: string | null;
    bio: string;
    school: string;
    exam_year: number | null;
    batch_label: string;
    phone: string;
    district: string;
    academic_interests: string;
    favorite_topics: string;
    learning_goals: string;
    qualifications: ProfileCredentialItem[];
    certificates: ProfileCredentialItem[];
    self_achievements: ProfileCredentialItem[];
    leaderboard_opt_in: boolean;
    leaderboard_alias: string;
    has_avatar: boolean;
    has_cover: boolean;
    avatar_position: string;
    cover_position: string;
    mfa_enabled: boolean;
    deactivation_requested_at: string | null;
    deactivation_reason: string;
  };
  settings: StudentSettingsRecord;
  sessions: {
    id: string;
    is_current: boolean;
    created_at: string;
    expires: string;
    user_agent: string;
  }[];
  blocked: {
    id: string;
    name: string;
    username: string;
    batch_label: string;
    has_avatar: boolean;
    created_at: string;
  }[];
  support_tickets: {
    id: number;
    category: "problem" | "inappropriate" | "admin_contact";
    subject: string;
    status: string;
    created_at: string;
  }[];
};

export type StudentSearchItem = {
  id: string;
  name: string;
  username: string;
  batch_label: string;
  has_avatar: boolean;
  avatar_position: string;
  is_private: boolean;
  follow_status: "none" | "following" | "requested";
  follows_me: boolean;
  badges: { code: string; source: string; title_en: string; title_si: string }[];
};

export type StudentSearchResponse = {
  query: string;
  has_more: boolean;
  next_offset: number | null;
  results: StudentSearchItem[];
};

export type StudentBadgeRecord = {
  id: number;
  code: string;
  source: "platform" | "teacher_verified";
  title_en: string;
  title_si: string;
  description_en: string;
  description_si: string;
  earned_at: string;
};

export type StudentPersonalBests = {
  highest_paper_pct: number | null;
  highest_quiz_pct: number | null;
  best_monthly_avg: number | null;
  current_average: number | null;
  current_quiz_average: number | null;
  highest_rolling_avg: number | null;
  most_improved_topic: { topic: string; delta: number } | null;
  strongest_topic: { topic: string; avg_pct: number } | null;
  completed_papers: number;
  completed_quizzes: number;
  daily_solved: number;
  first_attempt_solves: number;
  first_attempt_accuracy_pct: number | null;
  current_streak: number;
  longest_streak: number;
  total_study_hours: number;
  total_study_seconds: number;
  improvement_delta: number | null;
};

export type HeatmapDay = {
  date: string;
  study_minutes: number;
  daily_attempts: number;
  earned_tick: boolean;
  papers: number;
  posts: number;
  score: number;
  level: 0 | 1 | 2 | 3 | 4;
};

export type StudentProfileBundle = {
  is_owner: boolean;
  can_view_details: boolean;
  can_compare: boolean;
  viewer_allows_comparison: boolean;
  target_allows_comparison: boolean;
  follow_status: "none" | "following" | "requested";
  follows_me: boolean;
  profile: {
    id: string;
    login?: string;
    name: string;
    username: string;
    bio: string;
    school: string;
    exam_year: number | null;
    batch_label: string;
    academic_interests: string;
    favorite_topics: string;
    learning_goals: string;
    qualifications: ProfileCredentialItem[];
    certificates: ProfileCredentialItem[];
    self_achievements: ProfileCredentialItem[];
    has_avatar: boolean;
    has_cover: boolean;
    avatar_position: string;
    cover_position: string;
    is_private: boolean;
    show_followers_list: boolean;
    show_achievements: boolean;
    last_active_at: string | null;
    leaderboard_opt_in?: boolean;
    leaderboard_alias?: string;
  };
  stats: {
    posts: number;
    followers: number;
    following: number;
    pending_requests: number;
  };
  posts: {
    id: number;
    kind: string;
    title: string;
    body: string;
    topic: string;
    audience: string;
    created_at: string;
    reaction_count: number;
    reply_count: number;
  }[];
  saved_posts: {
    id: number;
    kind: string;
    title: string;
    body: string;
    topic: string;
    created_at: string;
    author_name: string;
  }[];
  enrolled_classes: {
    id: number;
    title: string;
    batch_name: string;
    month_label: string;
    starts: string;
    ends: string;
  }[];
  resources: {
    id: number;
    title: string;
    batch_title: string;
    assessment_window: string;
    paper_released: boolean;
    scheme_released: boolean;
  }[];
  marks: ProfileMark[];
  quizzes: {
    id: number;
    quiz_id: number;
    quiz_title: string;
    topic: string;
    assessment_window: string;
    paper_batch: number;
    max_marks: number;
    status: string;
    score: number | null;
    percentage: number | null;
    submitted_at: string;
    graded_at: string | null;
  }[];
  monthly_averages: { month_key: string; avg_pct: number; assessments: number }[];
  topic_radar_ready: boolean;
  topic_accuracy: ProfileTopicAccuracy[];
  milestones: ProfileMilestone[];
  monthly_solver_badges: MonthlySolverBadge[];
  badges: StudentBadgeRecord[];
  personal_bests: StudentPersonalBests | null;
  heatmap: HeatmapDay[];
};

export type SocialConnectionsBundle = {
  followers: {
    id: string;
    name: string;
    username: string;
    batch_label: string;
    has_avatar: boolean;
    follow_status: "none" | "following" | "requested";
  }[];
  following: {
    id: string;
    name: string;
    username: string;
    batch_label: string;
    has_avatar: boolean;
    follow_status: "none" | "following" | "requested";
  }[];
  pending_requests: {
    id: string;
    name: string;
    username: string;
    batch_label: string;
    has_avatar: boolean;
    created_at: string;
  }[];
};

export type StudentCompareBundle = {
  comparable: boolean;
  shared_paper_count: number;
  shared_batches: { id: number; title: string; active_window: string }[];
  same_cohort: boolean;
  note_en: string;
  note_si: string;
  me: {
    id: string;
    name: string;
    username: string;
    batch_label: string;
    has_avatar: boolean;
    paper_avg: number | null;
    quiz_avg: number | null;
    improvement_delta: number | null;
    streak: number;
    first_attempt_accuracy_pct: number | null;
    completed_papers: number;
    earned_badges_count: number;
  };
  peer: {
    id: string;
    name: string;
    username: string;
    batch_label: string;
    has_avatar: boolean;
    paper_avg: number | null;
    quiz_avg: number | null;
    improvement_delta: number | null;
    streak: number;
    first_attempt_accuracy_pct: number | null;
    completed_papers: number;
    earned_badges_count: number;
  };
  topics: { topic: string; me_pct: number | null; peer_pct: number | null }[];
};

export type StudyLap = {
  index: number;
  elapsed_ms: number;
  split_ms: number;
  recorded_at: string;
};

export type StudyDashboardData = {
  server_now: string;
  session_started_at: string;
  totals: {
    today_colombo: string;
    today_seconds: number;
    week_seconds: number;
    month_seconds: number;
    total_seconds: number;
  };
  timer: {
    mode: "timer" | "stopwatch";
    timer_duration_sec: number;
    timer_remaining_sec: number;
    timer_running: boolean;
    timer_ends_at: string | null;
    stopwatch_elapsed_ms: number;
    stopwatch_running: boolean;
    stopwatch_started_at: string | null;
    stopwatch_laps: StudyLap[];
    sound_enabled: boolean;
    notify_enabled: boolean;
  };
  recent_sessions: {
    id: number;
    kind: "timer" | "stopwatch";
    label: string;
    duration_sec: number;
    laps: StudyLap[];
    created_at: string;
  }[];
};

// =========================================================================
// ACADEMIC LEARNING EXPERIENCE REDESIGN TYPES (v18)
// =========================================================================
export type EnrollmentCategoryItem = {
  key: string;
  course_type: "theory" | "paper";
  exam_year: number | null;
  title_en: string;
  title_si: string;
  subtitle_en: string;
  subtitle_si: string;
  cover_image: string;
  accent: string;
  offering_count: number;
  open_count: number;
  approved_count: number;
};

export type EnrollmentOfferingItem = {
  id: number;
  course: number;
  category_key: string;
  course_type: "theory" | "paper";
  exam_year: number;
  calendar_year: number;
  month_number: number;
  name: string;
  course_name: string;
  batch_name: string;
  price: number;
  instructions: string;
  schedule_summary: string;
  starts: string;
  ends: string;
  enrollment_open: boolean;
  linked_paper_batch: number | null;
  cover_image: string;
  lesson_count: number;
  resource_count: number;
  is_current_month: boolean;
  state: "available" | "upcoming" | "pending" | "requested" | "more_info" | "approved" | "rejected" | "revoked" | "expired" | "closed";
  enrollment: {
    id: number;
    status: string;
    note: string;
    reference_code: string;
    amount_paid: number;
    payment_date: string | null;
    payment_method: string;
    bank_reference: string;
    depositor_name: string;
    student_note: string;
    slip_mime: string;
    slip_filename: string;
    reviewed: string | null;
    created_at: string;
  } | null;
};

export type EnrollmentCatalogData = {
  colombo: { today: string; year: number; month: number };
  student: { id: string; login: string; name: string; batch_label: string };
  bank: {
    bank_name: string;
    account_holder: string;
    account_number: string;
    branch: string;
    instructions_en: string;
    instructions_si: string;
  };
  categories: EnrollmentCategoryItem[];
  paper_batches: {
    id: number;
    exam_year: number;
    class_name: string;
    title: string;
    category_key: string;
    cover_image: string;
    active_window: string;
    access_mode: "batch" | "monthly";
  }[];
  offerings: EnrollmentOfferingItem[];
};

export type MyClassCardItem = {
  id: number;
  name: string;
  course_name: string;
  batch_name: string;
  course_type: "theory" | "paper";
  exam_year: number;
  calendar_year: number;
  month_number: number;
  cover_image: string;
  schedule_summary: string;
  starts: string;
  ends: string;
  total_lessons: number;
  completed_lessons: number;
  progress_pct: number;
  last_lesson_id: number | null;
  last_lesson_title: string;
  status: "active" | "completed" | "expired";
};

export type MyClassesData = {
  colombo: { today: string; year: number; month: number };
  classes: MyClassCardItem[];
};

export type ClassroomData = {
  classroom: {
    id: number;
    name: string;
    course_name: string;
    batch_name: string;
    course_type: "theory" | "paper";
    exam_year: number;
    calendar_year: number;
    month_number: number;
    starts: string;
    ends: string;
    schedule_summary: string;
    cover_image: string;
    progress_pct: number;
    completed_lessons: number;
    total_lessons: number;
  };
  lessons: {
    id: number;
    title: string;
    body: string;
    video_id: string;
    embed_url: string;
    thumbnail_url: string;
    watched_seconds: number;
    duration_seconds: number;
    completed: boolean;
    last_accessed_at: string | null;
  }[];
  tutes: ClassroomResourceItem[];
  notes: ClassroomResourceItem[];
  live_classes: {
    id: number;
    title: string;
    description: string;
    starts_at: string;
    duration_minutes: number;
    platform: "youtube" | "zoom" | "meet";
    meeting_url: string;
    joining_instructions: string;
    recording_url: string;
    youtube_embed_id: string;
    recording_embed_id: string;
  }[];
  forum: {
    id: number;
    author: string;
    author_name: string;
    author_username: string | null;
    author_role: string;
    author_has_avatar: boolean;
    title: string;
    body: string;
    topic: string;
    pinned: boolean;
    closed: boolean;
    accepted_reply_id: number | null;
    has_media: boolean;
    like_count: number;
    liked: boolean;
    bookmarked: boolean;
    created_at: string;
    replies: {
      id: number;
      author: string;
      author_name: string;
      author_role: string;
      body: string;
      endorsed: boolean;
      accepted: boolean;
      created_at: string;
    }[];
  }[];
  announcements: {
    id: number;
    title: string;
    body: string;
    pinned: boolean;
    author_name: string | null;
    created_at: string;
  }[];
  quizzes: {
    id: number;
    title: string;
    topic: string;
    difficulty: string;
    max_marks: number;
    duration_minutes: number;
    opens_at: string | null;
    closes_at: string | null;
    manual_start: boolean;
    teacher_started: boolean;
    password_required: boolean;
  }[];
  assignments: {
    id: number;
    title: string;
    topic: string;
    deadline_at: string | null;
    max_marks: number;
    allow_late: boolean;
    allow_resubmit: boolean;
  }[];
};

export type ClassroomResourceItem = {
  id: number;
  kind: "tute" | "note";
  title: string;
  topic: string;
  description: string;
  file_mime: string;
  file_filename: string;
  file_size: number;
  page_count: number | null;
  allow_download: boolean;
  created_at: string;
};

export type PapersOverviewData = {
  batches: {
    id: number;
    exam_year: number;
    class_name: string;
    title: string;
    category_key: string;
    cover_image: string;
    bundled_month: number | null;
    bundled_month_name: string | null;
    active_window: string;
    access_mode: "batch" | "monthly";
    paper_count: number;
    status: "approved" | "bundled" | "pending" | "rejected" | "revoked" | "none";
    note: string;
    reviewed: string | null;
  }[];
  papers: {
    id: number;
    paper_batch: number;
    batch_title: string;
    exam_year: number;
    class_name: string;
    paper_number: number;
    paper_number_label: string;
    paper_type: string;
    title: string;
    topic: string;
    assessment_window: string;
    max_marks: number;
    duration_minutes: number;
    allow_download: boolean;
    paper_release_at: string;
    paper_status: "available" | "upcoming" | "awaiting_approval";
    scheme_uploaded: boolean;
    scheme_release_at: string | null;
    scheme_status: "available" | "upcoming" | "awaiting_approval" | "none";
    bookmarked: boolean;
    mark_status: string | null;
    mark_score: number | null;
  }[];
};

export type QuizQuestionItem = {
  id: string;
  type:
    | "mcq_single"
    | "mcq_multi"
    | "true_false"
    | "numerical"
    | "exact_math"
    | "short_text"
    | "structured"
    | "handwritten"
    | "essay";
  prompt: string;
  prompt_si?: string;
  marks: number;
  options?: string[];
  diagram_url?: string;
  allow_upload?: boolean;
  subparts?: { label: string; prompt: string; marks: number }[];
  correct_answer?: unknown;
  explanation?: string;
};

export type QuizDashboardItem = {
  id: number;
  group_label: string;
  month: number | null;
  month_name: string;
  paper_batch: number | null;
  paper_batch_title: string;
  title: string;
  description: string;
  instructions: string;
  topic: string;
  difficulty: "foundation" | "standard" | "challenge";
  question_count: number;
  max_marks: number;
  pass_marks: number;
  duration_minutes: number;
  opens_at: string | null;
  closes_at: string | null;
  max_attempts: number;
  attempts_used: number;
  password_required: boolean;
  manual_start: boolean;
  teacher_started: boolean;
  closed_manually: boolean;
  results_published: boolean;
  allow_review: boolean;
  counts_for_leaderboard: boolean;
  status: "upcoming" | "waiting_teacher" | "available" | "in_progress" | "submitted" | "graded" | "overdue";
  active_attempt_id: number | null;
  latest_attempt: {
    id: number;
    attempt_number: number;
    status: string;
    submitted_at: string | null;
    deadline_at: string;
    receipt_code: string;
    score: number | null;
    teacher_feedback: string;
  } | null;
};

export type AssignmentDashboardItem = {
  id: number;
  group_label: string;
  month: number | null;
  month_name: string;
  paper_batch: number | null;
  title: string;
  description: string;
  topic: string;
  instructions: string;
  marking_criteria: string;
  has_attachment: boolean;
  attachment_filename: string;
  deadline_at: string | null;
  max_marks: number;
  allowed_types: string;
  max_file_mb: number;
  allow_late: boolean;
  allow_resubmit: boolean;
  results_published: boolean;
  status: "available" | "in_progress" | "submitted" | "graded" | "overdue";
  submission: {
    id: number;
    status: string;
    note: string;
    file_filename: string;
    file_size: number;
    submission_count: number;
    submitted_at: string | null;
    is_late: boolean;
    receipt_code: string;
    score: number | null;
    feedback: string;
    has_corrected_file: boolean;
    corrected_filename: string;
  } | null;
};

export type AssessmentsDashboardData = {
  groups: string[];
  quizzes: QuizDashboardItem[];
  assignments: AssignmentDashboardItem[];
};

export type QuizAttemptBundle = {
  attempt: {
    id: number;
    quiz_id: number;
    attempt_number: number;
    status: "in_progress" | "submitted" | "auto_submitted" | "graded";
    answers: Record<string, unknown>;
    flagged: string[];
    started_at: string;
    deadline_at: string;
    submitted_at: string | null;
    remaining_seconds: number;
    version: number;
    receipt_code: string;
    score: number | null;
    needs_manual_grading: boolean;
    teacher_feedback: string;
  };
  quiz: {
    id: number;
    title: string;
    topic: string;
    instructions: string;
    max_marks: number;
    pass_marks: number;
    duration_minutes: number;
    results_published: boolean;
    show_results_immediately: boolean;
    allow_review: boolean;
  };
  questions: QuizQuestionItem[];
};
