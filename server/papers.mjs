import { PNG } from "pngjs";
import { Problem, requireValue, text } from "./accounts.mjs";
import { getStudentMonthlyBadges } from "./daily-question.mjs";

const posId = (v) => {
  const n = Number(v);
  requireValue(Number.isSafeInteger(n) && n > 0);
  return n;
};

export function colomboTimestamp(raw) {
  const value = text(raw, 40);
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value)
    ? value + "+05:30"
    : value;
  const parsed = new Date(normalized);
  requireValue(!Number.isNaN(parsed.getTime()), 400, "invalid");
  return parsed.toISOString();
}

export function pdfBytes(base64) {
  requireValue(typeof base64 === "string" && base64.length > 0 && base64.length <= 11000000, 400, "pdf");
  const buf = Buffer.from(base64, "base64");
  requireValue(
    buf.length >= 16 &&
      buf.length <= 8 * 1024 * 1024 &&
      buf.subarray(0, 5).toString("ascii") === "%PDF-",
    400,
    "pdf",
  );
  return buf;
}

export function safePdfName(raw, fallback = "document.pdf") {
  const clean = String(raw || fallback)
    .replace(/[^A-Za-z0-9._ ]+/g, "")
    .trim()
    .slice(0, 80);
  if (!clean) return fallback;
  return clean.toLowerCase().endsWith(".pdf") ? clean : clean + ".pdf";
}

export function profileImageBytes(base64, mime) {
  requireValue(typeof base64 === "string" && base64.length > 0 && base64.length <= 2800000, 400, "image");
  const buf = Buffer.from(base64, "base64");
  requireValue(buf.length >= 33 && buf.length <= 2000000, 400, "image");
  if (buf.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) {
    requireValue(buf.readUInt32BE(16) * buf.readUInt32BE(20) <= 4000000, 400, "image");
    try {
      return { bytes: PNG.sync.write(PNG.sync.read(buf)), mime: "image/png" };
    } catch {
      throw new Problem(400, "image");
    }
  }
  if (
    (mime === "image/jpeg" || mime === "image/jpg" || !mime) &&
    buf[0] === 0xff &&
    buf[1] === 0xd8 &&
    buf[2] === 0xff &&
    buf[buf.length - 2] === 0xff &&
    buf[buf.length - 1] === 0xd9
  ) {
    return { bytes: buf, mime: "image/jpeg" };
  }
  throw new Problem(400, "image");
}

function parseMarkValue(statusRaw, scoreRaw, maxMarks) {
  const status = String(statusRaw || "").trim().toLowerCase();
  requireValue(["scored", "absent", "exempt", "ungraded"].includes(status), 400, "invalid");
  if (status !== "scored") {
    return { status, score: null };
  }
  requireValue(
    scoreRaw !== "" && scoreRaw !== null && scoreRaw !== undefined,
    400,
    "invalid",
  );
  const num = Number(scoreRaw);
  requireValue(
    Number.isFinite(num) && num >= 0 && num <= Number(maxMarks),
    400,
    "invalid",
  );
  return { status: "scored", score: Math.round(num * 100) / 100 };
}

function parseCsvLines(rawCsv) {
  requireValue(typeof rawCsv === "string" && rawCsv.trim().length > 0 && rawCsv.length <= 450000, 400, "invalid");
  const lines = rawCsv
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  requireValue(lines.length > 0 && lines.length <= 2000, 400, "invalid");
  const firstCols = lines[0].split(",").map((c) => c.trim().toLowerCase());
  const hasHeader =
    firstCols[0] === "student_id" ||
    firstCols[0] === "login" ||
    firstCols[0] === "account_id";
  const dataLines = hasHeader ? lines.slice(1) : lines;
  return dataLines.map((line, idx) => ({
    rowNumber: idx + (hasHeader ? 2 : 1),
    cols: line.split(",").map((c) => c.trim()),
  }));
}

async function evaluateCsv(sql, paperId, rawCsv) {
  const [paperRow] = await sql`select id, max_marks, title from paper where id = ${paperId}`;
  requireValue(paperRow, 404, "missing");
  const parsedLines = parseCsvLines(rawCsv);
  const students = await sql`select id, login, name from account where role = 'student' and verified`;
  const byLogin = new Map(students.map((s) => [String(s.login).toUpperCase(), s]));
  const existing = await sql`select student, status, score from paper_mark where paper = ${paperId}`;
  const existingMap = new Map(existing.map((m) => [String(m.student), m]));

  const seenCounts = new Map();
  for (const item of parsedLines) {
    const login = (item.cols[0] || "").toUpperCase();
    if (login) seenCounts.set(login, (seenCounts.get(login) || 0) + 1);
  }

  const rows = [];
  for (const item of parsedLines) {
    const login = (item.cols[0] || "").toUpperCase();
    const rawSecond = item.cols[1] ?? "";
    const rawThird = item.cols[2] ?? "";
    const rawFourth = item.cols[3] ?? "";

    const errors = [];
    const student = byLogin.get(login);
    if (!login) errors.push("Missing student ID");
    else if (!student) errors.push("Unknown verified student ID");

    const duplicate = Boolean(login && (seenCounts.get(login) || 0) > 1);
    if (duplicate) errors.push("Duplicate student ID in CSV");

    let status = "";
    let score = null;
    let note = "";

    const secondLower = rawSecond.toLowerCase();
    if (["scored", "absent", "exempt", "ungraded"].includes(secondLower)) {
      status = secondLower;
      if (status === "scored") {
        if (rawThird === "") {
          errors.push("Missing numeric score");
        } else {
          const n = Number(rawThird);
          if (!Number.isFinite(n) || n < 0 || n > Number(paperRow.max_marks)) {
            errors.push(`Score must be between 0 and ${paperRow.max_marks}`);
          } else {
            score = Math.round(n * 100) / 100;
          }
        }
        note = rawFourth.slice(0, 300);
      } else {
        note = (rawFourth || rawThird).slice(0, 300);
      }
    } else if (rawSecond === "") {
      status = "ungraded";
      note = rawThird.slice(0, 300);
    } else {
      const n = Number(rawSecond);
      if (!Number.isFinite(n) || n < 0 || n > Number(paperRow.max_marks)) {
        errors.push(`Invalid mark or status "${rawSecond}"`);
      } else {
        status = "scored";
        score = Math.round(n * 100) / 100;
        note = rawThird.slice(0, 300);
      }
    }

    const prev = student ? existingMap.get(String(student.id)) : undefined;
    rows.push({
      rowNumber: item.rowNumber,
      login,
      student_id: student ? String(student.id) : null,
      student_name: student?.name || "",
      status,
      score,
      note,
      duplicate,
      valid: errors.length === 0,
      errors,
      change: prev ? "correction" : "new",
      old_status: prev?.status ?? null,
      old_score: prev?.score !== null && prev?.score !== undefined ? Number(prev.score) : null,
    });
  }

  return {
    paper_id: paperRow.id,
    paper_title: paperRow.title,
    max_marks: Number(paperRow.max_marks),
    total: rows.length,
    valid_count: rows.filter((r) => r.valid).length,
    invalid_count: rows.filter((r) => !r.valid).length,
    duplicate_count: rows.filter((r) => r.duplicate).length,
    rows,
  };
}

function parseTopicMarks(raw, maxMarks, status) {
  if (raw === undefined || raw === null) return null;
  requireValue(Array.isArray(raw), 400, "invalid");
  if (raw.length === 0) return [];
  requireValue(status === "scored", 400, "invalid");
  requireValue(raw.length <= 20, 400, "invalid");

  const seen = new Set();
  const list = [];
  let availSum = 0;
  for (const item of raw) {
    requireValue(item && typeof item === "object", 400, "invalid");
    const topic = text(item.topic, 80);
    const key = topic.toLowerCase();
    requireValue(!seen.has(key), 400, "invalid");
    seen.add(key);

    const available = Number(item.available);
    const earned = Number(item.earned);
    requireValue(Number.isFinite(available) && available > 0 && available <= maxMarks, 400, "invalid");
    requireValue(Number.isFinite(earned) && earned >= 0 && earned <= available, 400, "invalid");

    const roundedAvail = Math.round(available * 100) / 100;
    const roundedEarned = Math.round(earned * 100) / 100;
    availSum += roundedAvail;
    list.push({ topic, earned: roundedEarned, available: roundedAvail });
  }
  requireValue(availSum <= Number(maxMarks) + 0.001, 400, "invalid");
  return list;
}

async function saveMarkRow(tx, { paperId, studentId, status, score, note, actorId, reason, topicMarks = null }) {
  const [prev] = await tx`
    select id, status, score from paper_mark
    where paper = ${paperId} and student = ${studentId}
    for update
  `;
  const prevTopics = prev
    ? await tx`
        select topic, earned, available
        from paper_mark_topic
        where mark_id = ${prev.id}
        order by id asc
      `
    : [];
  const oldTopicsNormalized = prevTopics.map((t) => ({
    topic: t.topic,
    earned: Number(t.earned),
    available: Number(t.available),
  }));

  let markId;
  if (prev) {
    const [updated] = await tx`
      update paper_mark
      set status = ${status}, score = ${score}, note = ${note}, updated_by = ${actorId}, updated_at = now()
      where id = ${prev.id}
      returning id
    `;
    markId = updated.id;
  } else {
    const [inserted] = await tx`
      insert into paper_mark(paper, student, status, score, note, updated_by)
      values(${paperId}, ${studentId}, ${status}, ${score}, ${note}, ${actorId})
      returning id
    `;
    markId = inserted.id;
  }

  let newTopicsNormalized = oldTopicsNormalized;
  if (status !== "scored") {
    await tx`delete from paper_mark_topic where mark_id = ${markId}`;
    newTopicsNormalized = [];
  } else if (topicMarks !== null) {
    await tx`delete from paper_mark_topic where mark_id = ${markId}`;
    for (const tm of topicMarks) {
      await tx`
        insert into paper_mark_topic(mark_id, topic, earned, available)
        values(${markId}, ${tm.topic}, ${tm.earned}, ${tm.available})
      `;
    }
    newTopicsNormalized = topicMarks;
  }

  await tx`
    insert into mark_history(
      mark_id, paper, student, actor, old_status, old_score, new_status, new_score,
      old_topics, new_topics, reason
    )
    values(
      ${markId}, ${paperId}, ${studentId}, ${actorId},
      ${prev?.status ?? null}, ${prev?.score ?? null},
      ${status}, ${score},
      ${oldTopicsNormalized.length ? JSON.stringify(oldTopicsNormalized) : ""},
      ${newTopicsNormalized.length ? JSON.stringify(newTopicsNormalized) : ""},
      ${reason}
    )
  `;
  return markId;
}

const MIXED_TOPIC_MARKERS = /\b(mixed|mixed topics|full paper|model paper|term exam|combined maths|general|all topics)\b/i;

const TOPIC_RULES = [
  ["Integration", /\b(integrat|integral|area under|definite|indefinite|by parts|substitution)\b/i],
  ["Differentiation", /\b(differentiat|derivative|tangent|normal|maxima|minima|turning point|rate of change)\b/i],
  ["Kinematics", /\b(kinematic|velocity|displacement|acceleration|projectile|motion|mechanic|force|friction|inclined|momentum|equilibrium)\b/i],
  ["Vectors", /\b(vector|dot product|cross product|matrix|matrices|determinant)\b/i],
  ["Trigonometry", /\b(trig|trigonometr|sin|cos|tan|radian|identity|identities)\b/i],
  ["Algebra", /\b(algebra|polynomial|quadratic|series|sequence|binomial|complex|logarithm|inequalit|surd)\b/i],
  ["Statistics", /\b(statist|probabilit|permutation|combination|variance|mean|distribution)\b/i],
];

/**
 * Resolves a whole-paper single topic tag ONLY when the paper is genuinely single-topic.
 * Returns null for unbroken mixed-topic papers so accuracy is NEVER inferred from a mixed total.
 */
export function resolvePaperTopic(explicitTopic, paperTitle = "") {
  const clean = typeof explicitTopic === "string" ? explicitTopic.trim().slice(0, 80) : "";
  if (clean) {
    if (MIXED_TOPIC_MARKERS.test(clean)) return null;
    return clean;
  }
  const title = String(paperTitle || "");
  if (!title || MIXED_TOPIC_MARKERS.test(title)) return null;
  const matched = TOPIC_RULES.filter(([, pattern]) => pattern.test(title)).map(([label]) => label);
  return matched.length === 1 ? matched[0] : null;
}

export function buildStudentProgressSummary(releasedMarks, endorsedRepliesCount = 0) {
  const scored = releasedMarks.filter(
    (m) => m.status === "scored" && m.percentage !== null && Number.isFinite(Number(m.percentage)),
  );
  const byTopic = new Map();
  const recordSlice = (topic, earned, available) => {
    if (!topic || available <= 0) return;
    const pct = (earned / available) * 100;
    const entry = byTopic.get(topic) || {
      earnedTotal: 0,
      availableTotal: 0,
      count: 0,
      best: -1,
      latest: pct,
    };
    entry.earnedTotal += earned;
    entry.availableTotal += available;
    entry.count += 1;
    if (pct > entry.best) entry.best = pct;
    entry.latest = pct;
    byTopic.set(topic, entry);
  };

  for (const m of scored) {
    if (Array.isArray(m.topic_marks) && m.topic_marks.length > 0) {
      for (const tm of m.topic_marks) {
        recordSlice(tm.topic, Number(tm.earned), Number(tm.available));
      }
    } else {
      const singleTopic = resolvePaperTopic(m.paper_topic ?? m.topic, m.paper_title);
      if (singleTopic && m.score !== null && Number(m.max_marks) > 0) {
        recordSlice(singleTopic, Number(m.score), Number(m.max_marks));
      }
    }
  }

  const topicAccuracy = [...byTopic.entries()]
    .map(([topic, s]) => ({
      topic,
      earned_total: Math.round(s.earnedTotal * 100) / 100,
      available_total: Math.round(s.availableTotal * 100) / 100,
      avg_pct: Math.round((s.earnedTotal / s.availableTotal) * 1000) / 10,
      papers_counted: s.count,
      best_pct: Math.round(s.best * 10) / 10,
      latest_pct: Math.round(s.latest * 10) / 10,
    }))
    .sort((a, b) => b.papers_counted - a.papers_counted || b.avg_pct - a.avg_pct || a.topic.localeCompare(b.topic));

  const scoredCount = scored.length;
  const distinctTopics = topicAccuracy.length;
  const firstPct = scoredCount >= 1 ? Number(scored[0].percentage) : 0;
  const latestPct = scoredCount >= 1 ? Number(scored[scoredCount - 1].percentage) : 0;
  const improved = scoredCount >= 2 && latestPct > firstPct;
  const highMark = scored.find((m) => Number(m.percentage) >= 75) || null;
  const bestPct = scoredCount > 0 ? Math.max(...scored.map((m) => Number(m.percentage))) : 0;
  const endorsedCount = Math.max(0, Number(endorsedRepliesCount) || 0);

  const milestones = [
    {
      id: "first_paper",
      code: "FIRST_GRADED",
      title_en: "First Graded Paper",
      title_si: "පළමු ලකුණු කළ ප්‍රශ්න පත්‍රය",
      description_en: "Complete your first released and graded paper.",
      description_si: "පළමු නිකුත් කළ ප්‍රශ්න පත්‍රය සඳහා ලකුණු ලබා ගන්න.",
      earned: scoredCount >= 1,
      progress: Math.min(scoredCount, 1),
      target: 1,
      earned_at: scored[0]?.updated_at ?? null,
    },
    {
      id: "steady_momentum",
      code: "STEADY_MOMENTUM",
      title_en: "Steady Momentum",
      title_si: "අඛණ්ඩ ප්‍රගතිය",
      description_en: "Record scored marks on at least 2 released papers to unlock topic analytics.",
      description_si: "මාතෘකා විශ්ලේෂණය විවෘත කිරීමට ප්‍රශ්න පත්‍ර 2කට වඩා ලකුණු ලබා ගන්න.",
      earned: scoredCount >= 2,
      progress: Math.min(scoredCount, 2),
      target: 2,
      earned_at: scored[1]?.updated_at ?? null,
    },
    {
      id: "rising_curve",
      code: "RISING_CURVE",
      title_en: "Upward Trajectory",
      title_si: "ඉහළ යන ප්‍රවණතාව",
      description_en: "Improve your percentage score compared to your first graded paper.",
      description_si: "පළමු ප්‍රශ්න පත්‍රයට වඩා ඉහළ ප්‍රතිශතයක් වාර්තා කරන්න.",
      earned: improved,
      progress: improved ? 1 : 0,
      target: 1,
      earned_at: improved ? scored[scoredCount - 1]?.updated_at ?? null : null,
    },
    {
      id: "high_distinction",
      code: "DISTINCTION_75",
      title_en: "Distinction Standard (75%+)",
      title_si: "විශිෂ්ට සාමාර්ථය (75%+)",
      description_en: "Achieve 75% or higher on a released paper.",
      description_si: "නිකුත් කළ ප්‍රශ්න පත්‍රයක 75% හෝ ඊට වැඩි ලකුණු ලබා ගන්න.",
      earned: Boolean(highMark),
      progress: Math.min(Math.round(bestPct), 75),
      target: 75,
      earned_at: highMark?.updated_at ?? null,
    },
    {
      id: "topic_explorer",
      code: "TOPIC_EXPLORER",
      title_en: "Multi-Topic Mastery",
      title_si: "බහු-මාතෘකා ප්‍රවීණතාව",
      description_en: "Earn graded scores across at least 2 Combined Maths topics.",
      description_si: "සංයුක්ත ගණිත මාතෘකා 2ක් හෝ වැඩි ගණනකින් ලකුණු ලබා ගන්න.",
      earned: distinctTopics >= 2,
      progress: Math.min(distinctTopics, 2),
      target: 2,
      earned_at: distinctTopics >= 2 ? scored[scoredCount - 1]?.updated_at ?? null : null,
    },
    {
      id: "endorsed_helper",
      code: "ENDORSED_HELPER",
      title_en: "Teacher-Endorsed Helper",
      title_si: "ගුරු අනුමත විසඳුම්කරු",
      description_en: "Earn a teacher endorsement on a worked solution in the community.",
      description_si: "ප්‍රජාව තුළ පියවර සහිත විසඳුමකට ගුරු අනුමැතිය ලබා ගන්න.",
      earned: endorsedCount >= 1,
      progress: Math.min(endorsedCount, 1),
      target: 1,
      earned_at: null,
    },
  ];

  return {
    topic_radar_ready: scoredCount >= 2 && topicAccuracy.length >= 1,
    topic_accuracy: topicAccuracy,
    milestones,
  };
}

export async function hasPaperBatchAccess(sql, studentId, batchId) {
  const [row] = await sql`
    select (
      exists(
        select 1 from paper_batch_access
        where student = ${studentId} and paper_batch = ${batchId} and status = 'approved'
      )
      or exists(
        select 1 from paper_batch pb
        join access_grant g on g.month = pb.bundled_month
        join month m on m.id = g.month
        where pb.id = ${batchId}
          and pb.bundled_month is not null
          and g.student = ${studentId}
          and not g.revoked
          and (now() at time zone 'Asia/Colombo')::date between m.starts and COALESCE(g.extended_until, m.ends)
      )
      or exists(
        select 1 from access_grant g
        join month m on m.id = g.month
        where m.linked_paper_batch = ${batchId}
          and g.student = ${studentId}
          and not g.revoked
          and (now() at time zone 'Asia/Colombo')::date between m.starts and COALESCE(g.extended_until, m.ends)
      )
    ) as allowed
  `;
  return Boolean(row?.allowed);
}

export async function computeBatchLeaderboard(sql, batch, viewerId = null) {
  const comparablePapers = await sql`
    select id, title, max_marks from paper
    where paper_batch = ${batch.id}
      and assessment_window = ${batch.active_window}
      and paper_release_at <= now()
    order by paper_release_at asc, id asc
  `;
  const comparableQuizzes = await sql`
    select id, title, max_marks from quiz
    where paper_batch = ${batch.id}
      and assessment_window = ${batch.active_window}
      and results_published = true
    order by id asc
  `;
  const paperIds = comparablePapers.map((p) => p.id);
  const quizIds = comparableQuizzes.map((q) => q.id);
  const paperWeight = Number(batch.paper_weight ?? 70);
  const quizWeight = Number(batch.quiz_weight ?? 30);
  const hasQuizzes = quizIds.length > 0 && quizWeight > 0;
  const rankingMode = hasQuizzes ? "weighted" : "paper_only";

  if (!paperIds.length && !quizIds.length) {
    return {
      batch_id: batch.id,
      batch_title: batch.title,
      exam_year: Number(batch.exam_year),
      active_window: batch.active_window,
      min_papers: Number(batch.min_papers),
      min_assessments: Number(batch.min_assessments ?? batch.min_papers),
      paper_weight: paperWeight,
      quiz_weight: quizWeight,
      ranking_mode: rankingMode,
      leaderboard_enabled: Boolean(batch.leaderboard_enabled),
      comparable_paper_count: 0,
      comparable_quiz_count: 0,
      eligible_student_count: 0,
      entries: [],
    };
  }

  const rows = await sql`
    with members as (
      select
        a.id, a.name, a.username, a.batch_label, a.exam_year,
        a.leaderboard_alias, a.leaderboard_opt_in,
        (a.avatar_bytes is not null) as has_avatar,
        a.avatar_position,
        coalesce(st.show_batch, true) as show_batch
      from account a
      left join student_settings st on st.account = a.id
      where a.role = 'student' and a.verified
        and (
          exists(
            select 1 from paper_batch_access pba
            where pba.student = a.id and pba.paper_batch = ${batch.id} and pba.status = 'approved'
          )
          or exists(
            select 1 from paper_batch pb
            join access_grant g on g.month = pb.bundled_month
            join month m on m.id = g.month
            where pb.id = ${batch.id}
              and pb.bundled_month is not null
              and g.student = a.id
              and not g.revoked
              and (now() at time zone 'Asia/Colombo')::date between m.starts and m.ends
          )
        )
    ),
    scored_papers as (
      select
        m.student,
        count(distinct m.paper)::int as papers_counted,
        round(avg((m.score / p.max_marks::numeric) * 100.0), 1)::float as paper_avg_pct
      from paper_mark m
      join paper p on p.id = m.paper
      where p.paper_batch = ${batch.id}
        and p.assessment_window = ${batch.active_window}
        and p.paper_release_at <= now()
        and m.status = 'scored'
        and m.score is not null
      group by m.student
    ),
    scored_quizzes as (
      select
        qs.student,
        count(distinct qs.quiz_id)::int as quizzes_counted,
        round(avg((qs.score / q.max_marks::numeric) * 100.0), 1)::float as quiz_avg_pct
      from quiz_submission qs
      join quiz q on q.id = qs.quiz_id
      where q.paper_batch = ${batch.id}
        and q.assessment_window = ${batch.active_window}
        and q.results_published = true
        and qs.status = 'scored'
        and qs.score is not null
      group by qs.student
    ),
    combined as (
      select
        mem.id,
        mem.name,
        mem.username,
        mem.batch_label,
        mem.exam_year,
        mem.show_batch,
        mem.leaderboard_alias,
        mem.has_avatar,
        mem.avatar_position,
        coalesce(sp.papers_counted, 0) as papers_counted,
        sp.paper_avg_pct,
        coalesce(sq.quizzes_counted, 0) as quizzes_counted,
        sq.quiz_avg_pct,
        case
          when ${hasQuizzes} and sp.paper_avg_pct is not null and sq.quiz_avg_pct is not null then
            round(((sp.paper_avg_pct * ${paperWeight} + sq.quiz_avg_pct * ${quizWeight}) / nullif(${paperWeight + quizWeight}, 0))::numeric, 1)::float
          when sp.paper_avg_pct is not null then sp.paper_avg_pct
          when ${hasQuizzes} and sq.quiz_avg_pct is not null then sq.quiz_avg_pct
          else null
        end as avg_pct
      from members mem
      left join scored_papers sp on sp.student = mem.id
      left join scored_quizzes sq on sq.student = mem.id
      where mem.leaderboard_opt_in = true
    )
    select *
    from combined
    where avg_pct is not null
      and (
        (not ${hasQuizzes} and papers_counted >= ${Number(batch.min_papers)})
        or (${hasQuizzes} and (papers_counted + quizzes_counted) >= ${Number(batch.min_papers)})
      )
    order by avg_pct desc, (papers_counted + quizzes_counted) desc, id asc
  `;

  // Competition ranking with ties (1, 1, 3 or 1, 2, 2); include all tied entries within top 3 ranks
  let lastAvg = null;
  let rank = 0;
  const ranked = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (lastAvg === null || r.avg_pct !== lastAvg) {
      rank = i + 1;
      lastAvg = r.avg_pct;
    }
    if (rank <= 3) {
      ranked.push({
        rank,
        student_id: String(r.id),
        username: r.username || "",
        batch_label: r.show_batch
          ? r.batch_label || (r.exam_year ? `${r.exam_year} A/L` : `${batch.exam_year} A/L`)
          : `${batch.exam_year} A/L`,
        has_avatar: Boolean(r.has_avatar),
        avatar_position: r.avatar_position || "50% 50%",
        label: (r.leaderboard_alias || "").trim() || r.name,
        avg_pct: Number(r.avg_pct),
        paper_avg_pct: r.paper_avg_pct !== null ? Number(r.paper_avg_pct) : null,
        quiz_avg_pct: r.quiz_avg_pct !== null ? Number(r.quiz_avg_pct) : null,
        papers_counted: Number(r.papers_counted),
        quizzes_counted: Number(r.quizzes_counted),
        is_me: viewerId !== null && String(r.id) === String(viewerId),
      });
    }
  }

  return {
    batch_id: batch.id,
    batch_title: batch.title,
    exam_year: Number(batch.exam_year),
    active_window: batch.active_window,
    min_papers: Number(batch.min_papers),
    min_assessments: Number(batch.min_assessments ?? batch.min_papers),
    paper_weight: paperWeight,
    quiz_weight: quizWeight,
    ranking_mode: rankingMode,
    leaderboard_enabled: Boolean(batch.leaderboard_enabled),
    comparable_paper_count: paperIds.length,
    comparable_quiz_count: quizIds.length,
    eligible_student_count: rows.length,
    entries: ranked,
  };
}

export async function servePaperFile(sql, action, url, user, cacheHeaders) {
  // action is "paper-file/<id>/paper" or "paper-file/<id>/scheme"
  const parts = action.split("/");
  requireValue(parts.length === 3 && /^\d{1,9}$/.test(parts[1]) && ["paper", "scheme"].includes(parts[2]));
  const paperId = Number(parts[1]);
  const kind = parts[2];

  const [p] = await sql`
    select
      p.id, p.paper_batch, p.title, p.allow_download, p.included_month, pb.access_mode,
      p.paper_pdf, p.paper_filename, (p.paper_release_at <= now()) as paper_released,
      p.scheme_pdf, p.scheme_filename, (p.scheme_pdf is not null and p.scheme_release_at is not null and p.scheme_release_at <= now()) as scheme_released
    from paper p
    join paper_batch pb on pb.id = p.paper_batch
    where p.id = ${paperId}
  `;
  requireValue(p, 404, "missing");

  const isAdmin = ["owner", "admin"].includes(user.role);
  const isDownload = url.searchParams.get("download") === "1";
  if (!isAdmin) {
    const allowed = await hasPaperBatchAccess(sql, user.id, p.paper_batch);
    requireValue(allowed, 403, "denied");
    if (p.access_mode === "monthly" && p.included_month) {
      const mAccess = await sql`
        select 1 from access_grant g join month m on m.id = g.month
        where g.student = ${user.id} and g.month = ${p.included_month} and not g.revoked
          and (now() at time zone 'Asia/Colombo')::date between m.starts and COALESCE(g.extended_until, m.ends)
        limit 1
      `;
      requireValue(mAccess.length > 0, 403, "denied");
    }
    if (isDownload) requireValue(p.allow_download !== false, 403, "denied");
    if (kind === "paper") {
      requireValue(p.paper_released, 403, "denied");
    } else {
      requireValue(p.scheme_released, 403, "denied");
    }
  }

  const bytes = kind === "paper" ? p.paper_pdf : p.scheme_pdf;
  requireValue(bytes, 404, "missing");
  const filename = safePdfName(
    kind === "paper" ? p.paper_filename || "paper.pdf" : p.scheme_filename || "marking-scheme.pdf",
  );
  const disposition = url.searchParams.get("download") === "1" ? "attachment" : "inline";
  return new Response(bytes, {
    headers: {
      ...cacheHeaders,
      "content-type": "application/pdf",
      "content-disposition": `${disposition}; filename="${filename}"`,
    },
  });
}

export async function serveProfileImage(sql, rawPath, user, cacheHeaders) {
  // Supports "avatar" | "cover" (self) and "<studentId>/avatar" | "<studentId>/cover" (permitted peer)
  const parts = String(rawPath || "").split("/");
  let targetId = user.id;
  let kind = "";
  if (parts.length === 1) {
    kind = parts[0];
  } else if (parts.length === 2 && /^\d{1,12}$/.test(parts[0])) {
    targetId = Number(parts[0]);
    kind = parts[1];
  } else {
    throw new Problem(404, "missing");
  }
  requireValue(kind === "avatar" || kind === "cover", 404, "missing");

  if (String(targetId) !== String(user.id) && user.role === "student") {
    const [blocked] = await sql`
      select 1 as hit from student_block
      where (blocker_id = ${user.id} and blocked_id = ${targetId})
         or (blocker_id = ${targetId} and blocked_id = ${user.id})
      limit 1
    `;
    requireValue(!blocked, 403, "denied");
  }

  const [row] = await sql`
    select avatar_bytes, avatar_mime, cover_bytes, cover_mime
    from account where id = ${targetId}
  `;
  const bytes = kind === "avatar" ? row?.avatar_bytes : row?.cover_bytes;
  const mime = kind === "avatar" ? row?.avatar_mime : row?.cover_mime;
  requireValue(bytes && mime, 404, "missing");
  return new Response(bytes, {
    headers: {
      ...cacheHeaders,
      "content-type": mime,
      "content-disposition": `inline; filename="${kind}.${mime === "image/png" ? "png" : "jpg"}"`,
    },
  });
}

export async function papersAction(sql, action, b, user) {
  const isAdmin = ["owner", "admin"].includes(user.role);

  if (action === "papers-data") {
    requireValue(!isAdmin, 403, "denied");
    const batches = await sql`
      select
        pb.id, pb.exam_year, pb.class_name, pb.title, pb.bundled_month,
        pb.leaderboard_enabled, pb.min_papers, pb.cohort_min, pb.active_window,
        m.name as bundled_month_name,
        pba.id as access_id, pba.status as request_status, pba.note as request_note, pba.reviewed,
        exists(
          select 1 from access_grant g
          join month bm on bm.id = g.month
          where pb.bundled_month is not null
            and g.month = pb.bundled_month
            and g.student = ${user.id}
            and not g.revoked
            and (now() at time zone 'Asia/Colombo')::date between bm.starts and bm.ends
        ) as bundled_active
      from paper_batch pb
      left join month m on m.id = pb.bundled_month
      left join paper_batch_access pba on pba.paper_batch = pb.id and pba.student = ${user.id}
      order by pb.exam_year desc, pb.id desc
    `;

    const accessMap = new Map(
      batches.map((row) => [
        row.id,
        row.request_status === "approved" || Boolean(row.bundled_active),
      ]),
    );

    const rawPapers = await sql`
      select
        p.id, p.paper_batch, p.title, p.assessment_window, p.max_marks,
        p.paper_release_at, (p.paper_release_at <= now()) as paper_released,
        (p.scheme_pdf is not null) as scheme_uploaded,
        p.scheme_release_at,
        (p.scheme_pdf is not null and p.scheme_release_at is not null and p.scheme_release_at <= now()) as scheme_released,
        pb.title as batch_title, pb.exam_year, pb.class_name
      from paper p
      join paper_batch pb on pb.id = p.paper_batch
      order by p.paper_release_at desc, p.id desc
    `;

    const papers = rawPapers.map((p) => {
      const approved = accessMap.get(p.paper_batch) === true;
      const paper_status = !approved
        ? "awaiting_approval"
        : p.paper_released
          ? "available"
          : "upcoming";
      const scheme_status = !p.scheme_uploaded
        ? "none"
        : !approved
          ? "awaiting_approval"
          : p.scheme_released
            ? "available"
            : "upcoming";
      return {
        id: p.id,
        paper_batch: p.paper_batch,
        batch_title: p.batch_title,
        exam_year: p.exam_year,
        class_name: p.class_name,
        title: p.title,
        assessment_window: p.assessment_window,
        max_marks: Number(p.max_marks),
        paper_release_at: p.paper_release_at,
        paper_status,
        scheme_uploaded: Boolean(p.scheme_uploaded),
        scheme_release_at: p.scheme_release_at,
        scheme_status,
      };
    });

    return {
      batches: batches.map((row) => ({
        id: row.id,
        exam_year: row.exam_year,
        class_name: row.class_name,
        title: row.title,
        bundled_month: row.bundled_month,
        bundled_month_name: row.bundled_month_name,
        active_window: row.active_window,
        status: row.request_status === "approved"
          ? "approved"
          : row.bundled_active
            ? "bundled"
            : row.request_status || "none",
        note: row.request_note || "",
        reviewed: row.reviewed,
      })),
      papers,
    };
  }

  if (action === "paper-access-request") {
    requireValue(!isAdmin, 403, "denied");
    const batchId = posId(b.paper_batch);
    const [batch] = await sql`select id from paper_batch where id = ${batchId}`;
    requireValue(batch, 404, "missing");
    return sql.begin(async (tx) => {
      const [existing] = await tx`
        select id, status from paper_batch_access
        where student = ${user.id} and paper_batch = ${batchId}
        for update
      `;
      let accessId;
      if (!existing) {
        const [inserted] = await tx`
          insert into paper_batch_access(student, paper_batch, status)
          values(${user.id}, ${batchId}, 'pending')
          returning id
        `;
        accessId = inserted.id;
      } else {
        requireValue(existing.status === "rejected", 409, "conflict");
        const [updated] = await tx`
          update paper_batch_access
          set status = 'pending', note = '', reviewer = null, reviewed = null
          where id = ${existing.id}
          returning id
        `;
        accessId = updated.id;
      }
      await tx`
        insert into paper_batch_history(access_id, actor, action, note)
        values(${accessId}, ${user.id}, 'requested_access', '')
      `;
      return { ok: true };
    });
  }

  if (action === "profile-data") {
    requireValue(!isAdmin, 403, "denied");
    const [acct] = await sql`
      select
        name, login,
        (avatar_bytes is not null) as has_avatar,
        (cover_bytes is not null) as has_cover,
        leaderboard_opt_in, leaderboard_alias
      from account where id = ${user.id}
    `;
    const marks = await sql`
      with cohort as (
        select
          m.paper,
          count(*)::int as scored_count,
          round(avg((m.score / p.max_marks::numeric) * 100.0), 1)::float as avg_pct
        from paper_mark m
        join paper p on p.id = m.paper
        where m.status = 'scored' and m.score is not null
        group by m.paper
      )
      select
        pm.id, pm.paper as paper_id, pm.status, pm.score, pm.note, pm.updated_at,
        p.title as paper_title, p.topic as paper_topic, p.max_marks, p.assessment_window, p.paper_release_at,
        pb.title as batch_title, pb.cohort_min,
        coalesce(c.scored_count, 0)::int as scored_count,
        case when coalesce(c.scored_count, 0) >= pb.cohort_min then c.avg_pct else null end as batch_avg_pct
      from paper_mark pm
      join paper p on p.id = pm.paper
      join paper_batch pb on pb.id = p.paper_batch
      left join cohort c on c.paper = p.id
      where pm.student = ${user.id}
        and p.paper_release_at <= now()
      order by p.paper_release_at asc, p.id asc
    `;
    const markIds = marks.map((m) => m.id);
    const topicMarkRows = markIds.length
      ? await sql`
          select mark_id, topic, earned, available
          from paper_mark_topic
          where mark_id = any(${markIds})
          order by id asc
        `
      : [];
    const topicMarksByMark = new Map();
    for (const tm of topicMarkRows) {
      const list = topicMarksByMark.get(tm.mark_id) || [];
      list.push({
        topic: tm.topic,
        earned: Number(tm.earned),
        available: Number(tm.available),
      });
      topicMarksByMark.set(tm.mark_id, list);
    }

    const [endorsedRow] = await sql`
      select count(*)::int as c
      from community_reply
      where author = ${user.id} and endorsed = true and status = 'published'
    `;
    const formattedMarks = marks.map((m) => {
      const topicMarks = topicMarksByMark.get(m.id) || [];
      const singleTopic = resolvePaperTopic(m.paper_topic, m.paper_title);
      return {
        id: m.id,
        paper_id: m.paper_id,
        paper_title: m.paper_title,
        paper_topic: m.paper_topic || "",
        topic: topicMarks.length
          ? topicMarks.map((t) => t.topic).join(" · ")
          : singleTopic || "",
        topic_marks: topicMarks,
        batch_title: m.batch_title,
        assessment_window: m.assessment_window,
        paper_release_at: m.paper_release_at,
        max_marks: Number(m.max_marks),
        status: m.status,
        score: m.score !== null && m.score !== undefined ? Number(m.score) : null,
        percentage:
          m.status === "scored" && m.score !== null
            ? Math.round((Number(m.score) / Number(m.max_marks)) * 1000) / 10
            : null,
        note: m.note,
        updated_at: m.updated_at,
        batch_avg_pct:
          m.batch_avg_pct !== null && m.batch_avg_pct !== undefined
            ? Number(m.batch_avg_pct)
            : null,
        cohort_min: Number(m.cohort_min),
        cohort_eligible: Number(m.scored_count) >= Number(m.cohort_min),
      };
    });
    const progressSummary = buildStudentProgressSummary(formattedMarks, endorsedRow?.c || 0);
    const monthlySolverBadges = await getStudentMonthlyBadges(sql, user.id);
    const badgeMilestones = monthlySolverBadges.map((b) => ({
      id: b.id,
      code: `monthly_solver_${b.month_key}`,
      title_en: b.title_en,
      title_si: b.title_si,
      description_en: `Earned ${b.qualifying_count} first-attempt daily ${b.qualifying_count === 1 ? "solve" : "solves"} in ${b.month_key}.`,
      description_si: `${b.month_key} මාසයේ පළමු උත්සාහයෙන් ගැටලු ${b.qualifying_count}ක් නිවැරදිව විසඳා දිනාගත් පදක්කම.`,
      earned: true,
      progress: b.qualifying_count,
      target: b.qualifying_count,
      earned_at: b.awarded_at,
    }));
    return {
      profile: {
        name: acct.name,
        login: acct.login,
        has_avatar: Boolean(acct.has_avatar),
        has_cover: Boolean(acct.has_cover),
        leaderboard_opt_in: Boolean(acct.leaderboard_opt_in),
        leaderboard_alias: acct.leaderboard_alias || "",
      },
      marks: formattedMarks,
      ...progressSummary,
      milestones: [...badgeMilestones, ...(progressSummary.milestones || [])],
      monthly_solver_badges: monthlySolverBadges,
    };
  }

  if (action === "profile-save") {
    requireValue(!isAdmin, 403, "denied");
    const optIn = Boolean(b.leaderboard_opt_in);
    const alias = typeof b.leaderboard_alias === "string" ? b.leaderboard_alias.trim() : "";
    requireValue(alias.length <= 40, 400, "invalid");
    await sql`
      update account
      set leaderboard_opt_in = ${optIn}, leaderboard_alias = ${alias}
      where id = ${user.id}
    `;
    return { ok: true };
  }

  if (action === "profile-image-upload") {
    requireValue(!isAdmin, 403, "denied");
    const kind = String(b.kind || "");
    requireValue(kind === "avatar" || kind === "cover", 400, "invalid");
    const img = profileImageBytes(b.image, b.mime);
    if (kind === "avatar") {
      await sql`update account set avatar_bytes = ${img.bytes}, avatar_mime = ${img.mime} where id = ${user.id}`;
    } else {
      await sql`update account set cover_bytes = ${img.bytes}, cover_mime = ${img.mime} where id = ${user.id}`;
    }
    return { ok: true };
  }

  if (action === "leaderboard") {
    requireValue(!isAdmin, 403, "denied");
    const enabledBatches = await sql`
      select pb.*
      from paper_batch pb
      where pb.leaderboard_enabled = true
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
      order by pb.exam_year desc, pb.id desc
    `;
    const boards = [];
    for (const batch of enabledBatches) {
      boards.push(await computeBatchLeaderboard(sql, batch, user.id));
    }
    const [acct] = await sql`select leaderboard_opt_in, leaderboard_alias from account where id = ${user.id}`;
    return {
      opt_in: Boolean(acct?.leaderboard_opt_in),
      alias: acct?.leaderboard_alias || "",
      boards,
    };
  }

  if (action === "quiz-list") {
    if (isAdmin) {
      const quizzes = await sql`
        select q.*, pb.title as batch_title,
               (select count(*)::int from quiz_submission qs where qs.quiz_id = q.id) as submission_count
        from quiz q
        join paper_batch pb on pb.id = q.paper_batch
        order by q.id desc
      `;
      return {
        quizzes: quizzes.map((q) => ({
          ...q,
          id: Number(q.id),
          paper_batch: Number(q.paper_batch),
          max_marks: Number(q.max_marks),
          questions: Array.isArray(q.questions) ? q.questions : [],
          submission_count: Number(q.submission_count || 0),
        })),
      };
    }
    const quizzes = await sql`
      select
        q.id, q.paper_batch, q.title, q.topic, q.assessment_window, q.max_marks,
        q.questions, q.published, q.results_published, q.created_at,
        pb.title as batch_title,
        qs.id as submission_id, qs.status as submission_status,
        case when q.results_published then qs.score else null end as submission_score,
        qs.submitted_at
      from quiz q
      join paper_batch pb on pb.id = q.paper_batch
      left join quiz_submission qs on qs.quiz_id = q.id and qs.student = ${user.id}
      where q.published = true
        and (
          exists(select 1 from paper_batch_access pba where pba.student = ${user.id} and pba.paper_batch = pb.id and pba.status = 'approved')
          or exists(
            select 1 from access_grant g
            join month m on m.id = g.month
            where pb.bundled_month = g.month and g.student = ${user.id} and not g.revoked
              and (now() at time zone 'Asia/Colombo')::date between m.starts and m.ends
          )
        )
      order by q.id desc
    `;
    return {
      quizzes: quizzes.map((q) => ({
        id: Number(q.id),
        paper_batch: Number(q.paper_batch),
        batch_title: q.batch_title,
        title: q.title,
        topic: q.topic || "",
        assessment_window: q.assessment_window,
        max_marks: Number(q.max_marks),
        questions: Array.isArray(q.questions) ? q.questions : [],
        results_published: Boolean(q.results_published),
        submission: q.submission_id
          ? {
              id: Number(q.submission_id),
              status: q.submission_status,
              score: q.submission_score !== null ? Number(q.submission_score) : null,
              submitted_at: q.submitted_at,
            }
          : null,
      })),
    };
  }

  if (action === "quiz-submit") {
    requireValue(!isAdmin, 403, "denied");
    const quizId = posId(b.quiz_id);
    const [q] = await sql`select id, paper_batch, published from quiz where id = ${quizId}`;
    requireValue(q && q.published, 404, "missing");
    requireValue(await hasPaperBatchAccess(sql, user.id, q.paper_batch), 403, "denied");
    const answers = b.answers && typeof b.answers === "object" ? b.answers : {};
    const [row] = await sql`
      insert into quiz_submission(quiz_id, student, answers, status, submitted_at)
      values(${quizId}, ${user.id}, ${sql.json(answers)}, 'submitted', now())
      on conflict (quiz_id, student) do update set
        answers = case when quiz_submission.status = 'submitted' then excluded.answers else quiz_submission.answers end,
        submitted_at = case when quiz_submission.status = 'submitted' then now() else quiz_submission.submitted_at end
      returning id, status, submitted_at
    `;
    return { ok: true, submission: { id: Number(row.id), status: row.status, submitted_at: row.submitted_at } };
  }

  // Admin-only actions below
  requireValue(isAdmin, 403, "denied");

  if (action === "quiz-create") {
    const batchId = posId(b.paper_batch);
    const title = text(b.title, 160);
    const topic = typeof b.topic === "string" ? b.topic.trim().slice(0, 80) : "";
    const activeWindow = b.assessment_window ? text(b.assessment_window, 80) : "Term 1";
    const maxMarks = Number(b.max_marks ?? 100);
    requireValue(Number.isFinite(maxMarks) && maxMarks > 0 && maxMarks <= 1000, 400, "invalid");
    const questions = Array.isArray(b.questions) ? b.questions.slice(0, 50) : [];
    const [created] = await sql`
      insert into quiz(paper_batch, title, topic, assessment_window, max_marks, questions, published, results_published, created_by)
      values(${batchId}, ${title}, ${topic}, ${activeWindow}, ${maxMarks}, ${sql.json(questions)}, ${Boolean(b.published)}, ${Boolean(b.results_published)}, ${user.id})
      returning id, title
    `;
    return { ok: true, id: Number(created.id), title: created.title };
  }

  if (action === "quiz-publish") {
    const quizId = posId(b.quiz_id);
    const [cur] = await sql`select id, published, results_published from quiz where id = ${quizId}`;
    requireValue(cur, 404, "missing");
    await sql`
      update quiz
      set
        published = ${b.published !== undefined ? Boolean(b.published) : cur.published},
        results_published = ${b.results_published !== undefined ? Boolean(b.results_published) : cur.results_published}
      where id = ${quizId}
    `;
    return { ok: true };
  }

  if (action === "quiz-grade") {
    const quizId = posId(b.quiz_id);
    const studentId = posId(b.student);
    const [q] = await sql`select id, max_marks from quiz where id = ${quizId}`;
    requireValue(q, 404, "missing");
    const status = String(b.status || "scored").toLowerCase();
    requireValue(["scored", "absent", "exempt"].includes(status), 400, "invalid");
    let score = null;
    if (status === "scored") {
      const n = Number(b.score);
      requireValue(Number.isFinite(n) && n >= 0 && n <= Number(q.max_marks), 400, "invalid");
      score = Math.round(n * 100) / 100;
    }
    const note = typeof b.note === "string" ? b.note.trim().slice(0, 300) : "";
    await sql`
      insert into quiz_submission(quiz_id, student, status, score, note, graded_by, graded_at)
      values(${quizId}, ${studentId}, ${status}, ${score}, ${note}, ${user.id}, now())
      on conflict (quiz_id, student) do update set
        status = excluded.status,
        score = excluded.score,
        note = excluded.note,
        graded_by = excluded.graded_by,
        graded_at = now()
    `;
    return { ok: true };
  }

  if (action === "admin-papers-data") {
    const batches = await sql`
      select pb.*, m.name as bundled_month_name
      from paper_batch pb
      left join month m on m.id = pb.bundled_month
      order by pb.exam_year desc, pb.id desc
    `;
    const previews = {};
    for (const batch of batches) {
      previews[batch.id] = await computeBatchLeaderboard(sql, batch, null);
    }
    const accessRequests = await sql`
      select
        pba.id, pba.paper_batch, pba.status, pba.note, pba.reviewed, pba.created,
        a.login, a.name, pb.title as batch_title, r.login as reviewer_name
      from paper_batch_access pba
      join account a on a.id = pba.student
      join paper_batch pb on pb.id = pba.paper_batch
      left join account r on r.id = pba.reviewer
      order by (pba.status = 'pending') desc, pba.id desc
    `;
    const accessHistory = await sql`
      select h.access_id, h.action, h.note, h.created, a.login as actor
      from paper_batch_history h
      join account a on a.id = h.actor
      order by h.id desc
      limit 150
    `;
    const papers = await sql`
      select
        p.id, p.paper_batch, p.title, p.topic, p.assessment_window, p.max_marks,
        p.paper_filename, p.paper_release_at, (p.paper_release_at <= now()) as paper_released,
        (p.scheme_pdf is not null) as scheme_uploaded,
        p.scheme_filename, p.scheme_release_at,
        (p.scheme_pdf is not null and p.scheme_release_at is not null and p.scheme_release_at <= now()) as scheme_released,
        pb.title as batch_title
      from paper p
      join paper_batch pb on pb.id = p.paper_batch
      order by p.id desc
    `;
    const students = await sql`
      select id, login, name from account
      where role = 'student' and verified
      order by id desc
      limit 300
    `;
    const marks = await sql`
      select
        pm.id, pm.paper, pm.student, pm.status, pm.score, pm.note, pm.updated_at,
        a.login, a.name, p.title as paper_title, p.max_marks, u.login as updated_by_login
      from paper_mark pm
      join account a on a.id = pm.student
      join paper p on p.id = pm.paper
      join account u on u.id = pm.updated_by
      order by pm.updated_at desc, pm.id desc
      limit 400
    `;
    const adminMarkIds = marks.map((m) => m.id);
    const adminTopicRows = adminMarkIds.length
      ? await sql`
          select mark_id, topic, earned, available
          from paper_mark_topic
          where mark_id = any(${adminMarkIds})
          order by id asc
        `
      : [];
    const adminTopicsByMark = new Map();
    for (const tm of adminTopicRows) {
      const list = adminTopicsByMark.get(tm.mark_id) || [];
      list.push({ topic: tm.topic, earned: Number(tm.earned), available: Number(tm.available) });
      adminTopicsByMark.set(tm.mark_id, list);
    }
    const markHistory = await sql`
      select
        h.id, h.paper, h.old_status, h.old_score, h.new_status, h.new_score,
        h.old_topics, h.new_topics, h.reason, h.created,
        s.login as student_login, s.name as student_name,
        act.login as actor_login, p.title as paper_title
      from mark_history h
      join account s on s.id = h.student
      join account act on act.id = h.actor
      join paper p on p.id = h.paper
      order by h.id desc
      limit 150
    `;
    return {
      batches: batches.map((row) => ({
        ...row,
        min_papers: Number(row.min_papers),
        cohort_min: Number(row.cohort_min),
        preview: previews[row.id],
      })),
      accessRequests,
      accessHistory,
      papers: papers.map((p) => ({ ...p, max_marks: Number(p.max_marks) })),
      students,
      marks: marks.map((m) => ({
        ...m,
        score: m.score !== null && m.score !== undefined ? Number(m.score) : null,
        max_marks: Number(m.max_marks),
        topic_marks: adminTopicsByMark.get(m.id) || [],
      })),
      markHistory: markHistory.map((h) => ({
        ...h,
        old_score: h.old_score !== null && h.old_score !== undefined ? Number(h.old_score) : null,
        new_score: h.new_score !== null && h.new_score !== undefined ? Number(h.new_score) : null,
        old_topics: h.old_topics ? JSON.parse(h.old_topics) : [],
        new_topics: h.new_topics ? JSON.parse(h.new_topics) : [],
      })),
    };
  }

  if (action === "paper-batch") {
    const examYear = Number(b.exam_year);
    requireValue(Number.isInteger(examYear) && examYear >= 2020 && examYear <= 2040);
    const className = text(b.class_name, 120);
    const title = b.title ? text(b.title, 160) : `${examYear} ${className}`;
    const bundledMonth = b.bundled_month ? posId(b.bundled_month) : null;
    const activeWindow = b.active_window ? text(b.active_window, 80) : "Term 1";
    const minPapers = b.min_papers ? Number(b.min_papers) : 2;
    const cohortMin = b.cohort_min ? Number(b.cohort_min) : 5;
    requireValue(Number.isInteger(minPapers) && minPapers >= 1 && minPapers <= 50);
    requireValue(Number.isInteger(cohortMin) && cohortMin >= 2 && cohortMin <= 200);
    const [created] = await sql`
      insert into paper_batch(exam_year, class_name, title, bundled_month, active_window, min_papers, cohort_min)
      values(${examYear}, ${className}, ${title}, ${bundledMonth}, ${activeWindow}, ${minPapers}, ${cohortMin})
      returning id, title
    `;
    return { ok: true, id: created.id, title: created.title };
  }

  if (action === "paper-batch-settings") {
    const batchId = posId(b.id);
    const enabled = Boolean(b.leaderboard_enabled);
    const minPapers = Number(b.min_papers);
    const cohortMin = Number(b.cohort_min);
    const activeWindow = text(b.active_window, 80);
    const bundledMonth = b.bundled_month ? posId(b.bundled_month) : null;
    requireValue(Number.isInteger(minPapers) && minPapers >= 1 && minPapers <= 50);
    requireValue(Number.isInteger(cohortMin) && cohortMin >= 2 && cohortMin <= 200);
    const paperWeight = b.paper_weight !== undefined ? Number(b.paper_weight) : undefined;
    const quizWeight = b.quiz_weight !== undefined ? Number(b.quiz_weight) : undefined;
    if (paperWeight !== undefined || quizWeight !== undefined) {
      const pw = paperWeight ?? 70;
      const qw = quizWeight ?? 30;
      requireValue(Number.isInteger(pw) && pw >= 0 && pw <= 100);
      requireValue(Number.isInteger(qw) && qw >= 0 && qw <= 100);
      requireValue(pw + qw > 0);
    }
    const rows = await sql`
      update paper_batch
      set
        leaderboard_enabled = ${enabled},
        min_papers = ${minPapers},
        cohort_min = ${cohortMin},
        active_window = ${activeWindow},
        bundled_month = ${bundledMonth},
        paper_weight = coalesce(${paperWeight ?? null}, paper_weight),
        quiz_weight = coalesce(${quizWeight ?? null}, quiz_weight)
      where id = ${batchId}
      returning id
    `;
    requireValue(rows.length === 1, 404, "missing");
    return { ok: true };
  }

  if (action === "paper-access-review") {
    const status = String(b.status || "");
    requireValue(["approved", "rejected", "revoked"].includes(status));
    if (status !== "approved") {
      requireValue(
        typeof b.note === "string" && b.note.trim().length > 0 && b.note.trim().length <= 500,
        400,
        "reason",
      );
    }
    const note = status === "approved" ? "" : b.note.trim();
    return sql.begin(async (tx) => {
      const [reqRow] = await tx`
        select * from paper_batch_access where id = ${posId(b.id)} for update
      `;
      requireValue(reqRow, 404, "missing");
      if (reqRow.status === "approved" && status === "approved") return { ok: true };
      requireValue(
        status === "revoked" ? reqRow.status === "approved" : reqRow.status === "pending",
        409,
        "conflict",
      );
      await tx`
        update paper_batch_access
        set status = ${status}, note = ${note}, reviewed = now(), reviewer = ${user.id}
        where id = ${reqRow.id}
      `;
      await tx`
        insert into paper_batch_history(access_id, actor, action, note)
        values(${reqRow.id}, ${user.id}, ${status}, ${note})
      `;
      return { ok: true };
    });
  }

  if (action === "paper-create") {
    const batchId = posId(b.paper_batch);
    const title = text(b.title, 160);
    const topic = typeof b.topic === "string" ? b.topic.trim().slice(0, 80) : "";
    const assessmentWindow = b.assessment_window ? text(b.assessment_window, 80) : "Term 1";
    const maxMarks = b.max_marks ? Number(b.max_marks) : 100;
    requireValue(Number.isInteger(maxMarks) && maxMarks > 0 && maxMarks <= 1000);
    const paperPdf = pdfBytes(b.paper_pdf);
    const paperFilename = safePdfName(b.paper_filename, "paper.pdf");
    const paperReleaseAt = colomboTimestamp(b.paper_release_at);

    let schemePdf = null;
    let schemeFilename = "";
    let schemeReleaseAt = null;
    if (b.scheme_pdf) {
      schemePdf = pdfBytes(b.scheme_pdf);
      schemeFilename = safePdfName(b.scheme_filename, "marking-scheme.pdf");
      schemeReleaseAt = colomboTimestamp(b.scheme_release_at);
    }

    const paperNumber = b.paper_number !== undefined && b.paper_number !== "" ? Number(b.paper_number) : null;
    const paperType = typeof b.paper_type === "string" && b.paper_type.trim() ? b.paper_type.trim().slice(0, 80) : "Combined Mathematics";
    const durationMinutes = b.duration_minutes ? Math.max(15, Math.min(600, Number(b.duration_minutes))) : 190;
    const allowDownload = b.allow_download !== false;
    const includedMonth = b.included_month ? posId(b.included_month) : null;

    let nextNum = paperNumber;
    if (!nextNum) {
      const [cnt] = await sql`select coalesce(max(paper_number), 0)::int + 1 as next_num from paper where paper_batch = ${batchId}`;
      nextNum = Number(cnt?.next_num || 1);
    }

    const [created] = await sql`
      insert into paper(
        paper_batch, paper_number, paper_type, title, topic, assessment_window, max_marks,
        duration_minutes, allow_download, included_month,
        paper_pdf, paper_filename, paper_release_at,
        scheme_pdf, scheme_filename, scheme_release_at
      )
      values(
        ${batchId}, ${nextNum}, ${paperType}, ${title}, ${topic}, ${assessmentWindow}, ${maxMarks},
        ${durationMinutes}, ${allowDownload}, ${includedMonth},
        ${paperPdf}, ${paperFilename}, ${paperReleaseAt},
        ${schemePdf}, ${schemeFilename}, ${schemeReleaseAt}
      )
      returning id, paper_number
    `;
    return { ok: true, id: created.id, paper_number: Number(created.paper_number) };
  }

  if (action === "paper-scheme") {
    const paperId = posId(b.id);
    const [existing] = await sql`select id, scheme_pdf from paper where id = ${paperId}`;
    requireValue(existing, 404, "missing");
    const schemeReleaseAt = b.scheme_release_at ? colomboTimestamp(b.scheme_release_at) : null;
    const paperReleaseAt = b.paper_release_at ? colomboTimestamp(b.paper_release_at) : null;

    if (b.scheme_pdf) {
      const schemePdf = pdfBytes(b.scheme_pdf);
      const schemeFilename = safePdfName(b.scheme_filename, "marking-scheme.pdf");
      requireValue(schemeReleaseAt, 400, "invalid");
      await sql`
        update paper
        set
          scheme_pdf = ${schemePdf},
          scheme_filename = ${schemeFilename},
          scheme_release_at = ${schemeReleaseAt},
          paper_release_at = coalesce(${paperReleaseAt}, paper_release_at)
        where id = ${paperId}
      `;
    } else {
      requireValue(schemeReleaseAt || paperReleaseAt, 400, "invalid");
      if (schemeReleaseAt) requireValue(existing.scheme_pdf, 400, "pdf");
      await sql`
        update paper
        set
          scheme_release_at = coalesce(${schemeReleaseAt}, scheme_release_at),
          paper_release_at = coalesce(${paperReleaseAt}, paper_release_at)
        where id = ${paperId}
      `;
    }
    return { ok: true };
  }

  if (action === "mark-save") {
    const paperId = posId(b.paper);
    const [paperRow] = await sql`select id, max_marks from paper where id = ${paperId}`;
    requireValue(paperRow, 404, "missing");

    const login = text(b.student_login, 80).toUpperCase();
    const [student] = await sql`
      select id from account where login = ${login} and role = 'student' and verified
    `;
    requireValue(student, 404, "missing");

    const rawStatus = String(b.status || "");
    const topicMarks = parseTopicMarks(b.topic_marks, Number(paperRow.max_marks), rawStatus);
    const rawScore =
      rawStatus === "scored" &&
      (b.score === undefined || b.score === null || b.score === "") &&
      topicMarks &&
      topicMarks.length > 0
        ? Math.round(topicMarks.reduce((s, tm) => s + tm.earned, 0) * 100) / 100
        : b.score;
    const { status, score } = parseMarkValue(rawStatus, rawScore, paperRow.max_marks);
    if (topicMarks && topicMarks.length > 0) {
      const earnedSum = topicMarks.reduce((s, tm) => s + tm.earned, 0);
      const availSum = topicMarks.reduce((s, tm) => s + tm.available, 0);
      requireValue(earnedSum <= Number(score) + 0.001, 400, "invalid");
      if (Math.abs(availSum - Number(paperRow.max_marks)) < 0.01) {
        requireValue(Math.abs(earnedSum - Number(score)) < 0.01, 400, "invalid");
      }
    }

    const note = typeof b.note === "string" ? b.note.trim().slice(0, 300) : "";
    const reason = typeof b.reason === "string" ? b.reason.trim().slice(0, 300) : "";

    return sql.begin(async (tx) => {
      const [prev] = await tx`
        select id from paper_mark where paper = ${paperId} and student = ${student.id}
      `;
      if (prev) requireValue(reason.length > 0, 400, "reason");
      await saveMarkRow(tx, {
        paperId,
        studentId: student.id,
        status,
        score,
        note,
        actorId: user.id,
        reason: prev ? reason : reason || "Initial entry",
        topicMarks,
      });
      return { ok: true };
    });
  }

  if (action === "marks-csv-preview") {
    return evaluateCsv(sql, posId(b.paper), b.csv);
  }

  if (action === "marks-csv-commit") {
    const paperId = posId(b.paper);
    const reason = typeof b.reason === "string" ? b.reason.trim().slice(0, 300) : "";
    const preview = await evaluateCsv(sql, paperId, b.csv);
    requireValue(preview.total > 0 && preview.invalid_count === 0 && preview.duplicate_count === 0, 400, "csv");
    const hasCorrections = preview.rows.some((r) => r.change === "correction");
    if (hasCorrections) requireValue(reason.length > 0, 400, "reason");
    await sql.begin(async (tx) => {
      for (const r of preview.rows) {
        await saveMarkRow(tx, {
          paperId,
          studentId: r.student_id,
          status: r.status,
          score: r.score,
          note: r.note,
          actorId: user.id,
          reason: r.change === "correction" ? reason : "CSV import",
        });
      }
    });
    return { ok: true, saved: preview.rows.length };
  }

  throw new Problem(404, "missing");
}
