import { Problem, requireValue, text } from "./accounts.mjs";
import { resolveActiveProvider } from "./ai-provider.mjs";
import { indexTutorSourceChunks } from "./ai-rag.mjs";
import { canViewPost } from "./community.mjs";
import {
  buildMechanicsDiagram,
  buildVelocityDiagram,
  checkStudentWorking,
  detectMissingInfo,
  verifyQuadratic,
  verifyRadicalEquation,
  verifySymmetryIntegral,
  verifyVelocityChallenge,
} from "./math-verifier.mjs";
import { colomboTimestamp, hasPaperBatchAccess } from "./papers.mjs";
import {
  checkAcademicIntegrityGuard,
  createTutorStreamResponse,
  executeIntegralAiTurn,
  integralAiAction,
  redactIfLeaksAnswer,
  serveTutorAttachment,
} from "./tutor-ai.mjs";

export { createTutorStreamResponse, serveTutorAttachment };

const posId = (v) => {
  const n = Number(v);
  requireValue(Number.isSafeInteger(n) && n > 0);
  return n;
};

const VALID_ACTIONS = [
  "ask",
  "hint",
  "step_by_step",
  "shortest_method",
  "draw_graph",
  "short_note",
  "practice",
  "check_working",
];

function detectLanguage(prompt, preferred) {
  if (preferred === "si") return "si";
  if (preferred === "both") return "both";
  if (/[\u0D80-\u0DFF]/.test(prompt)) {
    return /[a-zA-Z]{3,}/.test(prompt) ? "both" : "si";
  }
  return "en";
}

function requestsFullAnswer(action, prompt) {
  if (action === "step_by_step" || action === "shortest_method") return true;
  const p = prompt.toLowerCase();
  return /full solution|final answer|give me the answer|just tell me|what is the answer|solve completely|how many seconds|exact number|අවසාන පිළිතුර|සම්පූර්ණ විසඳුම|පිළිතුර කියන්න|උත්තරය කියන්න|කීයද|ans\b/.test(
    p,
  );
}

export async function isSourceAllowedForStudent(sql, source, user) {
  if (["owner", "admin"].includes(user.role)) return true;
  if (source.status !== "published") return false;
  if (source.ocr_uncertain) return false;
  if (new Date(source.release_at).getTime() > Date.now()) return false;

  // NEVER expose embargoed marking schemes to students!
  if (source.is_marking_scheme) {
    if (!source.paper_id) return false;
    const [p] = await sql`
      select paper_batch, (scheme_pdf is not null and scheme_release_at is not null and scheme_release_at <= now()) as released
      from paper where id = ${source.paper_id}
    `;
    if (!p || !p.released) return false;
    if (!(await hasPaperBatchAccess(sql, user.id, p.paper_batch))) return false;
  } else if (source.paper_id) {
    const [p] = await sql`
      select paper_batch, (paper_release_at <= now()) as released
      from paper where id = ${source.paper_id}
    `;
    if (!p || !p.released) return false;
    if (!(await hasPaperBatchAccess(sql, user.id, p.paper_batch))) return false;
  }

  if (source.access_scope === "public" || source.access_scope === "academy") return true;
  if (source.access_scope === "course_month") {
    if (!source.course_month) return false;
    const [grant] = await sql`
      select 1 from access_grant g
      join month m on m.id = g.month
      where g.student = ${user.id}
        and g.month = ${source.course_month}
        and not g.revoked
        and (now() at time zone 'Asia/Colombo')::date between m.starts and m.ends
    `;
    return Boolean(grant);
  }
  if (source.access_scope === "paper_batch") {
    if (!source.paper_batch) return false;
    return await hasPaperBatchAccess(sql, user.id, source.paper_batch);
  }
  return false;
}

const RETRIEVAL_STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "this",
  "that",
  "into",
  "find",
  "show",
  "give",
  "step",
  "steps",
  "full",
  "solution",
  "check",
  "prove",
  "explain",
  "note",
  "make",
  "short",
  "hint",
  "what",
  "when",
  "why",
  "how",
  "are",
  "was",
  "not",
  "can",
  "you",
  "your",
  "about",
  "int",
  "sin",
  "cos",
  "tan",
  "sqrt",
]);

function extractWords(str) {
  return new Set(
    String(str || "")
      .toLowerCase()
      .split(/[^a-z0-9\u0D80-\u0DFF]+/)
      .filter((w) => {
        if (!w) return false;
        if (/[\u0D80-\u0DFF]/.test(w)) return w.length >= 2;
        return w.length >= 3 && !RETRIEVAL_STOP_WORDS.has(w);
      }),
  );
}

function inferQueryDomain(q) {
  const lower = String(q || "").toLowerCase();
  if (/sin\s*x.*cos\s*x|king'?s property|සමමිතිය.*අනුකලන|definite integral|අනුකලනය සාධනය/.test(lower)) {
    return "integration_proof";
  }
  if (/sqrt\s*\(|extraneous|radical|බාහිර මූල/.test(lower)) {
    return "radical_algebra";
  }
  if (/inclined|friction|free.?body|ආනත තලය|ඝර්ෂණ|බල රූප/.test(lower)) {
    return "inclined_plane";
  }
  if (/projectile|maximum height|range/.test(lower)) {
    return "projectile";
  }
  if (/v\s*\(\s*t\s*\)|2\s*[-−]\s*t|velocity|displacement|signed area|total distance|kinematics|ප්‍රවේග|විස්ථාපන|වර්ගඵල/.test(lower)) {
    return "velocity_kinematics";
  }
  return "general";
}

async function retrieveEntitledSources(sql, user, queryText) {
  const candidates = await sql`
    select * from tutor_source
    where status = 'published' and not ocr_uncertain and release_at <= now()
    order by updated_at desc, id desc
    limit 60
  `;
  const entitled = [];
  for (const src of candidates) {
    if (await isSourceAllowedForStudent(sql, src, user)) {
      entitled.push(src);
    }
  }
  const qDomain = inferQueryDomain(queryText);
  const qWords = extractWords(queryText);

  const scored = entitled
    .map((src) => {
      const hay = `${src.title} ${src.topic} ${src.subject_area} ${src.content}`.toLowerCase();
      const sWords = extractWords(hay);
      const isKinematicsSource = /velocity|kinematics|displacement|signed area|ප්‍රවේග|විස්ථාපන/.test(
        `${src.title} ${src.topic}`.toLowerCase(),
      );
      const isIntegrationSource = /integral|integration|symmetry|king'?s property|trig|අනුකලන|සමමිති/.test(
        `${src.title} ${src.topic}`.toLowerCase(),
      );
      const isAlgebraSource = /radical|extraneous|domain|algebra|වසම|බාහිර මූල/.test(
        `${src.title} ${src.topic}`.toLowerCase(),
      );
      const isMechanicsPlaneSource = /inclined|friction|normal reaction|ආනත තල|ඝර්ෂණ/.test(
        `${src.title} ${src.topic}`.toLowerCase(),
      );

      // Strict topic relevance gate: never attach an unrelated applied kinematics note to a pure integration proof, radical algebra, projectile, or inclined-plane question!
      if (qDomain === "integration_proof" && !isIntegrationSource) return { src, score: 0 };
      if (qDomain === "radical_algebra" && !isAlgebraSource) return { src, score: 0 };
      if (qDomain === "inclined_plane" && !isMechanicsPlaneSource) return { src, score: 0 };
      if (qDomain === "projectile" && isKinematicsSource && !/projectile/.test(hay)) return { src, score: 0 };

      let score = 0;
      for (const tok of qWords) {
        if (sWords.has(tok)) score += 2;
      }
      if (qDomain === "velocity_kinematics" && isKinematicsSource) score += 6;
      if (qDomain === "integration_proof" && isIntegrationSource) score += 6;
      if (qDomain === "radical_algebra" && isAlgebraSource) score += 6;
      if (qDomain === "inclined_plane" && isMechanicsPlaneSource) score += 6;
      return { src, score };
    })
    .filter((x) => x.score >= 4)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return scored.map(({ src }) => ({
    source_id: src.id,
    title: src.title,
    topic: src.topic,
    subject_area: src.subject_area,
    syllabus_version: src.syllabus_version,
    page_or_section: src.page_or_section,
    synthetic_example: Boolean(src.synthetic_example),
    excerpt: src.content.slice(0, 220),
  }));
}

export async function isHintOnlyActive(sql, user, postId) {
  const [cfg] = await sql`select * from tutor_config where id = true`;
  if (cfg?.hint_only_global) return true;
  if (["owner", "admin"].includes(user.role)) return false;

  if (postId) {
    const [p] = await sql`
      select pb.tutor_hint_only
      from community_post cp
      join paper_batch pb on pb.id = cp.paper_batch
      where cp.id = ${postId}
    `;
    if (p?.tutor_hint_only) return true;
  }

  // Also enforce if ANY active approved paper batch of this student has tutor_hint_only = true!
  const [batchHint] = await sql`
    select 1 from paper_batch pb
    where pb.tutor_hint_only = true
      and (
        exists(
          select 1 from paper_batch_access pba
          where pba.student = ${user.id} and pba.paper_batch = pb.id and pba.status = 'approved'
        )
        or exists(
          select 1 from access_grant g
          join month m on m.id = g.month
          where pb.bundled_month is not null
            and g.month = pb.bundled_month
            and g.student = ${user.id}
            and not g.revoked
            and (now() at time zone 'Asia/Colombo')::date between m.starts and m.ends
        )
      )
    limit 1
  `;
  return Boolean(batchHint);
}

// Server-side provider adapter (strictly local deterministic demo unless owner configures credentials + cap > 0)
async function callModelProvider(config, payload) {
  const provider = config?.provider || "local-demo";
  const hasKey =
    (provider === "anthropic" && Boolean(process.env["ANTHROPIC_API_KEY"])) ||
    (provider === "openai" && Boolean(process.env["OPENAI_API_KEY"]));

  if (provider === "local-demo" || !hasKey || Number(config?.monthly_cap_usd || 0) <= 0) {
    return { mode: "local-demo", text: null, inputTokens: 0, outputTokens: 0, costUsd: 0 };
  }

  // Live provider path (never called during local dev without explicit owner approval & server-side key)
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Number(config.timeout_ms || 15000));
  try {
    if (provider === "anthropic") {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          "x-api-key": process.env["ANTHROPIC_API_KEY"] || "",
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: process.env["ANTHROPIC_MODEL"] || "claude-3-5-haiku-latest",
          max_tokens: 700,
          system: payload.system,
          messages: [{ role: "user", content: payload.prompt }],
        }),
      });
      if (!res.ok) throw Error("provider_http");
      const json = await res.json();
      const inputTokens = Number(json.usage?.input_tokens || 0);
      const outputTokens = Number(json.usage?.output_tokens || 0);
      const costUsd = (inputTokens * 0.8 + outputTokens * 4.0) / 1_000_000;
      return {
        mode: "anthropic-live",
        text: json.content?.[0]?.text || null,
        inputTokens,
        outputTokens,
        costUsd,
      };
    }
    return { mode: "local-demo", text: null, inputTokens: 0, outputTokens: 0, costUsd: 0 };
  } catch {
    return { mode: "local-demo-fallback", text: null, inputTokens: 0, outputTokens: 0, costUsd: 0 };
  } finally {
    clearTimeout(timer);
  }
}

export function buildDeterministicTutorReply({
  action,
  prompt,
  language,
  contextKey,
  postContext,
  hintOnly,
  citations,
}) {
  const lang = detectLanguage(prompt, language);
  const si = lang === "si";
  const both = lang === "both";
  const lower = prompt.toLowerCase();

  // 1. Check for missing information / ambiguity first (except check_working)
  if (action !== "check_working") {
    const missing = detectMissingInfo(prompt);
    if (missing.missing) {
      return {
        content: si ? missing.si : both ? `${missing.si}\n\n${missing.en}` : missing.en,
        diagram: null,
        verification: {
          auto_verified: true,
          clarification_required: true,
          missing_fields: missing.fields,
        },
        hint_only_applied: hintOnly,
      };
    }
  }

  // 2. Check my working action
  if (action === "check_working" || /check my working|මගේ විසඳුම පරීක්ෂා/.test(lower)) {
    const checked = checkStudentWorking(prompt, si ? "si" : "en");
    return {
      content: checked.summary,
      diagram: /v\s*\(\s*[t2]\s*\)|2\s*[-−]\s*t|displacement|විස්ථාපන/.test(lower)
        ? buildVelocityDiagram("both", si ? "si" : "en")
        : null,
      verification: checked.verification,
      hint_only_applied: hintOnly,
    };
  }

  // 3. Domain-sensitive radical equation: sqrt(x + 3) = x - 3
  if (/sqrt\s*\(|extraneous|බාහිර මූල/.test(lower)) {
    const v = verifyRadicalEquation(prompt);
    const radDom = v.radical_domain || "x >= -3";
    const rhsCond = v.rhs_condition || "x >= 3";
    if (hintOnly && requestsFullAnswer(action, prompt)) {
      return {
        content: si
          ? `**ඉඟිය පමණි (ඇගයීම් මාදිලිය):** දෙපස වර්ග කිරීමට පෙර කොන්දේසි දෙකම වෙන වෙනම ලියන්න: වර්ගමූලයේ වසම ($${radDom}$) සහ ප්‍රධාන වර්ගමූලය ඍණ නොවන බැවින් සමීකරණයේ අවශ්‍ය කොන්දේසිය ($${rhsCond}$). ඉන්පසු ලැබෙන සෑම අපේක්ෂක මූලයක්ම මුල් සමීකරණයට නැවත ආදේශ කර පරීක්ෂා කරන්න.`
          : `**Hint only assessment mode:** Before squaring both sides, separate the radical's domain ($${radDom}$) from the equation's necessary non-negativity condition ($${rhsCond}$). Then substitute every candidate root back into the original equation to reject any extraneous root.`,
        diagram: null,
        verification: {
          auto_verified: true,
          radical_domain: radDom,
          rhs_condition: rhsCond,
          domain: v.domain,
          hint_only_guarded: true,
        },
        hint_only_applied: true,
      };
    }
    const subLinesEn = (v.substitutions || [])
      .map((s) =>
        s.valid
          ? `- Check $x = ${s.x}$: $\\text{LHS} = \\sqrt{${s.radicand}} = ${s.lhs}$, $\\text{RHS} = ${s.rhs}$ ($\\text{LHS} = \\text{RHS}$, satisfies $${rhsCond}$) $\\implies$ **valid root $x = ${s.x}$**.`
          : `- Check $x = ${s.x}$: $\\text{LHS} = \\sqrt{${s.radicand}} = ${s.lhs}$, $\\text{RHS} = ${s.rhs}$ ($${s.lhs} \\neq ${s.rhs}$ and violates $${rhsCond}$) $\\implies$ **extraneous root $x = ${s.x}$ (rejected)**.`,
      )
      .join("\n");
    const subLinesSi = (v.substitutions || [])
      .map((s) =>
        s.valid
          ? `- $x = ${s.x}$ ආදේශය: $\\text{වම් පස} = \\sqrt{${s.radicand}} = ${s.lhs}$, $\\text{දකුණු පස} = ${s.rhs}$ (සමාන වන අතර $${rhsCond}$ තෘප්ත කරයි) $\\implies$ **වලංගු මූලය $x = ${s.x}$**.`
          : `- $x = ${s.x}$ ආදේශය: $\\text{වම් පස} = \\sqrt{${s.radicand}} = ${s.lhs}$, $\\text{දකුණු පස} = ${s.rhs}$ ($${s.lhs} \\neq ${s.rhs}$ වන අතර $${rhsCond}$ කඩ කරයි) $\\implies$ **බාහිර මූලය $x = ${s.x}$ (ඉවත් කරයි)**.`,
      )
      .join("\n");
    return {
      content: si
        ? `**වසම, අවශ්‍ය කොන්දේසිය සහ ආදේශ පරීක්ෂාව ($${v.equation}$):**\n1. **වර්ගමූලයේ වසම (radical domain):** $\\sqrt{x + ${v.a}}$ තාත්වික වීමට $x + ${v.a} \\ge 0 \\implies ${radDom}$.\n2. **සමීකරණයේ අවශ්‍ය කොන්දේසිය:** ප්‍රධාන වර්ගමූලය ඍණ නොවන බැවින් දකුණු පසද $\\ge 0$ විය යුතුය, එනම් $${rhsCond}$ (මෙය වර්ගමූලයේ වසමට වඩා තද කොන්දේසියයි).\n3. **දෙපස වර්ග කිරීමෙන් ලැබෙන අපේක්ෂක මූල:** ${[...v.valid_roots, ...v.extraneous_roots].map((r) => `$x = ${r}$`).join(" සහ ")}.\n4. **අපේක්ෂක මූල දෙකම මුල් සමීකරණයට ආදේශ කිරීම:**\n${subLinesSi}`
        : `**Radical domain vs necessary condition & substitution check ($${v.equation}$):**\n1. **Radical domain:** $\\sqrt{x ${v.a >= 0 ? "+" : "-"} ${Math.abs(v.a)}}$ is real when $x ${v.a >= 0 ? "+" : "-"} ${Math.abs(v.a)} \\ge 0 \\implies ${radDom}$.\n2. **Equation's necessary condition:** Because the principal square root satisfies $\\sqrt{\\cdot} \\ge 0$, the right-hand side must satisfy $x ${v.b >= 0 ? "+" : "-"} ${Math.abs(v.b)} \\ge 0 \\implies ${rhsCond}$ (stricter than the radical domain $${radDom}$).\n3. **Squaring both sides** yields candidate roots ${[...v.valid_roots, ...v.extraneous_roots].map((r) => `$x = ${r}$`).join(" and ")}.\n4. **Substitute both candidates into the original equation:**\n${subLinesEn}`,
      diagram: null,
      verification: v,
      hint_only_applied: hintOnly,
    };
  }

  // 4. Symmetry definite integral proof: int_0^(pi/2) sin x / (sin x + cos x) dx
  if (/sin\s*x.*cos\s*x|king'?s property|සමමිතිය.*අනුකලන/.test(lower) || (postContext?.body && /\\sin x \+ \\cos x/.test(postContext.body))) {
    const v = verifySymmetryIntegral();
    if (hintOnly || action === "hint") {
      return {
        content: si
          ? "ඉඟිය: $I = \\int_0^{\\pi/2} \\frac{\\sin x}{\\sin x + \\cos x}\\,dx$ ලෙස ගෙන $u = \\frac{\\pi}{2} - x$ ආදේශ කරන්න. ඉන්පසු $I + I$ එකතු කර ලවය සහ හරය සසඳන්න."
          : "Hint: Let $I = \\int_0^{\\pi/2} \\frac{\\sin x}{\\sin x + \\cos x}\\,dx$ and substitute $u = \\frac{\\pi}{2} - x$. Then add the two expressions for $I$ and inspect the numerator and denominator.",
        diagram: null,
        verification: { auto_verified: true, domain: v.domain, hint_only_guarded: hintOnly },
        hint_only_applied: hintOnly,
      };
    }
    return {
      content: si
        ? "**සාධනය (සමමිතික ආදේශය):**\n1. $I = \\int_0^{\\pi/2} \\frac{\\sin x}{\\sin x + \\cos x}\\,dx$.\n2. $u = \\frac{\\pi}{2} - x$ ආදේශයෙන් $I = \\int_0^{\\pi/2} \\frac{\\cos u}{\\cos u + \\sin u}\\,du$.\n3. දෙක එකතු කළ විට $$2I = \\int_0^{\\pi/2} \\frac{\\sin x + \\cos x}{\\sin x + \\cos x}\\,dx = \\int_0^{\\pi/2} 1\\,dx = \\frac{\\pi}{2} \\implies I = \\frac{\\pi}{4}.$$"
        : "**Step-by-step proof (symmetry substitution):**\n1. Write $I = \\int_0^{\\pi/2} \\frac{\\sin x}{\\sin x + \\cos x}\\,dx$ (denominator $\\sin x + \\cos x > 0$ on $[0, \\pi/2]$).\n2. Substitute $u = \\frac{\\pi}{2} - x$: $I = \\int_0^{\\pi/2} \\frac{\\cos u}{\\cos u + \\sin u}\\,du$.\n3. Adding both integrals gives $$2I = \\int_0^{\\pi/2} 1\\,dx = \\frac{\\pi}{2} \\implies I = \\frac{\\pi}{4}.$$",
      diagram: null,
      verification: v,
      hint_only_applied: false,
    };
  }

  // 5. Mechanics inclined plane diagram
  if (/inclined|plane|friction|free.?body|ආනත තලය|ඝර්ෂණ|බල රූප/.test(lower)) {
    return {
      content: si
        ? "**ආනත තලයක බල විභේදනය සහ උපකල්පන:**\n1. **බර $mg$ ($\\text{N}$):** සිරස්ව පහළට ක්‍රියා කරයි. තලය දිගේ පහළට $mg\\sin\\theta$ ද, තලයට ලම්බව තලය තුළට $mg\\cos\\theta$ ද ලෙස විභේදනය වේ.\n2. **ලම්බ ප්‍රතික්‍රියාව $R$ ($\\text{N}$):** තලයට ලම්බව ඉහළට ක්‍රියා කරයි. **$R = mg\\cos\\theta$ වලංගු වන්නේ** තලයට ලම්බව ත්වරණයක් නොමැති විට ($a_\\perp = 0$) සහ තලයට ලම්බ සංරචකයක් ඇති වෙනත් බාහිර බල නොමැති විට පමණි.\n3. **ඝර්ෂණ බලය $F$ ($\\text{N}$, කොන්දේසි සහිතයි):** තලය **සුමට** නම් $F = 0$ වේ. තලය **රළු** නම් පමණක් චලිතයට හෝ චලිත වීමේ ප්‍රවණතාවට විරුද්ධ දිශාවට තලය දිගේ $F$ ($F \\le \\mu R$) ක්‍රියා කරයි (පහළට ලිස්සා යාමට තැත් කරන අවස්ථාව සඳහා රූපයේ කඩ ඉරි ඊතලයෙන් ඉහළට පෙන්වා ඇත; ඉහළට චලනය වේ නම් $F$ පහළට ක්‍රියා කරයි)."
        : "**Inclined plane force resolution and assumptions:**\n1. **Weight $mg$ ($\\text{N}$):** Acts vertically downward, resolving into $mg\\sin\\theta$ down the plane and $mg\\cos\\theta$ perpendicular into the plane.\n2. **Normal reaction $R$ ($\\text{N}$):** Acts perpendicular out of the plane. **$R = mg\\cos\\theta$ holds only when** there is zero acceleration perpendicular to the plane ($a_\\perp = 0$) and no other external force has a perpendicular component.\n3. **Friction $F$ ($\\text{N}$, conditional):** On a **smooth** plane, $F = 0$. Only on a **rough** plane does friction $F$ ($F \\le \\mu R$) act parallel to the plane opposing actual or impending motion (dashed arrow illustrates downward sliding tendency; if pushed up the plane, $F$ acts down the plane).",
      diagram: buildMechanicsDiagram(si ? "si" : "en"),
      verification: {
        auto_verified: true,
        units: { force: "N", mass: "kg", g: "m/s^2" },
        assumptions: "R = mg cos theta requires a_perp = 0 and no other force with a perpendicular component; F = 0 if smooth, F <= mu R opposing motion if rough.",
        teacher_judgment_note: "Force resolution formulas and physical assumptions are verified; friction direction depends on the problem's motion tendency.",
      },
      hint_only_applied: hintOnly,
    };
  }

  // 6. Bilingual terminology pair explanation (Sinhala <-> English)
  if (/terminology|meaning of|what is.*විස්ථාපනය|ප්‍රවේගය.*english|sinhala.*term|පාරිභාෂික/.test(lower)) {
    return {
      content:
        "**Sinhala / English Combined Mathematics Terminology:**\n- **විස්ථාපනය (Displacement, $s$, unit $\\text{m}$):** Vector change in position from the start (can be $+$, $0$, or $-$).\n- **ගමන් කළ දුර (Total distance, unit $\\text{m}$):** Total path length travelled (sum of $|\\text{areas}|$, always $\\ge 0$).\n- **ප්‍රවේගය (Velocity, $v$, unit $\\text{m/s}$):** Rate of change of displacement ($v = \\frac{ds}{dt}$).\n- **ත්වරණය (Acceleration, $a$, unit $\\text{m/s}^2$):** Gradient of the velocity–time graph ($a = \\frac{dv}{dt}$).",
      diagram: null,
      verification: {
        auto_verified: true,
        units: { s: "m", v: "m/s", a: "m/s^2" },
      },
      hint_only_applied: hintOnly,
    };
  }

  // 7. Quadratic check if present (e.g. x^2 - 5x + 6 = 0)
  const quadMatch = prompt.match(/([+-]?\d*)\s*x\^2\s*([+-]\s*\d+)\s*x\s*([+-]\s*\d+)\s*=\s*0/i);
  if (quadMatch) {
    const a = quadMatch[1] === "" || quadMatch[1] === "+" ? 1 : quadMatch[1] === "-" ? -1 : Number(quadMatch[1]);
    const b = Number(quadMatch[2].replace(/\s+/g, ""));
    const c = Number(quadMatch[3].replace(/\s+/g, ""));
    const qv = verifyQuadratic(a, b, c);
    if (qv) {
      return {
        content: hintOnly
          ? `Hint-only mode: Compute the discriminant $\\Delta = b^2 - 4ac$ for $a=${a}, b=${b}, c=${c}$ first, then factorize or apply the quadratic formula.`
          : `For $${a}x^2 ${b >= 0 ? "+" : ""}${b}x ${c >= 0 ? "+" : ""}${c} = 0$: discriminant $\\Delta = ${qv.discriminant}$, vertex at $(${qv.vertex.x}, ${qv.vertex.y})$, real roots: ${qv.roots.length ? qv.roots.map((r) => `$x = ${r}$`).join(", ") : "none (complex roots)"}.`,
        diagram: null,
        verification: qv,
        hint_only_applied: hintOnly,
      };
    }
  }

  // 8. Core Velocity–Time Challenge: v(t) = 2 - t on 0 <= t <= 4
  // STRICT RELEVANCE GUARD: NEVER return this velocity-time demo answer for unrelated questions!
  const isVelocityContext =
    String(contextKey || "") === "velocity-challenge" ||
    /v\s*\(\s*t\s*\)|2\s*[-−]\s*t|velocity|displacement|signed area|total distance|kinematics|ප්‍රවේග|විස්ථාපන|වර්ගඵල|why.*2\s*s|2\s*seconds|show me on the graph|show full solution|shortest valid exam method|කෙටි සටහනක්|generate practice questions|අවසාන පිළිතුර කියන්න/i.test(
      `${lower} ${postContext?.title || ""} ${postContext?.body || ""}`,
    );

  if (!isVelocityContext) {
    return {
      content: si
        ? "Integral AI හට දැනට මෙම පිළිතුර සම්පූර්ණ කළ නොහැකි විය. කරුණාකර නැවත උත්සාහ කරන්න."
        : "Integral AI couldn't complete this response right now. Please try again.",
      diagram: null,
      verification: { auto_verified: false, unavailable: true },
      hint_only_applied: hintOnly,
    };
  }

  const velCheck = verifyVelocityChallenge();

  // "Why isn't it 2 seconds?" / misconception check (allowed even in hint-only mode; does NOT spoil 4 seconds!)
  if (/why.*2|2\s*s|2\s*sec|දෙක|2.*නොවේ|2.*වෙන්නේ නැත්තේ|zero velocity/.test(lower)) {
    return {
      content: si
        ? "**$t = 2\\,\\text{s}$ පිළිතුර නොවන්නේ ඇයි?**\n$t = 2\\,\\text{s}$ දී ප්‍රවේගය $v(2) = 0\\,\\text{m/s}$ වේ. එය **නිශ්චල මොහොත (instant of rest)** වන අතර අංශුව දිශාව හරවන ස්ථානයයි. නමුත් $0$ සිට $2\\,\\text{s}$ දක්වා ධන ප්‍රදේශයේ වර්ගඵලය $+2\\,\\text{m}$ නිසා අංශුව ආරම්භක ස්ථානයෙන් $2\\,\\text{m}$ ක් ඉදිරියෙන් සිටී ($s(2) = +2\\,\\text{m} \\neq 0$). ආපසු ආරම්භක ස්ථානයට පැමිණීමට නම් **විස්ථාපනය ශුන්‍ය** විය යුතුය."
        : both
          ? "**Why isn't it $2\\,\\text{s}$? ($t = 2\\,\\text{s}$ නොවන්නේ ඇයි?)**\nAt $t = 2\\,\\text{s}$, **velocity** is zero ($v(2) = 0\\,\\text{m/s}$, ප්‍රවේගය ශුන්‍යයි), which only means the particle momentarily stops and reverses direction. Its **displacement** from the start is still $s(2) = +2\\,\\text{m} \\neq 0$ (විස්ථාපනය $+2\\,\\text{m}$). Returning to the start requires **zero displacement**, not zero velocity."
          : "**Why isn't it $2\\,\\text{s}$?**\nAt $t = 2\\,\\text{s}$, the **velocity** is zero ($v(2) = 0\\,\\text{m/s}$). That marks an **instant of rest** where the particle reverses direction, not its return to the starting point! From $0$ to $2\\,\\text{s}$ it moved forward by $+2\\,\\text{m}$, so its **displacement** is $s(2) = +2\\,\\text{m} \\neq 0$. Returning to the starting point requires **zero displacement** (net signed area $= 0$).",
      diagram: buildVelocityDiagram("positive", si ? "si" : "en"),
      verification: {
        auto_verified: true,
        zero_velocity_time: velCheck.zero_velocity_time,
        displacement_at_2: velCheck.displacement_at_2,
        units: velCheck.units,
      },
      hint_only_applied: hintOnly,
    };
  }

  // Hint OR Hint-Only Assessment Guard (NEVER reveals 4 seconds!)
  if (
    action === "hint" ||
    (hintOnly && requestsFullAnswer(action, prompt)) ||
    (action === "ask" && /hint|ඉඟිය/.test(lower) && !/graph|ප්‍රස්තාරයේ පෙන්ව/.test(lower))
  ) {
    const guarded = hintOnly && requestsFullAnswer(action, prompt);
    return {
      content: si
        ? `${guarded ? "**ඉඟිය පමණි (ඇගයීම් මාදිලිය: අවසාන පිළිතුර සඟවා ඇත):**\n" : ""}ප්‍රවේග කාල ප්‍රස්තාරය යට **සලකුණු සහිත වර්ගඵලය (signed area)** විස්ථාපනය ලබා දෙයි. $t = 0$ සිට $t = 2\\,\\text{s}$ දක්වා කාල අක්ෂයට ඉහළින් ඇති ත්‍රිකෝණයේ සලකුණු වර්ගඵලය ධන ($A_+ > 0$) වන අතර, $t = 2\\,\\text{s}$ න් පසු අක්ෂයට පහළින් ඇති ත්‍රිකෝණයේ සලකුණු වර්ගඵලය ඍණ ($A_- < 0$) වේ. මෙම සලකුණු වර්ගඵල දෙක ප්‍රතිවිරුද්ධ ලකුණු සහිත බැවින් සලකුණු වර්ගඵල ලෙස සමාන නොවේ; ඒවා **විශාලත්වයෙන් සමාන** ($|A_+| = |A_-|$) වූ විට ශුද්ධ සලකුණු වර්ගඵල එකතුව $A_+ + A_- = 0$ වන කාලය සොයන්න.`
        : both
          ? `${guarded ? "**Hint only assessment mode (අවසාන පිළිතුර සඟවා ඇත):**\n" : ""}Look at the **signed area** (සලකුණු සහිත වර්ගඵලය) under $v(t) = 2 - t$. The triangle above the $t$ axis on $[0, 2]$ has positive signed area ($A_+ > 0$), while the triangle below the axis after $t = 2\\,\\text{s}$ has negative signed area ($A_- < 0$). Because they have opposite signs, find when they are **equal in magnitude** (විශාලත්වයෙන් සමාන, $|A_+| = |A_-|$) so their net signed area cancels to $A_+ + A_- = 0$.`
          : `${guarded ? "**Hint only assessment mode (final answer withheld):**\n" : ""}Focus on the **signed area** under the velocity time graph $v(t) = 2 - t$. The triangle above the $t$ axis from $0$ to $2\\,\\text{s}$ has positive signed area ($A_+ > 0$), while the triangle below the axis after $2\\,\\text{s}$ has negative signed area ($A_- < 0$). Because their signs are opposite, find when the two triangles are **equal in magnitude** ($|A_+| = |A_-|$) so the net signed area sums to zero ($A_+ + A_- = 0$).`,
      diagram: null,
      verification: {
        auto_verified: true,
        domain: velCheck.domain,
        units: velCheck.units,
        hint_only_guarded: hintOnly,
      },
      hint_only_applied: hintOnly,
    };
  }

  // "Show me on the graph" / Draw a graph
  if (
    action === "draw_graph" ||
    (action === "ask" && /graph|diagram|show me on|ප්‍රස්තාර|රූපයේ පෙන්ව/.test(lower))
  ) {
    const highlight = hintOnly
      ? "positive"
      : /0\s*to\s*2|positive|ධන/.test(lower)
        ? "positive"
        : /2\s*to\s*4|negative|ඍණ/.test(lower)
          ? "negative"
          : "both";
    return {
      content: si
        ? "**ප්‍රවේග කාල ප්‍රස්තාරය ($0 \\le t \\le 4\\,\\text{s}$):**\nතිරස් අක්ෂය කාලය $t\\,(\\text{s})$ සහ සිරස් අක්ෂය ප්‍රවේගය $v\\,(\\text{m/s})$ වේ. $0$ සිට $2\\,\\text{s}$ දක්වා ධන වර්ගඵලය $+2\\,\\text{m}$ (ඉදිරියට) වන අතර, $t = 2\\,\\text{s}$ න් පසු අක්ෂයට පහළින් ඍණ වර්ගඵලය ආපසු චලිතය පෙන්වයි."
        : "**Velocity time graph ($0 \\le t \\le 4\\,\\text{s}$):**\nHorizontal axis: time $t\\,(\\text{s})$; vertical axis: velocity $v\\,(\\text{m/s})$. The triangle above the axis on $[0, 2]$ represents $+2\\,\\text{m}$ forward displacement, and the region below the axis after $t = 2\\,\\text{s}$ represents negative backward displacement.",
      diagram: buildVelocityDiagram(highlight, si ? "si" : "en"),
      verification: hintOnly
        ? { auto_verified: true, domain: velCheck.domain, units: velCheck.units, hint_only_guarded: true }
        : velCheck,
      hint_only_applied: hintOnly,
    };
  }

  // "Make a short note"
  if (action === "short_note" || /short note|කෙටි සටහන/.test(lower)) {
    return {
      content: si
        ? "**කෙටි සටහන · ප්‍රවේග කාල ප්‍රස්තාර:**\n1. **අනුක්‍රමණය** = ත්වරණය $a = \\frac{dv}{dt}$ ($\\text{m/s}^2$).\n2. **සලකුණු සහිත වර්ගඵලය** = විස්ථාපනය $s = \\int v\\,dt$ ($\\text{m}$).\n3. **මුළු දුර** = $\\int |v|\\,dt$ (ධන සහ ඍණ වර්ගඵලවල නිරපේක්ෂ අගයන්ගේ එකතුව).\n4. $v = 0$ යනු හැරවුම් ලක්ෂ්‍යය (නිශ්චල මොහොත) මිස ආරම්භක ස්ථානය නොවේ."
        : "**Short Note · Velocity Time Graphs:**\n1. **Gradient** = acceleration $a = \\frac{dv}{dt}$ ($\\text{m/s}^2$).\n2. **Signed area** = displacement $s = \\int v\\,dt$ ($\\text{m}$).\n3. **Total distance** = $\\int |v|\\,dt$ (sum of absolute areas, always $\\ge 0$).\n4. $v = 0$ marks an instant of rest (turning point), whereas returning to the origin requires $s = 0$.",
      diagram: null,
      verification: { auto_verified: true, units: velCheck.units },
      hint_only_applied: hintOnly,
    };
  }

  // "Generate practice questions"
  if (action === "practice" || /practice|පුහුණු ගැටලු/.test(lower)) {
    return {
      content: si
        ? "**පුහුණු ගැටලු (සරල රේඛීය චලිතය):**\n1. $v(t) = 6 - 2t$ ($0 \\le t \\le 8\\,\\text{s}$) සඳහා අංශුව මුල් වරට ආරම්භක ස්ථානයට පැමිණෙන කාලය සහ එවිට ගමන් කළ මුළු දුර සොයන්න.\n2. $v(t) = 3t - 6$ ($0 \\le t \\le 5\\,\\text{s}$) ප්‍රස්තාරය ඇඳ $t = 5\\,\\text{s}$ දී විස්ථාපනය සහ මුළු දුර සසඳන්න.\n3. විසඳුම් පරීක්ෂා කිරීමට ඔබේ පියවර **මගේ විසඳුම පරීක්ෂා කරන්න** මගින් එවන්න."
        : "**Practice Questions (Motion in a Straight Line):**\n1. For $v(t) = 6 - 2t$ on $0 \\le t \\le 8\\,\\text{s}$, find when the particle first returns to its starting point and the total distance travelled by then.\n2. Sketch $v(t) = 3t - 6$ on $0 \\le t \\le 5\\,\\text{s}$, then compare the net displacement and total distance at $t = 5\\,\\text{s}$.\n3. Try either problem and submit your steps with **Check my working**!",
      diagram: null,
      verification: { auto_verified: true, domain: "Synthetic practice problems" },
      hint_only_applied: hintOnly,
    };
  }

  // Fallback Hint-Only guard for any remaining ask when hintOnly is active
  if (hintOnly) {
    return {
      content: si
        ? "**ඉඟිය පමණි (ඇගයීම් මාදිලිය: අවසාන පිළිතුර සඟවා ඇත):**\nප්‍රවේග කාල ප්‍රස්තාරය යට **සලකුණු සහිත වර්ගඵලය (signed area)** විස්ථාපනය ලබා දෙයි. ධන සලකුණු වර්ගඵලය ($A_+ > 0$) සහ ඍණ සලකුණු වර්ගඵලය ($A_- < 0$) ප්‍රතිවිරුද්ධ ලකුණු සහිත බැවින්, ඒවා **විශාලත්වයෙන් සමාන** ($|A_+| = |A_-|$) වී ශුද්ධ එකතුව $A_+ + A_- = 0$ වන කාලය සොයන්න."
        : "**Hint only assessment mode (final answer withheld):**\nFocus on the **signed area** under $v(t) = 2 - t$. Compare the positive signed area above the axis ($A_+ > 0$) with the negative signed area below ($A_- < 0$) and find when they are **equal in magnitude** ($|A_+| = |A_-|$) so their sum is zero.",
      diagram: null,
      verification: { auto_verified: true, domain: velCheck.domain, units: velCheck.units, hint_only_guarded: true },
      hint_only_applied: true,
    };
  }

  // Shortest valid exam method (only when full solution is permitted)
  if (action === "shortest_method" || /shortest|කෙටිම/.test(lower)) {
    return {
      content: si
        ? "**කෙටිම විභාග ක්‍රමය:**\n$$s(t) = \\int_0^t (2 - u)\\,du = 2t - \\frac{t^2}{2} = \\frac{t(4 - t)}{2}$$\nආරම්භක ස්ථානයට පැමිණීමට $s(t) = 0$ ($t > 0$) $\\implies \\mathbf{t = 4\\,\\text{s}}$.\nමෙවිට විස්ථාපනය $= 0\\,\\text{m}$ වන අතර ගමන් කළ මුළු දුර $= |+2| + |-2| = \\mathbf{4\\,\\text{m}}$."
        : "**Shortest Valid Exam Method:**\n$$s(t) = \\int_0^t (2 - u)\\,du = 2t - \\frac{t^2}{2} = \\frac{t(4 - t)}{2}$$\nReturning to start requires $s(t) = 0$ for $t > 0 \\implies \\mathbf{t = 4\\,\\text{s}}$ (within $0 \\le t \\le 4\\,\\text{s}$).\nNet **displacement** $= 0\\,\\text{m}$, while **total distance** $= |+2| + |-2| = \\mathbf{4\\,\\text{m}}$.",
      diagram: buildVelocityDiagram("both", si ? "si" : "en"),
      verification: velCheck,
      hint_only_applied: false,
    };
  }

  // Full Step-by-Step Solution (permitted when hintOnly === false)
  const citationNote = citations.length
    ? si
      ? `\n\nආශ්‍රිත පාඩම් මූලාශ්‍ර: ${citations.map((c) => c.title).join(", ")}.`
      : `\n\nGrounded in authorized source(s): ${citations.map((c) => c.title).join(", ")}.`
    : "";

  return {
    content: si
      ? `**පියවරෙන් පියවර විසඳුම ($v(t) = 2 - t,\\; 0 \\le t \\le 4$):**\n1. $0$ සිට $2\\,\\text{s}$ දක්වා ධන වර්ගඵලය: $A_+ = \\frac{1}{2} \\times 2 \\times 2 = +2\\,\\text{m}$.\n2. $2$ සිට $4\\,\\text{s}$ දක්වා ඍණ වර්ගඵලය: $A_- = \\frac{1}{2} \\times 2 \\times (-2) = -2\\,\\text{m}$.\n3. $t = 4\\,\\text{s}$ දී **විස්ථාපනය**: $s(4) = +2 + (-2) = \\mathbf{0\\,\\text{m}}$, එබැවින් අංශුව මුල් වරට ආරම්භක ස්ථානයට පැමිණෙන්නේ **$t = 4\\,\\text{s}$** දීය.\n4. **ගමන් කළ මුළු දුර**: $|+2| + |-2| = \\mathbf{4\\,\\text{m}}$ (විස්ථාපනය ශුන්‍ය වුවද මුළු දුර $4\\,\\text{m}$ වේ).${citationNote}`
      : `**Step by Step Solution ($v(t) = 2 - t,\\; 0 \\le t \\le 4$):**\n1. Positive signed area on $[0, 2]$: $A_+ = \\frac{1}{2} \\times 2 \\times 2 = +2\\,\\text{m}$.\n2. Negative signed area on $[2, 4]$: $A_- = \\frac{1}{2} \\times 2 \\times (-2) = -2\\,\\text{m}$.\n3. At **$t = 4\\,\\text{s}$**, the two signed areas cancel: net **displacement** $= +2 + (-2) = \\mathbf{0\\,\\text{m}}$, so the particle returns to its starting point at **$4\\,\\text{seconds}$**.\n4. **Total distance travelled** $= |+2| + |-2| = \\mathbf{4\\,\\text{m}}$ (distinct from zero displacement).${citationNote}`,
    diagram: buildVelocityDiagram("both", si ? "si" : "en"),
    verification: velCheck,
    hint_only_applied: false,
  };
}

export async function tutorAction(sql, action, b, user) {
  const isAdmin = ["owner", "admin"].includes(user.role);

  if (action === "tutor-threads") {
    const q = typeof b.q === "string" ? b.q.trim() : "";
    const threads = q
      ? await sql`
          select id, post_id, context_key, title, language, pinned, teaching_mode, response_lang, daily_question_id, created, updated
          from tutor_thread
          where student = ${user.id} and deleted_at is null and is_temporary = false
            and (title ilike ${"%" + q + "%"} or exists(select 1 from tutor_turn tt where tt.thread_id = tutor_thread.id and tt.content ilike ${"%" + q + "%"}))
          order by pinned desc, updated desc, id desc
          limit 50
        `
      : await sql`
          select id, post_id, context_key, title, language, pinned, teaching_mode, response_lang, daily_question_id, created, updated
          from tutor_thread
          where student = ${user.id} and deleted_at is null and is_temporary = false
          order by pinned desc, updated desc, id desc
          limit 50
        `;
    const [cfg] = await sql`
      select provider, ai_mode, text_model, vision_model, hint_only_global, monthly_cap_usd,
             per_student_daily_limit, rag_enabled, vision_enabled, math_verify_enabled, maintenance_mode
      from tutor_config where id = true
    `;
    const hintOnly = await isHintOnlyActive(sql, user, null);
    const [todayUsage] = await sql`
      select count(*)::int as n from tutor_usage
      where student = ${user.id} and created >= now() - interval '24 hours'
    `;
    return {
      provider: cfg?.provider || "local-demo",
      ai_mode: cfg?.ai_mode || "local",
      text_model: cfg?.text_model || "qwen3:4b",
      vision_model: cfg?.vision_model || "gemma3:4b",
      rag_enabled: cfg?.rag_enabled !== false,
      vision_enabled: cfg?.vision_enabled !== false,
      math_verify_enabled: cfg?.math_verify_enabled !== false,
      maintenance_mode: Boolean(cfg?.maintenance_mode),
      hint_only_active: hintOnly,
      daily_used: Number(todayUsage?.n || 0),
      daily_limit: Number(cfg?.per_student_daily_limit || 30),
      threads,
    };
  }

  if (action === "tutor-thread") {
    const threadId = posId(b.id);
    const [thread] = await sql`select * from tutor_thread where id = ${threadId} and deleted_at is null`;
    requireValue(thread, 404, "missing");
    // Student conversations are strictly private to the student!
    requireValue(String(thread.student) === String(user.id), 403, "denied");
    const turns = await sql`
      select * from tutor_turn where thread_id = ${threadId} order by id asc
    `;
    // Recheck citation entitlements dynamically on every read (prevents stale leaks after revocation!)
    const hydratedTurns = [];
    for (const t of turns) {
      const rawCitations = JSON.parse(t.citations_json || "[]");
      const allowedCitations = [];
      for (const c of rawCitations) {
        if (!c.source_id) continue;
        const [src] = await sql`select * from tutor_source where id = ${c.source_id}`;
        if (src && (await isSourceAllowedForStudent(sql, src, user))) {
          allowedCitations.push(c);
        }
      }
      hydratedTurns.push({
        id: t.id,
        role: t.role,
        action: t.action,
        teaching_mode: t.teaching_mode || t.action,
        language: t.language,
        content: t.content,
        diagram: t.diagram_json ? JSON.parse(t.diagram_json) : null,
        verification: t.verification_json ? JSON.parse(t.verification_json) : null,
        verification_status: t.verification_status || "explanation_only",
        working_steps: Array.isArray(t.working_steps_json) ? t.working_steps_json : [],
        attachment_id: t.attachment_id || null,
        feedback: t.feedback || "",
        saved: Boolean(t.saved),
        latency_ms: Number(t.latency_ms || 0),
        ttft_ms: Number(t.ttft_ms || 0),
        tokens_per_sec: Number(t.tokens_per_sec || 0),
        model_used: t.model_used || "",
        citations: allowedCitations,
        provider_mode: t.provider_mode,
        hint_only_applied: Boolean(t.hint_only_applied),
        response_status: t.response_status || "complete",
        done_reason: t.done_reason || "",
        continuation_segments: Number(t.continuation_segments || 0),
        tokens_out: Number(t.tokens_out || 0),
        prompt_tokens: Number(t.prompt_tokens || 0),
        incomplete_reasons: Array.isArray(t.incomplete_reasons_json) ? t.incomplete_reasons_json : [],
        diagnostics: (() => {
          if (!isAdmin || !t.diagnostics_json) return null;
          let parsed = t.diagnostics_json;
          if (typeof parsed === "string") {
            try {
              parsed = JSON.parse(parsed);
            } catch {
              return null;
            }
          }
          return parsed && typeof parsed === "object" && Object.keys(parsed).length > 0 ? parsed : null;
        })(),
        created: t.created,
      });
    }
    return { thread, turns: hydratedTurns };
  }

  if (action === "tutor-source-open") {
    const sourceId = posId(b.id);
    const [src] = await sql`select * from tutor_source where id = ${sourceId}`;
    requireValue(src, 404, "missing");
    requireValue(await isSourceAllowedForStudent(sql, src, user), 403, "denied");
    return {
      id: src.id,
      title: src.title,
      subject_area: src.subject_area,
      topic: src.topic,
      syllabus_version: src.syllabus_version,
      language: src.language,
      page_or_section: src.page_or_section,
      synthetic_example: Boolean(src.synthetic_example),
      content: src.content,
    };
  }

  if (action === "tutor-ask") {
    const [activeCfg] = await sql`select * from tutor_config where id = true`;
    const activeProv = resolveActiveProvider(activeCfg);
    if (activeProv.provider === "ollama" && !b.force_legacy_demo) {
      return await executeIntegralAiTurn({
        sql,
        user,
        body: b,
        isHintOnlyFn: isHintOnlyActive,
        isSourceAllowedFn: isSourceAllowedForStudent,
        deterministicFallbackFn: buildDeterministicTutorReply,
      });
    }

    const started = Date.now();
    const act = VALID_ACTIONS.includes(b.action) ? b.action : "ask";
    const prompt = text(b.prompt, 4000);
    const language = ["en", "si", "both"].includes(b.language) ? b.language : "en";
    const postId = b.post_id ? posId(b.post_id) : null;
    const contextKey = typeof b.context_key === "string" && b.context_key.trim() ? b.context_key.trim().slice(0, 80) : "velocity-challenge";

    const cfg = activeCfg;
    const dailyLimit = Number(cfg?.per_student_daily_limit || 30);
    const [usedToday] = await sql`
      select count(*)::int as n from tutor_usage
      where student = ${user.id} and created >= now() - interval '24 hours'
    `;
    requireValue(Number(usedToday?.n || 0) < dailyLimit, 429, "rate");

    // Check monthly spending cap before any paid provider call
    const [monthSpend] = await sql`
      select coalesce(sum(estimated_cost_usd), 0)::float as spent
      from tutor_usage
      where created >= date_trunc('month', now())
    `;
    const effectiveConfig =
      Number(monthSpend?.spent || 0) >= Number(cfg?.monthly_cap_usd || 0)
        ? { ...cfg, provider: "local-demo" }
        : cfg;

    // Validate optional post context access
    let postContext = null;
    if (postId) {
      const [p] = await sql`select * from community_post where id = ${postId}`;
      requireValue(p, 404, "missing");
      requireValue(await canViewPost(sql, p, user), 403, "denied");
      postContext = p;
    }

    // Resolve or create private student thread
    let threadId = b.thread_id ? posId(b.thread_id) : null;
    if (threadId) {
      const [existing] = await sql`select * from tutor_thread where id = ${threadId} and deleted_at is null`;
      requireValue(existing, 404, "missing");
      requireValue(String(existing.student) === String(user.id), 403, "denied");
    } else {
      const threadTitle = postContext
        ? postContext.title
        : contextKey === "velocity-challenge"
          ? "Velocity challenge: v(t) = 2 − t"
          : prompt.slice(0, 70);
      const [created] = await sql`
        insert into tutor_thread(student, post_id, context_key, title, language)
        values(${user.id}, ${postId}, ${contextKey}, ${threadTitle}, ${language})
        returning id
      `;
      threadId = created.id;
    }

    // Enforce hint-only mode + active Daily Challenge / Quiz integrity guard BEFORE generating answer!
    const [hintOnlyBatch, integrityGuard] = await Promise.all([
      isHintOnlyActive(sql, user, postId),
      checkAcademicIntegrityGuard(sql, user, { prompt, dailyQuestionId: b.daily_question_id, contextKey }),
    ]);
    const hintOnly = Boolean(hintOnlyBatch || integrityGuard.guarded);
    const contextHint =
      contextKey === "velocity-challenge" && inferQueryDomain(prompt) === "general"
        ? "velocity kinematics displacement signed area"
        : "";
    const citations = await retrieveEntitledSources(
      sql,
      user,
      `${prompt} ${postContext?.title || ""} ${postContext?.topic || ""} ${contextHint}`,
    );

    const deterministic = buildDeterministicTutorReply({
      action: act,
      prompt,
      language,
      contextKey,
      postContext,
      hintOnly,
      citations,
    });

    const providerResult = await callModelProvider(effectiveConfig, {
      system: hintOnly
        ? "You are Integral Academy's Combined Maths tutor in strict HINT-ONLY mode. Never reveal final answers."
        : "You are Integral Academy's bilingual A/L Combined Mathematics tutor.",
      prompt,
    });

    const finalContent = redactIfLeaksAnswer(providerResult.text || deterministic.content, integrityGuard);
    const latency = Date.now() - started;

    const [studentTurn, tutorTurn] = await sql.begin(async (tx) => {
      const [st] = await tx`
        insert into tutor_turn(thread_id, role, action, language, content, provider_mode, hint_only_applied)
        values(${threadId}, 'student', ${act}, ${language}, ${prompt}, ${providerResult.mode}, ${hintOnly})
        returning id
      `;
      const [tt] = await tx`
        insert into tutor_turn(
          thread_id, role, action, language, content,
          diagram_json, verification_json, citations_json,
          provider_mode, hint_only_applied
        )
        values(
          ${threadId}, 'tutor', ${act}, ${language}, ${finalContent},
          ${deterministic.diagram ? JSON.stringify(deterministic.diagram) : ""},
          ${deterministic.verification ? JSON.stringify(deterministic.verification) : ""},
          ${JSON.stringify(citations)},
          ${providerResult.mode}, ${Boolean(deterministic.hint_only_applied)}
        )
        returning id, created
      `;
      await tx`update tutor_thread set updated = now(), language = ${language} where id = ${threadId}`;
      await tx`
        insert into tutor_usage(student, provider, input_tokens, output_tokens, estimated_cost_usd, latency_ms)
        values(${user.id}, ${providerResult.mode}, ${providerResult.inputTokens}, ${providerResult.outputTokens}, ${providerResult.costUsd}, ${latency})
      `;
      return [st, tt];
    });

    return {
      thread_id: threadId,
      student_turn_id: studentTurn.id,
      turn: {
        id: tutorTurn.id,
        role: "tutor",
        action: act,
        language,
        content: finalContent,
        diagram: deterministic.diagram,
        verification: deterministic.verification,
        citations,
        provider_mode: providerResult.mode,
        hint_only_applied: Boolean(deterministic.hint_only_applied),
        created: tutorTurn.created,
      },
    };
  }

  if (action === "tutor-report-error") {
    const turnId = posId(b.turn_id);
    const reason = text(b.reason, 500);
    const [turn] = await sql`
      select tt.*, th.student as thread_student
      from tutor_turn tt
      join tutor_thread th on th.id = tt.thread_id
      where tt.id = ${turnId} and tt.role = 'tutor'
    `;
    requireValue(turn, 404, "missing");
    requireValue(String(turn.thread_student) === String(user.id) || isAdmin, 403, "denied");
    const [prevPrompt] = await sql`
      select content from tutor_turn
      where thread_id = ${turn.thread_id} and role = 'student' and id < ${turnId}
      order by id desc limit 1
    `;
    const [created] = await sql`
      insert into tutor_error_report(turn_id, student, reason, student_prompt, tutor_response, verification_snapshot)
      values(
        ${turnId}, ${user.id}, ${reason},
        ${prevPrompt?.content || ""}, ${turn.content}, ${turn.verification_json || ""}
      )
      returning id
    `;
    const staff = await sql`select id from account where role in ('owner','admin') and verified`;
    for (const s of staff) {
      await sql`
        insert into notification(recipient, kind, title, body, link)
        values(${s.id}, 'moderation', 'Tutor mathematical error reported', ${reason.slice(0, 140)}, '/admin')
      `;
    }
    return { ok: true, id: created.id };
  }

  if (
    [
      "tutor-warmup",
      "tutor-cancel",
      "tutor-thread-manage",
      "tutor-turn-feedback",
      "tutor-saved",
      "tutor-memory",
      "tutor-memory-save",
      "tutor-external-consent",
      "tutor-external-consent-save",
      "tutor-attachment-upload",
      "tutor-ocr-confirm",
      "tutor-attachment-delete",
      "tutor-check-working",
      "admin-ai-dashboard",
      "admin-ai-document-ingest",
      "admin-ai-reindex",
      "admin-ai-unload-model",
      "admin-ai-glossary-save",
      "admin-ai-glossary-bulk",
      "admin-ai-teaching-example-save",
      "admin-ai-singlish-save",
      "admin-ai-language-review-save",
      "admin-ai-provider-config-save",
      "admin-ai-provider-test-connection",
      "admin-ai-provider-test-sinhala",
      "admin-ai-config-save",
    ].includes(action)
  ) {
    return await integralAiAction(sql, action, b, user, {
      isSourceAllowedFn: isSourceAllowedForStudent,
    });
  }

  // Staff-only tutor management below
  requireValue(isAdmin, 403, "denied");

  if (action === "admin-tutor-data") {
    await sql`insert into tutor_config(id) values(true) on conflict (id) do nothing`;
    const [config] = await sql`select * from tutor_config where id = true`;
    const sources = await sql`
      select
        s.*,
        cb.login as created_by_login,
        rb.login as reviewed_by_login,
        m.name as month_name,
        pb.title as batch_title
      from tutor_source s
      join account cb on cb.id = s.created_by
      left join account rb on rb.id = s.reviewed_by
      left join month m on m.id = s.course_month
      left join paper_batch pb on pb.id = s.paper_batch
      order by s.updated_at desc, s.id desc
    `;
    const sourceHistory = await sql`
      select h.*, a.login as actor_login
      from tutor_source_history h
      join account a on a.id = h.actor
      order by h.id desc
      limit 100
    `;
    const errorReports = await sql`
      select r.*, s.login as student_login, s.name as student_name, rev.login as reviewer_login
      from tutor_error_report r
      join account s on s.id = r.student
      left join account rev on rev.id = r.reviewer
      order by (r.status = 'open') desc, r.id desc
      limit 100
    `;
    const [usage] = await sql`
      select
        count(*)::int as total_requests,
        coalesce(sum(estimated_cost_usd), 0)::float as month_spend_usd
      from tutor_usage
      where created >= date_trunc('month', now())
    `;
    const paperBatches = await sql`select id, title, tutor_hint_only from paper_batch order by id desc`;
    return {
      config: {
        ...config,
        monthly_cap_usd: Number(config.monthly_cap_usd),
        per_student_daily_limit: Number(config.per_student_daily_limit),
        timeout_ms: Number(config.timeout_ms),
      },
      usage,
      sources,
      sourceHistory,
      errorReports,
      paperBatches,
    };
  }

  if (action === "tutor-source-save") {
    const title = text(b.title, 180);
    const subjectArea = b.subject_area === "applied" ? "applied" : "pure";
    const topic = text(b.topic, 100);
    const syllabusVersion = b.syllabus_version ? text(b.syllabus_version, 60) : "A/L 2026";
    const language = ["en", "si", "both"].includes(b.language) ? b.language : "both";
    const pageOrSection = typeof b.page_or_section === "string" ? b.page_or_section.trim().slice(0, 80) : "";
    const accessScope = ["public", "academy", "course_month", "paper_batch"].includes(b.access_scope)
      ? b.access_scope
      : "academy";
    const courseMonth = accessScope === "course_month" ? posId(b.course_month) : null;
    const paperBatch = accessScope === "paper_batch" ? posId(b.paper_batch) : null;
    const paperId = b.paper_id ? posId(b.paper_id) : null;
    const isMarkingScheme = Boolean(b.is_marking_scheme);
    const releaseAt = b.release_at ? colomboTimestamp(b.release_at) : new Date().toISOString();
    const syntheticExample = b.synthetic_example !== false;
    const content = text(b.content, 12000);
    const ocrUncertain = Boolean(b.ocr_uncertain);
    const ocrNotes = typeof b.ocr_notes === "string" ? b.ocr_notes.trim().slice(0, 400) : "";
    const publishNow = Boolean(b.publish) && !ocrUncertain;
    const status = publishNow ? "published" : "draft";

    const [created] = await sql.begin(async (tx) => {
      const [row] = await tx`
        insert into tutor_source(
          title, subject_area, topic, syllabus_version, language, page_or_section,
          access_scope, course_month, paper_batch, paper_id, is_marking_scheme,
          release_at, synthetic_example, content, ocr_uncertain, ocr_notes,
          status, created_by, reviewed_by
        )
        values(
          ${title}, ${subjectArea}, ${topic}, ${syllabusVersion}, ${language}, ${pageOrSection},
          ${accessScope}, ${courseMonth}, ${paperBatch}, ${paperId}, ${isMarkingScheme},
          ${releaseAt}, ${syntheticExample}, ${content}, ${ocrUncertain}, ${ocrNotes},
          ${status}, ${user.id}, ${publishNow ? user.id : null}
        )
        returning *
      `;
      await tx`
        insert into tutor_source_history(source_id, actor, action, note)
        values(${row.id}, ${user.id}, ${publishNow ? "publish" : "create"}, ${ocrUncertain ? "Flagged for OCR review" : ""})
      `;
      return [row];
    });
    if (publishNow) {
      await indexTutorSourceChunks(sql, created).catch(() => {});
    }
    return { ok: true, id: created.id, status };
  }

  if (action === "tutor-source-action") {
    const sourceId = posId(b.id);
    const op = String(b.op || "");
    requireValue(["publish", "withdraw", "correct", "approve_ocr"].includes(op));
    const note = typeof b.note === "string" ? b.note.trim().slice(0, 400) : "";
    const [existing] = await sql`select * from tutor_source where id = ${sourceId}`;
    requireValue(existing, 404, "missing");

    if (op === "publish") {
      requireValue(!existing.ocr_uncertain, 409, "ocr");
      await sql.begin(async (tx) => {
        await tx`update tutor_source set status = 'published', reviewed_by = ${user.id}, updated_at = now() where id = ${sourceId}`;
        await tx`insert into tutor_source_history(source_id, actor, action, note) values(${sourceId}, ${user.id}, 'publish', ${note})`;
      });
      const [updated] = await sql`select * from tutor_source where id = ${sourceId}`;
      if (updated) await indexTutorSourceChunks(sql, updated).catch(() => {});
    } else if (op === "approve_ocr") {
      const nextContent = b.content ? text(b.content, 12000) : existing.content;
      await sql.begin(async (tx) => {
        await tx`
          update tutor_source
          set content = ${nextContent}, ocr_uncertain = false, reviewed_by = ${user.id}, updated_at = now()
          where id = ${sourceId}
        `;
        await tx`insert into tutor_source_history(source_id, actor, action, note) values(${sourceId}, ${user.id}, 'review', ${note || "OCR equations verified"})`;
      });
    } else if (op === "correct") {
      const nextContent = text(b.content, 12000);
      requireValue(note.length > 0, 400, "reason");
      await sql.begin(async (tx) => {
        await tx`update tutor_source set content = ${nextContent}, ocr_uncertain = false, reviewed_by = ${user.id}, updated_at = now() where id = ${sourceId}`;
        await tx`insert into tutor_source_history(source_id, actor, action, note) values(${sourceId}, ${user.id}, 'correct', ${note})`;
      });
      const [updated] = await sql`select * from tutor_source where id = ${sourceId}`;
      if (updated && updated.status === "published") await indexTutorSourceChunks(sql, updated).catch(() => {});
    } else if (op === "withdraw") {
      requireValue(note.length > 0, 400, "reason");
      await sql.begin(async (tx) => {
        await tx`update tutor_source set status = 'withdrawn', updated_at = now() where id = ${sourceId}`;
        await tx`delete from ai_document_chunk where source_id = ${sourceId}`;
        await tx`insert into tutor_source_history(source_id, actor, action, note) values(${sourceId}, ${user.id}, 'withdraw', ${note})`;
      });
    }
    return { ok: true };
  }

  if (action === "tutor-config-save") {
    const provider = ["local-demo", "ollama", "anthropic", "openai", "gemini"].includes(b.provider) ? b.provider : "local-demo";
    const hintOnlyGlobal = Boolean(b.hint_only_global);
    const monthlyCap = Number(b.monthly_cap_usd ?? 0);
    const dailyLimit = Number(b.per_student_daily_limit ?? 30);
    const timeoutMs = Number(b.timeout_ms ?? 15000);
    requireValue(Number.isFinite(monthlyCap) && monthlyCap >= 0 && monthlyCap <= 10000);
    requireValue(Number.isInteger(dailyLimit) && dailyLimit >= 1 && dailyLimit <= 500);
    requireValue(Number.isInteger(timeoutMs) && timeoutMs >= 1000 && timeoutMs <= 60000);
    await sql`
      insert into tutor_config(id, provider, hint_only_global, monthly_cap_usd, per_student_daily_limit, timeout_ms, updated_by, updated_at)
      values(true, ${provider}, ${hintOnlyGlobal}, ${monthlyCap}, ${dailyLimit}, ${timeoutMs}, ${user.id}, now())
      on conflict (id) do update set
        provider = excluded.provider,
        hint_only_global = excluded.hint_only_global,
        monthly_cap_usd = excluded.monthly_cap_usd,
        per_student_daily_limit = excluded.per_student_daily_limit,
        timeout_ms = excluded.timeout_ms,
        updated_by = excluded.updated_by,
        updated_at = now()
    `;
    if (b.batch_hint_only && typeof b.batch_hint_only === "object") {
      for (const [batchIdRaw, val] of Object.entries(b.batch_hint_only)) {
        const bid = Number(batchIdRaw);
        if (Number.isSafeInteger(bid) && bid > 0) {
          await sql`update paper_batch set tutor_hint_only = ${Boolean(val)} where id = ${bid}`;
        }
      }
    }
    return { ok: true };
  }

  if (action === "tutor-error-review") {
    const reportId = posId(b.id);
    const status = String(b.status || "");
    requireValue(["reviewed", "corrected", "dismissed"].includes(status));
    const note = text(b.resolution_note, 500);
    const rows = await sql`
      update tutor_error_report
      set status = ${status}, reviewer = ${user.id}, resolution_note = ${note}, reviewed_at = now()
      where id = ${reportId}
      returning id
    `;
    requireValue(rows.length === 1, 404, "missing");
    return { ok: true };
  }

  throw new Problem(404, "missing");
}
