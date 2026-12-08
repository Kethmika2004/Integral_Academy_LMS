export async function call<T = Record<string, string>>(action: string, data?: unknown): Promise<T> {
  const response = await fetch("/api/" + action, {
    method: data === undefined ? "GET" : "POST",
    credentials: "same-origin",
    cache: "no-store",
    ...(data === undefined
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
  });
  const value = await response.json();
  if (!response.ok) throw Error(value.error || "unavailable");
  return value;
}
export type Viewer = { name: string; role: string; login: string };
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
  title: string;
  body: string;
  video_url: string;
  video_id: string;
};
export type StudentData = {
  catalog: Month[];
  requests: Review[];
  lessons: { id: number; title: string; month_name: string; has_video: boolean }[];
};
export type AdminData = {
  batches: { id: number; name: string }[];
  courses: { id: number; name: string }[];
  months: Month[];
  requests: Review[];
  history: { enrollment: number; action: string; note: string; created: string; actor: string }[];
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
export type ProfileMark = {
  id: number;
  paper_id: number;
  paper_title: string;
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
  min_papers: number;
  leaderboard_enabled: boolean;
  comparable_paper_count: number;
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
  }[];
  markHistory: {
    id: number;
    paper: number;
    old_status: string | null;
    old_score: number | null;
    new_status: string;
    new_score: number | null;
    reason: string;
    created: string;
    student_login: string;
    student_name: string;
    actor_login: string;
    paper_title: string;
  }[];
};
