// Integral Academy — Local Apache-2.0 Sinhala Neural Machine Translation Bridge (MADLAD-400-3B-MT INT8)
// Runs on CPU via CTranslate2 so Ollama GPU VRAM stays 100% dedicated to Qwen3 4B mathematical reasoning.
// Preserves Markdown layout, LaTeX equations ($...$ and $$...$$), citations, and Sri Lankan A/L glossary terminology!

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const WORKER_SCRIPT = path.resolve(process.cwd(), "server", "translate-worker.py");
const DEFAULT_PYTHON = process.env.PYTHON_BIN || "python";

let workerProc = null;
let workerBuffer = "";
let nextReqId = 1;
const pending = new Map();
let availabilityCache = null;

function resolveModelDir() {
  const envDir = (process.env.IA_SINHALA_NMT_DIR || "").trim();
  if (envDir && fs.existsSync(path.join(envDir, "model.bin"))) return envDir;
  const localApp = process.env.LOCALAPPDATA || process.env.HOME || "";
  return path.join(localApp, "IntegralAcademy", "models", "madlad400-3b-mt-ct2-int8");
}

export function isLocalSinhalaNmtInstalled() {
  if (availabilityCache !== null) return availabilityCache;
  const dir = resolveModelDir();
  const ok = fs.existsSync(path.join(dir, "model.bin")) && fs.existsSync(path.join(dir, "spiece.model"));
  if (ok) availabilityCache = true;
  return ok;
}

export function resetSinhalaNmtCache() {
  availabilityCache = null;
}

function ensureWorker() {
  if (workerProc && !workerProc.killed && workerProc.exitCode === null) return workerProc;
  const child = spawn(DEFAULT_PYTHON, ["-u", WORKER_SCRIPT], {
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true,
    env: { ...process.env, PYTHONUTF8: "1" },
  });
  workerProc = child;
  workerBuffer = "";

  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    workerBuffer += chunk;
    let idx;
    while ((idx = workerBuffer.indexOf("\n")) !== -1) {
      const line = workerBuffer.slice(0, idx).trim();
      workerBuffer = workerBuffer.slice(idx + 1);
      if (!line) continue;
      try {
        const msg = JSON.parse(line);
        const entry = pending.get(msg.id);
        if (entry) {
          clearTimeout(entry.timer);
          pending.delete(msg.id);
          entry.resolve(msg);
        }
      } catch {
        // Ignore stray non-JSON stdout
      }
    }
  });

  child.on("exit", () => {
    for (const [, entry] of pending) {
      clearTimeout(entry.timer);
      entry.resolve({ ok: false, error: "Translation worker exited" });
    }
    pending.clear();
    if (workerProc === child) workerProc = null;
  });

  return child;
}

function sendWorkerRequest(payload, timeoutMs = 90000) {
  return new Promise((resolve) => {
    const id = nextReqId++;
    let child;
    try {
      child = ensureWorker();
    } catch (err) {
      return resolve({ ok: false, error: err?.message || "Failed to start translate worker" });
    }
    const timer = setTimeout(() => {
      pending.delete(id);
      // Kill a timed-out CPU NMT worker immediately so it NEVER jams subsequent requests in queue!
      try {
        child.kill();
      } catch {
        // ignore
      }
      if (workerProc === child) workerProc = null;
      resolve({ ok: false, error: "Local Sinhala NMT timeout" });
    }, timeoutMs);
    pending.set(id, { resolve, timer });
    try {
      child.stdin.write(JSON.stringify({ ...payload, id }) + "\n");
    } catch (err) {
      clearTimeout(timer);
      pending.delete(id);
      resolve({ ok: false, error: err?.message || "Failed to write to translate worker" });
    }
  });
}

// Protect inline LaTeX ($...$), citations ([Source #...]), and specialized A/L Combined Maths terms
// using [M0] / [T0] bracket placeholders that MADLAD-400 preserves bit-for-bit!
const SPECIALIZED_TERM_LOCKS = [
  [/\bfirst\s+principles\b/gi, "මූලික සිද්ධාන්ත (first principles)"],
  [/\bdifference\s+quotient\b/gi, "වෙනස්වීම් අනුපාතය (difference quotient)"],
  [/\bbinomial\s+expansion\b/gi, "ද්විපද ප්‍රසාරණය (binomial expansion)"],
  [/\bcompleting\s+the\s+square\b/gi, "වර්ග පූර්ණ කිරීම (completing the square)"],
  [/\bquadratic\s+equations?\b/gi, "ද්විඝාත සමීකරණය (quadratic equation)"],
  [/\bquadratic\s+functions?\b/gi, "ද්විඝාත ශ්‍රිතය (quadratic function)"],
  [/\bdiscriminants?\b/gi, "විවේචකය (discriminant)"],
  [/\breal\s+roots?\b/gi, "තාත්වික මූල (real roots)"],
  [/\btrigonometric\s+substitution\b/gi, "ත්‍රිකෝණමිතික ආදේශය (trigonometric substitution)"],
  [/\bNewton(?:'s|’s)\s+first\s+law\b/gi, "නිව්ටන්ගේ පළමු නියමය (Newton's first law)"],
  [/\bNewton(?:'s|’s)\s+second\s+law\b/gi, "නිව්ටන්ගේ දෙවන නියමය (Newton's second law)"],
  [/\bground\s+reference\s+frame\b|\binertial\s+reference\s+frame\b/gi, "පොළොවට සාපේක්ෂ රාමුව (ground reference frame)"],
  [/\breference\s+frame\b/gi, "නිර්දේශ රාමුව (reference frame)"],
  [/\binertia\b/gi, "අවස්ථිතිය (inertia)"],
  [/\bgradients?\b|\bslopes?\b/gi, "අනුක්‍රමණය (gradient)"],
  [/\btangent\s+lines?\b/gi, "ස්පර්ශක රේඛාව (tangent line)"],
  [/\btangents?\b/gi, "ස්පර්ශකය (tangent)"],
  [/\bsecant\s+lines?\b|\bsecants?\b/gi, "ඡේදකය (secant)"],
  [/\bparabolas?\b/gi, "පරාවලය (parabola)"],
  [/\bx-axis\b/gi, "x-අක්ෂය"],
  [/\by-axis\b/gi, "y-අක්ෂය"],
  [/\bindefinite\s+integrals?\b/gi, "අනිශ්චිත අනුකලනය (indefinite integral)"],
  [/\bdefinite\s+integrals?\b/gi, "නිශ්චිත අනුකලනය (definite integral)"],
  [/\bconstant\s+of\s+integration\b/gi, "අනුකලන නියතය (constant of integration)"],
  [/\bintegration\s+by\s+parts\b/gi, "කොටස් අනුකලනය (integration by parts)"],
  [/\bu-substitution\b|\bsubstitution\s+method\b/gi, "ආදේශ ක්‍රමය (substitution)"],
  [/\bstationary\s+points?\b/gi, "ස්ථාවර ලක්ෂ්‍ය (stationary points)"],
  [/\blocal\s+maximum\b/gi, "ස්ථානීය උපරිමය (local maximum)"],
  [/\blocal\s+minimum\b/gi, "ස්ථානීය අවමය (local minimum)"],
  [/\bunit\s+circle\b/gi, "ඒකක වෘත්තය (unit circle)"],
  [/\bcentripetal\s+acceleration\b/gi, "කේන්ද්‍රාභිසාරී ත්වරණය (centripetal acceleration)"],
  [/\bcentripetal\s+force\b/gi, "කේන්ද්‍රාභිසාරී බලය (centripetal force)"],
  [/\bvertical\s+circle\b|\bvertical\s+circular\s+path\b/gi, "සිරස් වෘත්තය (vertical circle)"],
  [/\binextensible\s+string\b/gi, "ඇදිය නොහැකි තන්තුව (inextensible string)"],
  [/\btension\b/gi, "ආතතිය (tension)"],
  [/\bantiderivatives?\b/gi, "ප්‍රතිව්‍යුත්පන්නය (antiderivative)"],
  [/\bdifferentiation\b/gi, "අවකලනය (differentiation)"],
  [/\bderivatives?\b/gi, "අවකලජය (derivative)"],
  [/\bfunctions?\b/gi, "ශ්‍රිතය (function)"],
  [/\bintegrating\b/gi, "අනුකලනය කිරීම"],
  [/\bintegrate\b/gi, "අනුකලනය කරන්න"],
  [/\bintegration\b/gi, "අනුකලනය (integration)"],
  [/\bintegrals?\b/gi, "අනුකලනය"],
  [/\bscalar\s+quantit(?:y|ies)\b/gi, "අදිශ රාශියක් (scalar)"],
  [/\bvector\s+quantit(?:y|ies)\b/gi, "දෛශික රාශියක් (vector)"],
];

function protectInlineMathForNmt(text, lockSpecializedTerms = false) {
  const blocks = [];
  const stash = (match, prefix = "M") => {
    const idx = blocks.length;
    const token = `[${prefix}${idx}]`;
    blocks.push({ token, original: match, idx, prefix });
    return token;
  };
  let out = String(text || "");
  out = out.replace(/(?<!\\)\$[^$\n]+?\$/g, (m) => stash(m, "M"));
  out = out.replace(/\[Source\s*#\d+:[^\]]+\]/gi, (m) => stash(m, "M"));
  if (lockSpecializedTerms) {
    for (const [re, siTerm] of SPECIALIZED_TERM_LOCKS) {
      out = out.replace(re, () => stash(siTerm, "T"));
    }
  }
  return { protectedText: out.replace(/\s{2,}/g, " ").trim(), blocks };
}

function restoreInlineMathFromNmt(text, blocks) {
  let out = String(text || "");
  for (const b of blocks) {
    const re = new RegExp(`\\[\\s*${b.prefix}\\s*${b.idx}\\s*\\]`, "gi");
    if (re.test(out)) {
      out = out.replace(re, b.original);
    }
  }
  return out;
}

// Deterministic Sri Lankan G.C.E. A/L Combined Mathematics terminology alignment on Sinhala NMT output
// Fixes generic everyday dictionary translations into authentic NIE A/L Combined Mathematics vocabulary!
export function applySriLankanMathTerminology(sinhalaText, sourceEnglish = "") {
  let s = String(sinhalaText || "");
  const en = String(sourceEnglish || "").toLowerCase();

  // Fix common generic NMT literalisms in Combined Mathematics context
  if (/\b(?:indefinite\s+integral|constant\s+of\s+integration)\b/.test(en)) {
    s = s.replace(/අනිශ්චිත\s+අනුකලන(?:ය)?\s+නියතය/g, "අනුකලන නියතය");
    s = s.replace(/අවිනිශ්චිත\s+අනුකලන/g, "අනිශ්චිත අනුකලන");
    s = s.replace(/ඒකාබද්ධ\s+කිරීමේ\s+නියතය/g, "අනුකලන නියතය");
  }
  if (/\b(?:differentiati|derivative)\b/.test(en)) {
    s = s.replace(/වෙනස්\s+කිරීමේ\s+සංගුණකය/g, "අවකලජය");
    s = s.replace(/ව්‍යුත්පන්නය\s*\(ව්‍යුත්පන්නය\)/g, "ව්‍යුත්පන්නය");
  }
  if (/\b(?:integrat|integral)\b/.test(en)) {
    s = s.replace(/ඒකාබද්ධ\s+කිරීම/g, "අනුකලනය");
    s = s.replace(/ඒකාබද්ධතාව/g, "අනුකලනය");
  }
  if (/\bconstant\s+term\b/.test(en)) {
    s = s.replace(/ස්ථාවර\s+කාල\s+සීමාව(?:ක්)?/g, "නියත පදය");
    s = s.replace(/නිශ්චිත\s+කාල\s+සීමාව(?:ක්)?/g, "නියත පදය");
  }
  if (/\bgraph\b/.test(en)) {
    s = s.replace(/ග්‍රැෆික්\s+එකක/g, "ප්‍රස්තාරයක");
    s = s.replace(/ග්‍රැෆික්/g, "ප්‍රස්තාරය");
  }
  if (/\barea\b/.test(en) && /\b(?:graph|curve|axis|displacement|integral)\b/.test(en)) {
    s = s.replace(/ප්රදේශය/g, "වර්ගඵලය").replace(/ප්‍රදේශය/g, "වර්ගඵලය");
    s = s.replace(/ප්රදේශවල/g, "වර්ගඵලවල").replace(/ප්‍රදේශවල/g, "වර්ගඵලවල");
  }
  if (/\bdisplacement\b/.test(en)) {
    s = s.replace(/ආසන්නතාවය/g, "විස්ථාපනය");
    s = s.replace(/ස්ථානගත\s+වීම/g, "විස්ථාපනය");
    s = s.replace(/විස්ථාපන\s+කිරීම/g, "විස්ථාපනය");
  }
  if (/\bvelocity\b/.test(en) && !/\bspeed\b/.test(en)) {
    // Only refine "වේග-කාල" -> "ප්‍රවේග-කාල" when discussing velocity-time graphs
    s = s.replace(/වේග[\s-]කාල\s+ප්‍රස්තාර/g, "ප්‍රවේග-කාල ප්‍රස්තාර");
  }
  if (/\bstationary\s+point/i.test(en)) {
    s = s.replace(/ස්ථාවර\s+ලක්ෂ්‍ය(?!\s*\(stationary points\))/g, "ස්ථාවර ලක්ෂ්‍ය (stationary points)");
    s = s.replace(/නිශ්චල\s+ලක්ෂ්‍ය/g, "ස්ථාවර ලක්ෂ්‍ය");
  }
  if (/\blocal\s+maximum\b/.test(en)) {
    s = s.replace(/දේශීය\s+උපරිම(?:ය)?/g, "ස්ථානීය උපරිමය (local maximum)");
  }
  if (/\blocal\s+minimum\b/.test(en)) {
    s = s.replace(/දේශීය\s+අවම(?:ය)?/g, "ස්ථානීය අවමය (local minimum)");
  }
  if (/\btension\b/.test(en)) {
    s = s.replace(/මානසික\s+ආතතිය/g, "ආතතිය");
  }
  if (/\bunit\s+circle\b/.test(en)) {
    s = s.replace(/ඒකක\s+රවුම/g, "ඒකක වෘත්තය");
  }
  // Remove any accidental "ප්‍රතිපත්තිය" for positive direction & guard against animal/hill mistranslations
  if (/\bpositive\b/.test(en)) {
    s = s.replace(/ප්‍රතිපත්තිය/g, "ධන දිශාව");
  }
  if (/\bforce\b/.test(en)) {
    s = s.replace(/බල්ලෙක්|බළලෙක්/g, "බලයක්");
  }
  if (/\bgradient\b|\bslope\b/.test(en)) {
    s = s.replace(/කඳු(?:වක්|ව)?/g, "අනුක්‍රමණය");
  }
  if (/\bfunction\b/.test(en)) {
    s = s.replace(/කාර්යයන්/g, "ශ්‍රිත").replace(/කාර්යයක්/g, "ශ්‍රිතයක්");
  }
  // Repair known literal NMT artifacts that can occur on local fallback
  s = s
    .replace(/ගෑස්\s*පඩි\s*පෙළ/g, "ත්වරක පැඩලය (accelerator pedal)")
    .replace(/ඔබ\s+එය\s+කැඳවා\s+ලෙස/g, "ඔබ කියන විදිහට")
    .replace(/අවාකලාන(?:ය)?|අවකලාන(?:ය)?/g, "අවකලනය");
  return s;
}

// Pre-lock exact Sri Lankan A/L Sinhala math terms before Sinhala -> English NMT so Qwen3 receives exact math meaning
const SINHALA_TO_EN_TERM_LOCKS = [
  [/ද්විඝාත\s+සමීකරණ(?:ය|යක|යක්)?/g, "quadratic equation"],
  [/විවේචක(?:ය|යක්)?/g, "discriminant"],
  [/තාත්වික\s+මූල(?:යන්|යක්)?/g, "real roots"],
  [/වර්ග\s+පූර්ණ\s+කිරීම(?:ේ\s+ක්‍රමය)?/g, "completing the square"],
  [/මූලික\s+සිද්ධාන්ත/g, "first principles"],
  [/අනුක්‍රමණ(?:ය|යක්)?/g, "gradient"],
  [/ස්පර්ශක(?:ය|යක්)?/g, "tangent"],
  [/ශ්‍රිත(?:ය|යක්|යක)?/g, "function"],
  [/අවකලජ(?:ය|යක්)?/g, "derivative"],
  [/අවස්ථිති(?:ය|යක්)?/g, "inertia"],
  [/සිරස්\s+වෘත්ත(?:ය|යක)?/g, "vertical circle"],
  [/අනිශ්චිත\s+අනුකලන(?:ය|යකදී|යේදී|යක)?/g, "indefinite integral"],
  [/නිශ්චිත\s+අනුකලන(?:ය|යකදී|යේදී|යක)?/g, "definite integral"],
  [/කොටස්\s+අනුකලන(?:ය|යෙන්)?/g, "integration by parts"],
  [/අනුකලන\s+නියත(?:ය|යක්)?/g, "constant of integration"],
  [/අනුකලන(?:ය|යකදී|යේදී)?/g, "integration"],
  [/අවකලන(?:ය|යකදී|යේදී)?/g, "differentiation"],
  [/ඒකාකාර\s+වෘත්ත\s+චලිත(?:ය|යේදී)?/g, "uniform circular motion"],
  [/වේගයේ\s+විශාලත්ව(?:ය|යක්)?/g, "magnitude of speed"],
  [/කේන්ද්‍රාභිසාරී\s+ත්වරණ(?:ය|යක්)?/g, "centripetal acceleration"],
  [/ත්වරණ(?:ය|යක්)?/g, "acceleration"],
  [/විස්ථාපන(?:ය|යක්)?/g, "displacement"],
  [/ප්‍රවේග(?:ය|යක්)?/g, "velocity"],
  [/ඒකක\s+වෘත්ත(?:ය|යෙන්)?/g, "unit circle"],
  [/ස්ථාවර\s+ලක්ෂ්‍ය/g, "stationary points"],
];

// Translate Sinhala prompt -> clean English for Qwen3 + SymPy mathematical reasoning
export async function translateSinhalaToEnglish(sinhalaPrompt) {
  if (!isLocalSinhalaNmtInstalled()) return { ok: false, text: sinhalaPrompt };
  let raw = String(sinhalaPrompt || "").trim();
  if (!raw) return { ok: true, text: "" };

  const termBlocks = [];
  for (const [re, enTerm] of SINHALA_TO_EN_TERM_LOCKS) {
    raw = raw.replace(re, () => {
      const idx = termBlocks.length;
      const token = `[E${idx}]`;
      termBlocks.push({ prefix: "E", idx, original: enTerm });
      return token;
    });
  }

  const { protectedText, blocks } = protectInlineMathForNmt(raw, false);
  const res = await sendWorkerRequest({ op: "translate", lines: [protectedText], target: "en", beam_size: 2, max_len: 256 }, 60000);
  if (!res.ok || !Array.isArray(res.translations) || !res.translations[0]) {
    return { ok: false, text: sinhalaPrompt, error: res.error };
  }
  const restored = restoreInlineMathFromNmt(res.translations[0], [...blocks, ...termBlocks]);
  return { ok: true, text: restored, latencyMs: res.latency_ms || 0, model: res.model };
}

// Translate structured Markdown + LaTeX English math explanation -> clean natural Sinhala
// Preserves ALL $$...$$ display math blocks, inline $...$ math, headings, and bullet structure!
export async function translateMathMarkdownToSinhala(markdownText) {
  if (!isLocalSinhalaNmtInstalled()) return { ok: false, text: markdownText };
  const src = String(markdownText || "").trim();
  if (!src) return { ok: true, text: "" };

  // Split by display-math blocks $$...$$ first so display equations NEVER enter the translator
  const segments = [];
  const displayRe = /(\$\$[\s\S]*?\$\$)/g;
  let last = 0;
  let m;
  while ((m = displayRe.exec(src)) !== null) {
    if (m.index > last) segments.push({ type: "text", content: src.slice(last, m.index) });
    segments.push({ type: "math", content: m[1] });
    last = m.index + m[0].length;
  }
  if (last < src.length) segments.push({ type: "text", content: src.slice(last) });

  // Break text segments into logical lines preserving Markdown prefixes (### , - , * , 1. )
  const jobs = [];
  const plan = [];

  for (const seg of segments) {
    if (seg.type === "math") {
      plan.push({ type: "raw", content: seg.content });
      continue;
    }
    const lines = seg.content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      if (!trimmed || /^---+$/.test(trimmed)) {
        plan.push({ type: "raw", content: line });
        continue;
      }
      // Preserve Markdown heading or list prefix
      const prefixMatch = line.match(/^(\s*(?:#{1,4}\s+|[-*•]\s+|\d+[.)]\s+))(.*)$/);
      const prefix = prefixMatch ? prefixMatch[1] : "";
      const body = (prefixMatch ? prefixMatch[2] : line).trim();

      // Strip bold markers around short labels cleanly or keep prose clean
      const cleanBody = body.replace(/\*\*(.+?)\*\*/g, "$1");
      // If line is purely an equation or symbol, keep untouched
      if (!/[a-zA-Z]{2,}/.test(cleanBody.replace(/\\[a-zA-Z]+/g, ""))) {
        plan.push({ type: "raw", content: line });
        continue;
      }

      const { protectedText, blocks } = protectInlineMathForNmt(cleanBody, true);
      const jobIndex = jobs.length;
      jobs.push(protectedText);
      plan.push({ type: "job", jobIndex, prefix, blocks, sourceEn: cleanBody });
    }
  }

  if (jobs.length === 0) {
    return { ok: true, text: src, latencyMs: 0, model: "madlad400-3b-mt-ct2-int8" };
  }

  const res = await sendWorkerRequest(
    { op: "translate", lines: jobs, target: "si", beam_size: 1, max_len: 320 },
    25000,
  );
  if (!res.ok || !Array.isArray(res.translations)) {
    return { ok: false, text: src, error: res.error };
  }

  const rebuilt = [];
  for (const item of plan) {
    if (item.type === "raw") {
      rebuilt.push(item.content);
    } else {
      const translated = res.translations[item.jobIndex] || item.sourceEn;
      const withMath = restoreInlineMathFromNmt(translated, item.blocks);
      const aligned = applySriLankanMathTerminology(withMath, item.sourceEn);
      rebuilt.push(item.prefix + aligned);
    }
  }

  return {
    ok: true,
    text: rebuilt.join("\n").replace(/\n{3,}/g, "\n\n").trim(),
    latencyMs: res.latency_ms || 0,
    model: res.model || "madlad400-3b-mt-ct2-int8",
  };
}

export async function pingLocalSinhalaNmt() {
  if (!isLocalSinhalaNmtInstalled()) {
    return { ok: false, available: false, loaded: false, model: "madlad400-3b-mt-ct2-int8", modelDir: resolveModelDir() };
  }
  return sendWorkerRequest({ op: "ping" }, 15000);
}
