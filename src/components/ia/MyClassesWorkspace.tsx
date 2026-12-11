import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Bookmark,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  Pin,
  PlayCircle,
  Radio,
  Search,
  Send,
  Sparkles,
  Video,
} from "lucide-react";
import { DemoLayout } from "./DemoLayout";
import { Wait, useData, useWords } from "./Forms";
import { YouTubeLessonPlayer } from "./YouTubeLessonPlayer";
import { MathText } from "./Tex";
import {
  call,
  type ClassroomData,
  type ClassroomResourceItem,
  type MyClassesData,
} from "@/lib/client";

type ClassFilter = "all" | "active" | "completed" | "expired";
type ClassroomTab = "overview" | "tutes" | "notes" | "recordings" | "live" | "forum" | "assessments" | "announcements";

const MONTH_NAMES_EN = [
  "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
  "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER",
];
const MONTH_NAMES_SI = [
  "ජනවාරි", "පෙබරවාරි", "මාර්තු", "අප්‍රේල්", "මැයි", "ජූනි",
  "ජූලි", "අගෝස්තු", "සැප්තැම්බර්", "ඔක්තෝබර්", "නොවැම්බර්", "දෙසැම්බර්",
];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatColombo(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Colombo",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function ResourceCard({
  item,
  w,
}: {
  item: ClassroomResourceItem;
  w: (e: string, s: string) => string;
}) {
  return (
    <article className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs transition hover:border-primary/40 hover:shadow-md">
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/12 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-primary">
            <FileText className="size-3" />
            {item.topic || (item.kind === "tute" ? w("Tute", "නිබන්ධනය") : w("Note", "සටහන"))}
          </span>
          <span className="text-[11px] text-muted-foreground">{formatBytes(item.file_size)}</span>
        </div>
        <h4 className="!my-0 text-sm font-bold text-foreground">{item.title}</h4>
        {item.description && <p className="!m-0 text-xs text-muted-foreground">{item.description}</p>}
        <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
          <span>{new Date(item.created_at).toLocaleDateString("en-GB", { timeZone: "Asia/Colombo" })}</span>
          {item.page_count ? <span>{item.page_count} {w("pages", "පිටු")}</span> : null}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 pt-1">
        <a
          href={`/api/class-resource/${item.id}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground hover:opacity-90"
        >
          <BookOpen className="size-3.5" />
          {w("View", "බලන්න")}
        </a>
        {item.allow_download && (
          <a
            href={`/api/class-resource/${item.id}?download=1`}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-border bg-secondary/50 px-3.5 py-2 text-xs font-bold text-foreground hover:border-primary"
          >
            <Download className="size-3.5" />
            {w("Download", "බාගන්න")}
          </a>
        )}
      </div>
    </article>
  );
}

function ClassroomDetail({
  monthId,
  onBack,
}: {
  monthId: number;
  onBack: () => void;
}) {
  const w = useWords();
  const si = w("a", "b") === "b";
  const { data, error, refresh } = useData<ClassroomData>(`classroom-data?month=${monthId}`);
  const [tab, setTab] = useState<ClassroomTab>("overview");
  const [resourceSearch, setResourceSearch] = useState("");
  const [activeLessonId, setActiveLessonId] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  // Forum composer state
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [postTopic, setPostTopic] = useState("");
  const [postImgB64, setPostImgB64] = useState("");
  const [posting, setPosting] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (data?.lessons.length && activeLessonId === null) {
      setActiveLessonId(data.lessons[0]!.id);
    }
  }, [data, activeLessonId]);

  const activeLessonIdx = useMemo(() => {
    if (!data || activeLessonId === null) return 0;
    const idx = data.lessons.findIndex((l) => l.id === activeLessonId);
    return idx >= 0 ? idx : 0;
  }, [data, activeLessonId]);

  const activeLesson = data?.lessons[activeLessonIdx] || null;

  const markLessonCompleted = async (lessonId: number, completed: boolean) => {
    await call("lesson-progress-save", {
      lesson: lessonId,
      watched_seconds: completed ? 1800 : 120,
      duration_seconds: 1800,
      completed,
    });
    refresh();
  };

  const handleForumPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() || !postBody.trim() || posting) return;
    setPosting(true);
    try {
      await call("class-forum-post-create", {
        month: monthId,
        title: postTitle.trim(),
        body: postBody.trim(),
        topic: postTopic.trim(),
        image: postImgB64 || undefined,
      });
      setPostTitle("");
      setPostBody("");
      setPostTopic("");
      setPostImgB64("");
      refresh();
    } finally {
      setPosting(false);
    }
  };

  const handleForumReply = async (postId: number) => {
    const body = (replyDrafts[postId] || "").trim();
    if (!body) return;
    await call("class-forum-reply-create", { post_id: postId, body });
    setReplyDrafts((prev) => ({ ...prev, [postId]: "" }));
    refresh();
  };

  if (!data) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-bold text-foreground hover:border-primary"
        >
          <ArrowLeft className="size-3.5" />
          {w("Back to My Classes", "මගේ පන්ති වෙත")}
        </button>
        <Wait error={error} retry={refresh} />
      </div>
    );
  }

  const c = data.classroom;
  const monthLabel =
    c.month_number >= 1 && c.month_number <= 12
      ? si
        ? MONTH_NAMES_SI[c.month_number - 1]
        : MONTH_NAMES_EN[c.month_number - 1]
      : c.name;

  const tabs: { id: ClassroomTab; label: string; icon: typeof Sparkles; count?: number }[] = [
    { id: "overview", label: w("Overview", "සාරාංශය"), icon: Sparkles },
    { id: "tutes", label: w("Tutes", "නිබන්ධන"), icon: FileText, count: data.tutes.length },
    { id: "notes", label: w("Notes", "සටහන්"), icon: BookOpen, count: data.notes.length },
    { id: "recordings", label: w("Recordings", "පටිගත කිරීම්"), icon: PlayCircle, count: data.lessons.length },
    { id: "live", label: w("Live Class", "සජීවී පන්තිය"), icon: Radio, count: data.live_classes.length },
    { id: "forum", label: w("Discussion Forum", "සාකච්ඡා සංසදය"), icon: MessageSquare, count: data.forum.length },
    { id: "assessments", label: w("Quizzes & Assignments", "පරීක්ෂණ සහ පැවරුම්"), icon: ClipboardCheck, count: data.quizzes.length + data.assignments.length },
    { id: "announcements", label: w("Announcements", "නිවේදන"), icon: Bell, count: data.announcements.length },
  ];

  const filterResources = (list: ClassroomResourceItem[]) => {
    const q = resourceSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.topic.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q),
    );
  };

  return (
    <div className="space-y-6 animate-rise">
      {/* Classroom Photographic Banner */}
      <div className="relative overflow-hidden rounded-[26px] border border-[#0B1C48]/25 bg-[#050C38] p-6 text-white shadow-xl sm:p-7">
        <img
          src={c.cover_image}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full object-cover"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#020822]/96 via-[#050E3A]/85 to-[#050E3A]/45"
        />
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold text-white backdrop-blur-md hover:bg-white/20"
            >
              <ArrowLeft className="size-3.5" />
              {w("My Classes", "මගේ පන්ති")}
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#F5A623] px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase text-[#050C38]">
                {c.exam_year} A/L {c.course_type === "paper" ? w("PAPER", "ප්‍රශ්න පත්‍ර") : w("THEORY", "සිද්ධාන්ත")}
              </span>
              <span className="text-xs font-semibold text-sky-200">
                {c.starts} → {c.ends}
              </span>
            </div>
            <h1 className="!m-0 font-['Barlow_Condensed',var(--font-sans)] text-[clamp(1.65rem,2.7vw,2.25rem)] font-bold uppercase leading-[1.08] tracking-[0.02em] text-white">
              {c.name.toLowerCase().startsWith(`${String(monthLabel || "").toLowerCase()} ${c.calendar_year}`)
                ? c.name
                : `${monthLabel || ""} ${c.calendar_year} — ${c.name}`}
            </h1>
            {c.schedule_summary && <p className="!m-0 text-sm !text-sky-100/90">{c.schedule_summary}</p>}
          </div>

          <div className="min-w-[210px] rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
            <div className="flex items-center justify-between text-xs font-bold text-sky-100">
              <span>{w("Course Progress", "පාඨමාලා ප්‍රගතිය")}</span>
              <span>{c.progress_pct}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                style={{ width: `${c.progress_pct}%` }}
              />
            </div>
            <p className="!m-0 mt-1.5 text-[11px] !text-sky-100/90">
              {c.completed_lessons} / {c.total_lessons} {w("lessons completed", "පාඩම් සම්පූර්ණයි")}
            </p>
          </div>
        </div>
      </div>

      {/* 8-Tab Navigation Strip */}
      <div
        role="tablist"
        aria-label={w("Classroom sections", "පන්ති කාමර අංශ")}
        className="flex gap-1.5 overflow-x-auto rounded-2xl border border-border bg-card/90 p-1.5 shadow-xs"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                active
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
              }`}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              <span>{t.label}</span>
              {t.count !== undefined && t.count > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    active ? "bg-white/20 text-white" : "bg-secondary text-foreground"
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === "overview" && (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            {/* Continue Learning Card */}
            <section className="card space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="!my-0 text-lg">{w("Continue Learning", "ඉගෙනීම දිගටම කරගෙන යන්න")}</h2>
                <button
                  type="button"
                  onClick={() => setTab("recordings")}
                  className="text-xs font-bold text-primary hover:underline"
                >
                  {w("All recordings →", "සියලු පටිගත කිරීම් →")}
                </button>
              </div>
              {data.lessons.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {data.lessons.slice(0, 4).map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        setActiveLessonId(l.id);
                        setTab("recordings");
                      }}
                      className="flex items-center gap-3 rounded-2xl border border-border bg-secondary/35 p-3 text-left transition hover:border-primary"
                    >
                      <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                        {l.completed ? <CheckCircle2 className="size-5 text-emerald-600" /> : <PlayCircle className="size-5" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="!m-0 truncate text-xs font-bold text-foreground">{l.title}</p>
                        <p className="!m-0 text-[11px] text-muted-foreground">
                          {l.completed ? w("Completed", "සම්පූර්ණයි") : l.video_id ? w("Video lesson", "වීඩියෝ පාඩම") : w("Lesson notes", "පාඩම් සටහන")}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{w("Lessons will appear here once uploaded.", "පාඩම් උඩුගත කළ විට මෙහි දිස්වේ.")}</p>
              )}
            </section>

            {/* Latest Materials */}
            <section className="card space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="!my-0 text-lg">{w("Latest Tutes & Notes", "නවතම නිබන්ධන සහ සටහන්")}</h2>
                <button type="button" onClick={() => setTab("tutes")} className="text-xs font-bold text-primary hover:underline">
                  {w("View all →", "සියල්ල බලන්න →")}
                </button>
              </div>
              {data.tutes.length + data.notes.length === 0 ? (
                <p className="text-sm text-muted-foreground">{w("No tutes or notes uploaded yet.", "තවම නිබන්ධන හෝ සටහන් උඩුගත කර නැත.")}</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {[...data.tutes, ...data.notes].slice(0, 4).map((r) => (
                    <ResourceCard key={r.id} item={r} w={w} />
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Rail: Next Live Class + Pinned Announcements + Assessments */}
          <div className="space-y-5">
            <section className="card space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="!my-0 flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-primary">
                  <Radio className="size-4" />
                  {w("Live Class", "සජීවී පන්තිය")}
                </h3>
                <button type="button" onClick={() => setTab("live")} className="text-xs font-bold text-primary hover:underline">
                  {w("Open", "විවෘත කරන්න")}
                </button>
              </div>
              {data.live_classes[0] ? (
                <div className="rounded-xl border border-border bg-secondary/40 p-3 text-xs space-y-1">
                  <p className="!m-0 font-bold text-foreground">{data.live_classes[0].title}</p>
                  <p className="!m-0 text-muted-foreground">{formatColombo(data.live_classes[0].starts_at)}</p>
                </div>
              ) : (
                <p className="!m-0 text-xs text-muted-foreground">{w("No live sessions scheduled.", "සජීවී පන්ති සැලසුම් කර නැත.")}</p>
              )}
            </section>

            <section className="card space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="!my-0 flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-warm">
                  <Bell className="size-4" />
                  {w("Announcements", "නිවේදන")}
                </h3>
                <button type="button" onClick={() => setTab("announcements")} className="text-xs font-bold text-primary hover:underline">
                  {w("All", "සියල්ල")}
                </button>
              </div>
              {data.announcements.length ? (
                <div className="space-y-2">
                  {data.announcements.slice(0, 3).map((a) => (
                    <div key={a.id} className="rounded-xl border border-border bg-secondary/35 p-3 text-xs">
                      <p className="!m-0 font-bold text-foreground">{a.title}</p>
                      <p className="!m-0 mt-1 line-clamp-2 text-muted-foreground">{a.body}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="!m-0 text-xs text-muted-foreground">{w("No announcements yet.", "තවම නිවේදන නැත.")}</p>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2 & 3: TUTES & NOTES */}
      {(tab === "tutes" || tab === "notes") && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="!my-0 text-xl">
              {tab === "tutes" ? w("Tutorial PDFs & Worksheets", "නිබන්ධන සහ අභ්‍යාස පත්‍රිකා") : w("Theory Notes & Formula Sheets", "සිද්ධාන්ත සටහන් සහ සූත්‍ර පත්‍රිකා")}
            </h2>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={resourceSearch}
                onChange={(e) => setResourceSearch(e.target.value)}
                placeholder={w("Filter by title or topic…", "මාතෘකාව අනුව සොයන්න…")}
                className="!m-0 !rounded-full !pl-9 !text-xs"
              />
            </div>
          </div>
          {filterResources(tab === "tutes" ? data.tutes : data.notes).length === 0 ? (
            <div className="card py-10 text-center text-sm text-muted-foreground">
              {w("No materials match your filter yet.", "ගැලපෙන ලේඛන කිසිවක් නොමැත.")}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filterResources(tab === "tutes" ? data.tutes : data.notes).map((item) => (
                <ResourceCard key={item.id} item={item} w={w} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: RECORDINGS (In-website YouTube Player + Progress + Prev/Next) */}
      {tab === "recordings" && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
          <div className="space-y-4">
            {activeLesson ? (
              <div className="card space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="eyebrow">
                      {w("Lesson", "පාඩම")} {activeLessonIdx + 1} / {data.lessons.length}
                    </span>
                    <h2 className="!my-0 text-xl">{activeLesson.title}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => void markLessonCompleted(activeLesson.id, !activeLesson.completed)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      activeLesson.completed
                        ? "bg-emerald-600 text-white"
                        : "border border-border bg-secondary text-foreground hover:border-primary"
                    }`}
                  >
                    <CheckCircle2 className="size-3.5" />
                    {activeLesson.completed ? w("Completed", "සම්පූර්ණයි") : w("Mark Complete", "සම්පූර්ණ ලෙස සලකුණු කරන්න")}
                  </button>
                </div>

                {activeLesson.video_id ? (
                  <YouTubeLessonPlayer
                    videoId={activeLesson.video_id}
                    title={activeLesson.title}
                    role="student"
                    onClose={() => {}}
                  />
                ) : (
                  <div className="rounded-2xl border border-border bg-secondary/35 p-6 text-center text-sm text-muted-foreground">
                    <Video className="mx-auto mb-2 size-7 text-primary/60" />
                    {w("This lesson contains written notes without a video recording.", "මෙම පාඩමේ ලිඛිත සටහන් පමණක් අඩංගු වේ.")}
                  </div>
                )}

                {activeLesson.body && (
                  <div className="rounded-2xl border border-border bg-secondary/30 p-4">
                    <p className="eyebrow mb-2">{w("Lesson Summary & Notes", "පාඩම් සාරාංශය")}</p>
                    <div className="whitespace-pre-wrap text-sm text-foreground">
                      <MathText text={activeLesson.body} />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-border pt-3">
                  <button
                    type="button"
                    disabled={activeLessonIdx <= 0}
                    onClick={() => setActiveLessonId(data.lessons[activeLessonIdx - 1]!.id)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-bold disabled:opacity-40 hover:border-primary"
                  >
                    <ArrowLeft className="size-3.5" />
                    {w("Previous Lesson", "පෙර පාඩම")}
                  </button>
                  <button
                    type="button"
                    disabled={activeLessonIdx >= data.lessons.length - 1}
                    onClick={() => setActiveLessonId(data.lessons[activeLessonIdx + 1]!.id)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-40"
                  >
                    {w("Next Lesson", "ඊළඟ පාඩම")}
                    <ArrowRight className="size-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="card py-10 text-center text-sm text-muted-foreground">
                {w("No recordings uploaded for this month yet.", "මෙම මාසය සඳහා තවම පටිගත කිරීම් නැත.")}
              </div>
            )}
          </div>

          {/* Playlist Sidebar */}
          <aside className="card space-y-2.5 self-start">
            <h3 className="!my-0 text-sm font-bold uppercase tracking-wider text-muted-foreground">
              {w("Lesson Recordings", "පාඩම් ලැයිස්තුව")} ({data.lessons.length})
            </h3>
            <div className="space-y-2">
              {data.lessons.map((l, i) => {
                const selected = activeLesson?.id === l.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setActiveLessonId(l.id)}
                    className={`flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition ${
                      selected
                        ? "border-primary bg-primary/10"
                        : "border-border bg-secondary/25 hover:border-primary/40"
                    }`}
                  >
                    {l.thumbnail_url ? (
                      <img src={l.thumbnail_url} alt="" className="h-12 w-20 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <div className="grid h-12 w-20 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
                        <PlayCircle className="size-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="!m-0 line-clamp-2 text-xs font-bold text-foreground">
                        {i + 1}. {l.title}
                      </p>
                      <span className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-semibold text-muted-foreground">
                        {l.completed ? (
                          <span className="text-emerald-600 dark:text-emerald-400">✓ {w("Completed", "සම්පූර්ණයි")}</span>
                        ) : (
                          w("Resume watching", "නැරඹීම අරඹන්න")
                        )}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* TAB 5: LIVE CLASS */}
      {tab === "live" && (
        <div className="space-y-4">
          {!data.live_classes.length ? (
            <div className="card py-10 text-center text-sm text-muted-foreground">
              {w("No live classes scheduled for this month yet.", "මෙම මාසය සඳහා තවම සජීවී පන්ති නියම කර නැත.")}
            </div>
          ) : (
            data.live_classes.map((lc) => {
              const startMs = new Date(lc.starts_at).getTime();
              const endMs = startMs + lc.duration_minutes * 60000;
              const isLive = nowTick >= startMs && nowTick <= endMs;
              const isEnded = nowTick > endMs;
              const minsUntil = Math.max(0, Math.round((startMs - nowTick) / 60000));
              return (
                <article key={lc.id} className="card space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        {isLive ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-0.5 text-xs font-bold text-white animate-pulse">
                            <Radio className="size-3.5" />
                            {w("LIVE NOW", "දැන් සජීවීයි")}
                          </span>
                        ) : isEnded ? (
                          <span className="rounded-full bg-secondary px-3 py-0.5 text-xs font-bold text-muted-foreground">
                            {w("Class Ended", "පන්තිය අවසන්")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-3 py-0.5 text-xs font-bold text-primary">
                            <Clock className="size-3.5" />
                            {minsUntil > 1440
                              ? `${Math.floor(minsUntil / 1440)}d ${w("away", "ඉතිරියි")}`
                              : minsUntil > 60
                                ? `${Math.floor(minsUntil / 60)}h ${minsUntil % 60}m`
                                : `${minsUntil}m`}
                          </span>
                        )}
                        <span className="rounded-full border border-border px-2.5 py-0.5 text-[11px] font-bold uppercase text-foreground">
                          {lc.platform}
                        </span>
                      </div>
                      <h3 className="!my-0 text-xl">{lc.title}</h3>
                      <p className="!m-0 mt-1 text-xs text-muted-foreground">
                        {formatColombo(lc.starts_at)} · {lc.duration_minutes} {w("min", "මිනි.")}
                      </p>
                    </div>

                    {!isEnded && lc.meeting_url && (
                      <a
                        href={lc.meeting_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-90"
                      >
                        <ExternalLink className="size-3.5" />
                        {w("Join Live Class", "සජීවී පන්තියට සම්බන්ධ වන්න")}
                      </a>
                    )}
                  </div>

                  {lc.joining_instructions && (
                    <p className="rounded-xl border border-border bg-secondary/40 px-4 py-2.5 text-xs text-foreground">
                      {lc.joining_instructions}
                    </p>
                  )}

                  {!isEnded && lc.youtube_embed_id && (
                    <YouTubeLessonPlayer
                      videoId={lc.youtube_embed_id}
                      title={lc.title}
                      role="student"
                      onClose={() => {}}
                    />
                  )}

                  {isEnded && lc.recording_embed_id && (
                    <div className="space-y-2">
                      <p className="eyebrow">{w("Session Recording Available", "පටිගත කිරීම ලබාගත හැක")}</p>
                      <YouTubeLessonPlayer
                        videoId={lc.recording_embed_id}
                        title={`${lc.title} (Recording)`}
                        role="student"
                        onClose={() => {}}
                      />
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB 6: DISCUSSION FORUM */}
      {tab === "forum" && (
        <div className="space-y-5">
          <form onSubmit={(e) => void handleForumPost(e)} className="card space-y-3">
            <h3 className="!my-0 text-base font-bold">{w("Ask a Classroom Question", "පන්ති සාකච්ඡාවට ගැටලුවක් යොමු කරන්න")}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder={w("Question title…", "ගැටලුවේ මාතෘකාව…")}
                className="!m-0"
              />
              <input
                type="text"
                value={postTopic}
                onChange={(e) => setPostTopic(e.target.value)}
                placeholder={w("Topic (e.g. Integration, Statics)…", "මාතෘකාව…")}
                className="!m-0"
              />
            </div>
            <textarea
              required
              rows={3}
              value={postBody}
              onChange={(e) => setPostBody(e.target.value)}
              placeholder={w("Write your question or worked solution (supports $LaTeX$ math)…", "ඔබගේ ගැටලුව හෝ විසඳුම ලියන්න ($LaTeX$ සඳහා සහාය දක්වයි)…")}
              className="!m-0"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="!m-0 !inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary/50 px-3.5 py-1.5 text-xs font-semibold text-foreground hover:border-primary">
                <ImageIcon className="size-3.5 text-primary" />
                <span>{postImgB64 ? w("Diagram attached ✓", "රූපය අමුණා ඇත ✓") : w("Attach diagram", "රූපයක් අමුණන්න")}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  className="!hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => setPostImgB64(String(reader.result || "").split(",")[1] || "");
                    reader.readAsDataURL(f);
                  }}
                />
              </label>
              <button
                type="submit"
                disabled={posting}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-xs font-bold text-primary-foreground"
              >
                <Send className="size-3.5" />
                {posting ? w("Posting…", "පළ කරමින්…") : w("Post to Classroom", "පළ කරන්න")}
              </button>
            </div>
          </form>

          {data.forum.length === 0 ? (
            <div className="card py-8 text-center text-sm text-muted-foreground">
              {w("Start the first mathematics discussion for this class!", "මෙම පන්තියේ පළමු ගණිත සාකච්ඡාව අරඹන්න!")}
            </div>
          ) : (
            <div className="space-y-4">
              {data.forum.map((post) => (
                <article key={post.id} className="card space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {post.pinned && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-warm/15 px-2.5 py-0.5 font-bold text-warm">
                          <Pin className="size-3" /> {w("Pinned", "ඇමිණූ")}
                        </span>
                      )}
                      {post.topic && (
                        <span className="rounded-full bg-primary/12 px-2.5 py-0.5 font-bold text-primary">{post.topic}</span>
                      )}
                      <span className="font-bold text-foreground">{post.author_name}</span>
                      <span className="text-muted-foreground">· {formatColombo(post.created_at)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await call("class-forum-react", { post_id: post.id, kind: "like" });
                          refresh();
                        }}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                          post.liked ? "border-rose-400 bg-rose-500/12 text-rose-600" : "border-border text-muted-foreground"
                        }`}
                      >
                        <Heart className="size-3.5" /> {post.like_count}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await call("class-forum-react", { post_id: post.id, kind: "bookmark" });
                          refresh();
                        }}
                        aria-label={w("Bookmark", "සුරකින්න")}
                        className={`grid size-7 place-items-center rounded-full border ${
                          post.bookmarked ? "border-primary bg-primary/12 text-primary" : "border-border text-muted-foreground"
                        }`}
                      >
                        <Bookmark className="size-3.5" />
                      </button>
                    </div>
                  </div>
                  <h4 className="!my-0 text-base font-bold text-foreground">{post.title}</h4>
                  <div className="text-sm text-foreground">
                    <MathText text={post.body} />
                  </div>
                  {post.has_media && (
                    <img
                      src={`/api/class-forum-media/${post.id}`}
                      alt="Diagram"
                      className="max-h-72 rounded-2xl border border-border object-contain"
                    />
                  )}

                  {/* Replies */}
                  {post.replies.length > 0 && (
                    <div className="space-y-2 border-t border-border pt-3">
                      {post.replies.map((r) => (
                        <div
                          key={r.id}
                          className={`rounded-xl border p-3 text-xs ${
                            r.accepted
                              ? "border-emerald-500/40 bg-emerald-500/10"
                              : r.endorsed
                                ? "border-primary/35 bg-primary/8"
                                : "border-border bg-secondary/35"
                          }`}
                        >
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <strong className="text-foreground">{r.author_name}</strong>
                            {r.accepted && (
                              <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                ✓ {w("Accepted Answer", "පිළිගත් පිළිතුර")}
                              </span>
                            )}
                            {r.endorsed && !r.accepted && (
                              <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-white">
                                {w("Teacher Endorsed", "ගුරු අනුමත")}
                              </span>
                            )}
                          </div>
                          <MathText text={r.body} />
                        </div>
                      ))}
                    </div>
                  )}

                  {!post.closed && (
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={replyDrafts[post.id] || ""}
                        onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                        placeholder={w("Write a reply or worked step…", "පිළිතුරක් ලියන්න…")}
                        className="!m-0 flex-1 !text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleForumReply(post.id)}
                        className="rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground"
                      >
                        {w("Reply", "පිළිතුරු")}
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 7: QUIZZES & ASSIGNMENTS */}
      {tab === "assessments" && (
        <div className="grid gap-5 md:grid-cols-2">
          <section className="card space-y-3">
            <h3 className="!my-0 text-base font-bold">{w("Classroom Quizzes", "පන්ති කෙටි පරීක්ෂණ")}</h3>
            {data.quizzes.length === 0 ? (
              <p className="text-xs text-muted-foreground">{w("No quizzes assigned to this month yet.", "තවම කෙටි පරීක්ෂණ නොමැත.")}</p>
            ) : (
              data.quizzes.map((q) => (
                <div key={q.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-secondary/35 p-3">
                  <div>
                    <p className="!m-0 text-xs font-bold text-foreground">{q.title}</p>
                    <p className="!m-0 text-[11px] text-muted-foreground">
                      {q.duration_minutes} min · {q.max_marks} {w("marks", "ලකුණු")}
                    </p>
                  </div>
                  <a href="/assessments" className="rounded-full bg-primary px-3.5 py-1.5 text-xs font-bold text-primary-foreground">
                    {w("Open", "විවෘත කරන්න")}
                  </a>
                </div>
              ))
            )}
          </section>

          <section className="card space-y-3">
            <h3 className="!my-0 text-base font-bold">{w("Classroom Assignments", "පන්ති පැවරුම්")}</h3>
            {data.assignments.length === 0 ? (
              <p className="text-xs text-muted-foreground">{w("No assignments linked to this month yet.", "තවම පැවරුම් නොමැත.")}</p>
            ) : (
              data.assignments.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-secondary/35 p-3">
                  <div>
                    <p className="!m-0 text-xs font-bold text-foreground">{a.title}</p>
                    <p className="!m-0 text-[11px] text-muted-foreground">
                      {a.max_marks} {w("marks", "ලකුණු")}
                      {a.deadline_at ? ` · ${formatColombo(a.deadline_at)}` : ""}
                    </p>
                  </div>
                  <a href="/assessments?tab=assignments" className="rounded-full bg-primary px-3.5 py-1.5 text-xs font-bold text-primary-foreground">
                    {w("Submit", "ඉදිරිපත් කරන්න")}
                  </a>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {/* TAB 8: ANNOUNCEMENTS */}
      {tab === "announcements" && (
        <div className="space-y-3">
          {!data.announcements.length ? (
            <div className="card py-10 text-center text-sm text-muted-foreground">
              {w("No classroom announcements yet.", "තවම පන්ති නිවේදන නැත.")}
            </div>
          ) : (
            data.announcements.map((a) => (
              <article key={a.id} className="card space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  {a.pinned && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-warm/15 px-2.5 py-0.5 text-[11px] font-bold text-warm">
                      <Pin className="size-3" /> {w("Pinned", "ඇමිණූ")}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground">{formatColombo(a.created_at)}</span>
                </div>
                <h3 className="!my-0 text-base font-bold text-foreground">{a.title}</h3>
                <p className="!m-0 whitespace-pre-wrap text-sm text-muted-foreground">{a.body}</p>
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export function MyClassesWorkspace() {
  const w = useWords();
  const si = w("a", "b") === "b";
  const { data, error, refresh } = useData<MyClassesData>("my-classes");
  const [filter, setFilter] = useState<ClassFilter>("all");
  const [openMonthId, setOpenMonthId] = useState<number | null>(() => {
    if (typeof window !== "undefined") {
      const m = Number(new URLSearchParams(window.location.search).get("month"));
      return Number.isInteger(m) && m > 0 ? m : null;
    }
    return null;
  });

  const openClass = (id: number | null) => {
    setOpenMonthId(id);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (id) url.searchParams.set("month", String(id));
      else url.searchParams.delete("month");
      window.history.replaceState({}, "", url.toString());
    }
  };

  const filtered = useMemo(() => {
    if (!data) return [];
    if (filter === "all") return data.classes;
    return data.classes.filter((c) => c.status === filter);
  }, [data, filter]);

  return (
    <DemoLayout area="student">
      {openMonthId ? (
        <ClassroomDetail monthId={openMonthId} onBack={() => openClass(null)} />
      ) : (
        <div className="space-y-6 animate-rise">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">{w("My Authorized Classrooms", "මාගේ අනුමත පන්ති")}</p>
              <h1 className="!my-0 !text-[clamp(1.75rem,3vw,2.45rem)] tracking-tight">
                {w("My Classes", "මගේ පන්ති")}
              </h1>
              <p className="!mt-1 text-sm text-muted-foreground">
                {w(
                  "Access your approved monthly theory classes, tutes, notes, recordings, live sessions, and class forums.",
                  "ඔබේ අනුමත මාසික පන්ති, නිබන්ධන, සටහන්, පටිගත කිරීම් සහ සජීවී පන්ති වෙත පිවිසෙන්න.",
                )}
              </p>
            </div>
            <a
              href="/enrollments"
              className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-card px-4 py-2 text-xs font-bold text-foreground shadow-xs hover:border-primary hover:text-primary"
            >
              {w("Enroll in Another Month", "තවත් මාසයකට ලියාපදිංචි වන්න")}
              <ArrowRight className="size-3.5" />
            </a>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["all", w("All Classes", "සියලු පන්ති")],
                ["active", w("Active", "සක්‍රිය")],
                ["completed", w("Completed", "සම්පූර්ණ කළ")],
                ["expired", w("Expired", "කල් ඉකුත් වූ")],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`rounded-full border px-4 py-1.5 text-xs font-bold transition ${
                  filter === id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:border-primary"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {!data ? (
            <Wait error={error} retry={refresh} />
          ) : !filtered.length ? (
            <div className="card py-12 text-center space-y-3">
              <Calendar className="mx-auto size-9 text-primary/70" />
              <h3 className="!m-0 text-lg font-bold">
                {filter === "all"
                  ? w("No approved classes yet", "තවම අනුමත පන්ති නොමැත")
                  : w("No classes match this filter", "මෙම පෙරහනට ගැලපෙන පන්ති නොමැත")}
              </h3>
              <p className="mx-auto max-w-md text-sm text-muted-foreground">
                {w(
                  "Enroll in a monthly Combined Mathematics track and upload your bank receipt. Approved classes appear here automatically.",
                  "මාසික සංයුක්ත ගණිත පන්තියකට ලියාපදිංචි වී ගෙවීම් රිසිට්පත උඩුගත කරන්න. අනුමැතිය ලැබුණු විගස පන්ති මෙහි දිස්වේ.",
                )}
              </p>
              <a
                href="/enrollments"
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground"
              >
                {w("Browse Enrollments", "ලියාපදිංචි නාමාවලිය බලන්න")}
                <ArrowRight className="size-3.5" />
              </a>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((cls, idx) => {
                const monthLabel =
                  cls.month_number >= 1 && cls.month_number <= 12
                    ? si
                      ? MONTH_NAMES_SI[cls.month_number - 1]
                      : MONTH_NAMES_EN[cls.month_number - 1]
                    : cls.name;
                return (
                  <article
                    key={cls.id}
                    style={{ animationDelay: `${idx * 55}ms` }}
                    className="group flex flex-col overflow-hidden rounded-[24px] border border-border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
                  >
                    <div className="relative flex min-h-[172px] flex-col justify-between overflow-hidden bg-[#050C38] p-5">
                      <img
                        src={cls.cover_image}
                        alt=""
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#020822]/94 via-[#050E3A]/80 to-[#050E3A]/30"
                      />
                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-amber-200 backdrop-blur-md">
                          {cls.exam_year} A/L {cls.course_type === "paper" ? w("PAPER CLASS", "ප්‍රශ්න පත්‍ර") : w("THEORY", "සිද්ධාන්ත")}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold backdrop-blur-md ${
                            cls.status === "expired"
                              ? "bg-slate-500/40 text-slate-200"
                              : cls.status === "completed"
                                ? "bg-emerald-500/30 text-emerald-100"
                                : "bg-sky-500/25 text-sky-100"
                          }`}
                        >
                          {cls.status === "expired"
                            ? w("Expired", "කල් ඉකුත් විය")
                            : cls.status === "completed"
                              ? w("Completed", "සම්පූර්ණයි")
                              : w("Active", "සක්‍රියයි")}
                        </span>
                      </div>

                      <div className="relative z-10 mt-4">
                        <h2 className="!m-0 font-['Barlow_Condensed',var(--font-sans)] text-3xl font-bold uppercase leading-none text-white">
                          {monthLabel} {cls.calendar_year}
                        </h2>
                        <p className="!mt-1 text-xs !text-sky-100/90">{cls.name}</p>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                      <div className="space-y-2.5">
                        <div>
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-muted-foreground">
                              {cls.completed_lessons} / {cls.total_lessons} {w("lessons", "පාඩම්")}
                            </span>
                            <span className="font-bold text-primary">{cls.progress_pct}%</span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary">
                            <div
                              className="h-full rounded-full bg-primary transition-all duration-500"
                              style={{ width: `${cls.progress_pct}%` }}
                            />
                          </div>
                        </div>

                        {cls.last_lesson_title && (
                          <p className="!m-0 truncate text-xs text-muted-foreground">
                            <strong>{w("Last accessed:", "අවසන් පාඩම:")}</strong> {cls.last_lesson_title}
                          </p>
                        )}
                        <p className="!m-0 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <Clock className="size-3.5 text-primary" />
                          {w("Access until", "ප්‍රවේශය")}: {cls.ends}
                        </p>
                      </div>

                      {cls.status === "expired" ? (
                        <a
                          href="/enrollments"
                          className="flex w-full items-center justify-center gap-2 rounded-full border border-border bg-secondary px-4 py-2.5 text-xs font-bold text-foreground hover:border-primary"
                        >
                          {w("Renew Access", "ප්‍රවේශය අලුත් කරන්න")}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openClass(cls.id)}
                          className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground shadow-sm transition hover:opacity-90"
                        >
                          <PlayCircle className="size-4" />
                          {w("Continue Learning", "ඉගෙනීම දිගටම කරන්න")}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </DemoLayout>
  );
}
