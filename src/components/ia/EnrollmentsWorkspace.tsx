import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  FileText,
  GraduationCap,
  Layers,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { DemoLayout } from "./DemoLayout";
import { Wait, useData, useWords } from "./Forms";
import {
  call,
  type EnrollmentCatalogData,
  type EnrollmentOfferingItem,
} from "@/lib/client";

const MONTH_NAMES_EN = [
  "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
  "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER",
];
const MONTH_NAMES_SI = [
  "ජනවාරි", "පෙබරවාරි", "මාර්තු", "අප්‍රේල්", "මැයි", "ජූනි",
  "ජූලි", "අගෝස්තු", "සැප්තැම්බර්", "ඔක්තෝබර්", "නොවැම්බර්", "දෙසැම්බර්",
];

function stateMeta(state: EnrollmentOfferingItem["state"], w: (e: string, s: string) => string) {
  switch (state) {
    case "approved":
      return {
        label: w("Approved", "අනුමතයි"),
        cls: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
        pillCls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35",
      };
    case "pending":
      return {
        label: w("Pending approval", "අනුමැතිය බලාපොරොත්තුවෙන්"),
        cls: "bg-amber-500/20 text-amber-200 border-amber-400/40",
        pillCls: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35",
      };
    case "requested":
      return {
        label: w("Replace receipt", "රිසිට්පත නැවත යවන්න"),
        cls: "bg-orange-500/25 text-orange-100 border-orange-400/50",
        pillCls: "bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-500/35",
      };
    case "more_info":
      return {
        label: w("More info required", "වැඩි විස්තර අවශ්‍යයි"),
        cls: "bg-orange-500/25 text-orange-100 border-orange-400/50",
        pillCls: "bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-500/35",
      };
    case "rejected":
      return {
        label: w("Rejected", "ප්‍රතික්ෂේපයි"),
        cls: "bg-rose-500/25 text-rose-100 border-rose-400/50",
        pillCls: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35",
      };
    case "revoked":
      return {
        label: w("Revoked", "අවලංගුයි"),
        cls: "bg-rose-500/25 text-rose-100 border-rose-400/50",
        pillCls: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35",
      };
    case "expired":
      return {
        label: w("Expired", "කල් ඉකුත් විය"),
        cls: "bg-slate-500/30 text-slate-200 border-slate-400/35",
        pillCls: "bg-secondary text-muted-foreground border-border",
      };
    case "closed":
      return {
        label: w("Enrollment closed", "ලියාපදිංචිය වසා ඇත"),
        cls: "bg-slate-500/30 text-slate-200 border-slate-400/35",
        pillCls: "bg-secondary text-muted-foreground border-border",
      };
    case "upcoming":
      return {
        label: w("Upcoming", "ඉදිරියට"),
        cls: "bg-sky-500/20 text-sky-100 border-sky-400/40",
        pillCls: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35",
      };
    default:
      return {
        label: w("Available", "ලියාපදිංචියට විවෘතයි"),
        cls: "bg-primary/25 text-sky-100 border-sky-300/40",
        pillCls: "bg-primary/15 text-primary border-primary/35",
      };
  }
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("file_read_failed"));
    reader.readAsDataURL(file);
  });
}

export function EnrollmentsWorkspace() {
  const w = useWords();
  const si = w("a", "b") === "b";
  const { data, error, refresh } = useData<EnrollmentCatalogData>("enrollment-catalog");

  // Navigation state: null (4 categories) | "paper-classes" (2 paper batches) | "2027-theory" | "2028-theory" | "2029-theory" | "2027-paper" | "2028-paper"
  const [selectedCategory, setSelectedCategory] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("category") || null;
    }
    return null;
  });
  const [selectedYear, setSelectedYear] = useState<number | "all">("all");

  // 3-Step Enrollment Modal state
  const [checkoutItem, setCheckoutItem] = useState<EnrollmentOfferingItem | null>(null);
  const [replaceMode, setReplaceMode] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [copiedBank, setCopiedBank] = useState(false);
  const [paymentDate, setPaymentDate] = useState("");
  const [amountPaid, setAmountPaid] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [bankRef, setBankRef] = useState("");
  const [depositorName, setDepositorName] = useState("");
  const [studentNote, setStudentNote] = useState("");
  const [receiptFile, setReceiptFile] = useState<{
    name: string;
    mime: string;
    size: number;
    dataUrl: string;
  } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");
  const [submittedResult, setSubmittedResult] = useState<{ reference_code: string; status: string } | null>(null);
  const reqIdRef = useRef("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  // Escape closes checkout modal
  useEffect(() => {
    if (!checkoutItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) setCheckoutItem(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [checkoutItem, submitting]);

  const openCheckout = (item: EnrollmentOfferingItem, isReplace = false) => {
    setCheckoutItem(item);
    setReplaceMode(isReplace);
    setStep(isReplace ? 2 : 1);
    setPaymentDate(data?.colombo.today || new Date().toISOString().slice(0, 10));
    setAmountPaid(String(item.price));
    setPaymentMethod(item.enrollment?.payment_method || "bank_transfer");
    setBankRef(item.enrollment?.bank_reference || "");
    setDepositorName(item.enrollment?.depositor_name || data?.student.name || "");
    setStudentNote(item.enrollment?.student_note || "");
    setReceiptFile(null);
    setConfirmed(false);
    setModalError("");
    setSubmittedResult(null);
    reqIdRef.current = `enr-${item.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  };

  const handleFilePick = useCallback(async (file: File | null | undefined) => {
    if (!file) return;
    setModalError("");
    const allowed = ["image/png", "image/jpeg", "image/jpg", "application/pdf"];
    if (!allowed.includes(file.type)) {
      setModalError(w("Please upload a valid PNG, JPEG, or PDF receipt.", "කරුණාකර PNG, JPEG හෝ PDF රිසිට්පතක් උඩුගත කරන්න."));
      return;
    }
    if (file.size === 0 || file.size > 6 * 1024 * 1024) {
      setModalError(w("Receipt must be smaller than 6 MB.", "රිසිට්පත 6 MB ට වඩා කුඩා විය යුතුය."));
      return;
    }
    try {
      const dataUrl = await readAsDataUrl(file);
      setReceiptFile({ name: file.name, mime: file.type, size: file.size, dataUrl });
    } catch {
      setModalError(w("Unable to read selected file.", "තෝරාගත් ගොනුව කියවීමට නොහැකි විය."));
    }
  }, [w]);

  const handleSubmitEnrollment = async () => {
    if (!checkoutItem || !receiptFile || !confirmed || submitting) return;
    setSubmitting(true);
    setModalError("");
    try {
      const b64 = receiptFile.dataUrl.split(",")[1] || "";
      const res = replaceMode && checkoutItem.enrollment
        ? await call<{ ok: boolean; reference_code: string; status: string }>("enrollment-replace", {
            id: checkoutItem.enrollment.id,
            receipt_data: b64,
            receipt_filename: receiptFile.name,
            payment_date: paymentDate,
            bank_reference: bankRef,
            depositor_name: depositorName,
            student_note: studentNote,
          })
        : await call<{ ok: boolean; reference_code: string; status: string }>("enrollment-submit", {
            month: checkoutItem.id,
            receipt_data: b64,
            receipt_filename: receiptFile.name,
            payment_date: paymentDate,
            amount_paid: Number(amountPaid || checkoutItem.price),
            payment_method: paymentMethod,
            bank_reference: bankRef,
            depositor_name: depositorName,
            student_note: studentNote,
            client_request_id: reqIdRef.current,
          });
      setSubmittedResult({ reference_code: res.reference_code, status: res.status });
      setStep(4);
      refresh();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : w("Submission failed. Please check your details.", "ඉදිරිපත් කිරීම අසාර්ථක විය."));
    } finally {
      setSubmitting(false);
    }
  };

  const categoryOfferings = useMemo(() => {
    if (!data || !selectedCategory || selectedCategory === "paper-classes") return [];
    return data.offerings.filter((o) => o.category_key === selectedCategory);
  }, [data, selectedCategory]);

  const availableYears = useMemo(() => {
    const yrs = Array.from(new Set(categoryOfferings.map((o) => o.calendar_year))).sort((a, b) => a - b);
    return yrs;
  }, [categoryOfferings]);

  const filteredOfferings = useMemo(() => {
    if (selectedYear === "all") return categoryOfferings;
    return categoryOfferings.filter((o) => o.calendar_year === selectedYear);
  }, [categoryOfferings, selectedYear]);

  const selectCategory = (key: string | null) => {
    setSelectedCategory(key);
    setSelectedYear("all");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (key) url.searchParams.set("category", key);
      else url.searchParams.delete("category");
      window.history.replaceState({}, "", url.toString());
    }
  };

  const activeCategoryMeta = useMemo(() => {
    if (!data || !selectedCategory) return null;
    const cat = data.categories.find((c) => c.key === selectedCategory);
    if (cat) return { title: si ? cat.title_si : cat.title_en, subtitle: si ? cat.subtitle_si : cat.subtitle_en, parent: null as string | null };
    const pb = data.paper_batches.find((b) => b.category_key === selectedCategory);
    if (pb) return { title: pb.title, subtitle: `${pb.exam_year} A/L · ${pb.active_window}`, parent: "paper-classes" };
    return { title: selectedCategory.toUpperCase(), subtitle: "", parent: null as string | null };
  }, [data, selectedCategory, si]);

  const accentBadge = (accent: string) => {
    if (accent === "amber") return "bg-[#F5A623] text-[#050C38]";
    if (accent === "teal") return "bg-teal-400 text-[#050C38]";
    if (accent === "royal") return "bg-[#1A6CF0] text-white";
    return "bg-sky-400 text-[#050C38]";
  };

  return (
    <DemoLayout area="student">
      <div className="space-y-6 animate-rise">
        {/* Header & Breadcrumbs */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            {selectedCategory ? (
              <nav aria-label="Breadcrumb" className="mb-1.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <button
                  type="button"
                  onClick={() => selectCategory(null)}
                  className="hover:text-primary"
                >
                  {w("Enrollments", "ලියාපදිංචි")}
                </button>
                {activeCategoryMeta?.parent && (
                  <>
                    <ChevronRight className="size-3.5" />
                    <button
                      type="button"
                      onClick={() => selectCategory(activeCategoryMeta.parent)}
                      className="hover:text-primary"
                    >
                      {w("A/L Paper Classes", "උ/පෙළ ප්‍රශ්න පත්‍ර පන්ති")}
                    </button>
                  </>
                )}
                <ChevronRight className="size-3.5" />
                <span className="text-foreground">{activeCategoryMeta?.title}</span>
              </nav>
            ) : (
              <p className="eyebrow">{w("Course Catalog & Enrollment", "පාඨමාලා නාමාවලිය සහ ලියාපදිංචිය")}</p>
            )}
            <h1 className="!my-0 !text-[clamp(1.75rem,3vw,2.45rem)] tracking-tight">
              {selectedCategory ? activeCategoryMeta?.title : w("Enrollments", "ලියාපදිංචි")}
            </h1>
            <p className="!mt-1 max-w-2xl text-sm text-muted-foreground">
              {selectedCategory
                ? activeCategoryMeta?.subtitle || w("Choose a month below to enroll or check your payment approval status.", "ලියාපදිංචි වීමට හෝ ගෙවීම් අනුමැතිය පරීක්ෂා කිරීමට මාසයක් තෝරන්න.")
                : w("Choose your A/L Combined Mathematics track to browse monthly enrollments and paper batches.", "මාසික පන්ති සහ ප්‍රශ්න පත්‍ර කණ්ඩායම් බැලීමට ඔබගේ උ/පෙළ සංයුක්ත ගණිත කාණ්ඩය තෝරන්න.")}
            </p>
          </div>
          {selectedCategory && (
            <button
              type="button"
              onClick={() => selectCategory(activeCategoryMeta?.parent || null)}
              className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-card px-4 py-2 text-xs font-bold text-foreground shadow-xs transition hover:border-primary hover:text-primary"
            >
              <ArrowLeft className="size-3.5" />
              {activeCategoryMeta?.parent ? w("Back to Paper Classes", "ප්‍රශ්න පත්‍ර පන්ති වෙත") : w("All Categories", "සියලු කාණ්ඩ")}
            </button>
          )}
        </div>

        {!data ? (
          <Wait error={error} retry={refresh} />
        ) : !selectedCategory ? (
          /* =============================================================
             VIEW 1: FOUR LARGE PHOTOGRAPHIC CATEGORY CARDS (2x2 DESKTOP)
             ============================================================= */
          <div className="grid gap-5 md:grid-cols-2">
            {data.categories.map((cat, idx) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => selectCategory(cat.key)}
                style={{ animationDelay: `${idx * 70}ms` }}
                className="group relative flex min-h-[228px] w-full flex-col justify-between overflow-hidden rounded-[26px] border border-[#0B1C48]/25 bg-[#050C38] p-6 text-left shadow-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-h-[252px] sm:p-7"
              >
                <img
                  src={cat.cover_image}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 size-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#030926]/95 via-[#050E3A]/82 to-[#050E3A]/35 transition-opacity duration-300 group-hover:via-[#050E3A]/75"
                />
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-amber-200 backdrop-blur-md">
                    {cat.course_type === "paper" ? (
                      <FileText className="size-3.5" aria-hidden="true" />
                    ) : (
                      <GraduationCap className="size-3.5" aria-hidden="true" />
                    )}
                    {cat.course_type === "paper"
                      ? w("Paper Classes", "ප්‍රශ්න පත්‍ර පන්ති")
                      : w("Theory Class", "සිද්ධාන්ත පන්තිය")}
                  </span>
                  {cat.approved_count > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-2.5 py-1 text-[11px] font-bold text-emerald-200 ring-1 ring-emerald-400/40 backdrop-blur-md">
                      <CheckCircle2 className="size-3.5" />
                      {cat.approved_count} {w("Active", "සක්‍රියයි")}
                    </span>
                  )}
                </div>

                <div className="relative z-10 my-4">
                  <h2 className="!m-0 font-['Barlow_Condensed',var(--font-sans)] text-[clamp(1.9rem,3.1vw,2.55rem)] font-bold uppercase leading-[1.04] tracking-[0.02em] text-white">
                    {si ? cat.title_si : cat.title_en}
                  </h2>
                  <p className="!mt-2 max-w-[88%] text-sm font-medium !text-sky-100/90">
                    {si ? cat.subtitle_si : cat.subtitle_en}
                  </p>
                </div>

                <div className="relative z-10 flex items-center justify-between gap-3 rounded-full bg-white/95 px-2 py-1.5 pr-4 shadow-md backdrop-blur-md">
                  <span className={`rounded-full px-3.5 py-1 text-xs font-extrabold ${accentBadge(cat.accent)}`}>
                    {cat.open_count > 0
                      ? `${cat.open_count} ${w("Open Periods", "විවෘත මාස")}`
                      : w("View Schedule", "විස්තර බලන්න")}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#050C38] transition-transform duration-300 group-hover:translate-x-1">
                    {w("Explore", "පිවිසෙන්න")}
                    <ArrowRight className="size-4" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        ) : selectedCategory === "paper-classes" ? (
          /* =============================================================
             VIEW 2: A/L PAPER CLASSES -> 2027 & 2028 PAPER BATCH CARDS
             ============================================================= */
          <div className="grid gap-5 md:grid-cols-2">
            {data.paper_batches.map((pb, idx) => {
              const count = data.offerings.filter((o) => o.category_key === pb.category_key).length;
              return (
                <button
                  key={pb.id}
                  type="button"
                  onClick={() => selectCategory(pb.category_key)}
                  style={{ animationDelay: `${idx * 70}ms` }}
                  className="group relative flex min-h-[240px] w-full flex-col justify-between overflow-hidden rounded-[26px] border border-[#0B1C48]/25 bg-[#050C38] p-6 text-left shadow-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl sm:p-7"
                >
                  <img
                    src={pb.cover_image}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#020822]/96 via-[#050E3A]/82 to-[#050E3A]/30"
                  />
                  <div className="relative z-10 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-amber-200 backdrop-blur-md">
                      <Layers className="size-3.5" />
                      {pb.exam_year} A/L · {pb.active_window}
                    </span>
                  </div>
                  <div className="relative z-10 my-4">
                    <h2 className="!m-0 font-['Barlow_Condensed',var(--font-sans)] text-[clamp(1.85rem,3vw,2.45rem)] font-bold uppercase leading-[1.05] text-white">
                      {pb.title}
                    </h2>
                    <p className="!mt-2 text-sm !text-sky-100/90">
                      {w(
                        "Timed paper writing sessions, marking schemes, and official batch rankings.",
                        "කාල සීමිත ප්‍රශ්න පත්‍ර ලිවීම, ලකුණු දීමේ පටිපාටි සහ ශ්‍රේණිගත කිරීම්.",
                      )}
                    </p>
                  </div>
                  <div className="relative z-10 flex items-center justify-between rounded-full bg-white/95 px-2 py-1.5 pr-4 shadow-md">
                    <span className="rounded-full bg-[#1A6CF0] px-3.5 py-1 text-xs font-extrabold text-white">
                      {count} {w("Enrollment Periods", "ලියාපදිංචි වාර")}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#050C38] group-hover:translate-x-1 transition-transform">
                      {w("View Months", "මාස බලන්න")}
                      <ArrowRight className="size-4" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          /* =============================================================
             VIEW 3: MONTHLY COURSE CARDS WITH YEAR FILTER & ASIA/COLOMBO
             ============================================================= */
          <div className="space-y-5">
            {/* Year filter pills */}
            {availableYears.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {w("Calendar Year:", "වර්ෂය:")}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedYear("all")}
                  className={`rounded-full border px-3.5 py-1 text-xs font-bold transition ${
                    selectedYear === "all"
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary"
                  }`}
                >
                  {w("All Years", "සියලු වර්ෂ")}
                </button>
                {availableYears.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setSelectedYear(yr)}
                    className={`rounded-full border px-3.5 py-1 text-xs font-bold transition ${
                      selectedYear === yr
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:border-primary"
                    }`}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            )}

            {!filteredOfferings.length ? (
              <div className="card text-center py-10">
                <Calendar className="mx-auto mb-3 size-8 text-primary/70" />
                <h3 className="!mt-0">{w("No published months in this category yet", "මෙම කාණ්ඩයේ තවම මාස ප්‍රකාශයට පත් කර නැත")}</h3>
                <p className="text-sm text-muted-foreground">
                  {w("New monthly enrollment periods appear here as soon as the teacher publishes them.", "ගුරුවරයා නව මාසික පන්ති ප්‍රකාශයට පත් කළ විගස මෙහි දිස්වේ.")}
                </p>
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {filteredOfferings.map((item, idx) => {
                  const meta = stateMeta(item.state, w);
                  const monthLabel =
                    item.month_number >= 1 && item.month_number <= 12
                      ? si
                        ? MONTH_NAMES_SI[item.month_number - 1]
                        : MONTH_NAMES_EN[item.month_number - 1]
                      : item.name;
                  return (
                    <article
                      key={item.id}
                      style={{ animationDelay: `${idx * 50}ms` }}
                      className={`group flex flex-col overflow-hidden rounded-[24px] border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
                        item.is_current_month ? "border-primary/60 ring-2 ring-primary/20" : "border-border"
                      }`}
                    >
                      {/* Photographic Card Hero */}
                      <div className="relative flex min-h-[178px] flex-col justify-between overflow-hidden bg-[#050C38] p-5">
                        <img
                          src={item.cover_image}
                          alt=""
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#020822]/94 via-[#050E3A]/80 to-[#050E3A]/30"
                        />
                        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/14 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-amber-200 backdrop-blur-md">
                            {item.exam_year} A/L {item.course_type === "paper" ? w("PAPER", "ප්‍රශ්න පත්‍ර") : w("THEORY", "සිද්ධාන්ත")}
                          </span>
                          <span className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold backdrop-blur-md ${meta.cls}`}>
                            {meta.label}
                          </span>
                        </div>

                        <div className="relative z-10 mt-4">
                          {item.is_current_month && (
                            <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-[#F5A623] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#050C38]">
                              <Sparkles className="size-3" />
                              {w("Current Month", "මෙම මාසය")}
                            </span>
                          )}
                          <h3 className="!m-0 font-['Barlow_Condensed',var(--font-sans)] text-3xl font-bold uppercase leading-none tracking-[0.02em] text-white">
                            {monthLabel} {item.calendar_year}
                          </h3>
                          <p className="!mt-1 text-xs font-medium !text-sky-100/90">{item.name}</p>
                        </div>
                      </div>

                      {/* Card Body */}
                      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                        <div className="space-y-2.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              {w("Course Fee", "පන්ති ගාස්තුව")}
                            </span>
                            <span className="font-mono text-xl font-extrabold text-foreground">
                              LKR {item.price.toLocaleString()}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="size-3.5 text-primary" />
                              {item.starts} → {item.ends}
                            </span>
                            {item.lesson_count > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <BookOpen className="size-3.5 text-primary" />
                                {item.lesson_count} {w("lessons", "පාඩම්")}
                              </span>
                            )}
                          </div>
                          {item.schedule_summary && (
                            <p className="!m-0 text-xs text-muted-foreground">{item.schedule_summary}</p>
                          )}

                          {/* Review feedback notice if pending / requested / rejected */}
                          {item.enrollment && (
                            <div className="rounded-xl border border-border bg-secondary/45 px-3 py-2 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-foreground">
                                  {item.enrollment.reference_code}
                                </span>
                                <a
                                  href={`/api/slip/${item.enrollment.id}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="font-semibold text-primary hover:underline"
                                >
                                  {w("View receipt", "රිසිට්පත බලන්න")}
                                </a>
                              </div>
                              {item.enrollment.note && (
                                <p className="!m-0 mt-1 text-muted-foreground">{item.enrollment.note}</p>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Action button */}
                        <div className="pt-1">
                          {item.state === "approved" ? (
                            <a
                              href={item.course_type === "paper" ? "/papers" : `/classes?month=${item.id}`}
                              className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="size-4" />
                              {item.course_type === "paper"
                                ? w("Open Paper Batch", "ප්‍රශ්න පත්‍ර විවෘත කරන්න")
                                : w("Open Class", "පන්තිය විවෘත කරන්න")}
                            </a>
                          ) : item.state === "available" || item.state === "upcoming" ? (
                            <button
                              type="button"
                              onClick={() => openCheckout(item, false)}
                              className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground shadow-sm transition hover:opacity-90"
                            >
                              {w("Enroll Now", "දැන් ලියාපදිංචි වන්න")}
                              <ArrowRight className="size-4" />
                            </button>
                          ) : item.state === "requested" || item.state === "more_info" || item.state === "rejected" ? (
                            <button
                              type="button"
                              onClick={() => openCheckout(item, item.state !== "rejected")}
                              className="flex w-full items-center justify-center gap-2 rounded-full bg-warm px-4 py-2.5 text-xs font-bold text-warm-foreground shadow-sm transition hover:opacity-90"
                            >
                              <RefreshCw className="size-4" />
                              {item.state === "rejected"
                                ? w("Re-apply with new receipt", "නව රිසිට්පතක් සමඟ නැවත අයදුම් කරන්න")
                                : w("Upload replacement receipt", "නව රිසිට්පත උඩුගත කරන්න")}
                            </button>
                          ) : item.state === "pending" ? (
                            <div className="flex w-full items-center justify-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/12 px-4 py-2.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                              <Clock className="size-4" />
                              {w("Awaiting Admin Approval", "පරිපාලක අනුමැතිය බලාපොරොත්තුවෙන්")}
                            </div>
                          ) : (
                            <div className="flex w-full items-center justify-center gap-2 rounded-full border border-border bg-secondary px-4 py-2.5 text-xs font-bold text-muted-foreground">
                              <Lock className="size-3.5" />
                              {meta.label}
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* =================================================================
          3-STEP ENROLLMENT & PAYMENT WORKFLOW MODAL
          ================================================================= */}
      {checkoutItem && data && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={w("Course Enrollment Application", "පාඨමාලා ලියාපදිංචි අයදුම්පත")}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#010528]/65 p-3 backdrop-blur-sm sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) setCheckoutItem(null);
          }}
        >
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-5 py-4">
              <div>
                <p className="!m-0 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                  {replaceMode
                    ? w("Update Payment Receipt", "ගෙවීම් රිසිට්පත යාවත්කාලීන කිරීම")
                    : w("3-Step Enrollment", "පියවර 3 ලියාපදිංචිය")}
                </p>
                <h2 className="!m-0 text-lg font-bold text-foreground">
                  {checkoutItem.exam_year} A/L · {checkoutItem.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => !submitting && setCheckoutItem(null)}
                aria-label={w("Close", "වසන්න")}
                className="grid size-9 place-items-center rounded-full border border-border bg-card text-foreground hover:border-primary"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Step Indicator */}
            {step < 4 && (
              <div className="grid grid-cols-3 gap-2 border-b border-border px-5 py-3 text-xs font-bold">
                {[
                  [1, w("1. Confirm", "1. තහවුරු")],
                  [2, w("2. Payment & Slip", "2. ගෙවීම")],
                  [3, w("3. Review", "3. සමාලෝචනය")],
                ].map(([num, label]) => (
                  <div
                    key={String(num)}
                    className={`flex items-center justify-center rounded-full py-1.5 transition ${
                      step === num
                        ? "bg-primary text-primary-foreground"
                        : step > Number(num)
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-secondary/60 text-muted-foreground"
                    }`}
                  >
                    {label}
                  </div>
                ))}
              </div>
            )}

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {modalError && (
                <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs font-semibold text-destructive">
                  {modalError}
                </div>
              )}

              {/* STEP 1: CONFIRM ENROLLMENT */}
              {step === 1 && (
                <div className="space-y-4">
                  <div className="grid gap-3 rounded-2xl border border-border bg-secondary/35 p-4 text-sm sm:grid-cols-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-muted-foreground">{w("Student Name", "ශිෂ්‍යයාගේ නම")}</span>
                      <p className="!m-0 font-bold text-foreground">{data.student.name}</p>
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase text-muted-foreground">{w("Permanent Student ID", "ස්ථිර ශිෂ්‍ය අංකය")}</span>
                      <p className="!m-0 font-mono font-bold text-primary">{data.student.login}</p>
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase text-muted-foreground">{w("A/L Batch & Track", "උ/පෙළ කණ්ඩායම")}</span>
                      <p className="!m-0 font-bold text-foreground">
                        {checkoutItem.exam_year} A/L {checkoutItem.course_type === "paper" ? w("Paper Class", "ප්‍රශ්න පත්‍ර පන්තිය") : w("Theory", "සිද්ධාන්ත")}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase text-muted-foreground">{w("Month & Calendar Year", "මාසය සහ වර්ෂය")}</span>
                      <p className="!m-0 font-bold text-foreground">{checkoutItem.name} ({checkoutItem.calendar_year})</p>
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase text-muted-foreground">{w("Course Fee", "පන්ති ගාස්තුව")}</span>
                      <p className="!m-0 font-mono text-lg font-extrabold text-foreground">LKR {checkoutItem.price.toLocaleString()}</p>
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase text-muted-foreground">{w("Access Period", "ප්‍රවේශ කාලය")}</span>
                      <p className="!m-0 font-semibold text-foreground">{checkoutItem.starts} → {checkoutItem.ends}</p>
                    </div>
                  </div>
                  {checkoutItem.schedule_summary && (
                    <p className="rounded-xl border border-primary/25 bg-primary/8 px-4 py-2.5 text-xs font-medium text-foreground">
                      <strong>{w("Class Schedule:", "පන්ති කාලසටහන:")}</strong> {checkoutItem.schedule_summary}
                    </p>
                  )}
                </div>
              )}

              {/* STEP 2: PAYMENT DETAILS & RECEIPT UPLOAD */}
              {step === 2 && (
                <div className="space-y-4">
                  {/* Admin-configured Bank Box */}
                  <div className="rounded-2xl border border-primary/30 bg-primary/8 p-4 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold uppercase tracking-wider text-primary">
                        {w("Official Bank Transfer Details", "නිල බැංකු ගිණුම් විස්තර")}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(data.bank.account_number).catch(() => {});
                          setCopiedBank(true);
                          window.setTimeout(() => setCopiedBank(false), 2000);
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 font-bold text-primary-foreground hover:opacity-90"
                      >
                        {copiedBank ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                        {copiedBank ? w("Copied!", "පිටපත් විය!") : w("Copy Account No", "ගිණුම් අංකය පිටපත් කරන්න")}
                      </button>
                    </div>
                    <div className="grid gap-1.5 sm:grid-cols-2 text-foreground">
                      <div><strong>{w("Bank:", "බැංකුව:")}</strong> {data.bank.bank_name}</div>
                      <div><strong>{w("Branch:", "ශාඛාව:")}</strong> {data.bank.branch}</div>
                      <div><strong>{w("Account Holder:", "ගිණුම් හිමියා:")}</strong> {data.bank.account_holder}</div>
                      <div><strong>{w("Account No:", "ගිණුම් අංකය:")}</strong> <span className="font-mono font-bold">{data.bank.account_number}</span></div>
                    </div>
                    <p className="!m-0 text-muted-foreground">
                      {si ? data.bank.instructions_si : data.bank.instructions_en}
                    </p>
                  </div>

                  {/* Payment Form */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="!m-0 space-y-1 text-xs font-semibold">
                      <span>{w("Payment Date", "ගෙවීම් දිනය")}</span>
                      <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="!m-0" />
                    </label>
                    <label className="!m-0 space-y-1 text-xs font-semibold">
                      <span>{w("Amount Paid (LKR)", "ගෙවූ මුදල (LKR)")}</span>
                      <input type="number" min={0} value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} className="!m-0" />
                    </label>
                    <label className="!m-0 space-y-1 text-xs font-semibold">
                      <span>{w("Payment Method", "ගෙවීම් ක්‍රමය")}</span>
                      <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="!m-0">
                        <option value="bank_transfer">{w("Online Bank Transfer", "අන්තර්ජාල බැංකු මාරුව")}</option>
                        <option value="bank_deposit">{w("Bank Counter Deposit", "බැංකු කවුළු තැන්පතුව")}</option>
                        <option value="cdm">{w("Cash Deposit Machine (CDM)", "CDM යන්ත්‍ර තැන්පතුව")}</option>
                      </select>
                    </label>
                    <label className="!m-0 space-y-1 text-xs font-semibold">
                      <span>{w("Transaction Reference (Optional)", "ගනුදෙනු අංකය (විකල්ප)")}</span>
                      <input type="text" value={bankRef} onChange={(e) => setBankRef(e.target.value)} placeholder="e.g. TXN-88412" className="!m-0" />
                    </label>
                    <label className="!m-0 space-y-1 text-xs font-semibold">
                      <span>{w("Depositor Name", "තැන්පත්කරුගේ නම")}</span>
                      <input type="text" value={depositorName} onChange={(e) => setDepositorName(e.target.value)} className="!m-0" />
                    </label>
                    <label className="!m-0 space-y-1 text-xs font-semibold">
                      <span>{w("Additional Note (Optional)", "අමතර සටහන (විකල්ප)")}</span>
                      <input type="text" value={studentNote} onChange={(e) => setStudentNote(e.target.value)} className="!m-0" />
                    </label>
                  </div>

                  {/* Drag & Drop / Camera / File Picker for PNG, JPEG, PDF */}
                  <div>
                    <p className="mb-1.5 text-xs font-bold text-foreground">
                      {w("Payment Receipt (PNG, JPEG, or PDF · max 6 MB)", "ගෙවීම් රිසිට්පත (PNG, JPEG හෝ PDF · උපරිම 6 MB)")}
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,application/pdf"
                      className="!hidden"
                      onChange={(e) => void handleFilePick(e.target.files?.[0])}
                    />
                    <input
                      ref={cameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="!hidden"
                      onChange={(e) => void handleFilePick(e.target.files?.[0])}
                    />

                    {!receiptFile ? (
                      <div
                        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOver(false);
                          void handleFilePick(e.dataTransfer.files?.[0]);
                        }}
                        className={`flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-6 text-center transition ${
                          dragOver ? "border-primary bg-primary/10" : "border-border bg-secondary/30"
                        }`}
                      >
                        <Upload className="size-7 text-primary" />
                        <p className="!m-0 text-xs font-semibold text-foreground">
                          {w("Drag & drop your bank receipt here, or choose a file", "බැංකු රිසිට්පත මෙහි ඇද දමන්න හෝ ගොනුවක් තෝරන්න")}
                        </p>
                        <div className="flex flex-wrap justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground"
                          >
                            <Upload className="size-3.5" />
                            {w("Select File / Gallery", "ගොනුව තෝරන්න")}
                          </button>
                          <button
                            type="button"
                            onClick={() => cameraInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-bold text-foreground hover:border-primary"
                          >
                            <Camera className="size-3.5" />
                            {w("Take Photo", "ඡායාරූපයක් ගන්න")}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/8 p-3">
                        {receiptFile.mime.startsWith("image/") ? (
                          <img src={receiptFile.dataUrl} alt="Receipt preview" className="size-16 rounded-xl object-cover ring-1 ring-border" />
                        ) : (
                          <div className="grid size-16 place-items-center rounded-xl bg-primary/15 text-primary">
                            <FileText className="size-7" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="!m-0 truncate text-xs font-bold text-foreground">{receiptFile.name}</p>
                          <p className="!m-0 text-[11px] text-muted-foreground">
                            {(receiptFile.size / 1024).toFixed(1)} KB · {receiptFile.mime}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReceiptFile(null)}
                          className="rounded-full border border-border bg-card px-3 py-1 text-xs font-bold text-destructive hover:border-destructive"
                        >
                          {w("Remove", "ඉවත් කරන්න")}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* STEP 3: REVIEW & SUBMIT */}
              {step === 3 && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-border bg-secondary/35 p-4 text-xs space-y-2">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{w("Course", "පාඨමාලාව")}</span>
                      <strong className="text-foreground">{checkoutItem.exam_year} A/L · {checkoutItem.name}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{w("Student ID", "ශිෂ්‍ය අංකය")}</span>
                      <strong className="font-mono text-foreground">{data.student.login}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{w("Amount Paid", "ගෙවූ මුදල")}</span>
                      <strong className="font-mono text-foreground">LKR {Number(amountPaid || checkoutItem.price).toLocaleString()}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{w("Payment Date", "ගෙවීම් දිනය")}</span>
                      <strong className="text-foreground">{paymentDate}</strong>
                    </div>
                    {bankRef && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{w("Bank Reference", "ගනුදෙනු අංකය")}</span>
                        <strong className="text-foreground">{bankRef}</strong>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{w("Receipt File", "රිසිට්පත")}</span>
                      <strong className="text-primary">{receiptFile?.name}</strong>
                    </div>
                  </div>

                  <label className="!m-0 !flex cursor-pointer items-start gap-2.5 rounded-2xl border border-border bg-card p-3.5 text-xs">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      className="!m-0 mt-0.5 !size-4 shrink-0"
                    />
                    <span className="text-foreground">
                      {w(
                        "I confirm that the payment details and uploaded bank receipt are genuine and belong to this enrollment application.",
                        "මා ඇතුළත් කළ ගෙවීම් විස්තර සහ උඩුගත කළ බැංකු රිසිට්පත සත්‍ය බව තහවුරු කරමි.",
                      )}
                    </span>
                  </label>
                </div>
              )}

              {/* STEP 4: SUCCESS CONFIRMATION */}
              {step === 4 && submittedResult && (
                <div className="py-6 text-center space-y-3">
                  <div className="mx-auto grid size-14 place-items-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    <ShieldCheck className="size-8" />
                  </div>
                  <h3 className="!m-0 text-xl font-bold text-foreground">
                    {w("Enrollment Application Submitted!", "ලියාපදිංචි අයදුම්පත ඉදිරිපත් කරන ලදී!")}
                  </h3>
                  <p className="mx-auto max-w-md text-sm text-muted-foreground">
                    {w(
                      "Our administration team has been notified. Once verified, this class will automatically unlock inside My Classes.",
                      "පරිපාලන කණ්ඩායමට දැනුම් දී ඇත. අනුමත වූ වහාම මෙම පන්තිය 'මගේ පන්ති' තුළ ස්වයංක්‍රීයව විවෘත වනු ඇත.",
                    )}
                  </p>
                  <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 font-mono text-sm font-bold text-primary">
                    {w("Reference:", "යොමු අංකය:")} {submittedResult.reference_code}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between gap-2 border-t border-border bg-secondary/30 px-5 py-3.5">
              {step === 4 ? (
                <button
                  type="button"
                  onClick={() => setCheckoutItem(null)}
                  className="ml-auto rounded-full bg-primary px-6 py-2 text-xs font-bold text-primary-foreground"
                >
                  {w("Done", "අවසන්")}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (step === 1 || (step === 2 && replaceMode)) setCheckoutItem(null);
                      else setStep((s) => (s - 1) as 1 | 2 | 3);
                    }}
                    disabled={submitting}
                    className="rounded-full border border-border bg-card px-4 py-2 text-xs font-bold text-foreground hover:border-primary"
                  >
                    {step === 1 ? w("Cancel", "අවලංගු කරන්න") : w("Back", "ආපසු")}
                  </button>
                  {step === 1 && (
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-xs font-bold text-primary-foreground"
                    >
                      {w("Continue to Payment", "ගෙවීම් පියවරට")}
                      <ArrowRight className="size-3.5" />
                    </button>
                  )}
                  {step === 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!receiptFile) {
                          setModalError(w("Please attach your payment receipt before continuing.", "ඉදිරියට යාමට පෙර ගෙවීම් රිසිට්පත උඩුගත කරන්න."));
                          return;
                        }
                        setModalError("");
                        setStep(3);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-xs font-bold text-primary-foreground"
                    >
                      {w("Review Application", "සමාලෝචනය කරන්න")}
                      <ArrowRight className="size-3.5" />
                    </button>
                  )}
                  {step === 3 && (
                    <button
                      type="button"
                      disabled={!confirmed || submitting}
                      onClick={() => void handleSubmitEnrollment()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Check className="size-3.5" />
                      {submitting ? w("Submitting…", "ඉදිරිපත් කරමින්…") : w("Submit Enrollment", "ලියාපදිංචිය ඉදිරිපත් කරන්න")}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </DemoLayout>
  );
}
