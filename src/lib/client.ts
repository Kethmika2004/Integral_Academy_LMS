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
