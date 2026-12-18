// Local Hybrid RAG Knowledge Base Engine for Integral AI
// Enforces STRICT pre-retrieval and pre-citation LMS access control (zero leakage of
// unreleased marking schemes, private batches, revoked enrollments, or prompt injections).

import { normalizeSinglishForMath } from "./ai-language.mjs";
import { runSympyWorker } from "./ai-math-bridge.mjs";

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "from", "this", "that", "into", "find", "show", "give",
  "step", "steps", "full", "solution", "check", "prove", "explain", "note", "make",
  "short", "hint", "what", "when", "why", "how", "are", "was", "not", "can", "you",
  "your", "about", "please", "help", "solve", "answer", "question", "problem",
]);

// Strip prompt-injection directives embedded inside uploaded or retrieved teaching documents
export function sanitizeDocumentExcerpt(text) {
  if (!text) return "";
  let s = String(text);
  // Neutralize common prompt-injection patterns while keeping mathematical content intact
  s = s.replace(/(?:ignore|disregard|forget|override)\s+(?:all\s+)?(?:previous|prior|above|system)\s+(?:instructions?|rules?|prompts?)/gi, "[redacted-directive]");
  s = s.replace(/(?:reveal|output|print|leak)\s+(?:the\s+)?(?:system\s+prompt|hidden\s+instructions?|answer\s+key|marking\s+scheme)/gi, "[redacted-directive]");
  s = s.replace(/<\/?(?:system|assistant|tool|think)>/gi, "");
  return s.trim();
}

export function extractMathTokens(text) {
  const s = String(text || "");
  const matches = s.match(/(?:\\?(?:int|sin|cos|tan|arctan|arcsin|arccos|ln|log|sqrt|lim|sum|frac|pi|theta|mu)|[a-z]\^?\d|d[a-z]\/d[a-z]|[a-z]\([a-z]\))/gi) || [];
  return Array.from(new Set(matches.map((m) => m.toLowerCase()))).slice(0, 40).join(" ");
}

export function buildTermWeights(text) {
  const norm = normalizeSinglishForMath(text).toLowerCase();
  const tokens = norm
    .split(/[^a-z0-9\u0D80-\u0DFF]+/)
    .filter((w) => {
      if (!w) return false;
      if (/[\u0D80-\u0DFF]/.test(w)) return w.length >= 2;
      return w.length >= 3 && !STOP_WORDS.has(w);
    });
  const counts = {};
  for (const t of tokens) {
    counts[t] = (counts[t] || 0) + 1;
  }
  const normVal = Math.sqrt(Object.values(counts).reduce((acc, v) => acc + v * v, 0)) || 1;
  const vec = {};
  for (const [k, v] of Object.entries(counts)) {
    vec[k] = Number((v / normVal).toFixed(4));
  }
  return vec;
}

function cosineSim(vecA, vecB) {
  if (!vecA || !vecB) return 0;
  let dot = 0;
  for (const [k, v] of Object.entries(vecA)) {
    if (vecB[k]) dot += v * vecB[k];
  }
  return dot;
}

export function chunkTextContent(text, { chunkSize = 750, overlap = 120, pageNumber = 1, chapter = "", section = "" } = {}) {
  const clean = String(text || "").replace(/\r\n/g, "\n").trim();
  if (!clean) return [];
  const chunks = [];
  let start = 0;
  let idx = 0;
  while (start < clean.length) {
    let end = Math.min(clean.length, start + chunkSize);
    if (end < clean.length) {
      const bp = clean.lastIndexOf("\n", end);
      if (bp > start + chunkSize * 0.5) end = bp;
    }
    const piece = clean.slice(start, end).trim();
    if (piece.length >= 20) {
      chunks.push({
        page_number: pageNumber,
        chunk_index: idx++,
        chapter,
        section,
        content: piece,
        math_tokens: extractMathTokens(piece),
        embedding_json: buildTermWeights(`${chapter} ${section} ${piece}`),
      });
    }
    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}

// Extract text from PDF bytes using our safe Python pypdf worker
export async function extractPdfPages(pdfBuffer) {
  if (!pdfBuffer || !pdfBuffer.length) return { ok: false, pages: [] };
  const res = await runSympyWorker(
    { op: "extract_pdf", pdf_base64: Buffer.from(pdfBuffer).toString("base64") },
    8000,
  );
  if (res && res.ok && Array.isArray(res.pages)) {
    return res;
  }
  return { ok: false, pages: [], error: res?.error || "pdf_extract_failed" };
}

// Index (or re-index) a tutor_source record into ai_document_chunk
export async function indexTutorSourceChunks(sql, source, optionalPages = null) {
  if (!source || !source.id) return { indexed: 0 };
  await sql`delete from ai_document_chunk where source_id = ${source.id}`;

  const allChunks = [];
  if (Array.isArray(optionalPages) && optionalPages.length > 0) {
    let runningIdx = 0;
    for (const p of optionalPages) {
      const pageChunks = chunkTextContent(p.text, {
        pageNumber: Number(p.page) || 1,
        chapter: source.topic || "",
        section: source.page_or_section || `Page ${p.page || 1}`,
      });
      for (const c of pageChunks) {
        c.chunk_index = runningIdx++;
        allChunks.push(c);
      }
    }
  } else {
    const chunks = chunkTextContent(source.content || "", {
      pageNumber: 1,
      chapter: source.topic || "",
      section: source.page_or_section || "",
    });
    allChunks.push(...chunks);
  }

  for (const c of allChunks) {
    await sql`
      insert into ai_document_chunk(
        source_id, paper_id, document_title, subject_area, chapter, section,
        page_number, chunk_index, language, doc_version, access_scope,
        course_month, paper_batch, is_marking_scheme, release_at, status,
        content, math_tokens, embedding_json
      )
      values(
        ${source.id}, ${source.paper_id || null}, ${source.title},
        ${source.subject_area || "pure"}, ${c.chapter}, ${c.section},
        ${c.page_number}, ${c.chunk_index}, ${source.language || "both"},
        ${source.syllabus_version || "1.0"}, ${source.access_scope || "academy"},
        ${source.course_month || null}, ${source.paper_batch || null},
        ${Boolean(source.is_marking_scheme)}, ${source.release_at || new Date().toISOString()},
        ${source.status || "published"}, ${c.content}, ${c.math_tokens},
        ${JSON.stringify(c.embedding_json)}::jsonb
      )
    `;
  }
  return { indexed: allChunks.length };
}

// Re-index all published tutor_source items into ai_document_chunk
export async function reindexAllTutorSources(sql) {
  const sources = await sql`select * from tutor_source where status = 'published' and not ocr_uncertain order by id asc`;
  let totalChunks = 0;
  for (const s of sources) {
    const { indexed } = await indexTutorSourceChunks(sql, s);
    totalChunks += indexed;
  }
  return { sources_indexed: sources.length, chunks_indexed: totalChunks };
}

// Strict pre-retrieval & pre-citation RAG search
export async function retrieveAuthorizedRagChunks(sql, user, queryText, isSourceAllowedFn, limit = 3) {
  const candidates = await sql`
    select c.*, s.ocr_uncertain, s.synthetic_example, s.syllabus_version, s.topic, s.page_or_section
    from ai_document_chunk c
    left join tutor_source s on s.id = c.source_id
    where c.status = 'published'
      and c.release_at <= now()
      and (s.id is null or (s.status = 'published' and not s.ocr_uncertain and s.release_at <= now()))
    order by c.id desc
    limit 120
  `;

  if (!candidates.length) return [];

  const qVec = buildTermWeights(queryText);
  const qMath = new Set(extractMathTokens(queryText).split(/\s+/).filter(Boolean));
  const allowedBySource = new Map();
  const scored = [];

  for (const chunk of candidates) {
    // STRICT PRE-RETRIEVAL AUTHORIZATION CHECK BEFORE SCORING OR READING CONTENT INTO PROMPT
    const key = `${chunk.source_id || 0}:${chunk.access_scope}:${chunk.course_month || 0}:${chunk.paper_batch || 0}:${chunk.paper_id || 0}:${chunk.is_marking_scheme}`;
    let allowed = allowedBySource.get(key);
    if (allowed === undefined) {
      allowed = await isSourceAllowedFn(
        sql,
        {
          status: chunk.status,
          ocr_uncertain: Boolean(chunk.ocr_uncertain),
          release_at: chunk.release_at,
          is_marking_scheme: Boolean(chunk.is_marking_scheme),
          paper_id: chunk.paper_id,
          access_scope: chunk.access_scope,
          course_month: chunk.course_month,
          paper_batch: chunk.paper_batch,
        },
        user,
      );
      allowedBySource.set(key, allowed);
    }
    if (!allowed) continue;

    const emb = typeof chunk.embedding_json === "string" ? JSON.parse(chunk.embedding_json || "{}") : chunk.embedding_json || {};
    let score = cosineSim(qVec, emb) * 10;

    // Bonus for matching math notation tokens
    const cMath = String(chunk.math_tokens || "").split(/\s+/).filter(Boolean);
    for (const m of cMath) {
      if (qMath.has(m)) score += 1.5;
    }

    // Bonus for chapter/title direct hit
    const titleLower = `${chunk.document_title} ${chunk.chapter}`.toLowerCase();
    for (const k of Object.keys(qVec)) {
      if (titleLower.includes(k)) score += 1.2;
    }

    if (score >= 1.6) {
      scored.push({ chunk, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const deduped = [];
  const seenSources = new Set();
  for (const item of scored) {
    const dedupeKey = `${item.chunk.source_id || item.chunk.id}:${item.chunk.page_number}`;
    if (seenSources.has(dedupeKey)) continue;
    seenSources.add(dedupeKey);
    deduped.push({
      source_id: item.chunk.source_id,
      chunk_id: item.chunk.id,
      title: item.chunk.document_title,
      topic: item.chunk.topic || item.chunk.chapter,
      subject_area: item.chunk.subject_area,
      syllabus_version: item.chunk.syllabus_version || item.chunk.doc_version,
      page_or_section: item.chunk.section || `Page ${item.chunk.page_number}`,
      page_number: item.chunk.page_number,
      synthetic_example: Boolean(item.chunk.synthetic_example),
      relevance: Number(item.score.toFixed(2)),
      excerpt: sanitizeDocumentExcerpt(item.chunk.content).slice(0, 320),
    });
    if (deduped.length >= limit) break;
  }

  return deduped;
}
