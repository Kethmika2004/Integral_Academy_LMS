import { MathBackdrop } from "@/components/ia/MathBackdrop";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Lightbulb,
  MapPin,
  Megaphone,
  MessageCircle,
  Trophy,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Avatar, LangSwitch, Logo, SectionTitle, ThemeToggle } from "@/components/ia/bits";
import { RichTex, Tex } from "@/components/ia/Tex";
import { call, type PublicAcademyContent, type PublicContentResponse } from "@/lib/client";
import { useAcademy } from "@/lib/demo";
import { usePrefs } from "@/lib/prefs";
import { faqs, potd } from "@/lib/mock";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Integral Academy · A/L Combined Maths in Sri Lanka" },
      {
        name: "description",
        content:
          "Learn A/L Combined Mathematics with passion. Verified results, class photos, Problem of the Day, and official academy portal.",
      },
      { property: "og:title", content: "Integral Academy · Learn Maths with Passion" },
      {
        property: "og:description",
        content: "A/L Combined Mathematics classes in Sri Lanka, run by one passionate tutor.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function initialsFor(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "IA";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

function Landing() {
  const { t, lang } = usePrefs();
  const { brand, motto: fallbackMotto } = useAcademy();
  const [publicData, setPublicData] = useState<PublicContentResponse | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [showAns, setShowAns] = useState(false);

  useEffect(() => {
    let active = true;
    const isPreview =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("preview") === "1";
    const action = isPreview ? "public-content?preview=1" : "public-content";
    call<PublicContentResponse>(action)
      .then((res) => {
        if (active) setPublicData(res);
      })
      .catch(() => {
        if (isPreview) {
          // If signed-out visitor or student visits ?preview=1, fall back strictly to published content
          call<PublicContentResponse>("public-content")
            .then((res) => {
              if (active) setPublicData(res);
            })
            .catch(() => {});
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const content: PublicAcademyContent = publicData?.content ?? {
    class_name: brand.name,
    motto_en: brand.tagline,
    motto_si: "ආශාවෙන් ගණිතය ඉගෙන ගන්න",
    teacher_name: "",
    teacher_title: "",
    portrait_asset_id: null,
    class_photos: [],
    verified_results: [],
    whatsapp_group_url: "",
    whatsapp_channel_url: "",
  };

  const displayName = content.class_name || brand.name;
  const displayMotto =
    lang === "si"
      ? content.motto_si || fallbackMotto
      : content.motto_en || fallbackMotto;
  const hasResults = content.verified_results.length > 0;
  const hasPhotos = content.class_photos.length > 0;
  const hasWhatsapp = Boolean(content.whatsapp_group_url || content.whatsapp_channel_url);
  const isDraftPreview = publicData?.mode === "preview";

  return (
    <div className="relative overflow-x-clip">
      {isDraftPreview && (
        <div
          role="status"
          className="border-b border-warm/40 bg-warm/15 px-4 py-2 text-center text-xs font-semibold text-foreground"
        >
          {lang === "en"
            ? "DRAFT PREVIEW — Only visible to signed-in admins. Visitors still see the published homepage until you publish."
            : "කෙටුම්පත් පෙරදසුන — පරිපාලකයන්ට පමණි. ප්‍රකාශයට පත් කරන තුරු අමුත්තන්ට පෙර පිටුව දිස්වේ."}
        </div>
      )}

      <header className="glass sticky top-0 z-40 border-x-0 border-t-0">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground lg:flex">
            {hasResults && (
              <a href="#results" className="hover:text-foreground">
                {t("results").split(" ")[0]}
              </a>
            )}
            {hasPhotos && (
              <a href="#photos" className="hover:text-foreground">
                {lang === "en" ? "Class photos" : "පන්ති ඡායාරූප"}
              </a>
            )}
            <a href="#potd" className="hover:text-foreground">
              {t("potd")}
            </a>
            <a href="#faq" className="hover:text-foreground">
              FAQ
            </a>
            <a href="#contact" className="hover:text-foreground">
              {t("contact")}
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <LangSwitch />
            <ThemeToggle />
            <Link
              to="/login"
              className="hidden rounded-full bg-brand px-4 py-2 text-sm font-semibold text-primary-foreground shadow-glow transition hover:scale-[1.03] sm:inline-flex"
            >
              {t("login")}
            </Link>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative">
        <MathBackdrop />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-14 md:pt-24 lg:grid-cols-[1.15fr_1fr]">
          <div className="animate-rise">
            <span className="glass inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium">
              <span className="size-2 animate-pulse rounded-full bg-success" /> {displayName}
            </span>
            <h1 className="mt-6 font-display text-5xl font-semibold leading-[1.02] tracking-tight md:text-7xl">
              <span className="text-brand italic">{displayMotto}</span>
            </h1>
            <p className="mt-5 max-w-xl text-xl font-medium md:text-2xl">{t("heroTitle")}</p>
            <p className="mt-3 max-w-xl text-muted-foreground">{t("heroSub")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-3 font-semibold text-primary-foreground shadow-glow transition hover:scale-[1.03]"
              >
                {lang === "en" ? "Create student account" : "ශිෂ්‍ය ගිණුමක් සාදන්න"}{" "}
                <ArrowRight className="size-4" />
              </Link>
              <Link
                to="/login"
                className="glass inline-flex items-center gap-2 rounded-full px-5 py-3 font-semibold transition hover:scale-[1.03]"
              >
                {t("login")} <ArrowRight className="size-4" />
              </Link>
              {content.whatsapp_group_url && (
                <a
                  href={content.whatsapp_group_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-success/40 bg-card/70 px-4 py-3 text-sm font-semibold text-foreground transition hover:border-success"
                >
                  <MessageCircle className="size-4 text-success" />
                  {lang === "en" ? "WhatsApp Group" : "WhatsApp සමූහය"}
                </a>
              )}
              {content.whatsapp_channel_url && (
                <a
                  href={content.whatsapp_channel_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-card/70 px-4 py-3 text-sm font-semibold text-foreground transition hover:border-primary"
                >
                  <Megaphone className="size-4 text-primary" />
                  {lang === "en" ? "WhatsApp Channel" : "WhatsApp නාලිකාව"}
                </a>
              )}
            </div>
          </div>

          {/* Tutor card */}
          <div className="relative mx-auto w-full max-w-md animate-rise [animation-delay:150ms]">
            <div className="absolute -inset-6 rounded-[2.5rem] bg-brand opacity-30 blur-2xl" />
            <div className="glass relative overflow-hidden rounded-[2rem] p-6">
              <div className="relative grid aspect-[4/4.2] place-items-center overflow-hidden rounded-3xl bg-secondary">
                {content.portrait_asset_id ? (
                  <img
                    src={`/api/public-asset/${content.portrait_asset_id}`}
                    alt={content.teacher_name || displayName}
                    className="size-full object-cover"
                  />
                ) : (
                  <>
                    <div className="bg-grid absolute inset-0 opacity-60" />
                    <svg viewBox="0 0 300 300" className="absolute inset-0 size-full">
                      <path
                        d="M0 220 C 60 220, 80 60, 150 120 S 240 40, 300 60"
                        fill="none"
                        stroke="var(--warm)"
                        strokeWidth="3"
                        strokeDasharray="1200"
                        className="animate-draw"
                      />
                      <path
                        d="M0 260 Q 150 -20 300 260"
                        fill="none"
                        stroke="var(--primary)"
                        strokeWidth="2"
                        strokeDasharray="1200"
                        className="animate-draw [animation-delay:0.6s]"
                      />
                    </svg>
                    <div className="relative text-center">
                      <div className="mx-auto grid size-36 place-items-center rounded-full border-4 border-background bg-brand font-display text-5xl italic text-primary-foreground shadow-glow">
                        {initialsFor(content.teacher_name || displayName)}
                      </div>
                    </div>
                  </>
                )}
              </div>
              <div className="mt-5">
                <p className="font-display text-2xl font-semibold">
                  {content.teacher_name || displayName}
                </p>
                {content.teacher_title && (
                  <p className="text-sm text-muted-foreground">{content.teacher_title}</p>
                )}
                <p className="mt-3 border-l-2 border-warm pl-3 font-display italic">
                  “{displayMotto}”
                </p>
              </div>
              <div className="glass absolute right-4 top-4 rounded-2xl px-3 py-2 text-sm">
                <Tex>{"\\int_a^b f(x)\\,dx"}</Tex>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* VERIFIED RESULTS (Optional — hidden completely when no published results exist) */}
      {hasResults && (
        <section id="results" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16">
          <SectionTitle
            eyebrow={lang === "en" ? "Verified academy results" : "සත්‍යාපිත ඇකඩමි ප්‍රතිඵල"}
            title={t("results")}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {content.verified_results.map((r, i) => (
              <div
                key={`${r.student_name}-${r.exam_year}-${i}`}
                className="group relative overflow-hidden rounded-3xl border border-border bg-card p-6 transition hover:-translate-y-1 hover:shadow-glow"
              >
                <span className="absolute -right-4 -top-8 font-display text-[9rem] italic leading-none text-primary/10 transition group-hover:text-warm/20">
                  {r.result}
                </span>
                <div className="flex items-center gap-3">
                  <Avatar name={r.student_name} hue={200 + i * 35} size="lg" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{r.student_name}</p>
                    <p className="truncate text-sm text-muted-foreground">{r.context}</p>
                  </div>
                </div>
                <div className="mt-6 flex items-end justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-warm/15 px-3 py-1 text-sm font-semibold text-warm">
                    <Trophy className="size-3.5" /> {r.result}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">A/L {r.exam_year}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* CLASS PHOTOS GALLERY (Optional — hidden completely when no published photos exist) */}
      {hasPhotos && (
        <section id="photos" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16">
          <SectionTitle
            eyebrow={lang === "en" ? "Inside the classroom" : "පන්ති කාමරයෙන්"}
            title={lang === "en" ? "Class photos" : "පන්ති ඡායාරූප"}
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {content.class_photos.map((photo, idx) => {
              const caption =
                lang === "si"
                  ? photo.caption_si || photo.caption_en
                  : photo.caption_en || photo.caption_si;
              return (
                <figure
                  key={`${photo.asset_id}-${idx}`}
                  className="overflow-hidden rounded-3xl border border-border bg-card"
                >
                  <img
                    src={`/api/public-asset/${photo.asset_id}`}
                    alt={caption || `${displayName} class photo`}
                    className="aspect-[16/10] w-full object-cover"
                  />
                  {caption && (
                    <figcaption className="p-4 text-sm text-muted-foreground">{caption}</figcaption>
                  )}
                </figure>
              );
            })}
          </div>
        </section>
      )}

      {/* PROBLEM OF THE DAY */}
      <section className="mx-auto max-w-4xl px-4 py-12">
        <div id="potd" className="scroll-mt-20">
          <SectionTitle eyebrow={displayName} title={t("potd")} />
          <div className="glass relative overflow-hidden rounded-3xl p-6">
            <div className="absolute -right-10 -top-10 size-40 rounded-full bg-warm/30 blur-2xl" />
            <p className="text-xs font-semibold uppercase tracking-widest text-electric">
              Definite integrals · ★★★
            </p>
            <div className="mt-4 text-lg">
              <RichTex text={potd.q} />
            </div>
            {showHint && (
              <div className="mt-4 rounded-xl bg-secondary p-3 text-sm">
                <Lightbulb className="mr-1 inline size-4 text-warm" />
                <RichTex text={potd.hint} />
              </div>
            )}
            {showAns && (
              <div className="mt-3 rounded-xl border border-success/40 bg-success/10 p-3 text-center text-lg">
                <Tex>{`I = ${potd.answer}`}</Tex>
              </div>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                onClick={() => setShowHint(true)}
                className="rounded-full border border-border px-4 py-2 text-sm font-medium hover:border-warm"
              >
                Show hint
              </button>
              <button
                onClick={() => setShowAns(true)}
                className="rounded-full bg-warm-gradient px-4 py-2 text-sm font-semibold text-warm-foreground"
              >
                Reveal answer
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* WHATSAPP / BATCH UPDATES BAND */}
      <section className="mx-auto max-w-7xl px-4 py-10">
        <div className="relative overflow-hidden rounded-[2rem] bg-brand p-8 text-primary-foreground md:p-12">
          <span
            aria-hidden
            className="absolute -right-6 -top-16 font-display text-[16rem] italic leading-none opacity-15"
          >
            ∫
          </span>
          <h3 className="max-w-xl font-display text-3xl font-semibold md:text-4xl">
            {lang === "en"
              ? `Get daily problems, batch notices and revision lessons inside ${displayName}.`
              : `දිනපතා ගැටලු, කණ්ඩායම් නිවේදන සහ පාඩම් ${displayName} තුළින් ලබාගන්න.`}
          </h3>
          <div className="mt-6 flex flex-wrap gap-3">
            {hasWhatsapp ? (
              <>
                {content.whatsapp_group_url && (
                  <a
                    href={content.whatsapp_group_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-background px-5 py-3 font-semibold text-foreground"
                  >
                    <MessageCircle className="size-4 text-success" />
                    {lang === "en" ? "Join WhatsApp Group" : "WhatsApp සමූහයට එක්වන්න"}
                  </a>
                )}
                {content.whatsapp_channel_url && (
                  <a
                    href={content.whatsapp_channel_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/40 px-5 py-3 font-semibold"
                  >
                    <Megaphone className="size-4" />
                    {lang === "en" ? "Follow WhatsApp Channel" : "WhatsApp නාලිකාව අනුගමනය කරන්න"}
                  </a>
                )}
              </>
            ) : (
              <>
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-2 rounded-full bg-background px-5 py-3 font-semibold text-foreground"
                >
                  <MessageCircle className="size-4 text-success" />
                  {lang === "en" ? "Create student account" : "ශිෂ්‍ය ගිණුමක් සාදන්න"}
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/40 px-5 py-3 font-semibold"
                >
                  <Megaphone className="size-4" />
                  {t("login")}
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* FAQ + PORTAL ACCESS */}
      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-16 lg:grid-cols-2">
        <div id="faq" className="scroll-mt-20">
          <SectionTitle eyebrow="FAQ" title={t("faq")} />
          <Accordion type="single" collapsible className="space-y-2">
            {faqs.map((f, i) => (
              <AccordionItem
                key={f.q}
                value={`f${i}`}
                className="rounded-2xl border border-border bg-card px-4"
              >
                <AccordionTrigger className="text-left font-semibold">{f.q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
        <div id="contact" className="scroll-mt-20">
          <SectionTitle eyebrow={displayName} title={t("contact")} />
          <div className="glass space-y-4 rounded-3xl p-6">
            {[
              {
                i: MapPin,
                l:
                  lang === "en"
                    ? "Sri Lanka · Online & Physical A/L Combined Mathematics"
                    : "ශ්‍රී ලංකාව · මාර්ගගත සහ භෞතික උ/පෙළ සංයුක්ත ගණිතය",
              },
              {
                i: CalendarDays,
                l:
                  lang === "en"
                    ? "Student portal open 24/7 for lessons, papers & batch notices"
                    : "පාඩම්, ප්‍රශ්න පත්‍ර සහ නිවේදන සඳහා ශිෂ්‍ය පද්ධතිය පැය 24 පුරා විවෘතයි",
              },
            ].map(({ i: I, l }) => (
              <p key={l} className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-secondary">
                  <I className="size-4 text-primary" />
                </span>
                {l}
              </p>
            ))}
            <Link
              to="/login"
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand py-3 font-semibold text-primary-foreground"
            >
              <MessageCircle className="size-4" />{" "}
              {lang === "en" ? "Sign in for batch notices & support" : "නිවේදන සහ සහාය සඳහා පිවිසෙන්න"}
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        © 2026 {displayName} · {displayMotto}
      </footer>
    </div>
  );
}
