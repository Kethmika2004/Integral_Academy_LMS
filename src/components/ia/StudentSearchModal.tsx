import { useCallback, useEffect, useRef, useState } from "react";
import {
  Award,
  Clock,
  Lock,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { Avatar } from "./bits";
import { useWords } from "./Forms";
import { call, type StudentSearchItem, type StudentSearchResponse } from "@/lib/client";

function recentKey(viewerId?: string) {
  return `ia-recent-search-${viewerId || "anon"}`;
}

function loadRecent(viewerId?: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(recentKey(viewerId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === "string").slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function StudentSearchModal({
  open,
  onClose,
  viewerId,
}: {
  open: boolean;
  onClose: () => void;
  viewerId?: string | undefined;
}) {
  const w = useWords();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<StudentSearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setRecent(loadRecent(viewerId));
    setActiveIdx(-1);
    const id = window.setTimeout(() => inputRef.current?.focus(), 40);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(id);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, viewerId]);

  const runSearch = useCallback(async (q: string, offset = 0, append = false) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set("q", q.trim());
      qs.set("limit", "10");
      qs.set("offset", String(offset));
      const res = await call<StudentSearchResponse>(`student-search?${qs.toString()}`);
      setResults((prev) => (append ? [...prev, ...res.results] : res.results));
      setHasMore(res.has_more);
      setNextOffset(res.next_offset);
    } catch {
      if (!append) setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const handle = window.setTimeout(() => {
      void runSearch(query, 0, false);
    }, 220);
    return () => window.clearTimeout(handle);
  }, [open, query, runSearch]);

  const saveRecent = (term: string) => {
    const clean = term.trim();
    if (!clean || typeof window === "undefined") return;
    const next = [clean, ...recent.filter((r) => r.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
    setRecent(next);
    try {
      localStorage.setItem(recentKey(viewerId), JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const clearRecent = () => {
    setRecent([]);
    try {
      localStorage.removeItem(recentKey(viewerId));
    } catch {
      // ignore
    }
  };

  const toggleFollow = async (item: StudentSearchItem) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      if (item.follow_status === "none") {
        const res = await call<{ status: "following" | "requested" }>("social-follow", {
          target_id: Number(item.id),
        });
        setResults((prev) =>
          prev.map((r) => (r.id === item.id ? { ...r, follow_status: res.status } : r)),
        );
      } else {
        await call("social-unfollow", { target_id: Number(item.id) });
        setResults((prev) =>
          prev.map((r) => (r.id === item.id ? { ...r, follow_status: "none" } : r)),
        );
      }
    } catch {
      // keep existing UI state on error
    } finally {
      setBusyId(null);
    }
  };

  const openProfile = (item: StudentSearchItem) => {
    if (query.trim()) saveRecent(query.trim());
    onClose();
    location.assign(`/u/${encodeURIComponent(item.username || item.id)}`);
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={w("Search students", "සිසුන් සොයන්න")}
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#010528]/55 p-0 backdrop-blur-sm sm:p-6 md:pt-16"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
        } else if (e.key === "ArrowDown" && results.length > 0) {
          e.preventDefault();
          setActiveIdx((i) => Math.min(results.length - 1, i + 1));
        } else if (e.key === "ArrowUp" && results.length > 0) {
          e.preventDefault();
          setActiveIdx((i) => Math.max(0, i - 1));
        } else if (e.key === "Enter" && activeIdx >= 0 && results[activeIdx]) {
          e.preventDefault();
          openProfile(results[activeIdx]);
        }
      }}
    >
      <div className="animate-cal-enter flex h-full w-full flex-col overflow-hidden bg-card shadow-2xl sm:h-auto sm:max-h-[82vh] sm:max-w-xl sm:rounded-3xl sm:border sm:border-border">
        {/* Search Input Header */}
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-3.5">
          <Search className="size-5 shrink-0 text-primary" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="searchbox"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(-1);
            }}
            placeholder={w(
              "Search students by name or @username…",
              "නම හෝ @username අනුව සිසුන් සොයන්න…",
            )}
            className="min-w-0 flex-1 bg-transparent text-[16px] text-foreground outline-none placeholder:text-muted-foreground"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={w("Clear search", "සෙවුම මකන්න")}
              className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={w("Close search", "සෙවුම වසන්න")}
            className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary"
          >
            {w("Close", "වසන්න")}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {!query.trim() && recent.length > 0 && (
            <div className="mb-4">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Clock className="size-3.5" aria-hidden="true" />
                  {w("Recent searches", "මෑත සෙවුම්")}
                </span>
                <button
                  type="button"
                  onClick={clearRecent}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-destructive hover:underline"
                >
                  <Trash2 className="size-3" aria-hidden="true" />
                  {w("Clear history", "මකන්න")}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recent.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="rounded-full border border-border bg-secondary/60 px-3 py-1 text-xs font-medium text-foreground transition hover:border-primary/50 hover:bg-primary/10"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading && results.length === 0 ? (
            <div className="space-y-2.5" aria-busy="true">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="flex animate-pulse items-center gap-3 rounded-2xl border border-border/60 p-3"
                >
                  <div className="size-11 rounded-full bg-secondary" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-36 rounded bg-secondary" />
                    <div className="h-3 w-24 rounded bg-secondary/70" />
                  </div>
                </div>
              ))}
            </div>
          ) : results.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border px-5 py-10 text-center">
              <Search className="mx-auto size-8 text-muted-foreground/50" aria-hidden="true" />
              <p className="mt-2.5 text-sm font-semibold text-foreground">
                {query.trim()
                  ? w("No matching students found", "ගැළපෙන සිසුන් හමු නොවීය")
                  : w("Discover fellow Integral Academy students", "Integral Academy සිසුන් සොයාගන්න")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {w(
                  "Only discoverable student profiles appear in search. Private contact details are never shown.",
                  "සොයාගැනීමට අවසර දී ඇති ශිෂ්‍ය පැතිකඩ පමණක් පෙන්වයි. පෞද්ගලික විස්තර කිසිවිටෙක නොපෙන්වයි.",
                )}
              </p>
            </div>
          ) : (
            <ul className="space-y-2" role="listbox">
              {results.map((item, idx) => (
                <li
                  key={item.id}
                  role="option"
                  aria-selected={idx === activeIdx}
                  className={`flex items-center gap-3 rounded-2xl border p-3 transition ${
                    idx === activeIdx
                      ? "border-primary bg-primary/8"
                      : "border-border/70 bg-secondary/25 hover:border-primary/40 hover:bg-secondary/50"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openProfile(item)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    {item.has_avatar ? (
                      <img
                        src={`/api/profile-image/${item.id}/avatar`}
                        alt={item.name}
                        style={{ objectPosition: item.avatar_position || "50% 50%" }}
                        className="size-11 shrink-0 rounded-full object-cover ring-2 ring-primary/15"
                      />
                    ) : (
                      <Avatar name={item.name} size="md" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {item.name}
                        </span>
                        {item.is_private && (
                          <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-label="Private" />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                        {item.username && <span className="font-mono">@{item.username}</span>}
                        {item.batch_label && (
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                            {item.batch_label}
                          </span>
                        )}
                      </div>
                      {item.badges.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {item.badges.slice(0, 2).map((b) => (
                            <span
                              key={b.code}
                              className="inline-flex items-center gap-1 rounded-full bg-warm/15 px-2 py-0.5 text-[10px] font-semibold text-[#9A4B06] dark:text-[#F5A623]"
                            >
                              <Award className="size-2.5" aria-hidden="true" />
                              {w(b.title_en, b.title_si)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void toggleFollow(item)}
                    className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      item.follow_status === "following"
                        ? "border border-border bg-card text-foreground hover:border-destructive/50 hover:text-destructive"
                        : item.follow_status === "requested"
                          ? "border border-warm/40 bg-warm/15 text-[#9A4B06] dark:text-[#F5A623]"
                          : "bg-primary text-primary-foreground hover:opacity-90"
                    }`}
                  >
                    {item.follow_status === "following" ? (
                      <>
                        <UserCheck className="size-3.5" aria-hidden="true" />
                        {w("Following", "අනුගමනය කරයි")}
                      </>
                    ) : item.follow_status === "requested" ? (
                      w("Requested", "ඉල්ලීම් යවා ඇත")
                    ) : (
                      <>
                        <UserPlus className="size-3.5" aria-hidden="true" />
                        {w("Follow", "අනුගමනය")}
                      </>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {hasMore && nextOffset !== null && (
            <div className="mt-4 text-center">
              <button
                type="button"
                disabled={loading}
                onClick={() => void runSearch(query, nextOffset, true)}
                className="rounded-full border border-border bg-secondary/50 px-5 py-2 text-xs font-semibold text-foreground hover:border-primary"
              >
                {loading ? w("Loading…", "පූරණය වෙමින්…") : w("Load more students", "තවත් සිසුන් බලන්න")}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
