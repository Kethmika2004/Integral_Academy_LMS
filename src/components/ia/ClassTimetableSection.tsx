import { useRef } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Clock } from "lucide-react";
import { SectionTitle } from "@/components/ia/bits";
import { useRevealOnce } from "@/components/ia/HomepageMathAtmosphere";
import { usePrefs } from "@/lib/prefs";
import {
  TIMETABLE_GROUPS,
  formatSlotTimeRange,
  formatWeekday,
} from "@/lib/timetable";

const CARD_STAGGER_DELAYS = ["delay-0", "delay-75", "delay-150", "delay-[225ms]"] as const;

export function ClassTimetableSection() {
  const { lang } = usePrefs();
  const sectionRef = useRef<HTMLElement | null>(null);
  const { armed, visible } = useRevealOnce(sectionRef);

  return (
    <section
      id="timetable"
      ref={sectionRef}
      className="relative mx-auto max-w-7xl scroll-mt-24 px-4 py-16 sm:px-6 lg:py-20"
    >
      <div
        className={`transition-[opacity,transform] duration-500 ease-out ${
          armed && !visible ? "translate-y-4 opacity-0" : "translate-y-0 opacity-100"
        }`}
      >
        <SectionTitle
          eyebrow={
            lang === "en"
              ? "Sri Lanka Time (IST · Asia/Colombo)"
              : "ශ්‍රී ලංකා වේලාව (Asia/Colombo)"
          }
          title={lang === "en" ? "Class Timetable" : "පන්ති කාලසටහන"}
          className="mb-3"
        />
        <p
          className={
            lang === "en"
              ? "mb-9 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base"
              : "mb-9 max-w-2xl text-sm leading-[1.85] text-muted-foreground sm:text-base"
          }
        >
          {lang === "en"
            ? "Weekly A/L Combined Mathematics theory and paper-writing sessions."
            : "උසස් පෙළ සංයුක්ත ගණිතය සතිපතා සිද්ධාන්ත සහ ප්‍රශ්න පත්‍ර ලිවීමේ කාලසටහන."}
        </p>
      </div>

      {/* Balanced 2x2 grid on desktop, 1 card per row on phones */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {TIMETABLE_GROUPS.map((group, idx) => {
          const groupTitle = lang === "si" ? group.nameSi : group.nameEn;
          const badgeLabel = lang === "si" ? group.badgeSi : group.badgeEn;
          const imageAlt = lang === "si" ? group.imageAltSi : group.imageAltEn;
          const isMultiSlot = group.slots.length > 1;
          const delayCls = CARD_STAGGER_DELAYS[idx] ?? "delay-0";

          return (
            <article
              key={group.id}
              className={`group relative isolate flex min-h-[256px] flex-col justify-between overflow-hidden rounded-3xl border border-[#010528]/15 bg-[#010528] p-6 text-[#FAF6EE] shadow-lg transition-[opacity,transform,box-shadow] duration-500 ease-out hover:shadow-xl sm:p-7 dark:border-[#FAF6EE]/14 ${delayCls} ${
                armed && !visible ? "translate-y-4 opacity-0" : "translate-y-0 opacity-100"
              }`}
            >
              {/* Photorealistic classroom background image */}
              <img
                src={group.imageSrc}
                alt={imageAlt}
                loading="lazy"
                className="pointer-events-none absolute inset-0 -z-20 size-full select-none object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />

              {/* Theme-consistent deep navy scrim keeping every schedule label sharply readable while revealing imagery on the right */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-[#010528]/95 via-[#010528]/82 to-[#010528]/48"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-[#010528]/88 via-transparent to-[#010528]/35"
              />

              {/* Top: Category badge + selectable HTML group name */}
              <div className="relative z-10">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5A623]/35 bg-[#010528]/65 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F5A623] backdrop-blur-sm">
                  <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{badgeLabel}</span>
                </span>

                <h3
                  className={
                    lang === "en"
                      ? "mt-3.5 font-[family-name:var(--font-nav)] text-[28px] font-bold uppercase leading-[1.06] tracking-[0.03em] text-[#FAF6EE] sm:text-[32px]"
                      : "mt-3.5 font-sans text-[22px] font-bold leading-[1.4] tracking-normal text-[#FAF6EE] sm:text-[25px]"
                  }
                >
                  {groupTitle}
                </h3>
              </div>

              {/* Bottom: Structured aligned schedule slots (1 slot for theory, 3 slots on same card for paper writing) */}
              <ul
                className={`relative z-10 mt-6 ${
                  isMultiSlot ? "space-y-2.5" : "space-y-2"
                }`}
              >
                {group.slots.map((slot) => (
                  <li
                    key={slot.id}
                    className="grid grid-cols-[minmax(4.35rem,auto)_1fr] items-center gap-2.5 rounded-2xl border border-[#FAF6EE]/14 bg-[#010528]/72 px-3.5 py-2.5 backdrop-blur-md sm:grid-cols-[minmax(6.5rem,auto)_1fr] sm:gap-3 sm:px-4"
                  >
                    <span
                      className={
                        lang === "en"
                          ? "whitespace-nowrap text-sm font-semibold tracking-wide text-[#F5A623] sm:text-[15px]"
                          : "whitespace-nowrap text-[13.5px] font-semibold leading-[1.5] text-[#F5A623] sm:text-[15px]"
                      }
                    >
                      {formatWeekday(slot.day, lang)}
                    </span>
                    <span
                      className={
                        lang === "en"
                          ? "flex items-center justify-end gap-2 whitespace-nowrap border-l border-[#FAF6EE]/18 pl-2.5 text-right font-mono text-[12.5px] font-medium tabular-nums text-[#FAF6EE] sm:pl-3 sm:text-sm"
                          : "flex items-center justify-end gap-2 whitespace-nowrap border-l border-[#FAF6EE]/18 pl-2.5 text-right font-sans text-[12.5px] font-medium tabular-nums tracking-tight text-[#FAF6EE] sm:pl-3 sm:text-sm"
                      }
                    >
                      <Clock
                        className="hidden size-3.5 shrink-0 text-[#FAF6EE]/65 sm:inline-block"
                        aria-hidden="true"
                      />
                      <span>{formatSlotTimeRange(slot, lang)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      {/* Subtle enrollment / portal navigation bar beneath the timetable */}
      <div className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card/85 px-5 py-4 backdrop-blur-sm">
        <p className="text-sm text-muted-foreground">
          {lang === "en"
            ? "Already enrolled? Access your lessons, recordings, and papers in the student portal."
            : "දැනටමත් ලියාපදිංචි සිසුවෙක්ද? පාඩම්, පටිගත කිරීම් සහ ප්‍රශ්න පත්‍ර සඳහා ශිෂ්‍ය පද්ධතියට පිවිසෙන්න."}
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/signup"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A623] px-4 py-2 text-xs font-bold text-[#010528] transition hover:bg-[#fbbf24] sm:text-sm"
          >
            {lang === "en" ? "Create account" : "ගිණුමක් සාදන්න"}
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
          <Link
            to="/classes"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/80 px-4 py-2 text-xs font-semibold text-foreground transition hover:border-primary sm:text-sm"
          >
            {lang === "en" ? "My Classes" : "මගේ පන්ති"}
          </Link>
        </div>
      </div>
    </section>
  );
}
