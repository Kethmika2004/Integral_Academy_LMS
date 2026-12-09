import { MathBackdrop } from "@/components/ia/MathBackdrop";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarDays, Clock, Lightbulb, Mail, MapPin, MessageCircle, Megaphone, Phone, Quote, Trophy } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Avatar, LangSwitch, Logo, SectionTitle, ThemeToggle } from "@/components/ia/bits";
import { RichTex, Tex } from "@/components/ia/Tex";
import { useAcademy } from "@/lib/demo";
import { usePrefs } from "@/lib/prefs";
import { faqs, potd, results, stats, testimonials, tutor, upcoming } from "@/lib/mock";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Integral Academy · A/L Combined Maths in Sri Lanka" },
      { name: "description", content: "Learn A/L Combined Mathematics with passion. Results, upcoming classes, Problem of the Day and WhatsApp groups." },
      { property: "og:title", content: "Integral Academy · Learn Maths with Passion" },
      { property: "og:description", content: "A/L Combined Mathematics classes in Sri Lanka, run by one passionate tutor." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

// Real WhatsApp group/channel invite links are configured by the academy owner before public launch.
const WA_CONFIGURED = false;

function Counter({ to, suffix }: { to: number; suffix: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - start) / 1600);
        setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to]);
  return <span ref={ref}>{n.toLocaleString()}{suffix}</span>;
}

function Landing() {
  const { t, lang } = usePrefs();
  const {brand,motto}=useAcademy();
  const [showHint, setShowHint] = useState(false);
  const [showAns, setShowAns] = useState(false);

  return (
    <div className="relative overflow-x-clip">
      <header className="glass sticky top-0 z-40 border-x-0 border-t-0">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground lg:flex">
            <a href="#results" className="hover:text-foreground">{t("results").split(" ")[0]}</a>
            <a href="#classes" className="hover:text-foreground">{t("upcoming")}</a>
            <a href="#potd" className="hover:text-foreground">{t("potd")}</a>
            <a href="#faq" className="hover:text-foreground">FAQ</a>
            <a href="#contact" className="hover:text-foreground">{t("contact")}</a>
          </nav>
          <div className="flex items-center gap-2">
            <LangSwitch />
            <ThemeToggle />
            <Link to="/login" className="hidden rounded-full bg-brand px-4 py-2 text-sm font-semibold text-primary-foreground shadow-glow transition hover:scale-[1.03] sm:inline-flex">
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
              <span className="size-2 animate-pulse rounded-full bg-success" /> {lang === "en" ? "Local demo · Sample academy details" : "දේශීය ආදර්ශය · ආදර්ශ ඇකඩමි විස්තර"}
            </span>
            <h1 className="mt-6 font-display text-5xl font-semibold leading-[1.02] tracking-tight md:text-7xl">
              <span className="text-brand italic">{motto}</span>
            </h1>
            <p className="mt-5 max-w-xl text-xl font-medium md:text-2xl">{t("heroTitle")}</p>
            <p className="mt-3 max-w-xl text-muted-foreground">{t("heroSub")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/signup" className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-3 font-semibold text-primary-foreground shadow-glow transition hover:scale-[1.03]">
                {lang === "en" ? "Create student account" : "ශිෂ්‍ය ගිණුමක් සාදන්න"} <ArrowRight className="size-4" />
              </Link>
              <Link to="/login" className="glass inline-flex items-center gap-2 rounded-full px-5 py-3 font-semibold transition hover:scale-[1.03]">
                {t("login")} <ArrowRight className="size-4" />
              </Link>
              {!WA_CONFIGURED && (
                <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-4 py-3 text-xs font-medium text-muted-foreground">
                  <MessageCircle className="size-4 text-success" />
                  {lang === "en"
                    ? "Official WhatsApp links added at batch launch"
                    : "නිල WhatsApp සබැඳි කණ්ඩායම ඇරඹෙන විට එක් කෙරේ"}
                </span>
              )}
            </div>
          </div>

          {/* tutor card */}
          <div className="relative mx-auto w-full max-w-md animate-rise [animation-delay:150ms]">
            <div className="absolute -inset-6 rounded-[2.5rem] bg-brand opacity-30 blur-2xl" />
            <div className="glass relative overflow-hidden rounded-[2rem] p-6">
              <div className="relative grid aspect-[4/4.2] place-items-center overflow-hidden rounded-3xl bg-secondary">
                <div className="bg-grid absolute inset-0 opacity-60" />
                <svg viewBox="0 0 300 300" className="absolute inset-0 size-full">
                  <path d="M0 220 C 60 220, 80 60, 150 120 S 240 40, 300 60" fill="none" stroke="var(--warm)" strokeWidth="3" strokeDasharray="1200" className="animate-draw" />
                  <path d="M0 260 Q 150 -20 300 260" fill="none" stroke="var(--primary)" strokeWidth="2" strokeDasharray="1200" className="animate-draw [animation-delay:0.6s]" />
                </svg>
                <div className="relative text-center">
                  <div className="mx-auto grid size-36 place-items-center rounded-full border-4 border-background bg-brand font-display text-5xl italic text-primary-foreground shadow-glow">KW</div>
                  <p className="mt-3 text-xs uppercase tracking-widest text-muted-foreground">
                    {lang === "en" ? "Sample tutor photo placeholder" : "ආදර්ශ ගුරු ඡායාරූපය"}
                  </p>
                </div>
              </div>
              <div className="mt-5">
                <p className="font-display text-2xl font-semibold">{tutor.name}</p>
                <p className="text-sm text-muted-foreground">{tutor.title}</p>
                <p className="mt-3 border-l-2 border-warm pl-3 font-display italic">“{tutor.motto}”</p>
              </div>
              <div className="glass absolute right-4 top-4 rounded-2xl px-3 py-2 text-sm">
                <Tex>{"\\int_a^b f(x)\\,dx"}</Tex>
              </div>
            </div>
          </div>
        </div>

        {/* counters */}
        <div className="relative mx-auto max-w-7xl px-4 pb-16">
          <p className="mb-2 text-center text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {lang === "en"
              ? "Illustrative sample figures · Replace with verified academy results before public launch"
              : "ආදර්ශ සංඛ්‍යාලේඛන · ප්‍රසිද්ධ කිරීමට පෙර සත්‍ය ඇකඩමි ප්‍රතිඵල යොදන්න"}
          </p>
          <div className="glass grid grid-cols-2 gap-px overflow-hidden rounded-3xl md:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="p-6 text-center">
                <p className="font-display text-4xl font-semibold text-brand md:text-5xl"><Counter to={s.value} suffix={s.suffix} /></p>
                <p className="mt-1 text-sm text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* RESULTS */}
      <section id="results" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16">
        <SectionTitle
          eyebrow={lang === "en" ? "Sample preview · Replace before launch" : "ආදර්ශ පෙරදසුන"}
          title={t("results")}
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((r, i) => (
            <div key={r.name} className="group relative overflow-hidden rounded-3xl border border-border bg-card p-6 transition hover:-translate-y-1 hover:shadow-glow">
              <span className="absolute -right-4 -top-8 font-display text-[9rem] italic leading-none text-primary/10 transition group-hover:text-warm/20">{r.result}</span>
              <div className="flex items-center gap-3">
                <Avatar name={r.name} hue={r.hue} size="lg" />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{r.name}</p>
                  <p className="truncate text-sm text-muted-foreground">{r.school}</p>
                </div>
              </div>
              <div className="mt-6 flex items-end justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-warm/15 px-3 py-1 text-sm font-semibold text-warm">
                  <Trophy className="size-3.5" /> {r.rank}
                </span>
                <span className="font-mono text-xs text-muted-foreground">A/L {r.year} · #{i + 1}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CLASSES + POTD */}
      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-16 lg:grid-cols-[1.2fr_1fr]">
        <div id="classes" className="scroll-mt-20">
          <SectionTitle
            eyebrow={lang === "en" ? "Sample timetable · Enroll inside student portal" : "ආදර්ශ කාලසටහන"}
            title={t("upcoming")}
          />
          <div className="space-y-3">
            {upcoming.map((c) => (
              <div key={c.title} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-2xl border border-border bg-card p-4 transition hover:border-primary sm:grid-cols-[auto_minmax(0,1fr)_auto]">
                <div className="grid size-16 place-items-center rounded-2xl bg-brand text-center text-primary-foreground">
                  <div><p className="text-[10px] uppercase">{c.day}</p><p className="font-display text-lg font-semibold leading-none">{c.date.split(" ")[1]}</p></div>
                </div>
                <div className="min-w-0">
                  <p className="font-semibold">{c.title}</p>
                  <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{c.time}</span>
                    <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{c.place}</span>
                  </p>
                </div>
                <span className="col-span-2 justify-self-start rounded-full bg-warm/15 px-3 py-1 text-xs font-semibold text-warm sm:col-span-1">{c.seats} seats left</span>
              </div>
            ))}
          </div>
        </div>
        <div id="potd" className="scroll-mt-20">
          <SectionTitle eyebrow={new Date(2026, 11, 7).toDateString()} title={t("potd")} />
          <div className="glass relative overflow-hidden rounded-3xl p-6">
            <div className="absolute -right-10 -top-10 size-40 rounded-full bg-warm/30 blur-2xl" />
            <p className="text-xs font-semibold uppercase tracking-widest text-electric">Definite integrals · ★★★</p>
            <div className="mt-4 text-lg"><RichTex text={potd.q} /></div>
            {showHint && <div className="mt-4 rounded-xl bg-secondary p-3 text-sm"><Lightbulb className="mr-1 inline size-4 text-warm" /><RichTex text={potd.hint} /></div>}
            {showAns && <div className="mt-3 rounded-xl border border-success/40 bg-success/10 p-3 text-center text-lg"><Tex>{`I = ${potd.answer}`}</Tex></div>}
            <div className="mt-5 flex flex-wrap gap-2">
              <button onClick={() => setShowHint(true)} className="rounded-full border border-border px-4 py-2 text-sm font-medium hover:border-warm">Show hint</button>
              <button onClick={() => setShowAns(true)} className="rounded-full bg-warm-gradient px-4 py-2 text-sm font-semibold text-warm-foreground">Reveal answer</button>
            </div>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <SectionTitle
          eyebrow={lang === "en" ? "Sample voices · Prototype examples" : "ආදර්ශ අදහස්"}
          title={t("testimonials")}
        />
        <div className="grid gap-4 md:grid-cols-3">
          {testimonials.map((x, i) => (
            <figure key={x.name} className={`rounded-3xl border border-border bg-card p-6 ${i === 1 ? "md:-translate-y-4" : ""}`}>
              <Quote className="size-7 text-warm" />
              <blockquote className="mt-3 font-display text-lg leading-relaxed">{x.text}</blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                <Avatar name={x.name} hue={200 + i * 60} size="sm" />
                <div><p className="text-sm font-semibold">{x.name}</p><p className="text-xs text-muted-foreground">{x.meta}</p></div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* WHATSAPP / BATCH UPDATES band */}
      <section className="mx-auto max-w-7xl px-4 py-10">
        <div className="relative overflow-hidden rounded-[2rem] bg-brand p-8 text-primary-foreground md:p-12">
          <span aria-hidden className="absolute -right-6 -top-16 font-display text-[16rem] italic leading-none opacity-15">∫</span>
          <h3 className="max-w-xl font-display text-3xl font-semibold md:text-4xl">
            {lang === "en"
              ? "Get daily problems, batch notices and revision lessons inside Integral Academy."
              : "දිනපතා ගැටලු, කණ්ඩායම් නිවේදන සහ පාඩම් Integral Academy තුළින් ලබාගන්න."}
          </h3>
          <p className="mt-2 max-w-xl text-sm opacity-90">
            {lang === "en"
              ? "Batch announcement groups are built into the portal. Official WhatsApp invite links will be added by your teacher before public launch."
              : "කණ්ඩායම් නිවේදන පද්ධතිය තුළම ඇත. නිල WhatsApp සබැඳි ගුරුවරයා විසින් එක් කෙරේ."}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/signup" className="inline-flex items-center gap-2 rounded-full bg-background px-5 py-3 font-semibold text-foreground">
              <MessageCircle className="size-4 text-success" />
              {lang === "en" ? "Create student account" : "ශිෂ්‍ය ගිණුමක් සාදන්න"}
            </Link>
            <Link to="/login" className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/40 px-5 py-3 font-semibold">
              <Megaphone className="size-4" />
              {t("login")}
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ + CONTACT */}
      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-16 lg:grid-cols-2">
        <div id="faq" className="scroll-mt-20">
          <SectionTitle eyebrow="FAQ" title={t("faq")} />
          <Accordion type="single" collapsible className="space-y-2">
            {faqs.map((f, i) => (
              <AccordionItem key={f.q} value={`f${i}`} className="rounded-2xl border border-border bg-card px-4">
                <AccordionTrigger className="text-left font-semibold">{f.q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
        <div id="contact" className="scroll-mt-20">
          <SectionTitle
            eyebrow={lang === "en" ? "Sample contact · Configure before launch" : "ආදර්ශ සම්බන්ධතා විස්තර"}
            title={t("contact")}
          />
          <div className="glass space-y-4 rounded-3xl p-6">
            {[
              { i: Phone, l: lang === "en" ? "Phone: Configured by academy owner before pilot launch" : "දුරකථනය: කණ්ඩායම ඇරඹීමට පෙර එක් කෙරේ" },
              { i: Mail, l: lang === "en" ? "Email: Configured by academy owner before pilot launch" : "ඊමේල්: කණ්ඩායම ඇරඹීමට පෙර එක් කෙරේ" },
              { i: MapPin, l: lang === "en" ? "Location: Colombo / Online A/L Combined Maths" : "ස්ථානය: කොළඹ / මාර්ගගත සංයුක්ත ගණිතය" },
              { i: CalendarDays, l: lang === "en" ? "Office hours: Mon to Sat, 9 AM to 6 PM (Asia/Colombo)" : "කාර්යාල වේලාවන්: සඳුදා–සෙනසුරාදා 9–6" },
            ].map(({ i: I, l }) => (
              <p key={l} className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-secondary"><I className="size-4 text-primary" /></span>{l}</p>
            ))}
            <Link to="/login" className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand py-3 font-semibold text-primary-foreground">
              <MessageCircle className="size-4" /> {lang === "en" ? "Sign in for batch notices & support" : "නිවේදන සහ සහාය සඳහා පිවිසෙන්න"}
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        © 2026 {brand.name} · {motto}
      </footer>
    </div>
  );
}
