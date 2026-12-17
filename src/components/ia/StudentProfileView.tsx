import { useCallback, useEffect, useState } from "react";
import {
  Award,
  BarChart3,
  Bookmark,
  BookOpen,
  Check,
  Compass,
  Edit3,
  FileText,
  Flag,
  GraduationCap,
  Lock,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  UserCheck,
  UserMinus,
  UserPlus,
  UserX,
  X,
} from "lucide-react";
import { Avatar } from "./bits";
import { Wait, statusName, useWords } from "./Forms";
import { MarksTrendChart } from "./MarksTrendChart";
import { ProfileMilestones } from "./ProfileMilestones";
import { TopicRadarChart } from "./TopicRadarChart";
import { ActivityHeatmap } from "./ActivityHeatmap";
import { DailyAchievementsSection } from "./DailyAchievementsSection";
import { ProfilePhotoModal } from "./ProfilePhotoModal";
import { CompareProgressModal } from "./CompareProgressModal";
import {
  call,
  type ProfileCredentialItem,
  type SocialConnectionsBundle,
  type StudentProfileBundle,
} from "@/lib/client";

type ProfileTab =
  | "overview"
  | "posts"
  | "achievements"
  | "analytics"
  | "classes"
  | "resources"
  | "saved";

export function StudentProfileView({ handle = "me" }: { handle?: string }) {
  const w = useWords();
  const [data, setData] = useState<StudentProfileBundle | null>(null);
  const [error, setError] = useState("");
  const [imgVersion, setImgVersion] = useState(1);
  const [toast, setToast] = useState("");

  const [tab, setTab] = useState<ProfileTab>(() => {
    if (typeof window !== "undefined") {
      const t = new URLSearchParams(window.location.search).get("tab");
      if (["overview", "posts", "achievements", "analytics", "classes", "resources", "saved"].includes(t || "")) {
        return t as ProfileTab;
      }
    }
    return "overview";
  });

  // Modals
  const [photoModal, setPhotoModal] = useState<"avatar" | "cover" | null>(null);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [editAboutOpen, setEditAboutOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [connectionsModal, setConnectionsModal] = useState<"followers" | "following" | null>(null);
  const [connections, setConnections] = useState<SocialConnectionsBundle | null>(null);
  const [connFilter, setConnFilter] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");

  // Edit Profile form state
  const [epName, setEpName] = useState("");
  const [epUsername, setEpUsername] = useState("");
  const [epSchool, setEpSchool] = useState("");
  const [epExamYear, setEpExamYear] = useState("");
  const [epBatchLabel, setEpBatchLabel] = useState("");
  const [epError, setEpError] = useState("");

  // Edit About form state
  const [eaBio, setEaBio] = useState("");
  const [eaInterests, setEaInterests] = useState("");
  const [eaFavTopics, setEaFavTopics] = useState("");
  const [eaGoals, setEaGoals] = useState("");
  const [eaQualifications, setEaQualifications] = useState<ProfileCredentialItem[]>([]);
  const [eaCertificates, setEaCertificates] = useState<ProfileCredentialItem[]>([]);
  const [eaAchievements, setEaAchievements] = useState<ProfileCredentialItem[]>([]);

  const load = useCallback(async () => {
    setError("");
    try {
      const q = handle === "me" ? "student-profile" : `student-profile?handle=${encodeURIComponent(handle)}`;
      const res = await call<StudentProfileBundle>(q);
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "unavailable");
    }
  }, [handle]);

  useEffect(() => {
    void load();
  }, [load]);

  // Close open profile modals on Escape
  useEffect(() => {
    const anyOpen = Boolean(photoModal || editProfileOpen || editAboutOpen || compareOpen || connectionsModal || reportOpen);
    if (!anyOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (photoModal) setPhotoModal(null);
      else if (editProfileOpen) setEditProfileOpen(false);
      else if (editAboutOpen) setEditAboutOpen(false);
      else if (compareOpen) setCompareOpen(false);
      else if (connectionsModal) setConnectionsModal(null);
      else if (reportOpen) setReportOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [photoModal, editProfileOpen, editAboutOpen, compareOpen, connectionsModal, reportOpen]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 3200);
  };

  const openEditProfile = () => {
    if (!data) return;
    setEpName(data.profile.name || "");
    setEpUsername(data.profile.username || "");
    setEpSchool(data.profile.school || "");
    setEpExamYear(data.profile.exam_year ? String(data.profile.exam_year) : "");
    setEpBatchLabel(data.profile.batch_label || "");
    setEpError("");
    setEditProfileOpen(true);
  };

  const openEditAbout = () => {
    if (!data) return;
    setEaBio(data.profile.bio || "");
    setEaInterests(data.profile.academic_interests || "");
    setEaFavTopics(data.profile.favorite_topics || "");
    setEaGoals(data.profile.learning_goals || "");
    setEaQualifications(data.profile.qualifications || []);
    setEaCertificates(data.profile.certificates || []);
    setEaAchievements(data.profile.self_achievements || []);
    setEditAboutOpen(true);
  };

  const openConnections = async (mode: "followers" | "following") => {
    if (!data) return;
    if (!data.is_owner && !data.profile.show_followers_list) return;
    setConnectionsModal(mode);
    setConnFilter("");
    try {
      const res = await call<SocialConnectionsBundle>(`social-connections?target_id=${data.profile.id}`);
      setConnections(res);
    } catch {
      setConnections(null);
    }
  };

  const handleFollowToggle = async () => {
    if (!data || data.is_owner) return;
    if (data.follow_status === "none") {
      await call("social-follow", { target_id: Number(data.profile.id) });
      showToast(
        data.profile.is_private
          ? w("Follow request sent.", "අනුගමන ඉල්ලීම යවන ලදී.")
          : w("Now following.", "අනුගමනය ආරම්භ කළා."),
      );
    } else {
      await call("social-unfollow", { target_id: Number(data.profile.id) });
      showToast(w("Unfollowed.", "අනුගමනය ඉවත් කළා."));
    }
    void load();
  };

  const handleBlock = async () => {
    if (!data || data.is_owner) return;
    await call("social-block", { target_id: Number(data.profile.id) });
    location.assign("/student");
  };

  if (!data) return <Wait error={error} retry={() => void load()} />;

  const { profile, stats, is_owner, can_view_details } = data;
  const avatarSrc = is_owner
    ? `/api/profile-image/avatar?v=${imgVersion}`
    : `/api/profile-image/${profile.id}/avatar?v=${imgVersion}`;
  const coverSrc = is_owner
    ? `/api/profile-image/cover?v=${imgVersion}`
    : `/api/profile-image/${profile.id}/cover?v=${imgVersion}`;

  const tabs: { id: ProfileTab; label: string; icon: typeof Sparkles; privateOnly?: boolean }[] = [
    { id: "overview", label: w("Overview", "සාරාංශය"), icon: Sparkles },
    { id: "posts", label: w("Posts", "සටහන්"), icon: FileText },
    { id: "achievements", label: w("Achievements", "ජයග්‍රහණ"), icon: Award },
    { id: "analytics", label: w("Academic Performance", "අධ්‍යයන ප්‍රගතිය"), icon: TrendingUp, privateOnly: true },
    { id: "classes", label: w("Enrolled Classes", "ලියාපදිංචි පන්ති"), icon: GraduationCap, privateOnly: true },
    { id: "resources", label: w("Resources", "සම්පත්"), icon: BookOpen, privateOnly: true },
    { id: "saved", label: w("Saved Posts", "සුරැකි සටහන්"), icon: Bookmark, privateOnly: true },
  ];
  const visibleTabs = tabs.filter((t) => !t.privateOnly || is_owner);

  const pb = data.personal_bests;

  return (
    <div className="space-y-6 animate-rise">
      {toast && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/12 px-4 py-2.5 text-sm font-semibold text-emerald-800 dark:text-emerald-200"
        >
          <Check className="size-4" />
          <span>{toast}</span>
        </div>
      )}

      {/* TIKTOK-INSPIRED COVER + INSTAGRAM-INSPIRED IDENTITY HEADER */}
      <section className="card overflow-hidden !p-0">
        {/* Full-width Cover Photograph with smooth theme-aware bottom fade (zero opaque white band) */}
        <div className="group/cover relative h-44 w-full overflow-hidden sm:h-56 md:h-64">
          {profile.has_cover ? (
            <img
              src={coverSrc}
              alt={w("Profile cover", "පැතිකඩ කවරය")}
              style={{ objectPosition: profile.cover_position || "50% 50%" }}
              className="size-full object-cover transition-transform duration-700 group-hover/cover:scale-[1.02]"
            />
          ) : (
            <div className="relative size-full bg-gradient-to-br from-[#010528] via-[#0B2D78] to-[#0077FF]">
              <div className="bg-grid absolute inset-0 opacity-35" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-8 top-4 font-display text-8xl italic text-white/15"
              >
                ∫
              </span>
            </div>
          )}

          {/* Smooth theme-aware bottom fade directly into card background */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-card via-card/65 to-transparent"
          />

          {/* Independent Edit Cover Pencil Button (hover/focus on desktop, always discoverable on mobile; owner-only) */}
          {is_owner && (
            <button
              type="button"
              onClick={() => setPhotoModal("cover")}
              aria-label={w("Edit cover photograph", "කවර ඡායාරූපය සංස්කරණය")}
              className="absolute right-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-[#010528]/70 px-3 py-1.5 text-xs font-semibold text-white shadow-md backdrop-blur-md transition md:opacity-0 md:group-hover/cover:opacity-100 md:focus-visible:opacity-100 hover:bg-[#010528]"
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{w("Edit cover", "කවරය")}</span>
            </button>
          )}
        </div>

        {/* Overlapping Avatar + Identity + Action Buttons + Social Stats */}
        <div className="relative px-5 pb-6 sm:px-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            {/* Avatar + Independent Edit Avatar Pencil */}
            <div className="flex items-end gap-4">
              <div className="group/avatar relative -mt-16 shrink-0">
                <div className="overflow-hidden rounded-full border-4 border-card bg-card shadow-glow">
                  {profile.has_avatar ? (
                    <img
                      src={avatarSrc}
                      alt={profile.name}
                      style={{ objectPosition: profile.avatar_position || "50% 50%" }}
                      className="size-24 rounded-full object-cover sm:size-28"
                    />
                  ) : (
                    <Avatar name={profile.name} size="xl" />
                  )}
                </div>
                {is_owner && (
                  <button
                    type="button"
                    onClick={() => setPhotoModal("avatar")}
                    aria-label={w("Edit profile picture", "පැතිකඩ ඡායාරූපය සංස්කරණය")}
                    className="absolute bottom-1 right-1 grid size-8 place-items-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow-md transition hover:scale-110 md:opacity-0 md:group-hover/avatar:opacity-100 md:focus-visible:opacity-100"
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="min-w-0 pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="!my-0 !text-2xl font-bold text-foreground sm:!text-3xl">
                    {profile.name}
                  </h1>
                  {profile.is_private && (
                    <Lock className="size-4 text-muted-foreground" aria-label={w("Private account", "පෞද්ගලික ගිණුම")} />
                  )}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                  {profile.username && (
                    <span className="font-mono font-semibold text-foreground/80">@{profile.username}</span>
                  )}
                  {profile.batch_label && (
                    <span className="rounded-full bg-primary/12 px-2.5 py-0.5 font-bold text-primary">
                      {profile.batch_label}
                    </span>
                  )}
                  {profile.school && <span>{profile.school}</span>}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {is_owner ? (
                <>
                  <button
                    type="button"
                    onClick={openEditProfile}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow-xs transition hover:opacity-90"
                  >
                    <Edit3 className="size-3.5" aria-hidden="true" />
                    {w("Edit Profile", "පැතිකඩ සංස්කරණය")}
                  </button>
                  <button
                    type="button"
                    onClick={openEditAbout}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-4 py-1.5 text-xs font-bold text-foreground transition hover:border-primary hover:text-primary"
                  >
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    {w("Edit About", "විස්තර සංස්කරණය")}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleFollowToggle()}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                      data.follow_status === "following"
                        ? "border border-border bg-card text-foreground hover:border-destructive/50 hover:text-destructive"
                        : data.follow_status === "requested"
                          ? "border border-warm/45 bg-warm/15 text-[#9A4B06] dark:text-[#F5A623]"
                          : "bg-primary text-primary-foreground hover:opacity-90"
                    }`}
                  >
                    {data.follow_status === "following" ? (
                      <>
                        <UserCheck className="size-3.5" />
                        {w("Following", "අනුගමනය කරයි")}
                      </>
                    ) : data.follow_status === "requested" ? (
                      w("Requested", "ඉල්ලීම යවා ඇත")
                    ) : (
                      <>
                        <UserPlus className="size-3.5" />
                        {w("Follow", "අනුගමනය")}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareOpen(true)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-4 py-1.5 text-xs font-bold text-primary transition hover:bg-primary/18"
                  >
                    <BarChart3 className="size-3.5" />
                    {w("Compare Progress", "ප්‍රගතිය සංසන්දනය")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportOpen(true)}
                    aria-label={w("Report user", "පරිශීලකයා වාර්තා කරන්න")}
                    className="grid size-9 place-items-center rounded-full border border-border text-muted-foreground hover:border-amber-500 hover:text-amber-600"
                  >
                    <Flag className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleBlock()}
                    aria-label={w("Block student", "සිසුවා අවහිර කරන්න")}
                    className="grid size-9 place-items-center rounded-full border border-border text-muted-foreground hover:border-destructive hover:text-destructive"
                  >
                    <UserX className="size-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Bio & Top Earned Badges */}
          {can_view_details && profile.bio && (
            <p className="mt-4 max-w-2xl whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
              {profile.bio}
            </p>
          )}

          {can_view_details && (data.badges.length > 0 || data.monthly_solver_badges.length > 0) && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {data.monthly_solver_badges.slice(0, 2).map((mb) => (
                <span
                  key={mb.id}
                  className="inline-flex items-center gap-1 rounded-full border border-[#F5A623]/40 bg-[#F5A623]/12 px-2.5 py-0.5 text-[11px] font-bold text-[#9A4B06] dark:text-[#F5A623]"
                >
                  <Trophy className="size-3" />
                  {w(mb.title_en, mb.title_si)}
                </span>
              ))}
              {data.badges.slice(0, 4).map((b) => (
                <span
                  key={b.id}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    b.source === "teacher_verified"
                      ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                      : "border-primary/30 bg-primary/10 text-primary"
                  }`}
                >
                  {b.source === "teacher_verified" ? (
                    <ShieldCheck className="size-3" />
                  ) : (
                    <Award className="size-3" />
                  )}
                  {w(b.title_en, b.title_si)}
                </span>
              ))}
            </div>
          )}

          {/* INSTAGRAM-STYLE SOCIAL STATS ROW: Posts · Followers · Following */}
          <div className="mt-5 flex flex-wrap items-center gap-6 border-t border-border/75 pt-4">
            <button
              type="button"
              onClick={() => setTab("posts")}
              className="group text-left transition hover:text-primary"
            >
              <span className="block font-mono text-lg font-extrabold text-foreground group-hover:text-primary">
                {stats.posts}
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                {w("Posts", "සටහන්")}
              </span>
            </button>
            <button
              type="button"
              disabled={!is_owner && !profile.show_followers_list}
              onClick={() => void openConnections("followers")}
              className="group text-left transition hover:text-primary disabled:cursor-default"
            >
              <span className="block font-mono text-lg font-extrabold text-foreground group-hover:text-primary">
                {stats.followers}
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                {w("Followers", "අනුගාමිකයන්")}
                {is_owner && stats.pending_requests > 0 && (
                  <span className="ml-1.5 rounded-full bg-warm/20 px-1.5 py-0.5 text-[10px] font-bold text-[#9A4B06] dark:text-[#F5A623]">
                    +{stats.pending_requests}
                  </span>
                )}
              </span>
            </button>
            <button
              type="button"
              disabled={!is_owner && !profile.show_followers_list}
              onClick={() => void openConnections("following")}
              className="group text-left transition hover:text-primary disabled:cursor-default"
            >
              <span className="block font-mono text-lg font-extrabold text-foreground group-hover:text-primary">
                {stats.following}
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                {w("Following", "අනුගමනය කරන")}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* PRIVATE ACCOUNT NOTICE FOR NON-FOLLOWERS */}
      {!can_view_details ? (
        <section className="card py-12 text-center">
          <Lock className="mx-auto size-9 text-muted-foreground" />
          <h2 className="!mt-3 !mb-1 text-lg">{w("This account is private", "මෙම ගිණුම පෞද්ගලිකයි")}</h2>
          <p className="mx-auto max-w-md text-sm">
            {w(
              "Follow this student to view their posts, bio, and permitted achievements once approved.",
              "අනුමැතිය ලැබුණු පසු ඔවුන්ගේ සටහන් සහ ජයග්‍රහණ බැලීමට අනුගමනය කරන්න.",
            )}
          </p>
        </section>
      ) : (
        <>
          {/* PROFILE TABS BAR */}
          <div
            role="tablist"
            className="no-scrollbar flex gap-1.5 overflow-x-auto rounded-2xl border border-border bg-card/85 p-1.5 backdrop-blur-md"
          >
            {visibleTabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  tab === id
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                }`}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* TAB 1: OVERVIEW */}
          {tab === "overview" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="card space-y-4">
                <h2 className="!my-0 text-lg">{w("About & Academic Focus", "විස්තර සහ අධ්‍යයන අවධානය")}</h2>
                {profile.academic_interests && (
                  <div>
                    <p className="eyebrow">{w("Academic interests", "අධ්‍යයන අභිලාෂ")}</p>
                    <p className="mt-1 text-sm text-foreground">{profile.academic_interests}</p>
                  </div>
                )}
                {profile.favorite_topics && (
                  <div>
                    <p className="eyebrow">{w("Favorite Combined Maths topics", "ප්‍රියතම ගණිත මාතෘකා")}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {profile.favorite_topics.split(",").map((topic) => topic.trim()).filter(Boolean).map((topic) => (
                        <span key={topic} className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                          {topic}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {profile.learning_goals && (
                  <div>
                    <p className="eyebrow">{w("Learning goals", "ඉගෙනුම් ඉලක්ක")}</p>
                    <p className="mt-1 text-sm text-foreground">{profile.learning_goals}</p>
                  </div>
                )}
                {!profile.academic_interests && !profile.favorite_topics && !profile.learning_goals && (
                  <p className="text-sm text-muted-foreground">
                    {is_owner
                      ? w("Click Edit About to share your favorite maths topics, goals, and qualifications.", "ඔබේ ප්‍රියතම මාතෘකා සහ ඉලක්ක එක් කිරීමට විස්තර සංස්කරණය ක්ලික් කරන්න.")
                      : w("No additional academic details shared yet.", "අමතර අධ්‍යයන විස්තර තවම බෙදාගෙන නැත.")}
                  </p>
                )}

                {profile.qualifications.length > 0 && (
                  <div className="border-t border-border pt-3">
                    <p className="eyebrow">{w("Qualifications", "සුදුසුකම්")}</p>
                    <ul className="mt-2 space-y-1.5 text-sm">
                      {profile.qualifications.map((q) => (
                        <li key={q.id} className="rounded-xl border border-border/70 bg-secondary/30 px-3 py-2">
                          <strong className="text-foreground">{q.title}</strong>
                          {(q.issuer || q.year) && (
                            <span className="ml-2 text-xs text-muted-foreground">
                              {[q.issuer, q.year].filter(Boolean).join(" · ")}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {is_owner && profile.certificates.length > 0 && (
                  <div className="border-t border-border pt-3">
                    <p className="eyebrow flex items-center gap-1.5">
                      <Lock className="size-3" />
                      {w("Private Certificates (only visible to you)", "පෞද්ගලික සහතික (ඔබට පමණි)")}
                    </p>
                    <ul className="mt-2 space-y-1.5 text-sm">
                      {profile.certificates.map((c) => (
                        <li key={c.id} className="rounded-xl border border-border/70 bg-secondary/30 px-3 py-2">
                          <strong className="text-foreground">{c.title}</strong>
                          {(c.issuer || c.year) && (
                            <span className="ml-2 text-xs text-muted-foreground">
                              {[c.issuer, c.year].filter(Boolean).join(" · ")}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              {/* Personal Bests Snapshot */}
              {pb && (
                <section className="card space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="!my-0 text-lg">{w("Personal Bests", "පෞද්ගලික ඉහළම දක්ෂතා")}</h2>
                    <Trophy className="size-5 text-warm" />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {[
                      [w("Highest Paper", "ඉහළම පත්‍රය"), pb.highest_paper_pct !== null ? `${pb.highest_paper_pct}%` : "—"],
                      [w("Highest Quiz", "ඉහළම කෙටි පරීක්ෂණය"), pb.highest_quiz_pct !== null ? `${pb.highest_quiz_pct}%` : "—"],
                      [w("Best Monthly Avg", "හොඳම මාසික සාමාන්‍යය"), pb.best_monthly_avg !== null ? `${pb.best_monthly_avg}%` : "—"],
                      [w("Current Average", "වත්මන් සාමාන්‍යය"), pb.current_average !== null ? `${pb.current_average}%` : "—"],
                      [w("Rolling 3-Paper Avg", "3-පත්‍ර සාමාන්‍යය"), pb.highest_rolling_avg !== null ? `${pb.highest_rolling_avg}%` : "—"],
                      [w("Strongest Topic", "ශක්තිමත්ම මාතෘකාව"), pb.strongest_topic ? `${pb.strongest_topic.topic} (${pb.strongest_topic.avg_pct}%)` : "—"],
                      [w("Most Improved", "වැඩිම ප්‍රගතිය"), pb.most_improved_topic ? `${pb.most_improved_topic.topic} (+${pb.most_improved_topic.delta}%)` : "—"],
                      [w("Papers Completed", "සම්පූර්ණ පත්‍ර"), String(pb.completed_papers)],
                      [w("Daily Solved", "විසඳූ දෛනික ගැටලු"), String(pb.daily_solved)],
                      [w("1st-Attempt Ticks", "පළමු උත්සාහ සලකුණු"), String(pb.first_attempt_solves)],
                      [w("Longest Streak", "දිගම අඛණ්ඩ මාලාව"), `${pb.longest_streak}d`],
                      [w("Active Study Hours", "ක්‍රියාකාරී අධ්‍යයන පැය"), `${pb.total_study_hours}h`],
                    ].map(([label, val]) => (
                      <div key={label} className="rounded-2xl border border-border/75 bg-secondary/35 p-3">
                        <p className="!m-0 text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                          {label}
                        </p>
                        <p className="!m-0 mt-1 truncate font-mono text-sm font-extrabold text-foreground">
                          {val}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* TAB 2: POSTS */}
          {tab === "posts" && (
            <section className="card space-y-3">
              <h2 className="!my-0 text-lg">{w("Published Posts", "ප්‍රකාශිත සටහන්")} ({data.posts.length})</h2>
              {data.posts.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {w("No published posts yet.", "තවම ප්‍රකාශිත සටහන් නැත.")}
                </p>
              ) : (
                <div className="space-y-3">
                  {data.posts.map((p) => (
                    <a
                      key={p.id}
                      href={`/p/${p.id}`}
                      className="block rounded-2xl border border-border bg-secondary/30 p-4 transition hover:border-primary/50"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="rounded-full bg-primary/12 px-2.5 py-0.5 font-semibold text-primary">
                          {p.topic || p.kind}
                        </span>
                        <span>{new Date(p.created_at).toLocaleDateString()}</span>
                      </div>
                      <h3 className="!my-1.5 text-base font-bold text-foreground">{p.title}</h3>
                      <p className="line-clamp-2 text-sm text-muted-foreground">{p.body}</p>
                      <p className="mt-2 text-xs font-semibold text-muted-foreground">
                        {p.reaction_count} {w("reactions", "ප්‍රතිචාර")} · {p.reply_count} {w("replies", "පිළිතුරු")}
                      </p>
                    </a>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 3: ACHIEVEMENTS */}
          {tab === "achievements" && (
            <div className="space-y-6">
              <section className="card space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="!my-0 text-lg">{w("Earned Achievement Badges", "දිනාගත් පදක්කම්")}</h2>
                  <Award className="size-5 text-warm" />
                </div>
                {data.badges.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {w(
                      "Complete released papers, quizzes, and 7-day daily challenge streaks to unlock badges.",
                      "පදක්කම් දිනාගැනීමට ප්‍රශ්න පත්‍ර, කෙටි පරීක්ෂණ සහ දෛනික අභියෝග සම්පූර්ණ කරන්න.",
                    )}
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {data.badges.map((b) => (
                      <div
                        key={b.id}
                        className={`rounded-2xl border p-4 ${
                          b.source === "teacher_verified"
                            ? "border-emerald-500/40 bg-emerald-500/10"
                            : "border-primary/30 bg-primary/8"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            {b.source === "teacher_verified"
                              ? w("Teacher Verified", "ගුරු සත්‍යාපිත")
                              : w("Platform Earned", "පද්ධති පදක්කම")}
                          </span>
                          <Trophy className="size-4 text-warm" />
                        </div>
                        <h3 className="!my-1 text-sm font-bold text-foreground">
                          {w(b.title_en, b.title_si)}
                        </h3>
                        <p className="!m-0 text-xs text-muted-foreground">
                          {w(b.description_en, b.description_si)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {is_owner && <DailyAchievementsSection mode="achievements" studentName={profile.name} />}

              <section className="card space-y-4">
                <h2 className="!my-0 text-lg">{w("Milestones & Monthly Awards", "සන්ධිස්ථාන සහ මාසික සම්මාන")}</h2>
                <ProfileMilestones
                  milestones={[
                    ...(data.monthly_solver_badges || []).map((mb) => ({
                      id: mb.id,
                      code: `MONTHLY_SOLVER_${mb.month_key}`,
                      title_en: mb.title_en,
                      title_si: mb.title_si,
                      description_en: `Awarded with ${mb.qualifying_count} first-attempt green ticks.`,
                      description_si: `පළමු උත්සාහ කොළ සලකුණු ${mb.qualifying_count}ක් සමඟ දිනාගත් සම්මානය.`,
                      earned: true,
                      progress: mb.qualifying_count,
                      target: mb.qualifying_count,
                      earned_at: mb.awarded_at,
                    })),
                    ...(data.milestones || []),
                  ]}
                />
              </section>

              {profile.self_achievements.length > 0 && (
                <section className="card space-y-3">
                  <h2 className="!my-0 text-lg">{w("Student-Reported Academic Achievements", "ශිෂ්‍ය වාර්තා කළ අධ්‍යයන ජයග්‍රහණ")}</h2>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {profile.self_achievements.map((item) => (
                      <div key={item.id} className="rounded-2xl border border-border bg-secondary/30 p-3.5">
                        <p className="!m-0 text-sm font-bold text-foreground">{item.title}</p>
                        {(item.issuer || item.year) && (
                          <p className="!m-0 mt-0.5 text-xs text-muted-foreground">
                            {[item.issuer, item.year].filter(Boolean).join(" · ")}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* TAB 4: ACADEMIC PERFORMANCE (OWNER ONLY) */}
          {tab === "analytics" && is_owner && (
            <div className="space-y-6">
              <DailyAchievementsSection mode="analytics" studentName={profile.name} />

              <section className="card space-y-4">
                <h2 className="!my-0 text-lg">{w("12-Month Learning Activity Heatmap", "මාස 12 ඉගෙනුම් ක්‍රියාකාරකම් සිතියම")}</h2>
                <ActivityHeatmap days={data.heatmap || []} />
              </section>

              <div className="grid gap-6 lg:grid-cols-2">
                <section className="card space-y-4">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="size-5 text-primary" />
                    <h2 className="!my-0 text-lg">{w("Paper Marks Trend", "ප්‍රශ්න පත්‍ර ලකුණු ප්‍රගතිය")}</h2>
                  </div>
                  <MarksTrendChart marks={data.marks} />
                </section>

                <section className="card space-y-4">
                  <div className="flex items-center gap-2">
                    <Compass className="size-5 text-primary" />
                    <h2 className="!my-0 text-lg">{w("Topic Accuracy Radar", "මාතෘකා නිරවද්‍යතාව")}</h2>
                  </div>
                  <TopicRadarChart topics={data.topic_accuracy || []} ready={Boolean(data.topic_radar_ready)} />
                </section>
              </div>

              {/* Monthly Averages & Quiz Trend */}
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="card space-y-3">
                  <h2 className="!my-0 text-lg">{w("Monthly Average Progress", "මාසික සාමාන්‍ය ප්‍රගතිය")}</h2>
                  {data.monthly_averages.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {w("No monthly paper averages recorded yet.", "මාසික සාමාන්‍යයන් තවම නොමැත.")}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {data.monthly_averages.map((m) => (
                        <div key={m.month_key} className="space-y-1">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="font-mono text-foreground">{m.month_key}</span>
                            <span className="font-mono text-primary">{m.avg_pct}% ({m.assessments})</span>
                          </div>
                          <div className="h-2.5 overflow-hidden rounded-full bg-secondary">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, m.avg_pct)}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="card space-y-3">
                  <h2 className="!my-0 text-lg">{w("Published Quiz Results", "ප්‍රකාශිත කෙටි පරීක්ෂණ ප්‍රතිඵල")}</h2>
                  {data.quizzes.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {w("No published quiz marks recorded yet.", "ප්‍රකාශිත කෙටි පරීක්ෂණ ලකුණු තවම නැත.")}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {data.quizzes.map((q) => (
                        <div key={q.id} className="flex items-center justify-between rounded-xl border border-border bg-secondary/35 px-3.5 py-2.5 text-sm">
                          <div>
                            <p className="!m-0 font-semibold text-foreground">{q.quiz_title}</p>
                            <p className="!m-0 text-xs text-muted-foreground">{q.topic || q.assessment_window}</p>
                          </div>
                          <strong className="font-mono text-primary">
                            {q.percentage !== null ? `${q.percentage}%` : statusName(q.status, w)}
                          </strong>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* TAB 5: ENROLLED CLASSES (OWNER ONLY) */}
          {tab === "classes" && is_owner && (
            <section className="card space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="!my-0 text-lg">{w("Enrolled Classes", "ලියාපදිංචි පන්ති")}</h2>
                <a href="/classes" className="text-xs font-bold text-primary hover:underline">
                  {w("Open My Classes →", "මගේ පන්ති →")}
                </a>
              </div>
              {data.enrolled_classes.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {w("No active class enrollments yet.", "තවම සක්‍රීය පන්ති ලියාපදිංචි කිරීම් නැත.")}
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {data.enrolled_classes.map((c, idx) => (
                    <a
                      key={`${c.id}-${idx}`}
                      href="/classes"
                      className="rounded-2xl border border-border bg-secondary/35 p-4 transition hover:border-primary/50"
                    >
                      <p className="eyebrow">{c.batch_name}</p>
                      <h3 className="!my-1 text-base font-bold text-foreground">{c.title}</h3>
                      <p className="!m-0 text-xs text-muted-foreground">{c.month_label}</p>
                    </a>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 6: RESOURCES (OWNER ONLY) */}
          {tab === "resources" && is_owner && (
            <section className="card space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="!my-0 text-lg">{w("Released Papers & Resources", "නිකුත් කළ ප්‍රශ්න පත්‍ර සහ සම්පත්")}</h2>
                <a href="/papers" className="text-xs font-bold text-primary hover:underline">
                  {w("Open Papers →", "ප්‍රශ්න පත්‍ර →")}
                </a>
              </div>
              {data.resources.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {w("No released papers available for your batches yet.", "තවම නිකුත් කළ ප්‍රශ්න පත්‍ර නැත.")}
                </p>
              ) : (
                <div className="space-y-2">
                  {data.resources.map((r) => (
                    <a
                      key={r.id}
                      href="/papers"
                      className="flex items-center justify-between rounded-2xl border border-border bg-secondary/35 px-4 py-3 text-sm transition hover:border-primary/50"
                    >
                      <div>
                        <p className="!m-0 font-bold text-foreground">{r.title}</p>
                        <p className="!m-0 text-xs text-muted-foreground">{r.batch_title} · {r.assessment_window}</p>
                      </div>
                      <span className="rounded-full bg-primary/12 px-2.5 py-0.5 text-xs font-bold text-primary">
                        {r.scheme_released ? w("Paper + Scheme", "පත්‍රය + පිළිතුරු") : w("Paper", "පත්‍රය")}
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 7: SAVED POSTS (OWNER ONLY) */}
          {tab === "saved" && is_owner && (
            <section className="card space-y-3">
              <h2 className="!my-0 text-lg">{w("Saved Posts", "සුරැකි සටහන්")} ({data.saved_posts.length})</h2>
              {data.saved_posts.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {w("Bookmark helpful maths discussions to find them here.", "ප්‍රයෝජනවත් ගණිත සටහන් සුරකින්න.")}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.saved_posts.map((p) => (
                    <a
                      key={p.id}
                      href={`/p/${p.id}`}
                      className="block rounded-2xl border border-border bg-secondary/35 p-4 transition hover:border-primary/50"
                    >
                      <p className="!m-0 text-xs font-semibold text-primary">{p.author_name} · {p.topic || p.kind}</p>
                      <h3 className="!my-1 text-base font-bold text-foreground">{p.title}</h3>
                      <p className="!m-0 line-clamp-2 text-xs text-muted-foreground">{p.body}</p>
                    </a>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}

      {/* INDEPENDENT PHOTO EDITOR MODAL (AVATAR OR COVER) */}
      {is_owner && photoModal && (
        <ProfilePhotoModal
          open={Boolean(photoModal)}
          kind={photoModal}
          hasExisting={photoModal === "avatar" ? profile.has_avatar : profile.has_cover}
          currentSrc={photoModal === "avatar" ? avatarSrc : coverSrc}
          initialPosition={photoModal === "avatar" ? profile.avatar_position : profile.cover_position}
          onClose={() => setPhotoModal(null)}
          onSaved={() => {
            setImgVersion((n) => n + 1);
            showToast(w("Photograph updated.", "ඡායාරූපය යාවත්කාලීන කළා."));
            void load();
          }}
        />
      )}

      {/* EDIT PROFILE MODAL */}
      {editProfileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#010528]/60 p-4 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setEditProfileOpen(false); }}
        >
          <form
            className="animate-cal-enter max-h-[88vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-3xl border border-border bg-card p-6 shadow-2xl"
            onSubmit={async (e) => {
              e.preventDefault();
              setEpError("");
              try {
                await call("settings-account-save", {
                  name: epName,
                  username: epUsername,
                  school: epSchool,
                  exam_year: epExamYear ? Number(epExamYear) : "",
                  batch_label: epBatchLabel,
                });
                setEditProfileOpen(false);
                showToast(w("Profile updated.", "පැතිකඩ යාවත්කාලීන කළා."));
                void load();
              } catch (err) {
                const code = err instanceof Error ? err.message : "";
                setEpError(
                  code === "username_taken"
                    ? w("That @username is already taken.", "මෙම @username දැනටමත් භාවිතයේ පවතී.")
                    : w("Check your details (username: 3–30 lowercase letters/numbers/._).", "විස්තර පරීක්ෂා කරන්න."),
                );
              }
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="!my-0 text-lg font-bold">{w("Edit Profile", "පැතිකඩ සංස්කරණය")}</h3>
              <button type="button" onClick={() => setEditProfileOpen(false)} className="grid size-8 place-items-center rounded-full hover:bg-secondary">
                <X className="size-4" />
              </button>
            </div>
            <label className="!m-0">
              {w("Display name", "පෙන්වන නම")}
              <input required maxLength={160} value={epName} onChange={(e) => setEpName(e.target.value)} />
            </label>
            <label className="!m-0">
              {w("Unique @username", "අනන්‍ය @username")}
              <input maxLength={30} value={epUsername} onChange={(e) => setEpUsername(e.target.value.toLowerCase())} placeholder="amaya.maths" />
            </label>
            <label className="!m-0">
              {w("School", "පාසල")}
              <input maxLength={140} value={epSchool} onChange={(e) => setEpSchool(e.target.value)} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="!m-0">
                {w("A/L Year", "උ/පෙළ වර්ෂය")}
                <input type="number" min={2020} max={2040} value={epExamYear} onChange={(e) => setEpExamYear(e.target.value)} placeholder="2027" />
              </label>
              <label className="!m-0">
                {w("Batch label", "කණ්ඩායම")}
                <input maxLength={40} value={epBatchLabel} onChange={(e) => setEpBatchLabel(e.target.value)} placeholder="2027 A/L" />
              </label>
            </div>
            {epError && <p role="alert" className="!m-0 text-xs font-semibold text-destructive">{epError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditProfileOpen(false)} className="rounded-full border border-border px-4 py-2 text-xs font-semibold">
                {w("Cancel", "අවලංගු")}
              </button>
              <button type="submit" className="btn !min-h-[38px] text-xs">
                {w("Save changes", "සුරකින්න")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT ABOUT MODAL */}
      {editAboutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#010528]/60 p-4 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setEditAboutOpen(false); }}
        >
          <form
            className="animate-cal-enter max-h-[88vh] w-full max-w-xl space-y-3 overflow-y-auto rounded-3xl border border-border bg-card p-6 shadow-2xl"
            onSubmit={async (e) => {
              e.preventDefault();
              await call("settings-account-save", {
                bio: eaBio,
                academic_interests: eaInterests,
                favorite_topics: eaFavTopics,
                learning_goals: eaGoals,
                qualifications: eaQualifications,
                certificates: eaCertificates,
                self_achievements: eaAchievements,
              });
              setEditAboutOpen(false);
              showToast(w("About details saved.", "විස්තර සුරකින ලදී."));
              void load();
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="!my-0 text-lg font-bold">{w("Edit About", "විස්තර සංස්කරණය")}</h3>
              <button type="button" onClick={() => setEditAboutOpen(false)} className="grid size-8 place-items-center rounded-full hover:bg-secondary">
                <X className="size-4" />
              </button>
            </div>
            <label className="!m-0">
              {w("Biography", "කෙටි හැඳින්වීම")} ({eaBio.length}/420)
              <textarea rows={3} maxLength={420} value={eaBio} onChange={(e) => setEaBio(e.target.value)} />
            </label>
            <label className="!m-0">
              {w("Academic interests", "අධ්‍යයන අභිලාෂ")}
              <input maxLength={300} value={eaInterests} onChange={(e) => setEaInterests(e.target.value)} placeholder="Engineering, Pure Mathematics" />
            </label>
            <label className="!m-0">
              {w("Favorite mathematics topics (comma separated)", "ප්‍රියතම ගණිත මාතෘකා")}
              <input maxLength={240} value={eaFavTopics} onChange={(e) => setEaFavTopics(e.target.value)} placeholder="Integration, Vectors, Mechanics" />
            </label>
            <label className="!m-0">
              {w("Learning goals", "ඉගෙනුම් ඉලක්ක")}
              <textarea rows={2} maxLength={400} value={eaGoals} onChange={(e) => setEaGoals(e.target.value)} />
            </label>

            {(
              [
                [w("Qualifications", "සුදුසුකම්"), eaQualifications, setEaQualifications],
                [w("Certificates (private)", "සහතික (පෞද්ගලික)"), eaCertificates, setEaCertificates],
                [w("Academic achievements", "අධ්‍යයන ජයග්‍රහණ"), eaAchievements, setEaAchievements],
              ] as const
            ).map(([heading, list, setter]) => (
              <div key={heading} className="space-y-2 rounded-2xl border border-border/80 bg-secondary/25 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground">{heading}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setter([
                        ...list,
                        { id: `it-${Date.now()}`, title: "", issuer: "", year: "", note: "" },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-bold text-primary"
                  >
                    <Plus className="size-3.5" /> {w("Add", "එක් කරන්න")}
                  </button>
                </div>
                {list.map((item, idx) => (
                  <div key={item.id} className="grid grid-cols-[1fr_1fr_72px_auto] items-center gap-1.5">
                    <input
                      value={item.title}
                      onChange={(e) =>
                        setter(list.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                      }
                      placeholder={w("Title", "මාතෘකාව")}
                      className="!m-0 !py-1.5 !text-xs"
                    />
                    <input
                      value={item.issuer}
                      onChange={(e) =>
                        setter(list.map((x, i) => (i === idx ? { ...x, issuer: e.target.value } : x)))
                      }
                      placeholder={w("Issuer", "ආයතනය")}
                      className="!m-0 !py-1.5 !text-xs"
                    />
                    <input
                      value={item.year}
                      onChange={(e) =>
                        setter(list.map((x, i) => (i === idx ? { ...x, year: e.target.value } : x)))
                      }
                      placeholder="2026"
                      className="!m-0 !py-1.5 !text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setter(list.filter((_, i) => i !== idx))}
                      aria-label={w("Remove", "ඉවත් කරන්න")}
                      className="grid size-7 place-items-center rounded-lg text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ))}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditAboutOpen(false)} className="rounded-full border border-border px-4 py-2 text-xs font-semibold">
                {w("Cancel", "අවලංගු")}
              </button>
              <button type="submit" className="btn !min-h-[38px] text-xs">
                {w("Save About", "සුරකින්න")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FOLLOWERS / FOLLOWING SEARCHABLE MODAL */}
      {connectionsModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#010528]/60 p-4 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setConnectionsModal(null); }}
        >
          <div className="animate-cal-enter flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <h3 className="!my-0 text-base font-bold">
                {connectionsModal === "followers" ? w("Followers", "අනුගාමිකයන්") : w("Following", "අනුගමනය කරන")}
              </h3>
              <button type="button" onClick={() => setConnectionsModal(null)} className="grid size-8 place-items-center rounded-full hover:bg-secondary">
                <X className="size-4" />
              </button>
            </div>
            <div className="border-b border-border px-4 py-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={connFilter}
                  onChange={(e) => setConnFilter(e.target.value)}
                  placeholder={w("Filter list…", "පෙරන්න…")}
                  className="!m-0 !rounded-full !pl-9 !py-1.5 !text-sm"
                />
              </div>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {is_owner && connectionsModal === "followers" && connections && connections.pending_requests.length > 0 && (
                <div className="mb-3 space-y-2 rounded-2xl border border-warm/40 bg-warm/10 p-3">
                  <p className="!m-0 text-xs font-bold text-[#9A4B06] dark:text-[#F5A623]">
                    {w("Pending Follow Requests", "අනුමැතිය අපේක්ෂිත ඉල්ලීම්")} ({connections.pending_requests.length})
                  </p>
                  {connections.pending_requests.map((req) => (
                    <div key={req.id} className="flex items-center justify-between gap-2 text-xs">
                      <a href={`/u/${req.username || req.id}`} className="font-bold text-foreground hover:text-primary">
                        {req.name}
                      </a>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await call("social-follow-respond", { follower_id: Number(req.id), decision: "accept" });
                            void openConnections("followers");
                            void load();
                          }}
                          className="rounded-full bg-primary px-2.5 py-1 font-bold text-primary-foreground"
                        >
                          {w("Accept", "පිළිගන්න")}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await call("social-follow-respond", { follower_id: Number(req.id), decision: "decline" });
                            void openConnections("followers");
                            void load();
                          }}
                          className="rounded-full border border-border bg-card px-2.5 py-1 font-semibold"
                        >
                          {w("Decline", "ප්‍රතික්ෂේප")}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {!connections ? (
                <p className="py-6 text-center text-xs text-muted-foreground">{w("Loading…", "පූරණය වෙමින්…")}</p>
              ) : (
                (connectionsModal === "followers" ? connections.followers : connections.following)
                  .filter((p) => {
                    const q = connFilter.trim().toLowerCase();
                    return !q || p.name.toLowerCase().includes(q) || p.username.toLowerCase().includes(q);
                  })
                  .map((person) => (
                    <div key={person.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-secondary/25 px-3 py-2">
                      <a href={`/u/${person.username || person.id}`} className="flex min-w-0 flex-1 items-center gap-2.5">
                        {person.has_avatar ? (
                          <img src={`/api/profile-image/${person.id}/avatar`} alt={person.name} className="size-9 rounded-full object-cover" />
                        ) : (
                          <Avatar name={person.name} size="sm" />
                        )}
                        <div className="min-w-0">
                          <p className="!m-0 truncate text-sm font-bold text-foreground">{person.name}</p>
                          <p className="!m-0 truncate text-xs text-muted-foreground">
                            {person.username ? `@${person.username}` : person.batch_label}
                          </p>
                        </div>
                      </a>
                      {is_owner && connectionsModal === "followers" && (
                        <button
                          type="button"
                          onClick={async () => {
                            await call("social-remove-follower", { follower_id: Number(person.id) });
                            void openConnections("followers");
                            void load();
                          }}
                          aria-label={w("Remove follower", "ඉවත් කරන්න")}
                          className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:border-destructive hover:text-destructive"
                        >
                          <UserMinus className="size-3" />
                          {w("Remove", "ඉවත්")}
                        </button>
                      )}
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* REPORT USER MODAL */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#010528]/60 p-4 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setReportOpen(false); }}
        >
          <form
            className="w-full max-w-md space-y-3 rounded-3xl border border-border bg-card p-6 shadow-2xl"
            onSubmit={async (e) => {
              e.preventDefault();
              await call("social-report-user", { target_id: Number(profile.id), reason: reportReason });
              setReportOpen(false);
              setReportReason("");
              showToast(w("Report submitted to academy moderators.", "වාර්තාව ඇකඩමි පාලකයින් වෙත යොමු කළා."));
            }}
          >
            <h3 className="!my-0 text-base font-bold">{w("Report student account", "ගිණුම වාර්තා කරන්න")}</h3>
            <label className="!m-0">
              {w("Reason", "හේතුව")}
              <textarea required rows={3} maxLength={120} value={reportReason} onChange={(e) => setReportReason(e.target.value)} />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReportOpen(false)} className="rounded-full border border-border px-4 py-1.5 text-xs font-semibold">
                {w("Cancel", "අවලංගු")}
              </button>
              <button type="submit" className="btn !min-h-[36px] text-xs">
                {w("Submit report", "වාර්තා කරන්න")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* COMPARE PROGRESS MODAL */}
      {!is_owner && (
        <CompareProgressModal open={compareOpen} targetId={profile.id} onClose={() => setCompareOpen(false)} />
      )}
    </div>
  );
}
