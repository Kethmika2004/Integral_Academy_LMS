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
          const isPaper = group.category === "paper";
          const isMultiSlot = group.slots.length > 1;
          const delayCls = CARD_STAGGER_DELAYS[idx] ?? "delay-0";

          return (
            <article
              key={group.id}
              className={`group relative isolate flex min-h-[268px] flex-col justify-between overflow-hidden rounded-3xl border border-[#010528]/18 bg-[#010528] p-6 text-[#FAF6EE] shadow-lg transition-[opacity,transform,box-shadow,border-color] duration-500 ease-out hover:-translate-y-1.5 hover:border-[#F5A623]/60 hover:shadow-[0_24px_54px_-18px_rgba(1,5,40,0.72)] sm:p-7 dark:border-[#FAF6EE]/16 ${delayCls} ${
                armed && !visible ? "translate-y-4 opacity-0" : "translate-y-0 opacity-100"
              }`}
            >
              {/* Photorealistic classroom background image with gentle interactive zoom */}
              <img
                src={group.imageSrc}
                alt={imageAlt}
                loading="lazy"
                className="pointer-events-none absolute inset-0 -z-20 size-full select-none object-cover object-center contrast-[1.04] saturate-[1.06] transition-transform duration-700 ease-out group-hover:scale-[1.05]"
              />

              {/* Balanced navy scrim keeping group title crisp while letting imagery shine on right */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-[#010528]/92 via-[#010528]/74 to-[#010528]/35"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-[#010528]/82 via-transparent to-[#010528]/25"
              />

              {/* Top: Category pill + selectable HTML group name */}
              <div className="relative z-10">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] backdrop-blur-sm ${
                    isPaper
                      ? "border-[#60A5FA]/45 bg-[#1D4ED8]/35 text-[#BFDBFE]"
                      : "border-[#F5A623]/45 bg-[#010528]/65 text-[#F5A623]"
                  }`}
                >
                  <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{badgeLabel}</span>
                </span>

                <h3
                  className={
                    lang === "en"
                      ? "mt-3.5 font-[family-name:var(--font-nav)] text-[29px] font-bold uppercase leading-[1.05] tracking-[0.03em] text-[#FAF6EE] drop-shadow-[0_2px_10px_rgba(1,5,40,0.45)] sm:text-[33px]"
                      : "mt-3.5 font-sans text-[22px] font-bold leading-[1.4] tracking-normal text-[#FAF6EE] drop-shadow-[0_2px_10px_rgba(1,5,40,0.45)] sm:text-[25px]"
                  }
                >
                  {groupTitle}
                </h3>
              </div>

              {/* Bottom: High-contrast highlighted Date & Time boxes so students spot schedule instantly */}
              <ul
                className={`relative z-10 mt-6 ${
                  isMultiSlot ? "space-y-2.5" : "space-y-2"
                }`}
              >
                {group.slots.map((slot) => (
                  <li
                    key={slot.id}
                    className={`flex items-center justify-between gap-2.5 rounded-2xl border p-1.5 pr-3.5 shadow-[0_8px_22px_rgba(1,5,40,0.36)] transition-[transform,box-shadow,border-color] duration-300 group-hover:shadow-[0_10px_26px_rgba(1,5,40,0.48)] sm:gap-3 sm:pr-4 ${
                      isPaper
                        ? "border-[#60A5FA]/65 bg-[#FAF6EE]/[0.96] text-[#010528] group-hover:border-[#93C5FD]"
                        : "border-[#F5A623]/70 bg-[#FAF6EE]/[0.96] text-[#010528] group-hover:border-[#F5A623]"
                    }`}
                  >
                    {/* Distinct colored Day highlight badge */}
                    <span
                      className={`inline-flex min-w-[5.25rem] shrink-0 items-center justify-center whitespace-nowrap rounded-xl px-3 py-1.5 text-center shadow-xs sm:min-w-[6.25rem] sm:px-3.5 ${
                        isPaper
                          ? "bg-[#1D4ED8] text-[#FAF6EE]"
                          : "bg-[#F5A623] text-[#010528]"
                      } ${
                        lang === "en"
                          ? "text-[13px] font-extrabold tracking-wide sm:text-sm"
                          : "text-[13px] font-extrabold leading-[1.45] sm:text-sm"
                      }`}
                    >
                      {formatWeekday(slot.day, lang)}
                    </span>

                    {/* Crisp dark-navy bold time range on luminous warm-ivory surface */}
                    <span
                      className={`flex min-w-0 flex-1 items-center justify-end gap-1.5 whitespace-nowrap text-right font-bold tabular-nums text-[#010528] ${
                        lang === "en"
                          ? "font-mono text-[12.5px] sm:text-[14px]"
                          : "font-sans text-[12.5px] tracking-tight sm:text-[14px]"
                      }`}
                    >
                      <Clock
                        className={`hidden size-3.5 shrink-0 sm:inline-block ${
                          isPaper ? "text-[#1D4ED8]" : "text-[#B45309]"
                        }`}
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
