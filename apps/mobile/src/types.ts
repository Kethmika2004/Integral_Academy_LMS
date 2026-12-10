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
  sort: "latest" | "recommended";
  eligible_batches?: { id: number; title: string }[];
  trending_supported?: boolean;
  posts: CommunityPost[];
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
    };

export type TutorCitation = {
  source_id: number;
  title: string;
  topic: string;
  page_or_section: string;
  synthetic_example: boolean;
};

export type TutorTurn = {
  id: number;
  role: "student" | "tutor";
  action: string;
  language: "en" | "si" | "both";
  content: string;
  diagram: TutorDiagramData | null;
  verification: {
    auto_verified?: boolean;
    teacher_judgment_note?: string;
    [k: string]: unknown;
  } | null;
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
