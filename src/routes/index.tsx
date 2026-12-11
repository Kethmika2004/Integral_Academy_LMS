import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  ExternalLink,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  Navigation,
  Phone,
  Quote,
  Trophy,
  X,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Avatar, LangSwitch, SectionTitle, ThemeToggle } from "@/components/ia/bits";
import { AboutSpeedometerStats } from "@/components/ia/AboutSpeedometerStats";
import { ClassTimetableSection } from "@/components/ia/ClassTimetableSection";
import { HomepageDailyQuestionBand } from "@/components/ia/HomepageDailyQuestionBand";
import {
  HomepageMathAtmosphere,
  SubtleSineWaveDivider,
  useScrollReveal,
} from "@/components/ia/HomepageMathAtmosphere";
import {
  call,
  type DailyChallengePublic,
  type PublicAcademyContent,
  type PublicContentResponse,
} from "@/lib/client";
import { useAcademy } from "@/lib/demo";
import { usePrefs, type Lang } from "@/lib/prefs";

const DEFAULT_HERO_SUBJECT_EN = "G.C.E. Advanced Level Combined Mathematics";
const DEFAULT_HERO_SUBJECT_SI = "අ.පො.ස. උසස් පෙළ සංයුක්ත ගණිතය";
const DEFAULT_HERO_QUESTION_EN = "How is the formula derived?";
const DEFAULT_HERO_QUESTION_SI = "සූත්‍රය හැදෙන්නේ කොහොමද?";
const DEFAULT_HERO_SUB_EN =
  "Sketch the problem, find the pattern, and learn to derive the result yourself.";
const DEFAULT_HERO_SUB_SI =
  "රූපයක් ඇඳලා, රටාවක් හොයලා, සූත්‍රය ඔබම ගොඩනඟන්න ඉගෙන ගන්න.";
const DEFAULT_HERO_BYLINE_EN = "with Yasandu Kethmika";
const DEFAULT_HERO_BYLINE_SI = "යසඳු කෙත්මික සමඟ";

const DEFAULT_ABOUT_LABEL_EN = "About Integral Academy";
const DEFAULT_ABOUT_LABEL_SI = "Integral Academy ගැන";
const DEFAULT_ABOUT_HEADLINE_EN = "What makes our approach different?";
const DEFAULT_ABOUT_HEADLINE_SI = "අපේ ක්‍රමය සුවිශේෂී වන්නේ ඇයි?";
const DEFAULT_ABOUT_BODY_EN = [
  "I developed this approach by bringing together three years of teaching experience and my own experience of learning Combined Mathematics as a student. My aim is to help you think independently from the concepts you understand, without relying on memorisation. With that understanding, you can approach even an unfamiliar problem with confidence.",
  "From the first few months, we work on how you think through a problem. I encourage you to go beyond the example we solve in class and ask, “Why does this method work here? Could I solve this another way?” Learning to ask those questions and explore your own solutions is central to how we learn at Integral Academy.",
  "Over the past three years, more than 75% of our students have earned an A or B in Combined Mathematics through this approach.",
  "I keep the programme small enough to give every student individual attention. When I look at your working, I can see how you approached the problem, understand where you got stuck, and suggest a method or a next step that makes sense to you.",
  "That is why I feel confident about what our students can achieve in the years ahead.",
].join("\n\n");

const DEFAULT_ABOUT_BODY_SI = [
  "වසර තුනක් පුරා ගුරුවරයෙකු ලෙස මා ලැබූ අත්දැකීම් සහ ශිෂ්‍යයෙකු ලෙස සංයුක්ත ගණිතය ඉගෙන ගනිද්දී මා ලැබූ අත්දැකීම් එක් කරමින් මම මේ ඉගැන්වීමේ ක්‍රමය ගොඩනැඟුවෙමි. මගේ මූලික අරමුණ වන්නේ කටපාඩමෙන් තොරව, ගණිත සංකල්ප ඇසුරින් ස්වාධීනව සිතීමේ හැකියාව ඔබ තුළ වර්ධනය කිරීමයි. ඒ අවබෝධය ඇති විට, නුහුරු ගැටලුවකට වුවත් නොබියව මුහුණ දීමට ඔබට හැකි වේ.",
  "අපේ පන්තියේ සුවිශේෂත්වයක් වන්නේ මුල් මාස කිහිපයේ සිටම ඔබ ගැටලුවක් දෙස බලන ආකාරය ගොඩනැඟීමයි. පන්තියේදී විසඳන ගැටලුවෙන් ඔබ්බට ගොස්, “මේ ක්‍රමය මෙතැනට ගැළපෙන්නේ ඇයි? වෙනත් විදිහකින් මෙය විසඳන්න පුළුවන්ද?” යනුවෙන් ප්‍රශ්න කිරීමටත්, ඔබේම විසඳුම් සෙවීමටත් ඔබ හුරු වේ.",
  "මට ආවේණික වූ මේ ඉගැන්වීමේ ක්‍රමය තුළින් පසුගිය වසර තුන පුරා අපේ සිසුන්ගෙන් 75%කට වැඩි පිරිසක් සංයුක්ත ගණිතය සඳහා A හෝ B සාමාර්ථයක් ලබාගෙන ඇත.",
  "මේ වැඩපිළිවෙළට මා සම්බන්ධ කරගන්නේ සීමිත සිසුන් පිරිසකි. ඒ නිසා සෑම සිසුවෙකුගේම විසඳුමක් දෙස බලා, ඔහු හෝ ඇය සිතූ ආකාරය තේරුම් ගෙන, ඒ සිසුවාට ගැළපෙන උපදෙස් සහ විසඳුම් ක්‍රම ලබා දීමට මට හැකි වේ.",
  "අපේ සිසුන් ඉදිරියේදී අත්කර ගන්නා ප්‍රතිඵල ගැන මට විශ්වාසයක් ඇත්තේ ඒ නිසාය.",
].join("\n\n");

const DEFAULT_TEACHER_NAME_EN = "Yasandu Kethmika";
const DEFAULT_TEACHER_NAME_SI = "යසඳු කෙත්මික";
const DEFAULT_CREDENTIAL_1 = "B.Sc (Hons) Engineering (UG) | University of Moratuwa";
const DEFAULT_CREDENTIAL_2 = "National award - IYMC’25";
const DEFAULT_QUOTE_EN =
  "Bring your own way of thinking to mathematics. A question only you thought to ask could be the start of a new idea.";
const DEFAULT_QUOTE_SI =
  "ගණිතය දිහා ඔයාගේම විදිහට බලන්න. ඔයාට විතරක් හිතුණු ප්‍රශ්නයක් අලුත් අදහසක ආරම්භය වෙන්න පුළුවන්.";

const APPROVED_HERO_BACKDROP_SRC = "/images/integral-academy-backdrop.jpg";
const APPROVED_ABOUT_PORTRAIT_SRC = "/images/yasandu-portrait.png";
const WHATSAPP_BUSINESS_NUMBER = "94752002072";
const CONTACT_LOCATION_EN = "SUHASRA Institute, Vidyala Junction, Pannipitiya";
const CONTACT_LOCATION_SI = "SUHASRA ආයතනය, විද්‍යාල හන්දිය, පන්නිපිටිය";
const CONTACT_PHONES = [
  { display: "+94 74 211 7252", href: "tel:+94742117252" },
  { display: "+94 75 200 2072", href: "tel:+94752002072" },
] as const;
const CONTACT_MAP_LAT = 6.86753;
const CONTACT_MAP_LNG = 79.9585364;
const CONTACT_MAP_EMBED_URL = `https://maps.google.com/maps?q=${CONTACT_MAP_LAT},${CONTACT_MAP_LNG}&ll=${CONTACT_MAP_LAT},${CONTACT_MAP_LNG}&z=17&ie=UTF8&iwloc=&output=embed`;
const CONTACT_MAP_DIRECTIONS_URL = "https://maps.app.goo.gl/Nq5PnSbptuabBCiT9";

const HOMEPAGE_FAQS: { qEn: string; aEn: string; qSi: string; aSi: string }[] = [
  {
    qEn: "Which A/L Combined Mathematics batches are running?",
    aEn: "2027 A/L Theory, 2028 A/L Theory, 2029 A/L Theory, and 2027 A/L Paper Writing classes run weekly. See the Class Timetable above for exact Sri Lanka times.",
    qSi: "දැනට පැවැත්වෙන උසස් පෙළ සංයුක්ත ගණිත කණ්ඩායම් මොනවාද?",
    aSi: "2027, 2028, 2029 උසස් පෙළ සිද්ධාන්ත පන්ති සහ 2027 උසස් පෙළ ප්‍රශ්න පත්‍ර ලිවීමේ පන්ති සතිපතා පැවැත්වේ. නියමිත වේලාවන් ඉහත පන්ති කාලසටහනේ දැක්වේ.",
  },
  {
    qEn: "How do I enroll and submit class fees?",
    aEn: "Create a student account, log in to the portal, and open Enrollments to view bank details and upload your bank slip for approval.",
    qSi: "පන්ති සඳහා ලියාපදිංචි වී ගාස්තු ගෙවන්නේ කෙසේද?",
    aSi: "ශිෂ්‍ය ගිණුමක් සාදා පද්ධතියට පිවිස, ලියාපදිංචි අංශයෙන් බැංකු විස්තර බලා ඔබේ රිසිට්පත උඩුගත කරන්න.",
  },
  {
    qEn: "Are lesson recordings and papers available inside the portal?",
    aEn: "Yes. Enrolled students can access class lessons, recordings, paper batches, and progress tracking inside My Classes and Papers.",
    qSi: "පාඩම් පටිගත කිරීම් සහ ප්‍රශ්න පත්‍ර පද්ධතිය තුළින් ලබාගත හැකිද?",
    aSi: "ඔව්. ලියාපදිංචි සිසුන්ට මගේ පන්ති සහ ප්‍රශ්න පත්‍ර අංශ හරහා පාඩම්, පටිගත කිරීම් සහ ප්‍රගති විශ්ලේෂණ වෙත පිවිසිය හැකිය.",
  },
  {
    qEn: "What medium are classes taught in?",
    aEn: "Classes support Sri Lankan G.C.E. A/L Combined Mathematics students in Sinhala and English terminology.",
    qSi: "පන්ති පැවැත්වෙන්නේ කුමන මාධ්‍යයෙන්ද?",
    aSi: "ශ්‍රී ලංකා අ.පො.ස. උසස් පෙළ සංයුක්ත ගණිත සිසුන් සඳහා සිංහල සහ ඉංග්‍රීසි පාරිභාෂික වචන සහිතව පැහැදිලිව ඉගැන්වේ.",
  },
];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Integral Academy · G.C.E. Advanced Level Combined Mathematics" },
      {
        name: "description",
        content:
          "G.C.E. Advanced Level Combined Mathematics with Yasandu Kethmika. Sketch the problem, find the pattern, and learn to derive the result yourself.",
      },
      { property: "og:title", content: "Integral Academy · Learn Maths with Passion" },
      {
        property: "og:description",
        content: "G.C.E. Advanced Level Combined Mathematics in Sri Lanka with Yasandu Kethmika.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function splitParagraphs(text: string) {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function isResultHighlightParagraph(p: string) {
  return p.includes("75%") && (p.includes("A or B") || p.includes("A හෝ B"));
}

function splitHeroSubjectHeading(fullText: string, lang: Lang): {
  qualification: string;
  subject: string;
} {
  const clean = fullText.trim();
  const prefixes =
    lang === "si"
      ? ["අ.පො.ස. උසස් පෙළ ", "උසස් පෙළ "]
      : ["G.C.E. Advanced Level ", "G.C.E. A/L "];
  for (const prefix of prefixes) {
    if (clean.startsWith(prefix) && clean.length > prefix.length) {
      return {
        qualification: prefix.trim(),
        subject: clean.slice(prefix.length).trim(),
      };
    }
  }
  return { qualification: "", subject: clean };
}

function Landing() {
  const { t, lang } = usePrefs();
  const { brand, motto: fallbackMotto } = useAcademy();
  const [publicData, setPublicData] = useState<PublicContentResponse | null>(null);
  const [dailyOverride, setDailyOverride] = useState<DailyChallengePublic | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);

  const aboutRef = useRef<HTMLElement | null>(null);
  const { armed: aboutArmed, visible: aboutVisible } = useScrollReveal(aboutRef);

  // Subtle interactive pointer parallax & luminous glow on desktop hero (disabled under prefers-reduced-motion)
  useEffect(() => {
    const heroEl = heroRef.current;
    if (typeof window === "undefined" || !heroEl) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    let raf = 0;
    const onMove = (e: MouseEvent) => {
      const rect = heroEl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      const gx = `${Math.round(((e.clientX - rect.left) / rect.width) * 100)}%`;
      const gy = `${Math.round(((e.clientY - rect.top) / rect.height) * 100)}%`;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        heroEl.style.setProperty("--hero-px", `${(-nx * 14).toFixed(1)}px`);
        heroEl.style.setProperty("--hero-py", `${(-ny * 8).toFixed(1)}px`);
        heroEl.style.setProperty("--hero-gx", gx);
        heroEl.style.setProperty("--hero-gy", gy);
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(raf);
      heroEl.style.setProperty("--hero-px", "0px");
      heroEl.style.setProperty("--hero-py", "0px");
    };
    heroEl.addEventListener("mousemove", onMove, { passive: true });
    heroEl.addEventListener("mouseleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      heroEl.removeEventListener("mousemove", onMove);
      heroEl.removeEventListener("mouseleave", onLeave);
    };
  }, []);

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

  // Close mobile navigation drawer on Escape and restore keyboard focus to toggle button
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const content: PublicAcademyContent = publicData?.content ?? {
    class_name: brand.name,
    motto_en: brand.tagline,
    motto_si: "ආශාවෙන් ගණිතය ඉගෙන ගන්න",
    teacher_name: "",
    teacher_title: "",
    portrait_asset_id: null,
    hall_asset_id: null,
    hall_focal_desktop: "53% 34%",
    hall_focal_mobile: "54% 24%",
    hero_subject_en: DEFAULT_HERO_SUBJECT_EN,
    hero_subject_si: DEFAULT_HERO_SUBJECT_SI,
    hero_headline_en: DEFAULT_HERO_QUESTION_EN,
    hero_headline_si: DEFAULT_HERO_QUESTION_SI,
    hero_sub_en: DEFAULT_HERO_SUB_EN,
    hero_sub_si: DEFAULT_HERO_SUB_SI,
    hero_byline_en: DEFAULT_HERO_BYLINE_EN,
    hero_byline_si: DEFAULT_HERO_BYLINE_SI,
    about_label_en: DEFAULT_ABOUT_LABEL_EN,
    about_label_si: DEFAULT_ABOUT_LABEL_SI,
    about_headline_en: DEFAULT_ABOUT_HEADLINE_EN,
    about_headline_si: DEFAULT_ABOUT_HEADLINE_SI,
    about_body_en: DEFAULT_ABOUT_BODY_EN,
    about_body_si: DEFAULT_ABOUT_BODY_SI,
    teacher_name_en: DEFAULT_TEACHER_NAME_EN,
    teacher_name_si: DEFAULT_TEACHER_NAME_SI,
    teacher_credential_1: DEFAULT_CREDENTIAL_1,
    teacher_credential_2: DEFAULT_CREDENTIAL_2,
    teacher_quote_en: DEFAULT_QUOTE_EN,
    teacher_quote_si: DEFAULT_QUOTE_SI,
    class_photos: [],
    verified_results: [],
    student_stories: [],
    whatsapp_group_url: "",
    whatsapp_channel_url: "",
  };

  const displayName = content.class_name || brand.name;
  const displayMotto =
    lang === "si" ? content.motto_si || fallbackMotto : content.motto_en || fallbackMotto;

  const heroSubjectFull =
    lang === "si"
      ? content.hero_subject_si || DEFAULT_HERO_SUBJECT_SI
      : content.hero_subject_en || DEFAULT_HERO_SUBJECT_EN;
  const { qualification: heroQualification, subject: heroMainSubject } = splitHeroSubjectHeading(
    heroSubjectFull,
    lang,
  );
  const heroQuestion =
    lang === "si"
      ? content.hero_headline_si || DEFAULT_HERO_QUESTION_SI
      : content.hero_headline_en || DEFAULT_HERO_QUESTION_EN;
  const heroSub =
    lang === "si"
      ? content.hero_sub_si || DEFAULT_HERO_SUB_SI
      : content.hero_sub_en || DEFAULT_HERO_SUB_EN;
  const heroByline =
    lang === "si"
      ? content.hero_byline_si || DEFAULT_HERO_BYLINE_SI
      : content.hero_byline_en || DEFAULT_HERO_BYLINE_EN;

  const aboutLabel =
    lang === "si"
      ? content.about_label_si || DEFAULT_ABOUT_LABEL_SI
      : content.about_label_en || DEFAULT_ABOUT_LABEL_EN;
  const aboutHeadline =
    lang === "si"
      ? content.about_headline_si || DEFAULT_ABOUT_HEADLINE_SI
      : content.about_headline_en || DEFAULT_ABOUT_HEADLINE_EN;
  const aboutParagraphs = splitParagraphs(
    lang === "si"
      ? content.about_body_si || DEFAULT_ABOUT_BODY_SI
      : content.about_body_en || DEFAULT_ABOUT_BODY_EN,
  );

  const teacherNameEn = content.teacher_name_en || DEFAULT_TEACHER_NAME_EN;
  const teacherNameSi = content.teacher_name_si || DEFAULT_TEACHER_NAME_SI;
  const credential1 = content.teacher_credential_1 || DEFAULT_CREDENTIAL_1;
  const credential2 = content.teacher_credential_2 || DEFAULT_CREDENTIAL_2;
  const teacherQuote =
    lang === "si"
      ? content.teacher_quote_si || DEFAULT_QUOTE_SI
      : content.teacher_quote_en || DEFAULT_QUOTE_EN;

  const stories = content.student_stories || [];
  const hasResults = content.verified_results.length > 0;
  const hasStories = stories.length > 0;
  const hasPhotos = content.class_photos.length > 0;
  const hasWhatsapp = Boolean(content.whatsapp_group_url || content.whatsapp_channel_url);
  const isDraftPreview = publicData?.mode === "preview";

  const hasCustomHall = Boolean(content.hall_asset_id);
  const heroBackdropSrc = content.hall_asset_id
    ? `/api/public-asset/${content.hall_asset_id}`
    : APPROVED_HERO_BACKDROP_SRC;

  const hasCustomPortrait = Boolean(content.portrait_asset_id);
  const aboutPortraitSrc = content.portrait_asset_id
    ? `/api/public-asset/${content.portrait_asset_id}`
    : APPROVED_ABOUT_PORTRAIT_SRC;

  const navItems: { label: string; href: string }[] = [
    { label: lang === "en" ? "Home" : "මුල් පිටුව", href: "#top" },
    { label: lang === "en" ? "About" : "අප ගැන", href: "#about" },
    {
      label: lang === "en" ? "Question of the Day" : "අද දවසේ ගැටලුව",
      href: "#question-of-the-day",
    },
    { label: lang === "en" ? "Class Timetable" : "පන්ති කාලසටහන", href: "#timetable" },
  ];

  // For the approved classroom photograph, frame Yasandu & the full class crisply across the open center-right hero canvas
  const hallStyle = {
    "--hall-pos-desktop": hasCustomHall ? content.hall_focal_desktop || "56% 24%" : "56% 24%",
    "--hall-pos-mobile": hasCustomHall ? content.hall_focal_mobile || "52% 24%" : "52% 24%",
  } as CSSProperties;

  const activeDailyChallenge = dailyOverride ?? publicData?.daily_challenge ?? null;

  return (
    <div id="top" className="relative overflow-x-clip bg-background text-foreground">
      {isDraftPreview && (
        <div
          role="status"
          className="border-b border-[#F5A623]/40 bg-[#F5A623]/15 px-4 py-2 text-center text-xs font-semibold text-foreground"
        >
          {lang === "en"
            ? "DRAFT PREVIEW — Only visible to signed-in admins. Visitors still see the published homepage until you publish."
            : "කෙටුම්පත් පෙරදසුන — පරිපාලකයන්ට පමණි. ප්‍රකාශයට පත් කරන තුරු අමුත්තන්ට පෙර පිටුව දිස්වේ."}
        </div>
      )}

      {/* PUBLIC HEADER — Integral Academy wordmark, condensed English / comfortable Sinhala nav, controls */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/92 backdrop-blur-md dark:border-[#FAF6EE]/10 dark:bg-[#010528]/92">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          {/* Desktop: Horizontal Wordmark */}
          <a
            href="#top"
            aria-label={displayName}
            className="hidden shrink-0 items-center lg:inline-flex"
          >
            <span className="inline-flex items-center rounded-xl transition dark:bg-[#FAF6EE] dark:px-2.5 dark:py-1 dark:shadow-sm">
              <img
                src="/icons/wordmark-horizontal.png"
                alt={displayName}
                width={174}
                height={58}
                className="h-8 w-auto object-contain xl:h-9"
              />
            </span>
          </a>

          {/* Mobile / Tablet: Compact Square ∫A Mark */}
          <a
            href="#top"
            aria-label={displayName}
            className="inline-flex shrink-0 items-center gap-2.5 lg:hidden"
          >
            <span className="size-9 overflow-hidden rounded-xl bg-[#010528] shadow-sm ring-1 ring-border/70 dark:ring-[#FAF6EE]/20">
              <img
                src="/icons/logo-128.png"
                alt={displayName}
                width={36}
                height={36}
                className="size-full object-cover"
              />
            </span>
          </a>

          {/* Desktop Navigation — Condensed English lettering; comfortable Sinhala sizing & line-height */}
          <nav
            aria-label={lang === "en" ? "Primary navigation" : "ප්‍රධාන සැරිසැරීම"}
            className={
              lang === "en"
                ? "hidden items-center gap-5 lg:flex xl:gap-7"
                : "hidden items-center gap-4 lg:flex xl:gap-6"
            }
          >
            {navItems.map((item) => {
              const cls =
                lang === "en"
                  ? "whitespace-nowrap font-[family-name:var(--font-nav)] text-[21px] xl:text-[23px] font-bold uppercase leading-none tracking-[0.04em] text-foreground/85 transition hover:text-[#B45309] dark:text-[#FAF6EE]/90 dark:hover:text-[#F5A623]"
                  : "whitespace-nowrap font-sans text-[14px] xl:text-[15px] font-bold leading-[1.6] tracking-normal text-foreground/90 transition hover:text-[#B45309] dark:text-[#FAF6EE]/90 dark:hover:text-[#F5A623]";
              return (
                <a key={item.href} href={item.href} className={cls}>
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Right Action Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="hidden items-center gap-1.5 sm:flex sm:gap-2">
              <LangSwitch />
              <ThemeToggle />
            </div>
            <Link
              to="/signup"
              className="hidden whitespace-nowrap rounded-full px-2.5 py-2 text-xs font-semibold text-muted-foreground transition hover:text-foreground xl:inline-flex"
            >
              {lang === "en" ? "Create account" : "ලියාපදිංචි"}
            </Link>
            <Link
              to="/login"
              className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-[#010528]/15 bg-[#FAF6EE] px-4 py-1.5 text-xs font-bold tracking-wide text-[#010528] shadow-sm transition hover:bg-white sm:px-5 sm:py-2 sm:text-sm dark:border-[#FAF6EE]/20"
            >
              {t("login")}
            </Link>
            <button
              ref={menuButtonRef}
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              aria-label={
                menuOpen
                  ? lang === "en"
                    ? "Close navigation menu"
                    : "මෙනුව වසන්න"
                  : lang === "en"
                    ? "Open navigation menu"
                    : "මෙනුව විවෘත කරන්න"
              }
              onClick={() => setMenuOpen((o) => !o)}
              className="grid size-9 place-items-center rounded-full border border-border bg-card/70 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:hidden"
            >
              {menuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
          </div>
        </div>

        {/* Keyboard-accessible Mobile Menu */}
        {menuOpen && (
          <div
            id="mobile-nav"
            className="border-t border-border/70 bg-background px-4 pb-5 pt-4 shadow-lg lg:hidden dark:border-[#FAF6EE]/10 dark:bg-[#010528]"
          >
            <nav
              aria-label={lang === "en" ? "Mobile navigation" : "ජංගම සැරිසැරීම"}
              className="flex flex-col gap-1.5"
            >
              {navItems.map((item) => {
                const cls =
                  lang === "en"
                    ? "rounded-xl px-3 py-2.5 font-[family-name:var(--font-nav)] text-2xl font-bold uppercase tracking-[0.04em] text-foreground transition hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-primary"
                    : "rounded-xl px-3 py-2.5 font-sans text-base font-bold leading-[1.65] text-foreground transition hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-primary";
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className={cls}
                  >
                    {item.label}
                  </a>
                );
              })}
              <Link
                to="/signup"
                onClick={() => setMenuOpen(false)}
                className="mt-2 rounded-xl border border-border px-3 py-2.5 text-sm font-semibold text-foreground transition hover:border-primary"
              >
                {lang === "en" ? "Create account" : "ගිණුමක් සාදන්න"}
              </Link>
            </nav>
            <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 sm:hidden">
              <LangSwitch />
              <ThemeToggle />
            </div>
          </div>
        )}
      </header>

      {/* OPENING HERO — Full-glory high-clarity classroom photograph with subtle interactive parallax + crisp subject-first H1 */}
      <section
        ref={heroRef}
        className="relative isolate flex min-h-[78vh] items-center overflow-hidden bg-[#010528] text-[#FAF6EE] lg:min-h-[86vh]"
      >
        {/* Approved high-resolution classroom photograph (1024x576; DSLR clarity polish + subtle pointer parallax + bottom crop removing JPG white wash) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-20 h-[360px] overflow-hidden sm:h-[460px] lg:inset-0 lg:h-full"
        >
          <img
            src={heroBackdropSrc}
            alt=""
            style={hallStyle}
            className="hero-hall-img animate-hero-zoom absolute inset-x-0 top-0 h-[115%] w-full select-none object-cover contrast-[1.07] saturate-[1.10] brightness-[1.03]"
          />
          {/* Mobile vertical scrim: keeps teacher sharp and naturally lit in the upper frame, then fades into navy where the H1 begins */}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(1,5,40,0.02)_0%,rgba(1,5,40,0.02)_48%,rgba(1,5,40,0.74)_76%,#010528_100%)] lg:hidden" />
        </div>

        {/* Desktop horizontal scrim: deep navy strictly behind left text, tapering completely to transparent BEFORE Yasandu, whiteboard, and students */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 hidden lg:block bg-[linear-gradient(90deg,rgba(1,5,40,0.94)_0%,rgba(1,5,40,0.82)_24%,rgba(1,5,40,0.34)_38%,rgba(1,5,40,0.0)_48%,rgba(1,5,40,0.0)_100%)]"
        />

        {/* Subtle interactive pointer-following luminous aura restricted to the left text zone */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 -z-10 hidden w-[46%] opacity-70 transition-opacity duration-500 lg:block"
          style={{
            background:
              "radial-gradient(420px circle at var(--hero-gx, 24%) var(--hero-gy, 42%), rgba(245,166,35,0.11), rgba(37,99,235,0.07) 42%, transparent 72%)",
          }}
        />

        {/* Restrained floating math symbols tucked exclusively into the dark left margin (never over classroom) */}
        <span
          aria-hidden="true"
          className="animate-float pointer-events-none absolute left-[2%] top-[14%] -z-10 hidden select-none font-display text-6xl italic text-[#F5A623]/[0.14] xl:block"
        >
          ∫
        </span>
        <span
          aria-hidden="true"
          className="animate-float pointer-events-none absolute bottom-[16%] left-[3%] -z-10 hidden select-none font-display text-5xl italic text-[#93C5FD]/[0.12] xl:block"
          style={{ animationDelay: "2.2s" }}
        >
          π
        </span>

        {/* Single gradual bottom edge fade (final ~8-9% of hero height) melting smoothly into the next section's theme color */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[9%] min-h-[54px] max-h-[80px] bg-gradient-to-t from-background via-background/55 to-transparent"
        />

        <div className="relative z-20 mx-auto w-full max-w-7xl px-4 pb-20 pt-[258px] sm:px-6 sm:pt-72 lg:pb-24 lg:pt-16">
          {/* Left Hero Copy — Single accessible HTML H1 with subject dominant & staggered entrance */}
          <div className="max-w-xl">
            <h1 className="animate-rise text-[#FAF6EE]">
              {heroQualification && (
                <span
                  className={
                    lang === "en"
                      ? "block font-sans text-sm font-semibold uppercase tracking-[0.18em] text-[#F5A623] sm:text-base"
                      : "block font-sans text-base font-semibold leading-[1.6] tracking-normal text-[#F5A623] sm:text-lg"
                  }
                >
                  {heroQualification}
                </span>
              )}
              <span
                className={
                  lang === "en"
                    ? "mt-2 block font-display text-[clamp(2.65rem,5.2vw,4.75rem)] font-bold leading-[1.02] tracking-tight text-[#FAF6EE] drop-shadow-[0_4px_18px_rgba(1,5,40,0.48)]"
                    : "mt-2 block font-sans text-[clamp(2.3rem,4.5vw,4.2rem)] font-extrabold leading-[1.24] tracking-normal text-[#FAF6EE] drop-shadow-[0_4px_18px_rgba(1,5,40,0.48)]"
                }
              >
                {heroMainSubject}
              </span>
            </h1>

            {/* Smaller supporting question beneath the dominant subject H1 */}
            <p
              className={`animate-rise [animation-delay:90ms] ${
                lang === "en"
                  ? "mt-5 font-display text-xl font-medium leading-snug text-[#FAF6EE]/96 sm:text-2xl lg:text-[26px]"
                  : "mt-5 font-sans text-xl font-bold leading-[1.5] text-[#FAF6EE]/96 sm:text-2xl"
              }`}
            >
              {heroQuestion}
            </p>

            {/* Existing teaching sentence */}
            <p
              className={`animate-rise [animation-delay:170ms] ${
                lang === "en"
                  ? "mt-3.5 max-w-md text-base leading-[1.7] text-[#FAF6EE]/88 sm:text-[17.5px]"
                  : "mt-3.5 max-w-md text-[15.5px] leading-[1.85] text-[#FAF6EE]/90 sm:text-[17.5px]"
              }`}
            >
              {heroSub}
            </p>

            {/* Modest teacher byline */}
            <p
              className={`animate-rise [animation-delay:230ms] ${
                lang === "en"
                  ? "mt-4 font-display text-sm italic tracking-wide text-[#F5A623] sm:text-base"
                  : "mt-4 font-sans text-sm font-semibold tracking-normal text-[#F5A623] sm:text-base"
              }`}
            >
              {heroByline}
            </p>

            {/* Accessible Primary & Secondary Actions */}
            <div className="animate-rise mt-7 flex flex-wrap items-center gap-3.5 [animation-delay:290ms]">
              <a
                href="#timetable"
                className="group/cta inline-flex items-center gap-2 rounded-full bg-[#F5A623] px-6 py-3.5 text-sm font-bold text-[#010528] shadow-[0_10px_28px_rgba(245,166,35,0.34)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#fbbf24] hover:shadow-[0_14px_34px_rgba(245,166,35,0.46)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF6EE] sm:text-base"
              >
                <span>{lang === "en" ? "View timetable" : "කාලසටහන බලන්න"}</span>
                <ArrowRight
                  className="size-4 transition-transform duration-300 group-hover/cta:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 rounded-full border border-[#FAF6EE]/35 bg-[#010528]/58 px-5 py-3.5 text-sm font-semibold text-[#FAF6EE] backdrop-blur-sm transition duration-300 hover:-translate-y-0.5 hover:border-[#F5A623]/75 hover:bg-[#010528]/78 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623] sm:text-base"
              >
                {lang === "en" ? "Create account" : "ගිණුමක් සාදන්න"}
              </Link>
            </div>
          </div>
        </div>

        {/* Subtle interactive scroll cue at the bottom edge of desktop hero */}
        <a
          href="#about"
          aria-label={lang === "en" ? "Scroll to About section" : "පහළට සැරිසරන්න"}
          className="animate-cue-bob absolute bottom-5 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#FAF6EE]/22 bg-[#010528]/72 px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-[#FAF6EE]/90 shadow-md backdrop-blur-md transition hover:border-[#F5A623]/70 hover:text-[#F5A623] lg:inline-flex"
        >
          <span>{lang === "en" ? "Explore" : "පහළට"}</span>
          <ChevronDown className="size-3.5" aria-hidden="true" />
        </a>
      </section>

      {/* BELOW-HERO CONTENT WITH SUBTLE MATHEMATICAL ATMOSPHERE */}
      <div className="relative isolate">
        <HomepageMathAtmosphere />

        {/* ABOUT INTEGRAL ACADEMY
            Desktop: Left = heading + description + quote; Right = HERO.png portrait + identity block
            Phone reading order: About heading -> Portrait & identity -> Teaching description -> Quote */}
        <section
          id="about"
          ref={aboutRef}
          className="relative scroll-mt-24 py-16 sm:py-20 lg:py-24"
        >
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-x-14 gap-y-8 px-4 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-y-6">
            {/* 1. About label & shortened heading — smooth slow reveal on scroll down or back up */}
            <div
              className={`max-w-[62ch] transition-[opacity,transform] duration-[850ms] ease-[cubic-bezier(0.22,1,0.36,1)] lg:col-start-1 lg:row-start-1 ${
                aboutArmed && !aboutVisible
                  ? "translate-y-7 opacity-0"
                  : "translate-y-0 opacity-100"
              }`}
            >
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-muted-foreground sm:text-sm">
                {aboutLabel}
              </p>

              <h2
                className={
                  lang === "en"
                    ? "mt-3.5 font-display text-[clamp(2rem,3.6vw,3.25rem)] font-semibold leading-[1.12] tracking-tight text-[#9A4B06] dark:text-[#F5A623]"
                    : "mt-3.5 font-sans text-[clamp(1.75rem,3vw,2.75rem)] font-bold leading-[1.36] tracking-normal text-[#9A4B06] dark:text-[#F5A623]"
                }
              >
                {aboutHeadline}
              </h2>
            </div>

            {/* 2. Portrait (HERO.png) + clean left-aligned identity block — slow cinematic glide & subtle scale */}
            <aside
              className={`mx-auto w-full max-w-sm transition-[opacity,transform] delay-200 duration-[1000ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:max-w-md lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:mx-0 lg:max-w-none ${
                aboutArmed && !aboutVisible
                  ? "translate-y-9 scale-[0.96] opacity-0"
                  : "translate-y-0 scale-100 opacity-100"
              }`}
            >
              <div
                className={
                  hasCustomPortrait
                    ? "relative aspect-[4/5] overflow-hidden rounded-2xl border border-border/80 bg-card shadow-lg dark:border-[#FAF6EE]/12 dark:bg-[#050B38]"
                    : "relative flex aspect-[10/11] items-end justify-center overflow-hidden rounded-2xl border border-border/80 bg-[radial-gradient(ellipse_at_50%_22%,rgba(245,166,35,0.14),transparent_62%),linear-gradient(180deg,oklch(0.95_0.015_255)_0%,oklch(0.90_0.025_255)_100%)] px-3 pt-4 shadow-lg dark:border-[#FAF6EE]/14 dark:bg-[radial-gradient(ellipse_at_50%_24%,rgba(245,166,35,0.16),transparent_58%),linear-gradient(180deg,#081244_0%,#010528_100%)]"
                }
              >
                {!hasCustomPortrait && (
                  <div
                    aria-hidden="true"
                    className="bg-grid pointer-events-none absolute inset-0 opacity-35"
                  />
                )}
                <img
                  src={aboutPortraitSrc}
                  alt={
                    lang === "si"
                      ? `${teacherNameSi} (${teacherNameEn})`
                      : `${teacherNameEn} (${teacherNameSi})`
                  }
                  className={
                    hasCustomPortrait
                      ? "block size-full object-cover object-[50%_15%]"
                      : "relative z-10 block h-full w-auto max-w-full object-contain object-bottom drop-shadow-[0_14px_24px_rgba(1,5,40,0.28)]"
                  }
                />
              </div>

              {/* Clean left-aligned identity block beneath portrait */}
              <div className="mt-5 text-left">
                <p
                  className={
                    lang === "si"
                      ? "font-sans text-[23px] font-bold leading-snug text-foreground sm:text-[26px]"
                      : "font-display text-2xl font-semibold leading-tight text-foreground sm:text-[27px]"
                  }
                >
                  {lang === "si" ? teacherNameSi : teacherNameEn}
                </p>
                <p
                  className={
                    lang === "si"
                      ? "mt-0.5 font-display text-base font-medium leading-snug text-muted-foreground sm:text-[17px]"
                      : "mt-1 font-sans text-base font-medium leading-snug text-muted-foreground sm:text-[17px]"
                  }
                >
                  {lang === "si" ? teacherNameEn : teacherNameSi}
                </p>

                <div className="mt-3 space-y-1 text-sm leading-relaxed text-muted-foreground">
                  <p className="break-words text-[13.5px] sm:text-sm">{credential1}</p>
                  <p className="break-words text-[13.5px] font-semibold text-[#9A4B06] sm:text-sm dark:text-[#F5A623]">
                    {credential2}
                  </p>
                </div>
              </div>

              {/* Interactive Speedometer Stat Boxes — 70% A Grades & 100% Pass Rate */}
              <AboutSpeedometerStats lang={lang} />
            </aside>

            {/* 3. Teaching description + Personal quote at the end with simple amber rule */}
            <div
              className={`max-w-[62ch] transition-[opacity,transform] delay-150 duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] lg:col-start-1 lg:row-start-2 ${
                aboutArmed && !aboutVisible
                  ? "translate-y-7 opacity-0"
                  : "translate-y-0 opacity-100"
              }`}
            >
              <div
                className={
                  lang === "en"
                    ? "space-y-5 text-[16.5px] leading-[1.78] text-foreground/88 sm:text-[18px]"
                    : "space-y-6 text-[16px] leading-[1.9] text-foreground/90 sm:text-[17.5px]"
                }
              >
                {aboutParagraphs.map((paragraph, idx) => {
                  const highlight = isResultHighlightParagraph(paragraph);
                  return highlight ? (
                    <p
                      key={idx}
                      className="border-l-2 border-[#B45309] pl-4 font-medium text-foreground dark:border-[#F5A623]"
                    >
                      {paragraph}
                    </p>
                  ) : (
                    <p key={idx}>{paragraph}</p>
                  );
                })}
              </div>

              {/* Personal quote at the end of the description with a simple amber rule — distinct editorial serif font in Sinhala */}
              <blockquote
                className={`mt-8 border-l-2 border-[#B45309] pl-4 text-foreground/94 transition-[opacity,transform] delay-300 duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] dark:border-[#F5A623] ${
                  aboutArmed && !aboutVisible
                    ? "translate-y-5 opacity-0"
                    : "translate-y-0 opacity-100"
                } ${
                  lang === "en"
                    ? "font-display text-base italic leading-[1.75] sm:text-[18px]"
                    : "font-[family-name:var(--font-si-quote)] text-[18.5px] font-medium leading-[1.95] sm:text-[20px]"
                }`}
              >
                “{teacherQuote}”
              </blockquote>
            </div>
          </div>
        </section>

        {/* Single subtle sine-wave trace in open room between About and Timetable */}
        <SubtleSineWaveDivider />

        {/* VERIFIED RESULTS (Optional — hidden completely when no published results exist) */}
        {hasResults && (
          <section id="results" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-16 sm:px-6">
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
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-4 -top-8 select-none font-display text-[9rem] italic leading-none text-primary/10 transition group-hover:text-warm/20"
                  >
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
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-warm/15 px-3 py-1 text-sm font-semibold text-[#9A4B06] dark:text-[#F5A623]">
                      <Trophy className="size-3.5" aria-hidden="true" /> {r.result}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">
                      A/L {r.exam_year}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* STUDENT STORIES (Optional — hidden completely when no genuine published stories exist) */}
        {hasStories && (
          <section id="stories" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-16 sm:px-6">
            <SectionTitle
              eyebrow={lang === "en" ? "Student stories" : "ශිෂ්‍ය අදහස්"}
              title={lang === "en" ? "In our students’ own words" : "අපේ සිසුන්ගේ අත්දැකීම්"}
            />
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {stories.map((story, idx) => {
                const quoteText =
                  lang === "si"
                    ? story.quote_si || story.quote_en
                    : story.quote_en || story.quote_si;
                return (
                  <article
                    key={`${story.student_name}-${idx}`}
                    className="flex flex-col justify-between rounded-3xl border border-border bg-card p-6"
                  >
                    <div>
                      <Quote
                        className="size-6 text-[#B45309] dark:text-[#F5A623]"
                        aria-hidden="true"
                      />
                      <p className="mt-3 text-base leading-relaxed text-foreground/90">
                        “{quoteText}”
                      </p>
                    </div>
                    <div className="mt-5 flex items-center gap-3 border-t border-border/60 pt-4">
                      <Avatar name={story.student_name} hue={215 + idx * 25} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{story.student_name}</p>
                        {story.batch && (
                          <p className="truncate text-xs text-muted-foreground">{story.batch}</p>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* CLASS PHOTOS GALLERY (Optional — hidden completely when no published photos exist) */}
        {hasPhotos && (
          <section id="photos" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-16 sm:px-6">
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
                      <figcaption className="p-4 text-sm text-muted-foreground">
                        {caption}
                      </figcaption>
                    )}
                  </figure>
                );
              })}
            </div>
          </section>
        )}

        {/* QUESTION OF THE DAY — Dedicated interactive daily challenge band directly before Class Timetable */}
        <HomepageDailyQuestionBand
          question={activeDailyChallenge}
          dateStr={publicData?.daily_challenge_date || publicData?.daily_question_date}
          viewerRole={publicData?.viewer_role}
          onProgressUpdated={(updated) => setDailyOverride(updated)}
        />

        {/* CLASS TIMETABLE — Exact 4-group Sri Lanka schedule with high-contrast highlighted Date & Time boxes */}
        <ClassTimetableSection />

        {/* WHATSAPP / BATCH UPDATES BAND */}
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="relative overflow-hidden rounded-[2rem] bg-[#010528] p-8 text-[#FAF6EE] md:p-12">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-6 -top-16 select-none font-display text-[16rem] italic leading-none text-[#F5A623]/12"
            >
              ∫
            </span>
            <h3 className="relative z-10 max-w-xl font-display text-3xl font-semibold md:text-4xl">
              {lang === "en"
                ? `Get daily problems, batch notices and revision lessons inside ${displayName}.`
                : `දිනපතා ගැටලු, කණ්ඩායම් නිවේදන සහ පාඩම් ${displayName} තුළින් ලබාගන්න.`}
            </h3>
            <div className="relative z-10 mt-6 flex flex-wrap gap-3">
              {hasWhatsapp ? (
                <>
                  {content.whatsapp_group_url && (
                    <a
                      href={content.whatsapp_group_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full bg-[#FAF6EE] px-5 py-3 font-semibold text-[#010528]"
                    >
                      <MessageCircle className="size-4 text-success" aria-hidden="true" />
                      {lang === "en" ? "Join WhatsApp Group" : "WhatsApp සමූහයට එක්වන්න"}
                    </a>
                  )}
                  {content.whatsapp_channel_url && (
                    <a
                      href={content.whatsapp_channel_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-[#FAF6EE]/35 px-5 py-3 font-semibold text-[#FAF6EE]"
                    >
                      <Megaphone className="size-4 text-[#F5A623]" aria-hidden="true" />
                      {lang === "en"
                        ? "Follow WhatsApp Channel"
                        : "WhatsApp නාලිකාව අනුගමනය කරන්න"}
                    </a>
                  )}
                </>
              ) : (
                <>
                  <Link
                    to="/signup"
                    className="inline-flex items-center gap-2 rounded-full bg-[#F5A623] px-5 py-3 font-bold text-[#010528]"
                  >
                    <MessageCircle className="size-4" aria-hidden="true" />
                    {lang === "en" ? "Create student account" : "ශිෂ්‍ය ගිණුමක් සාදන්න"}
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-full border border-[#FAF6EE]/35 px-5 py-3 font-semibold text-[#FAF6EE]"
                  >
                    <Megaphone className="size-4 text-[#F5A623]" aria-hidden="true" />
                    {t("login")}
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>

        {/* FAQ — Compact 2x2 grid so desktop has zero wasted vertical space */}
        <section id="faq" className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-6 pt-14 sm:px-6">
          <SectionTitle eyebrow="FAQ" title={t("faq")} />
          <Accordion
            type="single"
            collapsible
            className="grid items-start gap-3 md:grid-cols-2"
          >
            {HOMEPAGE_FAQS.map((f, i) => (
              <AccordionItem
                key={f.qEn}
                value={`f${i}`}
                className="rounded-2xl border border-border bg-card px-4 last:border-b"
              >
                <AccordionTrigger className="text-left font-semibold">
                  {lang === "si" ? f.qSi : f.qEn}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  {lang === "si" ? f.aSi : f.aEn}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        {/* CONTACT + EXACT GOOGLE MAP — Balanced full-width split card */}
        <section id="contact" className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-16 pt-8 sm:px-6">
          <SectionTitle eyebrow={displayName} title={t("contact")} />
          <div className="glass grid overflow-hidden rounded-3xl shadow-sm lg:grid-cols-12">
            {/* Left column: Location, Phone Numbers, Portal & Actions */}
            <div className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:col-span-5">
              <div className="space-y-5">
                {/* Location Row */}
                <div className="flex items-start gap-3.5">
                  <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-[#F5A623]/15 text-[#9A4B06] dark:bg-[#F5A623]/18 dark:text-[#F5A623]">
                    <MapPin className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                      {lang === "en" ? "Location" : "ස්ථානය"}
                    </p>
                    <p className="mt-0.5 text-[15px] font-semibold leading-snug text-foreground">
                      {lang === "en" ? CONTACT_LOCATION_EN : CONTACT_LOCATION_SI}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {lang === "en"
                        ? "Physical & Online A/L Combined Mathematics"
                        : "භෞතික සහ මාර්ගගත උ/පෙළ සංයුක්ත ගණිතය"}
                    </p>
                  </div>
                </div>

                {/* Phone Numbers Row */}
                <div className="flex items-start gap-3.5">
                  <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary dark:bg-[#38BDF8]/16 dark:text-[#7DD3FC]">
                    <Phone className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                      {lang === "en" ? "Phone Numbers" : "දුරකථන අංක"}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {CONTACT_PHONES.map((phone) => (
                        <a
                          key={phone.href}
                          href={phone.href}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border/90 bg-card px-3.5 py-1.5 font-mono text-[13px] font-semibold text-foreground shadow-xs transition hover:-translate-y-0.5 hover:border-primary/60 hover:bg-primary/5 hover:text-primary dark:border-[#FAF6EE]/16 dark:bg-[#050C38] dark:hover:border-[#F5A623]/60 dark:hover:text-[#F5A623]"
                        >
                          <Phone className="size-3.5 opacity-75" aria-hidden="true" />
                          {phone.display}
                        </a>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Portal Availability Row */}
                <div className="flex items-start gap-3.5">
                  <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                    <CalendarDays className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                      {lang === "en" ? "Student Portal" : "ශිෂ්‍ය පද්ධතිය"}
                    </p>
                    <p className="mt-0.5 text-sm leading-relaxed text-foreground/90">
                      {lang === "en"
                        ? "Open 24/7 for lessons, papers & batch notices"
                        : "පාඩම්, ප්‍රශ්න පත්‍ර සහ නිවේදන සඳහා පැය 24 පුරා විවෘතයි"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-2.5 border-t border-border/70 pt-5 sm:flex-row lg:flex-col xl:flex-row dark:border-[#FAF6EE]/10">
                <Link
                  to="/login"
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#010528] px-5 py-3 text-sm font-semibold text-[#FAF6EE] transition hover:bg-[#091147] dark:bg-[#F5A623] dark:text-[#010528] dark:hover:bg-[#fbbf54]"
                >
                  <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
                  {lang === "en" ? "Student portal login" : "ශිෂ්‍ය පද්ධතියට පිවිසෙන්න"}
                </Link>
                <a
                  href={CONTACT_MAP_DIRECTIONS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-border/90 bg-card px-4 py-3 text-sm font-semibold text-foreground transition hover:border-primary/60 hover:bg-primary/5 hover:text-primary dark:border-[#FAF6EE]/18 dark:bg-[#050C38] dark:hover:border-[#F5A623]/60 dark:hover:text-[#F5A623]"
                >
                  <Navigation className="size-4 shrink-0 text-[#D97706] dark:text-[#F5A623]" aria-hidden="true" />
                  {lang === "en" ? "Directions" : "දිශාව බලන්න"}
                  <ExternalLink className="size-3.5 opacity-70" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Right column: Spacious full-height interactive Google Map pinned to exact location */}
            <div className="relative min-h-[300px] border-t border-border/70 bg-secondary/35 lg:col-span-7 lg:min-h-[390px] lg:border-l lg:border-t-0 dark:border-[#FAF6EE]/12 dark:bg-[#04092E]">
              <iframe
                title={CONTACT_LOCATION_EN}
                src={CONTACT_MAP_EMBED_URL}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
                className="block size-full min-h-[300px] border-0 lg:min-h-[390px] dark:brightness-[0.9] dark:contrast-[1.05]"
              />
              <a
                href={CONTACT_MAP_DIRECTIONS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/95 px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-md backdrop-blur-md transition hover:border-primary/60 hover:text-primary dark:border-[#FAF6EE]/18 dark:bg-[#010528]/92 dark:text-[#FAF6EE] dark:hover:border-[#F5A623]/60 dark:hover:text-[#F5A623]"
              >
                <MapPin className="size-3.5 text-[#D97706] dark:text-[#F5A623]" aria-hidden="true" />
                <span>
                  {lang === "en"
                    ? "SUHASRA Institute · Vidyala Junction"
                    : "SUHASRA ආයතනය · විද්‍යාල හන්දිය"}
                </span>
                <ExternalLink className="size-3 opacity-70" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      </div>

      {/* FOOTER — Preserves "Learn Maths with Passion" tagline & square ∫A mark */}
      <footer className="border-t border-border py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-center text-sm text-muted-foreground sm:flex-row sm:px-6 sm:text-left">
          <div className="flex items-center gap-3">
            <span className="size-8 overflow-hidden rounded-lg bg-[#010528] ring-1 ring-border/70 dark:ring-[#FAF6EE]/15">
              <img src="/icons/logo-128.png" alt={displayName} className="size-full object-cover" />
            </span>
            <div>
              <p className="font-display text-base font-semibold text-foreground">{displayName}</p>
              <p className="text-xs italic text-[#9A4B06] dark:text-[#F5A623]">{displayMotto}</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            © 2026 {displayName} · {displayMotto}
          </p>
        </div>
      </footer>

      {/* FLOATING WHATSAPP BUSINESS BUTTON — Bottom-right throughout the front page (075 200 2072) */}
      <a
        href={`https://wa.me/${WHATSAPP_BUSINESS_NUMBER}?text=${encodeURIComponent(
          lang === "si"
            ? "ආයුබෝවන් Integral Academy, උසස් පෙළ සංයුක්ත ගණිත පන්ති පිළිබඳව විස්තර දැනගැනීමට අවශ්‍යයි."
            : "Hello Integral Academy, I would like to know more about A/L Combined Mathematics classes.",
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={
          lang === "si"
            ? "WhatsApp හරහා කතාබහ කරන්න (075 200 2072)"
            : "Chat on WhatsApp (075 200 2072)"
        }
        title={lang === "si" ? "WhatsApp · 075 200 2072" : "WhatsApp · 075 200 2072"}
        className="group fixed bottom-5 right-5 z-50 inline-flex items-center gap-2.5 rounded-full bg-[#25D366] p-3.5 text-white shadow-[0_10px_30px_rgba(37,211,102,0.42)] ring-2 ring-white/80 transition duration-300 hover:-translate-y-0.5 hover:bg-[#1ebe5d] hover:shadow-[0_14px_36px_rgba(37,211,102,0.55)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366] sm:bottom-6 sm:right-6 sm:px-4 sm:py-3 dark:ring-[#010528]/80"
      >
        <span
          aria-hidden="true"
          className="animate-wa-pulse pointer-events-none absolute inset-0 -z-10 rounded-full bg-[#25D366]"
        />
        <svg
          viewBox="0 0 32 32"
          className="size-6 shrink-0 fill-current"
          aria-hidden="true"
        >
          <path d="M16.01 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.1 28.8l6.58-1.72a12.75 12.75 0 0 0 6.33 1.67h.01c7.06 0 12.8-5.73 12.8-12.8 0-3.42-1.33-6.64-3.75-9.06A12.72 12.72 0 0 0 16.01 3.2Zm0 23.38h-.01a10.6 10.6 0 0 1-5.41-1.48l-.39-.23-3.9 1.02 1.04-3.8-.25-.39a10.58 10.58 0 0 1-1.63-5.67c0-5.86 4.77-10.63 10.64-10.63 2.84 0 5.51 1.11 7.51 3.12a10.55 10.55 0 0 1 3.11 7.52c0 5.86-4.77 10.63-10.71 10.54Zm5.83-7.95c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.5-.16-.72.16-.21.32-.82 1.04-1.01 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.9-1.78-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.98-2.37-.26-.62-.52-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66 0 1.57 1.14 3.09 1.3 3.3.16.21 2.25 3.43 5.45 4.81.76.33 1.36.53 1.82.68.76.24 1.46.21 2.01.13.61-.09 1.89-.77 2.16-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.61-.37Z" />
        </svg>
        <span className="hidden text-sm font-bold tracking-wide sm:inline">
          {lang === "si" ? "WhatsApp" : "WhatsApp"}
        </span>
      </a>
    </div>
  );
}
