export type Account = {
  id?: string;
  login: string;
  name: string;
  role: string;
};

export type Brand = {
  name: string;
  tagline: string;
};

export type MonthItem = {
  id: number;
  name: string;
  course_name: string;
  batch_name: string;
  price: number;
  instructions: string;
  starts: string;
  ends: string;
};

export type EnrollmentItem = {
  id: number;
  month: number;
  name?: string;
  month_name?: string;
  status: string;
  note: string;
  amount?: number;
  instructions?: string;
  reviewed?: string | null;
};

export type LessonSummary = {
  id: number;
  title: string;
  month_name: string;
  has_video: boolean;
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

export type StudentData = {
  catalog: MonthItem[];
  requests: EnrollmentItem[];
  lessons: LessonSummary[];
};

export type StudentPaperBatch = {
  id: number;
  exam_year: number;
  class_name: string;
  title: string;
  active_window: string;
  status: "none" | "pending" | "approved" | "rejected" | "revoked" | "bundled";
  note: string;
};

export type StudentPaperItem = {
  id: number;
  paper_batch: number;
  batch_title: string;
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

export type LeaderboardEntry = {
  rank: number;
  label: string;
  avg_pct: number;
  papers_counted: number;
  is_me: boolean;
};

export type LeaderboardBoard = {
  batch_id: number;
  batch_title: string;
  active_window: string;
  leaderboard_enabled: boolean;
  entries: LeaderboardEntry[];
};

export type LeaderboardData = {
  opt_in: boolean;
  alias: string;
  boards: LeaderboardBoard[];
};

export type CommunityReply = {
  id: number;
  post: number;
  author_name: string;
  author_role: string;
  is_mine: boolean;
  body: string;
  language: "en" | "si" | "both";
  is_worked_solution: boolean;
  endorsed: boolean;
  endorsed_by_login: string | null;
  endorsed_at: string | null;
  needs_re_review: boolean;
  status: string;
  staff_edited: boolean;
  edited_at: string | null;
  created: string;
  updated: string;
};

export type CommunityPost = {
  id: number;
  kind: string;
  audience: "public" | "academy" | "batch";
  paper_batch?: number | null;
  batch_title: string | null;
  topic: string;
  language?: "en" | "si" | "both";
  title: string;
  body: string;
  hint: string;
  solution: string;
  has_media?: boolean;
  media_mime?: string;
  media_size?: number;
  video_duration_sec?: number | null;
  has_poster?: boolean;
  media_status?: "ready" | "processing";
  author_name: string;
  author_role?: string;
  is_mine?: boolean;
  staff_edited?: boolean;
  external_url?: string;
  external_creator?: string;
  external_source_name?: string;
  source_badge?: string;
  external_popularity_badge?: string;
  source_verified: boolean;
  trending_in_batch?: boolean;
  why_recommended?: string;
  why_factors?: string[];
  content_format?: string;
  subject_category?: string;
  media_format?: string;
  cached_media_id?: number | null;
  cached_media_url?: string;
  external_youtube_id?: string;
  media_credit?: {
    photographer?: string;
    publisher?: string;
    license?: string;
    attribution_text?: string;
    is_illustrative?: boolean;
  };
  summary_en?: string;
  summary_si?: string;
  discussion_prompt?: string;
  guess_prompt?: string;
  guess_reveal?: string;
  is_evergreen?: boolean;
  pinned?: boolean;
  poll?: {
    options: { index: number; label: string; votes: number; pct: number }[];
    total_votes: number;
    my_vote: number | null;
  } | null;
  created: string;
  updated?: string;
  bookmarked: boolean;
  reactions: {
    like: { count: number; mine: boolean };
    insightful: { count: number; mine: boolean };
    helpful: { count: number; mine: boolean };
  };
  replies?: CommunityReply[];
};

export type FeedData = {
  tab?: "for_you" | "following" | "latest" | "problems" | "saved";
  sort: "latest" | "recommended";
  eligible_batches?: { id: number; title: string }[];
  trending_supported?: boolean;
  posts: CommunityPost[];
  next_cursor?: string | null;
  has_more?: boolean;
  total_available?: number;
  session_id?: string;
  snapshot_at?: string;
  server_time?: string;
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
};

export type GroupMessagesData = {
  group: {
    id: number;
    name: string;
    mode: "announcement" | "discussion";
    batch_title: string;
    muted?: boolean;
    can_post: boolean;
  };
  highlighted_notice_id?: number | null;
  pinned: { id: number; body: string; created: string; author_name: string }[];
  messages: {
    id: number;
    body: string;
    pinned: boolean;
    created: string;
    author_name: string;
    author_role: string;
    is_mine: boolean;
  }[];
};

export type NotificationItem = {
  id: number;
  kind: string;
  title: string;
  body: string;
  link: string;
  group_id: number | null;
  message_id?: number | null;
  read: boolean;
  created: string;
};

export type NotificationsData = {
  unread: number;
  push_registered?: boolean;
  push_devices?: { id: number; platform: "web" | "android" | "ios"; device_id: string; updated_at: string }[];
  items: NotificationItem[];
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
  max_marks: number;
  status: "scored" | "absent" | "exempt" | "ungraded";
  score: number | null;
  percentage: number | null;
  batch_avg_pct: number | null;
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

export type DailyAttemptStatus =
  | "unattempted"
  | "first_attempt_correct"
  | "practice_solved"
  | "attempted";

export type DailyStudentProgress = {
  status: DailyAttemptStatus;
  attempt_count: number;
  earned_tick: boolean;
  first_attempt_correct: boolean;
  solved_in_practice: boolean;
};

export type DailyHintItem = {
  level: number;
  label_en: string;
  label_si: string;
  text_en: string;
  text_si: string;
};

export type DailyChallengePublic = {
  id: number;
  challenge_number?: number;
  scheduled_date: string;
  is_today: boolean;
  is_live_day: boolean;
  is_archived: boolean;
  subject?: "pure" | "applied";
  chapter?: string;
  topic: string;
  difficulty: "foundation" | "medium" | "hard" | "very_hard" | "supreme" | "standard" | "challenge";
  estimated_minutes?: number;
  is_sunday_supreme?: boolean;
  title_en: string;
  title_si: string;
  prompt_en: string;
  prompt_si: string;
  equation_latex: string;
  notation_hint_en: string;
  notation_hint_si: string;
  required_unit?: string;
  answer_type?: string;
  hint_en: string;
  hint_si: string;
  hints_count?: number;
  unlocked_hints?: DailyHintItem[];
  bookmarked?: boolean;
  solution_released: boolean;
  solution_en: string;
  solution_si: string;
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
  difficulty: string;
  is_sunday_supreme?: boolean;
};

export type DailyCalendarData = {
  today_colombo: string;
  countdown?: {
    next_midnight_iso: string;
    server_now: string;
    seconds_until_next_challenge: number;
  };
  month_key: string;
  year: number;
  month: number;
  month_status: "in_progress" | "closed";
  selected_date: string;
  days: DailyCalendarDay[];
  streaks?: {
    first_attempt: { current: number; longest: number };
    practice: { current: number; longest: number };
  };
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
  }[];
  selected_question: DailyChallengePublic | null;
};

export type MobileStudentSearchItem = {
  id: string;
  name: string;
  username: string;
  batch_label: string;
  follow_status: "none" | "following" | "requested";
};

export type MobileSettingsBundle = {
  account: {
    id: string;
    name: string;
    username: string | null;
    bio: string;
    school: string;
    batch_label: string;
    leaderboard_opt_in: boolean;
    leaderboard_alias: string;
  };
  settings: {
    theme_mode: "light" | "dark" | "system";
    language: "en" | "si";
    is_private_account: boolean;
    allow_search_discovery: boolean;
    allow_academic_comparison: boolean;
  };
};

export type MobileSocialStats = {
  stats: { posts: number; followers: number; following: number };
  personal_bests: { total_study_hours: number; longest_streak: number } | null;
};

export type DailySubmitResult = {
  ok: boolean;
  error?: string;
  format_code?: string;
  attempt_consumed: boolean;
  idempotent_replay?: boolean;
  is_first_attempt?: boolean;
  is_live_day?: boolean;
  is_correct?: boolean;
  earned_tick?: boolean;
  status?: DailyAttemptStatus;
  my_progress?: DailyStudentProgress;
  month_first_attempt_solves?: number;
  feedback_en?: string;
  feedback_si?: string;
  message_en?: string;
  message_si?: string;
  solution_released?: boolean;
  solution_en?: string;
  solution_si?: string;
};

export type ProfileData = {
  profile: {
    name: string;
    login: string;
    has_avatar?: boolean;
    has_cover?: boolean;
    leaderboard_opt_in: boolean;
    leaderboard_alias: string;
  };
  marks: ProfileMark[];
  topic_radar_ready?: boolean;
  topic_accuracy?: ProfileTopicAccuracy[];
  milestones?: ProfileMilestone[];
  monthly_solver_badges?: MonthlySolverBadge[];
};

export type TutorDiagramData =
  | {
      kind: "velocity-time";
      title: string;
      xLabel: string;
      yLabel: string;
      highlight: "positive" | "negative" | "both" | "none";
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
      preset: string;
      title_en: string;
      title_si: string;
      xLabel: string;
      yLabel: string;
      domain: [number, number];
      range: [number, number];
      sliders?: { id: string; label: string; min: number; max: number; step: number; value: number }[];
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
        color: string;
        branches: [number, number][][];
        markers: { x: number; y: number; kind: string; label: string }[];
        holes: { x: number; y: number; label: string }[];
        vertical_asymptotes: { x: number; label: string }[];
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

export type TutorCitation = {
  source_id: number;
  title: string;
  topic: string;
  page_or_section: string;
  synthetic_example: boolean;
};

export type TutorWorkingStep = {
  index: number;
  raw: string;
  status: "correct" | "clarify" | "error" | "unverified";
  note_en: string;
  note_si: string;
};

export type TutorTurn = {
  id: number;
  role: "student" | "tutor";
  action: string;
  teaching_mode?: string;
  language: "auto" | "en" | "si" | "singlish" | "both";
  content: string;
  diagram: TutorDiagramData | null;
  verification: {
    status?: string;
    auto_verified?: boolean;
    label_en?: string;
    label_si?: string;
    response_status?: "preparing" | "generating" | "continuing" | "complete" | "interrupted" | "cancelled" | "failed";
    done_reason?: string;
    continuation_segments?: number;
    teacher_judgment_note?: string;
    [k: string]: unknown;
  } | null;
  verification_status?: "verified" | "partial" | "explanation_only" | "unverified";
  response_status?: "preparing" | "generating" | "continuing" | "complete" | "interrupted" | "cancelled" | "failed";
  done_reason?: string;
  continuation_segments?: number;
  working_steps?: TutorWorkingStep[];
  saved?: boolean;
  feedback?: "" | "up" | "down";
  model_used?: string;
  citations: TutorCitation[];
  provider_mode: string;
  hint_only_applied: boolean;
  created: string;
};

export type TutorSourceDetail = {
  id: number;
  title: string;
  subject_area: string;
  topic: string;
  syllabus_version: string;
  page_or_section: string;
  synthetic_example: boolean;
  content: string;
};
