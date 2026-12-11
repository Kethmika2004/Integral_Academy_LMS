import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  HelpCircle,
  KeyRound,
  Lock,
  Palette,
  Search,
  Shield,
  ShieldAlert,
  User,
  UserX,
} from "lucide-react";
import { protect } from "@/lib/access";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { Wait, useData, useError, useWords } from "@/components/ia/Forms";
import { call, type SettingsBundle, type StudentSettingsRecord } from "@/lib/client";
import { usePrefs, type Density, type Lang, type ThemeMode } from "@/lib/prefs";

export const Route = createFileRoute("/settings")({
  beforeLoad: protect("student"),
  component: SettingsPage,
});

type SectionKey = "account" | "appearance" | "privacy" | "notifications" | "security" | "support";

const SECTIONS: {
  id: SectionKey;
  titleEn: string;
  titleSi: string;
  descEn: string;
  descSi: string;
  keywords: string;
  icon: typeof User;
}[] = [
  {
    id: "account",
    titleEn: "Account & Personal Info",
    titleSi: "ගිණුම සහ පෞද්ගලික විස්තර",
    descEn: "Name, @username, bio, school, batch, contact",
    descSi: "නම, @username, විස්තර, පාසල, කණ්ඩායම",
    keywords: "name username bio school batch year email phone district qualifications certificates profile",
    icon: User,
  },
  {
    id: "appearance",
    titleEn: "Appearance",
    titleSi: "පෙනුම සහ භාෂාව",
    descEn: "Theme, language, motion, data saver, density",
    descSi: "තේමාව, භාෂාව, සජීවීකරණ, ඝනත්වය",
    keywords: "light dark system theme english sinhala language animation reduce motion data saver compact comfortable density",
    icon: Palette,
  },
  {
    id: "privacy",
    titleEn: "Privacy",
    titleSi: "පෞද්ගලිකත්වය",
    descEn: "Private account, search, Top 3, comparison, blocked",
    descSi: "පෞද්ගලික ගිණුම, සෙවුම, ඉහළම 3, සංසන්දනය, අවහිර කළ",
    keywords: "private search discovery follow school batch followers achievements leaderboard top 3 compare activity status blocked",
    icon: Lock,
  },
  {
    id: "notifications",
    titleEn: "Notifications",
    titleSi: "දැනුම්දීම්",
    descEn: "Classes, papers, marks, daily challenges, social",
    descSi: "පන්ති, ප්‍රශ්න පත්‍ර, ලකුණු, දෛනික අභියෝග, සමාජ",
    keywords: "announcements lessons papers schemes results messages daily challenge followers requests reactions comments achievements",
    icon: Bell,
  },
  {
    id: "security",
    titleEn: "Security",
    titleSi: "ආරක්ෂාව",
    descEn: "Password, active sessions, verification, deactivation",
    descSi: "මුරපදය, සක්‍රීය සැසි, තහවුරු කිරීම, අක්‍රීය කිරීම",
    keywords: "password sessions logout mfa recovery verification deactivate delete",
    icon: Shield,
  },
  {
    id: "support",
    titleEn: "Help & Support",
    titleSi: "උදව් සහ සහාය",
    descEn: "Report a problem, inappropriate content, contact admin, FAQ",
    descSi: "ගැටලුවක් වාර්තා කරන්න, පරිපාලනය අමතන්න, FAQ",
    keywords: "help support report problem inappropriate content admin contact faq",
    icon: HelpCircle,
  },
];

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="!m-0 flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-border/75 bg-secondary/25 px-4 py-3 transition hover:border-primary/40">
      <div className="min-w-0">
        <span className="block text-sm font-semibold text-foreground">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span>}
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-5 shrink-0 accent-primary"
      />
    </label>
  );
}

function SettingsPage() {
  const w = useWords();
  const explain = useError();
  const { applyServerSettings } = usePrefs();
  const { data, error, refresh } = useData<SettingsBundle>("settings-get");

  const [section, setSection] = useState<SectionKey>(() => {
    if (typeof window !== "undefined") {
      const s = new URLSearchParams(window.location.search).get("section");
      if (SECTIONS.some((x) => x.id === s)) return s as SectionKey;
    }
    return "account";
  });
  const [mobileDetailOpen, setMobileDetailOpen] = useState(() => {
    if (typeof window !== "undefined") {
      return Boolean(new URLSearchParams(window.location.search).get("section"));
    }
    return false;
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  // Account fields
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [school, setSchool] = useState("");
  const [examYear, setExamYear] = useState("");
  const [batchLabel, setBatchLabel] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("");

  // Settings record state
  const [st, setSt] = useState<StudentSettingsRecord | null>(null);
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(false);
  const [leaderboardAlias, setLeaderboardAlias] = useState("");

  // Security forms
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [deactPw, setDeactPw] = useState("");
  const [deactConfirm, setDeactConfirm] = useState("");
  const [deactReason, setDeactReason] = useState("");

  // Support ticket form
  const [ticketCat, setTicketCat] = useState<"problem" | "inappropriate" | "admin_contact">("problem");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketDetails, setTicketDetails] = useState("");

  useEffect(() => {
    if (!data) return;
    setName(data.account.name || "");
    setUsername(data.account.username || "");
    setBio(data.account.bio || "");
    setSchool(data.account.school || "");
    setExamYear(data.account.exam_year ? String(data.account.exam_year) : "");
    setBatchLabel(data.account.batch_label || "");
    setPhone(data.account.phone || "");
    setDistrict(data.account.district || "");
    setLeaderboardOptIn(Boolean(data.account.leaderboard_opt_in));
    setLeaderboardAlias(data.account.leaderboard_alias || "");
    setSt(data.settings);
  }, [data]);

  const filteredSections = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return SECTIONS;
    return SECTIONS.filter(
      (s) =>
        s.titleEn.toLowerCase().includes(q) ||
        s.titleSi.toLowerCase().includes(q) ||
        s.descEn.toLowerCase().includes(q) ||
        s.keywords.includes(q),
    );
  }, [searchTerm]);

  const flash = (msg: string, isErr = false) => {
    if (isErr) {
      setErrorMsg(msg);
      setStatusMsg("");
    } else {
      setStatusMsg(msg);
      setErrorMsg("");
    }
  };

  const saveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await call("settings-account-save", {
        name,
        username,
        bio,
        school,
        exam_year: examYear ? Number(examYear) : "",
        batch_label: batchLabel,
        phone,
        district,
      });
      flash(w("Account information saved.", "ගිණුම් විස්තර සුරකින ලදී."));
      refresh();
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "username_taken") {
        flash(w("That @username is already taken. Try another.", "මෙම @username දැනටමත් භාවිතයේ පවතී."), true);
      } else if (code === "username") {
        flash(
          w(
            "Usernames must be 3–30 lowercase letters, numbers, dots, or underscores.",
            "පරිශීලක නාමය අක්ෂර 3–30 (a-z, 0-9, ., _) විය යුතුය.",
          ),
          true,
        );
      } else {
        flash(explain(err), true);
      }
    } finally {
      setSaving(false);
    }
  };

  const saveAppearance = async (patch: Partial<StudentSettingsRecord>) => {
    if (!st) return;
    const next = { ...st, ...patch };
    setSt(next);
    applyServerSettings(next);
    try {
      await call("settings-appearance-save", {
        theme_mode: next.theme_mode,
        language: next.language,
        reduce_motion: next.reduce_motion,
        data_saver: next.data_saver,
        density: next.density,
      });
      flash(w("Appearance preferences saved & synced.", "පෙනුම සැකසුම් සුරකින ලදී."));
    } catch (err) {
      flash(explain(err), true);
    }
  };

  const savePrivacy = async (
    patch: Partial<StudentSettingsRecord>,
    optInOverride?: boolean,
    aliasOverride?: string,
  ) => {
    if (!st) return;
    const next = { ...st, ...patch };
    setSt(next);
    const nextOptIn = optInOverride !== undefined ? optInOverride : leaderboardOptIn;
    const nextAlias = aliasOverride !== undefined ? aliasOverride : leaderboardAlias;
    try {
      await call("settings-privacy-save", {
        ...next,
        leaderboard_opt_in: nextOptIn,
        leaderboard_alias: nextAlias,
      });
      flash(w("Privacy settings updated.", "පෞද්ගලිකත්ව සැකසුම් යාවත්කාලීන කළා."));
    } catch (err) {
      flash(explain(err), true);
    }
  };

  const saveNotifications = async (patch: Partial<StudentSettingsRecord>) => {
    if (!st) return;
    const next = { ...st, ...patch };
    setSt(next);
    try {
      await call("settings-notifications-save", next);
      flash(w("Notification preferences saved.", "දැනුම්දීම් සැකසුම් සුරකින ලදී."));
    } catch (err) {
      flash(explain(err), true);
    }
  };

  return (
    <DemoLayout area="student">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{w("Settings & Privacy Center", "සැකසුම් සහ පෞද්ගලිකත්ව මධ්‍යස්ථානය")}</p>
          <h1 className="!my-1 !text-3xl">{w("Settings", "සැකසුම්")}</h1>
        </div>
        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={w("Search settings…", "සැකසුම් සොයන්න…")}
            className="!m-0 !rounded-full !pl-10 !text-sm"
          />
        </div>
      </div>

      {statusMsg && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/12 px-4 py-3 text-sm font-semibold text-emerald-800 dark:text-emerald-200"
        >
          <Check className="size-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="mb-4 flex items-center gap-2 rounded-2xl border border-destructive/40 bg-destructive/12 px-4 py-3 text-sm font-semibold text-destructive"
        >
          <ShieldAlert className="size-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!data || !st ? (
        <Wait error={error} retry={refresh} />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
          {/* LEFT CATEGORY RAIL (hidden on mobile when a panel is open) */}
          <aside className={`min-w-0 max-w-full space-y-2 ${mobileDetailOpen ? "hidden lg:block" : "block"}`}>
            {filteredSections.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileDetailOpen(true);
                    setStatusMsg("");
                    setErrorMsg("");
                  }}
                  className={`flex w-full min-w-0 max-w-full items-center gap-3 overflow-hidden rounded-2xl border px-3.5 py-3 text-left transition ${
                    active
                      ? "border-primary/40 bg-primary/12 text-primary shadow-xs"
                      : "border-border/70 bg-card/80 text-foreground hover:border-primary/35 hover:bg-secondary/40"
                  }`}
                >
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-xl ${
                      active ? "bg-primary text-primary-foreground" : "bg-secondary text-primary"
                    }`}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="!m-0 truncate text-sm font-bold text-foreground">
                      {w(item.titleEn, item.titleSi)}
                    </p>
                    <p className="!m-0 truncate text-[11px] text-muted-foreground">
                      {w(item.descEn, item.descSi)}
                    </p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground lg:hidden" />
                </button>
              );
            })}
          </aside>

          {/* RIGHT SETTINGS PANEL */}
          <section className={`card space-y-5 ${!mobileDetailOpen ? "hidden lg:block" : "block"}`}>
            <button
              type="button"
              onClick={() => setMobileDetailOpen(false)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-primary lg:hidden"
            >
              <ArrowLeft className="size-3.5" />
              {w("All Settings", "සියලු සැකසුම්")}
            </button>

            {/* A. ACCOUNT & PERSONAL INFO */}
            {section === "account" && (
              <form onSubmit={saveAccount} className="space-y-4">
                <div>
                  <h2 className="!my-0 text-xl">{w("Account & Personal Information", "ගිණුම සහ පෞද්ගලික විස්තර")}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {w(
                      "Your permanent student login ID never changes when you update your display name, @username, or A/L batch.",
                      "ඔබේ නම, @username හෝ උ/පෙළ කණ්ඩායම වෙනස් කළද ස්ථිර ශිෂ්‍ය පිවිසුම් අංකය කිසිවිටෙක වෙනස් නොවේ.",
                    )}
                  </p>
                </div>

                <div className="grid gap-3 rounded-2xl border border-border bg-secondary/35 p-4 sm:grid-cols-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {w("Permanent Student Login ID", "ස්ථිර ශිෂ්‍ය පිවිසුම් අංකය")}
                    </span>
                    <p className="!m-0 mt-0.5 font-mono text-base font-bold text-foreground">
                      {data.account.login}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {w("Verified Email", "තහවුරු කළ ඊමේල්")}
                    </span>
                    <p className="!m-0 mt-0.5 truncate text-sm font-semibold text-foreground">
                      {data.account.email}
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="!m-0">
                    {w("Display name", "පෙන්වන නම")}
                    <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={160} />
                  </label>
                  <label className="!m-0">
                    {w("Public @username (unique)", "පොදු @username (අනන්‍ය)")}
                    <input
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase())}
                      placeholder="e.g. amaya.maths"
                      maxLength={30}
                    />
                  </label>
                  <label className="!m-0">
                    {w("School", "පාසල")}
                    <input value={school} onChange={(e) => setSchool(e.target.value)} maxLength={140} />
                  </label>
                  <label className="!m-0">
                    {w("A/L Examination Year", "උ/පෙළ විභාග වර්ෂය")}
                    <input
                      type="number"
                      min={2020}
                      max={2040}
                      value={examYear}
                      onChange={(e) => setExamYear(e.target.value)}
                      placeholder="2027"
                    />
                  </label>
                  <label className="!m-0">
                    {w("Academic batch label", "අධ්‍යයන කණ්ඩායම")}
                    <input
                      value={batchLabel}
                      onChange={(e) => setBatchLabel(e.target.value)}
                      placeholder="2027 A/L"
                      maxLength={40}
                    />
                  </label>
                  <label className="!m-0">
                    {w("Contact number (optional, private)", "දුරකථන අංකය (විකල්ප, පෞද්ගලික)")}
                    <input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
                  </label>
                  <label className="!m-0 sm:col-span-2">
                    {w("District (optional, private by default)", "දිස්ත්‍රික්කය (විකල්ප, පෞද්ගලික)")}
                    <input value={district} onChange={(e) => setDistrict(e.target.value)} maxLength={60} />
                  </label>
                  <label className="!m-0 sm:col-span-2">
                    {w("Biography", "කෙටි හැඳින්වීම")}
                    <textarea
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      maxLength={420}
                      placeholder={w(
                        "Share your A/L Combined Mathematics goals and favorite topics…",
                        "ඔබේ උ/පෙළ සංයුක්ත ගණිත ඉලක්ක බෙදාගන්න…",
                      )}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <a href="/profile" className="text-xs font-semibold text-primary hover:underline">
                    {w("Manage profile photo, cover, qualifications & certificates on Profile →", "ඡායාරූප සහ සුදුසුකම් පැතිකඩෙන් සකසන්න →")}
                  </a>
                  <button type="submit" disabled={saving} className="btn">
                    {saving ? w("Saving…", "සුරකිමින්…") : w("Save account info", "විස්තර සුරකින්න")}
                  </button>
                </div>
              </form>
            )}

            {/* B. APPEARANCE */}
            {section === "appearance" && (
              <div className="space-y-5">
                <h2 className="!my-0 text-xl">{w("Appearance & Language", "පෙනුම සහ භාෂාව")}</h2>

                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {w("Theme", "තේමාව")}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ["light", w("Light", "ආලෝක")],
                        ["dark", w("Dark", "අඳුරු")],
                        ["system", w("System", "පද්ධති")],
                      ] as [ThemeMode, string][]
                    ).map(([m, lbl]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => void saveAppearance({ theme_mode: m })}
                        className={`rounded-2xl border px-3 py-3 text-sm font-bold transition ${
                          st.theme_mode === m
                            ? "border-primary bg-primary/14 text-primary"
                            : "border-border bg-secondary/35 text-foreground hover:border-primary/40"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {w("Preferred learning language", "ඉගෙනුම් භාෂාව")}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ["en", "English"],
                        ["si", "සිංහල (Sinhala)"],
                      ] as [Lang, string][]
                    ).map(([l, lbl]) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => void saveAppearance({ language: l })}
                        className={`rounded-2xl border px-3 py-3 text-sm font-bold transition ${
                          st.language === l
                            ? "border-primary bg-primary/14 text-primary"
                            : "border-border bg-secondary/35 text-foreground hover:border-primary/40"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {w("Display density", "දර්ශන ඝනත්වය")}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ["comfortable", w("Comfortable", "සුවපහසු")],
                        ["compact", w("Compact", "සංයුක්ත")],
                      ] as [Density, string][]
                    ).map(([d, lbl]) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => void saveAppearance({ density: d })}
                        className={`rounded-2xl border px-3 py-3 text-sm font-bold transition ${
                          st.density === d
                            ? "border-primary bg-primary/14 text-primary"
                            : "border-border bg-secondary/35 text-foreground hover:border-primary/40"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <ToggleRow
                    label={w("Reduce animations", "සජීවීකරණ අඩු කරන්න")}
                    description={w(
                      "Minimize motion and transitions across Integral Academy.",
                      "සියලු සජීවීකරණ අවම කරන්න.",
                    )}
                    checked={st.reduce_motion}
                    onChange={(v) => void saveAppearance({ reduce_motion: v })}
                  />
                  <ToggleRow
                    label={w("Data saver", "දත්ත සුරැකීම")}
                    description={w(
                      "Avoid preloading heavy media on mobile connections.",
                      "ජංගම දත්ත භාවිතය අඩු කරන්න.",
                    )}
                    checked={st.data_saver}
                    onChange={(v) => void saveAppearance({ data_saver: v })}
                  />
                </div>
              </div>
            )}

            {/* C. PRIVACY */}
            {section === "privacy" && (
              <div className="space-y-4">
                <h2 className="!my-0 text-xl">{w("Privacy & Safety", "පෞද්ගලිකත්වය සහ ආරක්ෂාව")}</h2>
                <div className="space-y-2.5">
                  <ToggleRow
                    label={w("Private account", "පෞද්ගලික ගිණුම")}
                    description={w(
                      "Require your approval before other students can follow you or see full profile details.",
                      "අනෙකුත් සිසුන්ට අනුගමනය කිරීමට ඔබේ අනුමැතිය අවශ්‍ය වේ.",
                    )}
                    checked={st.is_private_account}
                    onChange={(v) => void savePrivacy({ is_private_account: v })}
                  />
                  <ToggleRow
                    label={w("Allow discovery through student search", "ශිෂ්‍ය සෙවුමේ පෙනී සිටීම")}
                    checked={st.allow_search_discovery}
                    onChange={(v) => void savePrivacy({ allow_search_discovery: v })}
                  />
                  <ToggleRow
                    label={w("Allow follow requests", "අනුගමන ඉල්ලීම් පිළිගැනීම")}
                    checked={st.allow_follow_requests}
                    onChange={(v) => void savePrivacy({ allow_follow_requests: v })}
                  />
                  <ToggleRow
                    label={w("Show school on profile", "පැතිකඩේ පාසල පෙන්වන්න")}
                    checked={st.show_school}
                    onChange={(v) => void savePrivacy({ show_school: v })}
                  />
                  <ToggleRow
                    label={w("Show A/L batch on profile", "පැතිකඩේ උ/පෙළ කණ්ඩායම පෙන්වන්න")}
                    checked={st.show_batch}
                    onChange={(v) => void savePrivacy({ show_batch: v })}
                  />
                  <ToggleRow
                    label={w("Show followers & following lists", "අනුගාමික ලැයිස්තු පෙන්වන්න")}
                    checked={st.show_followers_list}
                    onChange={(v) => void savePrivacy({ show_followers_list: v })}
                  />
                  <ToggleRow
                    label={w("Show academic achievements & badges", "ජයග්‍රහණ සහ පදක්කම් පෙන්වන්න")}
                    checked={st.show_achievements}
                    onChange={(v) => void savePrivacy({ show_achievements: v })}
                  />
                  <ToggleRow
                    label={w("Participate in Top 3 Academic Performers", "ඉහළම 3 අධ්‍යයන දක්ෂයින් ලැයිස්තුවට එක්වන්න")}
                    description={w(
                      "Opting out removes you immediately from all Top 3 leaderboard displays.",
                      "මෙය අක්‍රිය කළ වහාම ඔබ ඉහළම 3 ලැයිස්තුවෙන් ඉවත් වේ.",
                    )}
                    checked={leaderboardOptIn}
                    onChange={(v) => {
                      setLeaderboardOptIn(v);
                      void savePrivacy({}, v, leaderboardAlias);
                    }}
                  />
                  {leaderboardOptIn && (
                    <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-border bg-secondary/35 p-3">
                      <label className="!m-0 flex-1 text-xs">
                        {w("Leaderboard display alias (optional)", "ශ්‍රේණිගත අන්වර්ථ නම (විකල්ප)")}
                        <input
                          value={leaderboardAlias}
                          onChange={(e) => setLeaderboardAlias(e.target.value)}
                          maxLength={40}
                          placeholder={w("e.g. Amaya P.", "උදා: අමායා පී.")}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => void savePrivacy({}, leaderboardOptIn, leaderboardAlias)}
                        className="btn !min-h-[42px] !py-1.5 text-xs"
                      >
                        {w("Save alias", "සුරකින්න")}
                      </button>
                    </div>
                  )}
                  <ToggleRow
                    label={w("Allow academic comparison with friends", "මිතුරන් සමඟ අධ්‍යයන සංසන්දනයට ඉඩ දෙන්න")}
                    description={w(
                      "Only students who both enable this can compare aggregate progress.",
                      "දෙදෙනාම අවසර දුන් විට පමණක් සමස්ත ප්‍රගතිය සංසන්දනය කළ හැක.",
                    )}
                    checked={st.allow_academic_comparison}
                    onChange={(v) => void savePrivacy({ allow_academic_comparison: v })}
                  />
                  <ToggleRow
                    label={w("Show activity status", "ක්‍රියාකාරී තත්ත්වය පෙන්වන්න")}
                    checked={st.show_activity_status}
                    onChange={(v) => void savePrivacy({ show_activity_status: v })}
                  />
                </div>

                {/* Blocked Accounts */}
                <div className="border-t border-border pt-4">
                  <h3 className="!my-0 flex items-center gap-2 text-base font-bold">
                    <UserX className="size-4 text-destructive" />
                    {w("Blocked accounts", "අවහිර කළ ගිණුම්")} ({data.blocked.length})
                  </h3>
                  {data.blocked.length === 0 ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {w("You have not blocked any students.", "ඔබ කිසිදු සිසුවෙකු අවහිර කර නැත.")}
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {data.blocked.map((b) => (
                        <div
                          key={b.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-secondary/30 px-3.5 py-2.5"
                        >
                          <div>
                            <p className="!m-0 text-sm font-semibold text-foreground">{b.name}</p>
                            {b.username && <p className="!m-0 font-mono text-xs text-muted-foreground">@{b.username}</p>}
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await call("social-unblock", { target_id: Number(b.id) });
                              flash(w("Account unblocked.", "අවහිර කිරීම ඉවත් කළා."));
                              refresh();
                            }}
                            className="rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold hover:border-primary"
                          >
                            {w("Unblock", "අවහිර ඉවත් කරන්න")}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* D. NOTIFICATIONS */}
            {section === "notifications" && (
              <div className="space-y-3">
                <h2 className="!my-0 text-xl">{w("Notifications", "දැනුම්දීම්")}</h2>
                {(
                  [
                    ["notify_announcements", w("Class announcements", "පන්ති නිවේදන")],
                    ["notify_lessons", w("New lesson notifications", "නව පාඩම් දැනුම්දීම්")],
                    ["notify_papers", w("Paper releases", "ප්‍රශ්න පත්‍ර නිකුත් කිරීම්")],
                    ["notify_schemes", w("Marking scheme releases", "ලකුණු දීමේ පටිපාටි නිකුත් කිරීම්")],
                    ["notify_results", w("Published results", "ප්‍රකාශිත ප්‍රතිඵල")],
                    ["notify_messages", w("Group messages", "කණ්ඩායම් පණිවිඩ")],
                    ["notify_daily_challenge", w("Daily challenge reminders", "දෛනික අභියෝග සිහිකැඳවීම්")],
                    ["notify_followers", w("New followers", "නව අනුගාමිකයන්")],
                    ["notify_follow_requests", w("Follow requests", "අනුගමන ඉල්ලීම්")],
                    ["notify_reactions_comments", w("Reactions and comments", "ප්‍රතිචාර සහ අදහස්")],
                    ["notify_achievements", w("Achievement notifications", "ජයග්‍රහණ දැනුම්දීම්")],
                  ] as [keyof StudentSettingsRecord, string][]
                ).map(([key, label]) => (
                  <ToggleRow
                    key={key}
                    label={label}
                    checked={Boolean(st[key])}
                    onChange={(v) => void saveNotifications({ [key]: v })}
                  />
                ))}
              </div>
            )}

            {/* E. SECURITY */}
            {section === "security" && (
              <div className="space-y-6">
                <h2 className="!my-0 text-xl">{w("Security", "ආරක්ෂාව")}</h2>

                <div className="grid gap-3 rounded-2xl border border-border bg-secondary/35 p-4 text-xs sm:grid-cols-3">
                  <div>
                    <span className="font-bold uppercase text-muted-foreground">{w("Email status", "ඊමේල් තත්ත්වය")}</span>
                    <p className="!m-0 mt-1 font-semibold text-emerald-600 dark:text-emerald-400">
                      {data.account.verified ? w("Verified ✓", "තහවුරුයි ✓") : w("Unverified", "තහවුරු නැත")}
                    </p>
                  </div>
                  <div>
                    <span className="font-bold uppercase text-muted-foreground">{w("MFA", "ද්වි-සාධක ආරක්ෂාව")}</span>
                    <p className="!m-0 mt-1 font-semibold text-foreground">
                      {data.account.mfa_enabled ? w("Enabled", "සක්‍රියයි") : w("Standard student login", "සාමාන්‍ය ශිෂ්‍ය පිවිසුම")}
                    </p>
                  </div>
                  <div>
                    <span className="font-bold uppercase text-muted-foreground">{w("Account recovery", "ප්‍රතිසාධනය")}</span>
                    <p className="!m-0 mt-1">
                      <a href="/recover" className="font-semibold text-primary hover:underline">
                        {w("Recovery page →", "ප්‍රතිසාධන පිටුව →")}
                      </a>
                    </p>
                  </div>
                </div>

                {/* Change password */}
                <form
                  className="space-y-3 rounded-2xl border border-border p-4"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await call("settings-change-password", {
                        current_password: curPw,
                        new_password: newPw,
                      });
                      setCurPw("");
                      setNewPw("");
                      flash(w("Password updated and other sessions logged out.", "මුරපදය වෙනස් කර අනෙකුත් සැසි ඉවත් කළා."));
                      refresh();
                    } catch (err) {
                      flash(explain(err), true);
                    }
                  }}
                >
                  <h3 className="!my-0 flex items-center gap-2 text-base font-bold">
                    <KeyRound className="size-4 text-primary" />
                    {w("Change password", "මුරපදය වෙනස් කරන්න")}
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="!m-0">
                      {w("Current password", "වත්මන් මුරපදය")}
                      <input type="password" required value={curPw} onChange={(e) => setCurPw(e.target.value)} />
                    </label>
                    <label className="!m-0">
                      {w("New password (12+ chars)", "නව මුරපදය (අක්ෂර 12+)")}
                      <input type="password" required minLength={12} maxLength={128} value={newPw} onChange={(e) => setNewPw(e.target.value)} />
                    </label>
                  </div>
                  <button type="submit" className="btn text-xs">
                    {w("Update password", "මුරපදය යාවත්කාලීන කරන්න")}
                  </button>
                </form>

                {/* Active Sessions */}
                <div className="space-y-3 rounded-2xl border border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="!my-0 text-base font-bold">
                      {w("Active sessions", "සක්‍රීය සැසි")} ({data.sessions.length})
                    </h3>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await call<{ removed_count: number }>("settings-logout-other-sessions", {});
                        flash(
                          w(
                            `Signed out ${res.removed_count} other session(s).`,
                            `අනෙකුත් සැසි ${res.removed_count}ක් ඉවත් කළා.`,
                          ),
                        );
                        refresh();
                      }}
                      className="rounded-full border border-destructive/40 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10"
                    >
                      {w("Log out other sessions", "අනෙකුත් සැසි ඉවත් කරන්න")}
                    </button>
                  </div>
                  <div className="space-y-2">
                    {data.sessions.map((s) => (
                      <div
                        key={s.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-secondary/30 px-3.5 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="!m-0 truncate font-semibold text-foreground">{s.user_agent}</p>
                          <p className="!m-0 text-muted-foreground">
                            {new Date(s.created_at).toLocaleString()}
                          </p>
                        </div>
                        {s.is_current && (
                          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                            {w("Current", "වත්මන්")}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Account Deactivation Request */}
                <form
                  className="space-y-3 rounded-2xl border border-destructive/35 bg-destructive/5 p-4"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await call("settings-request-deactivation", {
                        current_password: deactPw,
                        confirm: deactConfirm,
                        reason: deactReason,
                      });
                      setDeactPw("");
                      setDeactConfirm("");
                      flash(w("Deactivation request recorded for academy review.", "අක්‍රීය කිරීමේ ඉල්ලීම සටහන් කළා."));
                      refresh();
                    } catch (err) {
                      flash(explain(err), true);
                    }
                  }}
                >
                  <h3 className="!my-0 text-base font-bold text-destructive">
                    {w("Request account deactivation", "ගිණුම අක්‍රීය කිරීමට ඉල්ලන්න")}
                  </h3>
                  {data.account.deactivation_requested_at && (
                    <p className="!m-0 text-xs font-semibold text-amber-700 dark:text-amber-300">
                      {w("Pending request submitted on ", "ඉල්ලීම යොමු කළ දිනය: ")}
                      {new Date(data.account.deactivation_requested_at).toLocaleString()}
                    </p>
                  )}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="!m-0">
                      {w("Confirm current password", "වත්මන් මුරපදය")}
                      <input type="password" required value={deactPw} onChange={(e) => setDeactPw(e.target.value)} />
                    </label>
                    <label className="!m-0">
                      {w("Type DEACTIVATE to confirm", "තහවුරු කිරීමට DEACTIVATE ලියන්න")}
                      <input required value={deactConfirm} onChange={(e) => setDeactConfirm(e.target.value)} placeholder="DEACTIVATE" />
                    </label>
                    <label className="!m-0 sm:col-span-2">
                      {w("Reason (optional)", "හේතුව (විකල්ප)")}
                      <input value={deactReason} onChange={(e) => setDeactReason(e.target.value)} maxLength={400} />
                    </label>
                  </div>
                  <button
                    type="submit"
                    className="rounded-full bg-destructive px-4 py-2 text-xs font-bold text-white hover:opacity-90"
                  >
                    {w("Submit deactivation request", "ඉල්ලීම යොමු කරන්න")}
                  </button>
                </form>
              </div>
            )}

            {/* F. HELP & SUPPORT */}
            {section === "support" && (
              <div className="space-y-5">
                <h2 className="!my-0 text-xl">{w("Help & Support", "උදව් සහ සහාය")}</h2>
                <form
                  className="space-y-3 rounded-2xl border border-border p-4"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await call("support-ticket-create", {
                        category: ticketCat,
                        subject: ticketSubject,
                        details: ticketDetails,
                      });
                      setTicketSubject("");
                      setTicketDetails("");
                      flash(w("Support request submitted to Integral Academy.", "සහාය ඉල්ලීම යොමු කළා."));
                      refresh();
                    } catch (err) {
                      flash(explain(err), true);
                    }
                  }}
                >
                  <label className="!m-0">
                    {w("Category", "වර්ගය")}
                    <select
                      value={ticketCat}
                      onChange={(e) => setTicketCat(e.target.value as "problem" | "inappropriate" | "admin_contact")}
                    >
                      <option value="problem">{w("Report a problem", "ගැටලුවක් වාර්තා කරන්න")}</option>
                      <option value="inappropriate">{w("Report inappropriate content", "නුසුදුසු අන්තර්ගතය වාර්තා කරන්න")}</option>
                      <option value="admin_contact">{w("Contact academy administration", "ඇකඩමි පරිපාලනය අමතන්න")}</option>
                    </select>
                  </label>
                  <label className="!m-0">
                    {w("Subject", "මාතෘකාව")}
                    <input required maxLength={160} value={ticketSubject} onChange={(e) => setTicketSubject(e.target.value)} />
                  </label>
                  <label className="!m-0">
                    {w("Details", "විස්තර")}
                    <textarea required rows={3} maxLength={2000} value={ticketDetails} onChange={(e) => setTicketDetails(e.target.value)} />
                  </label>
                  <button type="submit" className="btn text-xs">
                    {w("Send to academy team", "යොමු කරන්න")}
                  </button>
                </form>

                {data.support_tickets.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="!my-0 text-sm font-bold">{w("Your recent support requests", "ඔබේ මෑත සහාය ඉල්ලීම්")}</h3>
                    {data.support_tickets.map((t) => (
                      <div key={t.id} className="flex items-center justify-between rounded-xl border border-border/70 bg-secondary/30 px-3.5 py-2 text-xs">
                        <span className="font-semibold text-foreground">{t.subject}</span>
                        <span className="rounded-full bg-primary/12 px-2.5 py-0.5 font-bold text-primary">{t.status}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2 border-t border-border pt-4">
                  <h3 className="!my-0 text-sm font-bold">{w("Frequently Asked Questions", "නිතර අසන ප්‍රශ්න")}</h3>
                  {[
                    [
                      w("Does changing my @username or A/L batch change my student login ID?", "@username වෙනස් කළ විට පිවිසුම් අංකය වෙනස් වේද?"),
                      w("No. Your IA student login ID is permanent, and paid class enrollments are controlled separately by academy staff.", "නැත. ඔබේ IA පිවිසුම් අංකය ස්ථිර වන අතර පන්ති ප්‍රවේශය ඇකඩමිය මගින් පාලනය වේ."),
                    ],
                    [
                      w("How are Top 3 Academic Performers ranked?", "ඉහළම 3 දක්ෂයින් තෝරන්නේ කෙසේද?"),
                      w("By default, 70% published paper marks + 30% published quiz marks within your batch window (or paper average alone when no quizzes are published).", "පෙරනිමියෙන් ප්‍රකාශිත ප්‍රශ්න පත්‍ර 70% + කෙටි පරීක්ෂණ 30% ලෙස ගණනය වේ."),
                    ],
                  ].map(([q, a]) => (
                    <details key={q}>
                      <summary className="text-sm">{q}</summary>
                      <p className="mt-1.5 text-xs">{a}</p>
                    </details>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </DemoLayout>
  );
}
