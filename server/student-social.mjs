import { cookieHash, Problem, requireValue, text } from "./accounts.mjs";
import { digest, matches, passwordHash } from "./security.mjs";
import { buildStudentProgressSummary, resolvePaperTopic } from "./papers.mjs";
import { colomboDateString, getStudentMonthlyBadges } from "./daily-question.mjs";

const posId = (v) => {
  const n = Number(v);
  requireValue(Number.isSafeInteger(n) && n > 0);
  return n;
};

const optText = (v, max = 300) => {
  if (v === undefined || v === null) return "";
  requireValue(typeof v === "string", 400, "invalid");
  const clean = v.trim();
  requireValue(clean.length <= max, 400, "invalid");
  return clean;
};

const USERNAME_RE = /^[a-z0-9][a-z0-9._]{1,28}[a-z0-9]$/;
const POSITION_RE = /^\d{1,3}%\s+\d{1,3}%$/;

function normalizeJsonList(raw, maxItems = 15, maxFieldLen = 120) {
  if (raw === undefined || raw === null) return [];
  requireValue(Array.isArray(raw) && raw.length <= maxItems, 400, "invalid");
  return raw
    .filter((item) => item && typeof item === "object")
    .map((item, idx) => ({
      id: String(item.id || `item-${idx + 1}`).slice(0, 40),
      title: String(item.title || "").trim().slice(0, maxFieldLen),
      issuer: String(item.issuer || "").trim().slice(0, maxFieldLen),
      year: String(item.year || "").trim().slice(0, 12),
      note: String(item.note || "").trim().slice(0, 220),
    }))
    .filter((item) => item.title.length > 0);
}

export async function ensureStudentSettings(sql, accountId) {
  await sql`
    insert into student_settings(account)
    values(${accountId})
    on conflict (account) do nothing
  `;
  const [row] = await sql`select * from student_settings where account = ${accountId}`;
  return row;
}

export async function isBlockedBetween(sql, aId, bId) {
  if (String(aId) === String(bId)) return false;
  const [row] = await sql`
    select 1 as hit from student_block
    where (blocker_id = ${aId} and blocked_id = ${bId})
       or (blocker_id = ${bId} and blocked_id = ${aId})
    limit 1
  `;
  return Boolean(row);
}

function computeLongestDailyStreak(dateStrings) {
  const unique = [...new Set(dateStrings.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
  if (!unique.length) return { current: 0, longest: 0 };
  const toDays = (s) => Math.floor(Date.parse(`${s}T00:00:00Z`) / 86400000);
  let longest = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i++) {
    if (toDays(unique[i]) - toDays(unique[i - 1]) === 1) {
      run++;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }
  const todayStr = colomboDateString();
  const lastDays = toDays(unique[unique.length - 1]);
  const todayDays = toDays(todayStr);
  let current = 0;
  if (todayDays - lastDays <= 1) {
    current = 1;
    for (let i = unique.length - 2; i >= 0; i--) {
      if (toDays(unique[i + 1]) - toDays(unique[i]) === 1) current++;
      else break;
    }
  }
  return { current, longest };
}

/**
 * Evaluates and persists earned platform badges idempotently in student_badge.
 * Never allows self-granting: calculated strictly from server-verified released data.
 */
export async function syncStudentBadges(sql, studentId, metrics) {
  const candidates = [];

  if (metrics.highestPaperPct >= 100 || metrics.highestQuizPct >= 100) {
    candidates.push({
      code: "FIRST_PERFECT_SCORE",
      title_en: "First Perfect Score",
      title_si: "පළමු පරිපූර්ණ ලකුණු (100%)",
      description_en: "Achieved 100% on a released paper or quiz.",
      description_si: "නිකුත් කළ ප්‍රශ්න පත්‍රයක හෝ කෙටි පරීක්ෂණයක 100% ලකුණු ලබා ගත්තේය.",
    });
  }

  const calcTopic = metrics.topicAccuracy.find((t) =>
    /integrat|differentiat|calcul/i.test(t.topic) && t.papers_counted >= 2 && t.avg_pct >= 85,
  );
  if (calcTopic) {
    candidates.push({
      code: "CALCULUS_MASTER",
      title_en: "Calculus Master",
      title_si: "කලනය ප්‍රවීණයා",
      description_en: "Maintained 85%+ weighted accuracy across Calculus assessments.",
      description_si: "කලනය ඇගයීම්වල 85%+ බරිත නිරවද්‍යතාව පවත්වා ගත්තේය.",
    });
  }

  const mechTopic = metrics.topicAccuracy.find((t) =>
    /kinematic|mechanic|motion|force/i.test(t.topic) && t.papers_counted >= 2 && t.avg_pct >= 85,
  );
  if (mechTopic) {
    candidates.push({
      code: "MECHANICS_MASTER",
      title_en: "Mechanics Master",
      title_si: "යාන්ත්‍ර විද්‍යා ප්‍රවීණයා",
      description_en: "Maintained 85%+ weighted accuracy across Mechanics assessments.",
      description_si: "යාන්ත්‍ර විද්‍යා ඇගයීම්වල 85%+ බරිත නිරවද්‍යතාව පවත්වා ගත්තේය.",
    });
  }

  if (metrics.longestStreak >= 7) {
    candidates.push({
      code: "STREAK_7",
      title_en: "Seven-Day Challenge Streak",
      title_si: "දින 7 අඛණ්ඩ අභියෝග මාලාව",
      description_en: "Solved daily challenges across 7 consecutive Colombo calendar days.",
      description_si: "අඛණ්ඩව දින 7ක් දෛනික ගැටලු සාර්ථකව විසඳුවේය.",
    });
  }

  if (metrics.longestStreak >= 30) {
    candidates.push({
      code: "STREAK_30",
      title_en: "Thirty-Day Challenge Streak",
      title_si: "දින 30 අඛණ්ඩ අභියෝග මාලාව",
      description_en: "Solved daily challenges across 30 consecutive Colombo calendar days.",
      description_si: "අඛණ්ඩව දින 30ක් දෛනික ගැටලු සාර්ථකව විසඳුවේය.",
    });
  }

  if (metrics.improvementDelta !== null && metrics.improvementDelta >= 10) {
    candidates.push({
      code: "MOST_IMPROVED",
      title_en: "Most Improved",
      title_si: "විශිෂ්ට ප්‍රගතිය",
      description_en: "Raised released assessment performance by 10+ percentage points.",
      description_si: "ප්‍රකාශිත ඇගයීම් ලකුණු ප්‍රතිශතය 10%කට වඩා ඉහළ නැංවීය.",
    });
  }

  if (metrics.completedPapers >= 3 && metrics.currentPaperAvg !== null && metrics.currentPaperAvg >= 85) {
    candidates.push({
      code: "PAPER_CHAMPION",
      title_en: "Paper Champion",
      title_si: "ප්‍රශ්න පත්‍ර ශූරයා",
      description_en: "Maintained an 85%+ average across 3 or more released papers.",
      description_si: "ප්‍රකාශිත ප්‍රශ්න පත්‍ර 3ක් හෝ වැඩි ගණනක 85%+ සාමාන්‍යයක් පවත්වා ගත්තේය.",
    });
  }

  for (const b of candidates) {
    await sql`
      insert into student_badge(student, code, source, title_en, title_si, description_en, description_si)
      values(${studentId}, ${b.code}, 'platform', ${b.title_en}, ${b.title_si}, ${b.description_en}, ${b.description_si})
      on conflict (student, code) do nothing
    `;
  }

  const rows = await sql`
    select id, code, source, title_en, title_si, description_en, description_si, metadata, earned_at
    from student_badge
    where student = ${studentId}
    order by earned_at desc, id desc
  `;
  return rows.map((r) => ({
    id: Number(r.id),
    code: r.code,
    source: r.source,
    title_en: r.title_en,
    title_si: r.title_si,
    description_en: r.description_en,
    description_si: r.description_si,
    earned_at: r.earned_at,
  }));
}

async function computeStudentAnalytics(sql, studentId) {
  // 1. Released paper marks
  const rawMarks = await sql`
    select
      m.id, m.paper, m.status, m.score, m.note, m.updated_at,
      p.title as paper_title, p.topic as paper_topic, p.max_marks, p.assessment_window, p.paper_release_at,
      pb.id as batch_id, pb.title as batch_title
    from paper_mark m
    join paper p on p.id = m.paper
    join paper_batch pb on pb.id = p.paper_batch
    where m.student = ${studentId} and p.paper_release_at <= now()
    order by p.paper_release_at asc, p.id asc
  `;

  const markIds = rawMarks.map((r) => r.id);
  const topicRows = markIds.length
    ? await sql`
        select mark_id, topic, earned, available
        from paper_mark_topic
        where mark_id = any(${markIds})
        order by id asc
      `
    : [];
  const topicByMark = new Map();
  for (const tr of topicRows) {
    const list = topicByMark.get(tr.mark_id) || [];
    list.push({ topic: tr.topic, earned: Number(tr.earned), available: Number(tr.available) });
    topicByMark.set(tr.mark_id, list);
  }

  const marks = rawMarks.map((r) => {
    const pct =
      r.status === "scored" && r.score !== null && Number(r.max_marks) > 0
        ? Math.round((Number(r.score) / Number(r.max_marks)) * 1000) / 10
        : null;
    const tms = topicByMark.get(r.id) || [];
    const singleTopic = tms.length ? null : resolvePaperTopic(r.paper_topic, r.paper_title);
    return {
      id: Number(r.id),
      paper: Number(r.paper),
      paper_title: r.paper_title,
      batch_id: Number(r.batch_id),
      batch_title: r.batch_title,
      assessment_window: r.assessment_window,
      topic: tms.length ? tms.map((x) => x.topic).join(", ") : singleTopic || "",
      paper_topic: r.paper_topic || "",
      topic_marks: tms,
      max_marks: Number(r.max_marks),
      status: r.status,
      score: r.score !== null ? Number(r.score) : null,
      percentage: pct,
      note: r.note || "",
      paper_release_at: r.paper_release_at,
      updated_at: r.updated_at,
    };
  });

  // 2. Published quiz submissions
  const rawQuizzes = await sql`
    select
      qs.id, qs.quiz_id, qs.status, qs.score, qs.submitted_at, qs.graded_at,
      q.title as quiz_title, q.topic, q.max_marks, q.assessment_window, q.paper_batch
    from quiz_submission qs
    join quiz q on q.id = qs.quiz_id
    where qs.student = ${studentId} and q.results_published = true
    order by coalesce(qs.graded_at, qs.submitted_at) asc, qs.id asc
  `;
  const quizzes = rawQuizzes.map((q) => ({
    id: Number(q.id),
    quiz_id: Number(q.quiz_id),
    quiz_title: q.quiz_title,
    topic: q.topic || "",
    assessment_window: q.assessment_window,
    paper_batch: Number(q.paper_batch),
    max_marks: Number(q.max_marks),
    status: q.status,
    score: q.score !== null ? Number(q.score) : null,
    percentage:
      q.status === "scored" && q.score !== null && Number(q.max_marks) > 0
        ? Math.round((Number(q.score) / Number(q.max_marks)) * 1000) / 10
        : null,
    submitted_at: q.submitted_at,
    graded_at: q.graded_at,
  }));

  // 3. Endorsed replies count
  const [endorsedRow] = await sql`
    select count(*)::int as cnt
    from community_reply r
    join community_post p on p.id = r.post
    where r.author = ${studentId} and r.endorsed = true and r.status = 'published' and p.status = 'published'
  `;

  const progressSummary = buildStudentProgressSummary(marks, Number(endorsedRow?.cnt || 0));

  // 4. Daily challenge stats & streak
  const dailyAttempts = await sql`
    select scheduled_date::text as date_str, is_correct, earned_tick
    from daily_question_attempt
    where student = ${studentId}
    order by scheduled_date asc, id asc
  `;
  const solvedDates = new Set();
  const tickDates = new Set();
  for (const a of dailyAttempts) {
    if (a.is_correct) solvedDates.add(a.date_str.slice(0, 10));
    if (a.earned_tick) tickDates.add(a.date_str.slice(0, 10));
  }
  const streak = computeLongestDailyStreak([...solvedDates]);
  const totalDailyAttemptedDays = new Set(dailyAttempts.map((a) => a.date_str.slice(0, 10))).size;

  // 5. Total active study seconds
  const [studyRow] = await sql`
    select coalesce(sum(active_seconds), 0)::bigint as total_seconds
    from study_activity_daily
    where student = ${studentId}
  `;
  const totalStudySeconds = Number(studyRow?.total_seconds || 0);

  // 6. Scored papers & quizzes statistics
  const scoredPapers = marks.filter((m) => m.status === "scored" && m.percentage !== null);
  const scoredQuizzes = quizzes.filter((q) => q.status === "scored" && q.percentage !== null);

  const highestPaperPct = scoredPapers.length
    ? Math.max(...scoredPapers.map((m) => Number(m.percentage)))
    : 0;
  const highestQuizPct = scoredQuizzes.length
    ? Math.max(...scoredQuizzes.map((q) => Number(q.percentage)))
    : 0;
  const currentPaperAvg = scoredPapers.length
    ? Math.round((scoredPapers.reduce((s, m) => s + Number(m.percentage), 0) / scoredPapers.length) * 10) / 10
    : null;
  const currentQuizAvg = scoredQuizzes.length
    ? Math.round((scoredQuizzes.reduce((s, q) => s + Number(q.percentage), 0) / scoredQuizzes.length) * 10) / 10
    : null;

  // Monthly average series (from released paper release dates + quiz dates)
  const monthlyMap = new Map();
  for (const m of scoredPapers) {
    const dt = new Date(m.paper_release_at || m.updated_at);
    const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
    const entry = monthlyMap.get(key) || { sum: 0, count: 0 };
    entry.sum += Number(m.percentage);
    entry.count++;
    monthlyMap.set(key, entry);
  }
  const monthlyAverages = [...monthlyMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month_key, v]) => ({
      month_key,
      avg_pct: Math.round((v.sum / v.count) * 10) / 10,
      assessments: v.count,
    }));
  const bestMonthlyAvg = monthlyAverages.length
    ? Math.max(...monthlyAverages.map((m) => m.avg_pct))
    : null;

  // Rolling 3-paper qualifying average
  let highestRollingAvg = null;
  if (scoredPapers.length >= 3) {
    for (let i = 2; i < scoredPapers.length; i++) {
      const avg =
        (Number(scoredPapers[i - 2].percentage) +
          Number(scoredPapers[i - 1].percentage) +
          Number(scoredPapers[i].percentage)) /
        3;
      const rounded = Math.round(avg * 10) / 10;
      if (highestRollingAvg === null || rounded > highestRollingAvg) highestRollingAvg = rounded;
    }
  }

  // Improvement delta & most improved topic
  const improvementDelta =
    scoredPapers.length >= 2
      ? Math.round(
          (Number(scoredPapers[scoredPapers.length - 1].percentage) - Number(scoredPapers[0].percentage)) * 10,
        ) / 10
      : null;

  const strongestTopic = progressSummary.topic_accuracy.length
    ? [...progressSummary.topic_accuracy].sort((a, b) => b.avg_pct - a.avg_pct)[0]
    : null;

  // Most improved topic: compare first vs latest per topic
  const topicHistory = new Map();
  for (const m of scoredPapers) {
    if (m.topic_marks?.length) {
      for (const tm of m.topic_marks) {
        if (tm.available > 0) {
          const arr = topicHistory.get(tm.topic) || [];
          arr.push((tm.earned / tm.available) * 100);
          topicHistory.set(tm.topic, arr);
        }
      }
    } else if (m.topic) {
      const arr = topicHistory.get(m.topic) || [];
      arr.push(Number(m.percentage));
      topicHistory.set(m.topic, arr);
    }
  }
  let mostImprovedTopic = null;
  for (const [topic, scores] of topicHistory.entries()) {
    if (scores.length >= 2) {
      const delta = Math.round((scores[scores.length - 1] - scores[0]) * 10) / 10;
      if (delta > 0 && (!mostImprovedTopic || delta > mostImprovedTopic.delta)) {
        mostImprovedTopic = { topic, delta };
      }
    }
  }

  // 7. 12-month GitHub-style learning activity heatmap (Asia/Colombo calendar dates)
  const studyDaily = await sql`
    select study_date::text as d, active_seconds
    from study_activity_daily
    where student = ${studentId}
      and study_date >= ((now() at time zone 'Asia/Colombo')::date - interval '365 days')
  `;
  const dailyQActivity = await sql`
    select scheduled_date::text as d, count(*)::int as cnt, bool_or(earned_tick) as got_tick
    from daily_question_attempt
    where student = ${studentId}
      and scheduled_date >= ((now() at time zone 'Asia/Colombo')::date - interval '365 days')
    group by scheduled_date
  `;
  const paperActivity = await sql`
    select (m.updated_at at time zone 'Asia/Colombo')::date::text as d, count(*)::int as cnt
    from paper_mark m
    join paper p on p.id = m.paper
    where m.student = ${studentId}
      and p.paper_release_at <= now()
      and m.updated_at >= now() - interval '366 days'
    group by 1
  `;
  const postActivity = await sql`
    select (created at time zone 'Asia/Colombo')::date::text as d, count(*)::int as cnt
    from community_post
    where author = ${studentId} and status = 'published' and created >= now() - interval '366 days'
    group by 1
  `;

  const heatmapMap = new Map();
  const ensureDay = (dateStr) => {
    const d = dateStr.slice(0, 10);
    let item = heatmapMap.get(d);
    if (!item) {
      item = { date: d, study_minutes: 0, daily_attempts: 0, earned_tick: false, papers: 0, posts: 0, score: 0 };
      heatmapMap.set(d, item);
    }
    return item;
  };
  for (const r of studyDaily) {
    const item = ensureDay(r.d);
    item.study_minutes = Math.round(Number(r.active_seconds) / 60);
  }
  for (const r of dailyQActivity) {
    const item = ensureDay(r.d);
    item.daily_attempts = Number(r.cnt);
    item.earned_tick = Boolean(r.got_tick);
  }
  for (const r of paperActivity) {
    const item = ensureDay(r.d);
    item.papers = Number(r.cnt);
  }
  for (const r of postActivity) {
    const item = ensureDay(r.d);
    item.posts = Number(r.cnt);
  }
  const heatmap = [...heatmapMap.values()]
    .map((item) => {
      const score =
        Math.min(4, Math.floor(item.study_minutes / 20)) +
        (item.earned_tick ? 3 : item.daily_attempts > 0 ? 1 : 0) +
        item.papers * 2 +
        item.posts;
      const level = score === 0 ? 0 : score <= 1 ? 1 : score <= 3 ? 2 : score <= 6 ? 3 : 4;
      return { ...item, score, level };
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const monthlyBadges = await getStudentMonthlyBadges(sql, studentId);
  const earnedBadges = await syncStudentBadges(sql, studentId, {
    highestPaperPct,
    highestQuizPct,
    topicAccuracy: progressSummary.topic_accuracy,
    longestStreak: streak.longest,
    improvementDelta,
    completedPapers: scoredPapers.length,
    currentPaperAvg,
  });

  const personalBests = {
    highest_paper_pct: scoredPapers.length ? highestPaperPct : null,
    highest_quiz_pct: scoredQuizzes.length ? highestQuizPct : null,
    best_monthly_avg: bestMonthlyAvg,
    current_average: currentPaperAvg,
    current_quiz_average: currentQuizAvg,
    highest_rolling_avg: highestRollingAvg,
    most_improved_topic: mostImprovedTopic,
    strongest_topic: strongestTopic
      ? { topic: strongestTopic.topic, avg_pct: strongestTopic.avg_pct }
      : null,
    completed_papers: scoredPapers.length,
    completed_quizzes: scoredQuizzes.length,
    daily_solved: solvedDates.size,
    first_attempt_solves: tickDates.size,
    first_attempt_accuracy_pct:
      totalDailyAttemptedDays > 0
        ? Math.round((tickDates.size / totalDailyAttemptedDays) * 1000) / 10
        : null,
    current_streak: streak.current,
    longest_streak: streak.longest,
    total_study_hours: Math.round((totalStudySeconds / 3600) * 10) / 10,
    total_study_seconds: totalStudySeconds,
    improvement_delta: improvementDelta,
  };

  return {
    marks,
    quizzes,
    monthly_averages: monthlyAverages,
    topic_radar_ready: progressSummary.topic_radar_ready,
    topic_accuracy: progressSummary.topic_accuracy,
    milestones: progressSummary.milestones,
    monthly_solver_badges: monthlyBadges,
    badges: earnedBadges,
    personal_bests: personalBests,
    heatmap,
  };
}

export async function studentSocialAction(sql, action, body, user, req) {
  if (action === "settings-get") {
    const settings = await ensureStudentSettings(sql, user.id);
    const [acc] = await sql`
      select
        id, login, role, name, email, verified,
        username, bio, school, exam_year, batch_label, phone, district,
        academic_interests, favorite_topics, learning_goals,
        qualifications, certificates, self_achievements,
        leaderboard_opt_in, leaderboard_alias,
        (avatar_bytes is not null) as has_avatar,
        (cover_bytes is not null) as has_cover,
        avatar_position, cover_position,
        (secret is not null and secret <> '') as mfa_enabled,
        deactivation_requested_at, deactivation_reason
      from account
      where id = ${user.id}
    `;
    const currentHash = req ? cookieHash(req) : "";
    const sessions = await sql`
      select hash, created_at, expires, user_agent
      from session
      where account = ${user.id} and active = true and expires > now()
      order by created_at desc
    `;
    const blocked = await sql`
      select b.blocked_id as id, a.name, a.username, a.batch_label, (a.avatar_bytes is not null) as has_avatar, b.created_at
      from student_block b
      join account a on a.id = b.blocked_id
      where b.blocker_id = ${user.id}
      order by b.created_at desc
    `;
    const tickets = await sql`
      select id, category, subject, status, created_at
      from support_ticket
      where account_id = ${user.id}
      order by created_at desc
      limit 10
    `;
    return {
      account: {
        ...acc,
        id: String(acc.id),
        exam_year: acc.exam_year ? Number(acc.exam_year) : null,
        qualifications: Array.isArray(acc.qualifications) ? acc.qualifications : [],
        certificates: Array.isArray(acc.certificates) ? acc.certificates : [],
        self_achievements: Array.isArray(acc.self_achievements) ? acc.self_achievements : [],
      },
      settings,
      sessions: sessions.map((s, idx) => ({
        id: `sess-${idx + 1}`,
        is_current: s.hash === currentHash,
        created_at: s.created_at,
        expires: s.expires,
        user_agent: s.user_agent || "Integral Academy session",
      })),
      blocked: blocked.map((b) => ({
        id: String(b.id),
        name: b.name,
        username: b.username || "",
        batch_label: b.batch_label || "",
        has_avatar: Boolean(b.has_avatar),
        created_at: b.created_at,
      })),
      support_tickets: tickets.map((t) => ({ ...t, id: Number(t.id) })),
    };
  }

  if (action === "settings-account-save") {
    const name = body.name !== undefined ? text(body.name, 160) : undefined;
    let username;
    if (body.username !== undefined) {
      const raw = String(body.username || "").trim().toLowerCase();
      if (raw === "") {
        username = null;
      } else {
        requireValue(USERNAME_RE.test(raw), 400, "username");
        const [taken] = await sql`
          select id from account
          where lower(username) = ${raw} and id <> ${user.id}
        `;
        requireValue(!taken, 409, "username_taken");
        username = raw;
      }
    }
    const examYear =
      body.exam_year === "" || body.exam_year === null || body.exam_year === undefined
        ? undefined
        : Number(body.exam_year);
    if (examYear !== undefined) {
      requireValue(Number.isInteger(examYear) && examYear >= 2020 && examYear <= 2040, 400, "invalid");
    }

    const [cur] = await sql`
      select name, username, bio, school, exam_year, batch_label, phone, district,
             academic_interests, favorite_topics, learning_goals,
             qualifications, certificates, self_achievements,
             avatar_position, cover_position
      from account where id = ${user.id}
    `;
    const nextExamYear =
      body.exam_year === "" || body.exam_year === null
        ? null
        : examYear !== undefined
          ? examYear
          : cur.exam_year;
    const nextBatchLabel =
      body.batch_label !== undefined
        ? optText(body.batch_label, 40)
        : nextExamYear && !cur.batch_label
          ? `${nextExamYear} A/L`
          : cur.batch_label;

    const avatarPos =
      body.avatar_position !== undefined
        ? (requireValue(POSITION_RE.test(String(body.avatar_position)), 400, "invalid"), String(body.avatar_position))
        : cur.avatar_position;
    const coverPos =
      body.cover_position !== undefined
        ? (requireValue(POSITION_RE.test(String(body.cover_position)), 400, "invalid"), String(body.cover_position))
        : cur.cover_position;

    await sql`
      update account
      set
        name = ${name ?? cur.name},
        username = ${username !== undefined ? username : cur.username},
        bio = ${body.bio !== undefined ? optText(body.bio, 420) : cur.bio},
        school = ${body.school !== undefined ? optText(body.school, 140) : cur.school},
        exam_year = ${nextExamYear},
        batch_label = ${nextBatchLabel},
        phone = ${body.phone !== undefined ? optText(body.phone, 30) : cur.phone},
        district = ${body.district !== undefined ? optText(body.district, 60) : cur.district},
        academic_interests = ${body.academic_interests !== undefined ? optText(body.academic_interests, 300) : cur.academic_interests},
        favorite_topics = ${body.favorite_topics !== undefined ? optText(body.favorite_topics, 240) : cur.favorite_topics},
        learning_goals = ${body.learning_goals !== undefined ? optText(body.learning_goals, 400) : cur.learning_goals},
        qualifications = ${sql.json(body.qualifications !== undefined ? normalizeJsonList(body.qualifications) : cur.qualifications || [])},
        certificates = ${sql.json(body.certificates !== undefined ? normalizeJsonList(body.certificates) : cur.certificates || [])},
        self_achievements = ${sql.json(body.self_achievements !== undefined ? normalizeJsonList(body.self_achievements) : cur.self_achievements || [])},
        avatar_position = ${avatarPos},
        cover_position = ${coverPos}
      where id = ${user.id}
    `;
    return { ok: true };
  }

  if (action === "settings-appearance-save") {
    const cur = await ensureStudentSettings(sql, user.id);
    const theme_mode = body.theme_mode ?? cur.theme_mode;
    const language = body.language ?? cur.language;
    const density = body.density ?? cur.density;
    requireValue(["light", "dark", "system"].includes(theme_mode), 400, "invalid");
    requireValue(["en", "si"].includes(language), 400, "invalid");
    requireValue(["comfortable", "compact"].includes(density), 400, "invalid");
    await sql`
      update student_settings
      set
        theme_mode = ${theme_mode},
        language = ${language},
        reduce_motion = ${body.reduce_motion !== undefined ? Boolean(body.reduce_motion) : cur.reduce_motion},
        data_saver = ${body.data_saver !== undefined ? Boolean(body.data_saver) : cur.data_saver},
        density = ${density},
        updated_at = now()
      where account = ${user.id}
    `;
    return { ok: true };
  }

  if (action === "settings-privacy-save") {
    const cur = await ensureStudentSettings(sql, user.id);
    await sql.begin(async (tx) => {
      await tx`
        update student_settings
        set
          is_private_account = ${body.is_private_account !== undefined ? Boolean(body.is_private_account) : cur.is_private_account},
          allow_search_discovery = ${body.allow_search_discovery !== undefined ? Boolean(body.allow_search_discovery) : cur.allow_search_discovery},
          allow_follow_requests = ${body.allow_follow_requests !== undefined ? Boolean(body.allow_follow_requests) : cur.allow_follow_requests},
          show_school = ${body.show_school !== undefined ? Boolean(body.show_school) : cur.show_school},
          show_batch = ${body.show_batch !== undefined ? Boolean(body.show_batch) : cur.show_batch},
          show_followers_list = ${body.show_followers_list !== undefined ? Boolean(body.show_followers_list) : cur.show_followers_list},
          show_achievements = ${body.show_achievements !== undefined ? Boolean(body.show_achievements) : cur.show_achievements},
          allow_academic_comparison = ${body.allow_academic_comparison !== undefined ? Boolean(body.allow_academic_comparison) : cur.allow_academic_comparison},
          show_activity_status = ${body.show_activity_status !== undefined ? Boolean(body.show_activity_status) : cur.show_activity_status},
          updated_at = now()
        where account = ${user.id}
      `;
      if (body.leaderboard_opt_in !== undefined || body.leaderboard_alias !== undefined) {
        const [acc] = await tx`select leaderboard_opt_in, leaderboard_alias from account where id = ${user.id}`;
        const optIn =
          body.leaderboard_opt_in !== undefined ? Boolean(body.leaderboard_opt_in) : acc.leaderboard_opt_in;
        const alias =
          body.leaderboard_alias !== undefined ? optText(body.leaderboard_alias, 40) : acc.leaderboard_alias;
        await tx`
          update account
          set leaderboard_opt_in = ${optIn}, leaderboard_alias = ${alias}
          where id = ${user.id}
        `;
      }
    });
    return { ok: true };
  }

  if (action === "settings-notifications-save") {
    const cur = await ensureStudentSettings(sql, user.id);
    await sql`
      update student_settings
      set
        notify_announcements = ${body.notify_announcements !== undefined ? Boolean(body.notify_announcements) : cur.notify_announcements},
        notify_lessons = ${body.notify_lessons !== undefined ? Boolean(body.notify_lessons) : cur.notify_lessons},
        notify_papers = ${body.notify_papers !== undefined ? Boolean(body.notify_papers) : cur.notify_papers},
        notify_schemes = ${body.notify_schemes !== undefined ? Boolean(body.notify_schemes) : cur.notify_schemes},
        notify_results = ${body.notify_results !== undefined ? Boolean(body.notify_results) : cur.notify_results},
        notify_messages = ${body.notify_messages !== undefined ? Boolean(body.notify_messages) : cur.notify_messages},
        notify_daily_challenge = ${body.notify_daily_challenge !== undefined ? Boolean(body.notify_daily_challenge) : cur.notify_daily_challenge},
        notify_followers = ${body.notify_followers !== undefined ? Boolean(body.notify_followers) : cur.notify_followers},
        notify_follow_requests = ${body.notify_follow_requests !== undefined ? Boolean(body.notify_follow_requests) : cur.notify_follow_requests},
        notify_reactions_comments = ${body.notify_reactions_comments !== undefined ? Boolean(body.notify_reactions_comments) : cur.notify_reactions_comments},
        notify_achievements = ${body.notify_achievements !== undefined ? Boolean(body.notify_achievements) : cur.notify_achievements},
        updated_at = now()
      where account = ${user.id}
    `;
    return { ok: true };
  }

  if (action === "settings-change-password") {
    requireValue(typeof body.current_password === "string" && body.current_password.length > 0, 400, "credentials");
    requireValue(
      typeof body.new_password === "string" && body.new_password.length >= 12 && body.new_password.length <= 128,
      400,
      "password",
    );
    const currentHash = req ? cookieHash(req) : "";
    await sql.begin(async (tx) => {
      const [acc] = await tx`select id, password from account where id = ${user.id} for update`;
      const ok = await matches(body.current_password, acc.password);
      requireValue(ok, 401, "credentials");
      const nextHash = await passwordHash(body.new_password);
      await tx`update account set password = ${nextHash} where id = ${user.id}`;
      // Invalidate all other sessions while preserving the current active session
      if (currentHash) {
        await tx`delete from session where account = ${user.id} and hash <> ${currentHash}`;
      }
    });
    return { ok: true };
  }

  if (action === "settings-logout-other-sessions") {
    const currentHash = req ? cookieHash(req) : "";
    const removed = await sql`
      delete from session
      where account = ${user.id} and hash <> ${currentHash}
      returning hash
    `;
    return { ok: true, removed_count: removed.length };
  }

  if (action === "settings-request-deactivation") {
    requireValue(typeof body.current_password === "string" && body.current_password.length > 0, 400, "credentials");
    requireValue(String(body.confirm || "").trim().toUpperCase() === "DEACTIVATE", 400, "invalid");
    const reason = optText(body.reason || "", 400);
    await sql.begin(async (tx) => {
      const [acc] = await tx`select id, password from account where id = ${user.id} for update`;
      const ok = await matches(body.current_password, acc.password);
      requireValue(ok, 401, "credentials");
      await tx`
        update account
        set deactivation_requested_at = now(), deactivation_reason = ${reason}
        where id = ${user.id}
      `;
    });
    return { ok: true };
  }

  if (action === "support-ticket-create") {
    const category = String(body.category || "").trim();
    requireValue(["problem", "inappropriate", "admin_contact"].includes(category), 400, "invalid");
    const subject = text(body.subject, 160);
    const details = text(body.details, 2000);
    const [row] = await sql`
      insert into support_ticket(account_id, category, subject, details)
      values(${user.id}, ${category}, ${subject}, ${details})
      returning id, category, subject, status, created_at
    `;
    return { ok: true, ticket: { ...row, id: Number(row.id) } };
  }

  if (action === "profile-image-remove") {
    const kind = String(body.kind || "");
    requireValue(kind === "avatar" || kind === "cover", 400, "invalid");
    if (kind === "avatar") {
      await sql`
        update account
        set avatar_bytes = null, avatar_mime = '', avatar_position = '50% 50%'
        where id = ${user.id}
      `;
    } else {
      await sql`
        update account
        set cover_bytes = null, cover_mime = '', cover_position = '50% 50%'
        where id = ${user.id}
      `;
    }
    return { ok: true };
  }

  if (action === "student-search") {
    const q = optText(body.q || "", 80);
    const limit = Math.min(30, Math.max(1, Number(body.limit) || 12));
    const offset = Math.max(0, Number(body.offset) || 0);
    const pattern = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
    const rows = await sql`
      select
        a.id, a.name, a.username, a.batch_label, a.exam_year,
        (a.avatar_bytes is not null) as has_avatar,
        a.avatar_position,
        coalesce(st.is_private_account, false) as is_private_account,
        coalesce(st.show_batch, true) as show_batch,
        coalesce(st.show_achievements, true) as show_achievements,
        f_out.status as follow_status,
        (f_in.status = 'accepted') as follows_me
      from account a
      left join student_settings st on st.account = a.id
      left join student_follow f_out on f_out.follower_id = ${user.id} and f_out.following_id = a.id
      left join student_follow f_in on f_in.follower_id = a.id and f_in.following_id = ${user.id}
      where a.role = 'student'
        and a.verified = true
        and a.id <> ${user.id}
        and coalesce(st.allow_search_discovery, true) = true
        and not exists (
          select 1 from student_block sb
          where (sb.blocker_id = ${user.id} and sb.blocked_id = a.id)
             or (sb.blocker_id = a.id and sb.blocked_id = ${user.id})
        )
        and (
          ${q === ""}
          or a.name ilike ${pattern} escape '\\'
          or coalesce(a.username, '') ilike ${pattern} escape '\\'
        )
      order by
        case when lower(coalesce(a.username, '')) = lower(${q}) then 0 else 1 end,
        a.name asc,
        a.id asc
      limit ${limit + 1}
      offset ${offset}
    `;
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const ids = pageRows.map((r) => r.id);
    const badgeRows = ids.length
      ? await sql`
          select student, code, source, title_en, title_si
          from student_badge
          where student = any(${ids})
          order by earned_at desc
        `
      : [];
    const badgesByStudent = new Map();
    for (const b of badgeRows) {
      const k = String(b.student);
      const list = badgesByStudent.get(k) || [];
      if (list.length < 3) list.push({ code: b.code, source: b.source, title_en: b.title_en, title_si: b.title_si });
      badgesByStudent.set(k, list);
    }

    return {
      query: q,
      has_more: hasMore,
      next_offset: hasMore ? offset + limit : null,
      results: pageRows.map((r) => ({
        id: String(r.id),
        name: r.name,
        username: r.username || "",
        batch_label: r.show_batch ? r.batch_label || (r.exam_year ? `${r.exam_year} A/L` : "") : "",
        has_avatar: Boolean(r.has_avatar),
        avatar_position: r.avatar_position || "50% 50%",
        is_private: Boolean(r.is_private_account),
        follow_status:
          r.follow_status === "accepted"
            ? "following"
            : r.follow_status === "pending"
              ? "requested"
              : "none",
        follows_me: Boolean(r.follows_me),
        badges: r.show_achievements ? badgesByStudent.get(String(r.id)) || [] : [],
      })),
    };
  }

  if (action === "social-follow") {
    const targetId = posId(body.target_id);
    requireValue(String(targetId) !== String(user.id), 400, "invalid");
    requireValue(!(await isBlockedBetween(sql, user.id, targetId)), 403, "denied");
    const [target] = await sql`
      select a.id, a.role, a.verified,
             coalesce(st.is_private_account, false) as is_private_account,
             coalesce(st.allow_follow_requests, true) as allow_follow_requests,
             coalesce(st.notify_followers, true) as notify_followers,
             coalesce(st.notify_follow_requests, true) as notify_follow_requests
      from account a
      left join student_settings st on st.account = a.id
      where a.id = ${targetId} and a.role = 'student' and a.verified = true
    `;
    requireValue(target, 404, "missing");
    requireValue(target.allow_follow_requests, 403, "denied");

    const nextStatus = target.is_private_account ? "pending" : "accepted";
    await sql.begin(async (tx) => {
      await tx`
        insert into student_follow(follower_id, following_id, status, responded_at)
        values(${user.id}, ${targetId}, ${nextStatus}, ${nextStatus === "accepted" ? tx`now()` : null})
        on conflict (follower_id, following_id) do nothing
      `;
      const shouldNotify =
        nextStatus === "accepted" ? target.notify_followers : target.notify_follow_requests;
      if (shouldNotify) {
        const msg =
          nextStatus === "accepted"
            ? `${user.name} started following you.`
            : `${user.name} requested to follow you.`;
        await tx`
          insert into notification(recipient, kind, title, body, link)
          values(${targetId}, 'social', ${nextStatus === "accepted" ? "New follower" : "Follow request"}, ${msg}, '/profile')
        `;
      }
    });
    return { ok: true, status: nextStatus === "accepted" ? "following" : "requested" };
  }

  if (action === "social-unfollow") {
    const targetId = posId(body.target_id);
    await sql`
      delete from student_follow
      where follower_id = ${user.id} and following_id = ${targetId}
    `;
    return { ok: true, status: "none" };
  }

  if (action === "social-follow-respond") {
    const followerId = posId(body.follower_id);
    const decision = String(body.decision || "");
    requireValue(decision === "accept" || decision === "decline", 400, "invalid");
    if (decision === "decline") {
      await sql`
        delete from student_follow
        where follower_id = ${followerId} and following_id = ${user.id} and status = 'pending'
      `;
      return { ok: true, decision: "declined" };
    }
    const [updated] = await sql`
      update student_follow
      set status = 'accepted', responded_at = now()
      where follower_id = ${followerId} and following_id = ${user.id} and status = 'pending'
      returning follower_id
    `;
    requireValue(updated, 404, "missing");
    await sql`
      insert into notification(recipient, kind, title, body, link)
      values(${followerId}, 'social', 'Follow request accepted', ${`${user.name} accepted your follow request.`}, ${`/u/${user.id}`})
    `;
    return { ok: true, decision: "accepted" };
  }

  if (action === "social-remove-follower") {
    const followerId = posId(body.follower_id);
    await sql`
      delete from student_follow
      where follower_id = ${followerId} and following_id = ${user.id}
    `;
    return { ok: true };
  }

  if (action === "social-block") {
    const targetId = posId(body.target_id);
    requireValue(String(targetId) !== String(user.id), 400, "invalid");
    await sql.begin(async (tx) => {
      await tx`
        insert into student_block(blocker_id, blocked_id)
        values(${user.id}, ${targetId})
        on conflict do nothing
      `;
      await tx`
        delete from student_follow
        where (follower_id = ${user.id} and following_id = ${targetId})
           or (follower_id = ${targetId} and following_id = ${user.id})
      `;
    });
    return { ok: true };
  }

  if (action === "social-unblock") {
    const targetId = posId(body.target_id);
    await sql`
      delete from student_block
      where blocker_id = ${user.id} and blocked_id = ${targetId}
    `;
    return { ok: true };
  }

  if (action === "social-report-user") {
    const targetId = posId(body.target_id);
    requireValue(String(targetId) !== String(user.id), 400, "invalid");
    const reason = text(body.reason, 120);
    const details = optText(body.details || "", 1000);
    await sql`
      insert into user_report(reporter_id, target_account_id, reason, details)
      values(${user.id}, ${targetId}, ${reason}, ${details})
    `;
    return { ok: true };
  }

  if (action === "social-connections") {
    const targetId = body.target_id ? posId(body.target_id) : Number(user.id);
    const isOwner = String(targetId) === String(user.id);
    if (!isOwner) {
      requireValue(!(await isBlockedBetween(sql, user.id, targetId)), 403, "denied");
      const st = await ensureStudentSettings(sql, targetId);
      requireValue(st.show_followers_list, 403, "denied");
      if (st.is_private_account) {
        const [rel] = await sql`
          select 1 from student_follow
          where follower_id = ${user.id} and following_id = ${targetId} and status = 'accepted'
        `;
        requireValue(rel || user.role !== "student", 403, "denied");
      }
    }

    const followers = await sql`
      select a.id, a.name, a.username, a.batch_label, (a.avatar_bytes is not null) as has_avatar,
             coalesce(st.show_batch, true) as show_batch,
             f_me.status as my_follow_status
      from student_follow f
      join account a on a.id = f.follower_id
      left join student_settings st on st.account = a.id
      left join student_follow f_me on f_me.follower_id = ${user.id} and f_me.following_id = a.id
      where f.following_id = ${targetId} and f.status = 'accepted'
        and not exists (
          select 1 from student_block sb
          where (sb.blocker_id = ${user.id} and sb.blocked_id = a.id)
             or (sb.blocker_id = a.id and sb.blocked_id = ${user.id})
        )
      order by f.created_at desc
    `;
    const following = await sql`
      select a.id, a.name, a.username, a.batch_label, (a.avatar_bytes is not null) as has_avatar,
             coalesce(st.show_batch, true) as show_batch,
             f_me.status as my_follow_status
      from student_follow f
      join account a on a.id = f.following_id
      left join student_settings st on st.account = a.id
      left join student_follow f_me on f_me.follower_id = ${user.id} and f_me.following_id = a.id
      where f.follower_id = ${targetId} and f.status = 'accepted'
        and not exists (
          select 1 from student_block sb
          where (sb.blocker_id = ${user.id} and sb.blocked_id = a.id)
             or (sb.blocker_id = a.id and sb.blocked_id = ${user.id})
        )
      order by f.created_at desc
    `;
    const pending = isOwner
      ? await sql`
          select a.id, a.name, a.username, a.batch_label, (a.avatar_bytes is not null) as has_avatar, f.created_at
          from student_follow f
          join account a on a.id = f.follower_id
          where f.following_id = ${user.id} and f.status = 'pending'
          order by f.created_at desc
        `
      : [];

    const mapPerson = (r) => ({
      id: String(r.id),
      name: r.name,
      username: r.username || "",
      batch_label: r.show_batch === false ? "" : r.batch_label || "",
      has_avatar: Boolean(r.has_avatar),
      follow_status:
        r.my_follow_status === "accepted"
          ? "following"
          : r.my_follow_status === "pending"
            ? "requested"
            : "none",
    });

    return {
      followers: followers.map(mapPerson),
      following: following.map(mapPerson),
      pending_requests: pending.map((r) => ({
        id: String(r.id),
        name: r.name,
        username: r.username || "",
        batch_label: r.batch_label || "",
        has_avatar: Boolean(r.has_avatar),
        created_at: r.created_at,
      })),
    };
  }

  if (action === "student-profile") {
    const rawHandle = String(body.handle || body.id || "").trim();
    let target;
    if (!rawHandle || rawHandle === "me" || rawHandle === String(user.id)) {
      const [row] = await sql`select * from account where id = ${user.id}`;
      target = row;
    } else if (/^\d{1,12}$/.test(rawHandle)) {
      const [row] = await sql`select * from account where id = ${Number(rawHandle)} and role = 'student' and verified = true`;
      target = row;
    } else {
      const [row] = await sql`
        select * from account
        where lower(username) = ${rawHandle.replace(/^@/, "").toLowerCase()}
          and role = 'student' and verified = true
      `;
      target = row;
    }
    requireValue(target, 404, "missing");

    const isOwner = String(target.id) === String(user.id);
    const isStaff = user.role !== "student";
    if (!isOwner && !isStaff) {
      requireValue(!(await isBlockedBetween(sql, user.id, target.id)), 404, "missing");
    }

    const targetSettings = await ensureStudentSettings(sql, target.id);
    const viewerSettings = await ensureStudentSettings(sql, user.id);

    const [relOut] = isOwner
      ? [null]
      : await sql`
          select status from student_follow
          where follower_id = ${user.id} and following_id = ${target.id}
        `;
    const [relIn] = isOwner
      ? [null]
      : await sql`
          select status from student_follow
          where follower_id = ${target.id} and following_id = ${user.id}
        `;
    const followStatus =
      relOut?.status === "accepted"
        ? "following"
        : relOut?.status === "pending"
          ? "requested"
          : "none";
    const canViewDetails = isOwner || isStaff || !targetSettings.is_private_account || followStatus === "following";

    const [counts] = await sql`
      select
        (select count(*)::int from community_post where author = ${target.id} and status = 'published' and audience = 'public') as public_posts,
        (select count(*)::int from community_post where author = ${target.id} and status = 'published') as all_posts,
        (select count(*)::int from student_follow where following_id = ${target.id} and status = 'accepted') as followers,
        (select count(*)::int from student_follow where follower_id = ${target.id} and status = 'accepted') as following,
        (select count(*)::int from student_follow where following_id = ${target.id} and status = 'pending') as pending_requests
    `;

    // Published posts visible to this viewer
    const posts = canViewDetails
      ? await sql`
          select id, kind, title, body, topic, audience, created as created_at,
                 (select count(*)::int from community_reaction where post = community_post.id) as reaction_count,
                 (select count(*)::int from community_reply where post = community_post.id and status = 'published') as reply_count
          from community_post
          where author = ${target.id}
            and status = 'published'
            and (${isOwner || isStaff} or audience = 'public')
          order by created desc
          limit 30
        `
      : [];

    const savedPosts = isOwner
      ? await sql`
          select p.id, p.kind, p.title, p.body, p.topic, p.created as created_at, a.name as author_name
          from community_bookmark b
          join community_post p on p.id = b.post
          join account a on a.id = p.author
          where b.account = ${user.id} and p.status = 'published'
          order by b.created desc
          limit 30
        `
      : [];

    const enrolledClasses = isOwner
      ? await sql`
          select distinct c.id, c.name as title, b.name as batch_name, m.name as month_label, m.starts, m.ends
          from access_grant g
          join month m on m.id = g.month
          join course c on c.id = m.course
          join batch b on b.id = c.batch
          where g.student = ${user.id} and not g.revoked
          order by m.starts desc
        `
      : [];

    const resources = isOwner
      ? await sql`
          select p.id, p.title, pb.title as batch_title, p.assessment_window,
                 (p.paper_release_at <= now()) as paper_released,
                 (p.scheme_pdf is not null and p.scheme_release_at is not null and p.scheme_release_at <= now()) as scheme_released
          from paper p
          join paper_batch pb on pb.id = p.paper_batch
          where p.paper_release_at <= now()
            and (
              exists(select 1 from paper_batch_access pba where pba.student = ${user.id} and pba.paper_batch = pb.id and pba.status = 'approved')
              or exists(
                select 1 from access_grant g
                join month m on m.id = g.month
                where pb.bundled_month = g.month and g.student = ${user.id} and not g.revoked
                  and (now() at time zone 'Asia/Colombo')::date between m.starts and m.ends
              )
            )
          order by p.paper_release_at desc
          limit 20
        `
      : [];

    const analytics =
      isOwner || isStaff || (canViewDetails && targetSettings.show_achievements)
        ? await computeStudentAnalytics(sql, target.id)
        : null;

    const canCompare =
      !isOwner &&
      canViewDetails &&
      Boolean(viewerSettings.allow_academic_comparison) &&
      Boolean(targetSettings.allow_academic_comparison);

    return {
      is_owner: isOwner,
      can_view_details: canViewDetails,
      can_compare: canCompare,
      viewer_allows_comparison: Boolean(viewerSettings.allow_academic_comparison),
      target_allows_comparison: Boolean(targetSettings.allow_academic_comparison),
      follow_status: followStatus,
      follows_me: relIn?.status === "accepted",
      profile: {
        id: String(target.id),
        login: isOwner || isStaff ? target.login : undefined,
        name: target.name,
        username: target.username || "",
        bio: canViewDetails ? target.bio || "" : "",
        school:
          isOwner || isStaff || (canViewDetails && targetSettings.show_school)
            ? target.school || ""
            : "",
        exam_year:
          isOwner || isStaff || targetSettings.show_batch
            ? target.exam_year
              ? Number(target.exam_year)
              : null
            : null,
        batch_label:
          isOwner || isStaff || targetSettings.show_batch
            ? target.batch_label || (target.exam_year ? `${target.exam_year} A/L` : "")
            : "",
        academic_interests: canViewDetails ? target.academic_interests || "" : "",
        favorite_topics: canViewDetails ? target.favorite_topics || "" : "",
        learning_goals: canViewDetails ? target.learning_goals || "" : "",
        qualifications:
          canViewDetails && Array.isArray(target.qualifications) ? target.qualifications : [],
        certificates:
          isOwner || isStaff
            ? Array.isArray(target.certificates)
              ? target.certificates
              : []
            : [],
        self_achievements:
          canViewDetails && Array.isArray(target.self_achievements) ? target.self_achievements : [],
        has_avatar: Boolean(target.avatar_bytes),
        has_cover: Boolean(target.cover_bytes),
        avatar_position: target.avatar_position || "50% 50%",
        cover_position: target.cover_position || "50% 50%",
        is_private: Boolean(targetSettings.is_private_account),
        show_followers_list: isOwner || Boolean(targetSettings.show_followers_list),
        show_achievements: isOwner || Boolean(targetSettings.show_achievements),
        last_active_at:
          isOwner || targetSettings.show_activity_status ? target.last_active_at : null,
        leaderboard_opt_in: isOwner ? Boolean(target.leaderboard_opt_in) : undefined,
        leaderboard_alias: isOwner ? target.leaderboard_alias || "" : undefined,
      },
      stats: {
        posts: isOwner || isStaff ? Number(counts.all_posts) : Number(counts.public_posts),
        followers: Number(counts.followers),
        following: Number(counts.following),
        pending_requests: isOwner ? Number(counts.pending_requests) : 0,
      },
      posts: posts.map((p) => ({
        id: Number(p.id),
        kind: p.kind,
        title: p.title,
        body: p.body,
        topic: p.topic,
        audience: p.audience,
        created_at: p.created_at,
        reaction_count: Number(p.reaction_count),
        reply_count: Number(p.reply_count),
      })),
      saved_posts: savedPosts.map((p) => ({
        id: Number(p.id),
        kind: p.kind,
        title: p.title,
        body: p.body,
        topic: p.topic,
        created_at: p.created_at,
        author_name: p.author_name,
      })),
      enrolled_classes: enrolledClasses.map((c) => ({
        id: Number(c.id),
        title: c.title,
        batch_name: c.batch_name,
        month_label: c.month_label,
        starts: c.starts,
        ends: c.ends,
      })),
      resources: resources.map((r) => ({
        id: Number(r.id),
        title: r.title,
        batch_title: r.batch_title,
        assessment_window: r.assessment_window,
        paper_released: Boolean(r.paper_released),
        scheme_released: Boolean(r.scheme_released),
      })),
      // Private individual marks & detailed records ONLY for owner or staff
      marks: isOwner || isStaff ? analytics?.marks || [] : [],
      quizzes: isOwner || isStaff ? analytics?.quizzes || [] : [],
      monthly_averages: isOwner || isStaff ? analytics?.monthly_averages || [] : [],
      topic_radar_ready: isOwner || isStaff ? Boolean(analytics?.topic_radar_ready) : false,
      topic_accuracy: isOwner || isStaff ? analytics?.topic_accuracy || [] : [],
      milestones: analytics?.milestones || [],
      monthly_solver_badges: analytics?.monthly_solver_badges || [],
      badges: analytics?.badges || [],
      personal_bests: analytics?.personal_bests || null,
      heatmap: isOwner || isStaff ? analytics?.heatmap || [] : [],
    };
  }

  if (action === "student-compare") {
    const targetId = posId(body.target_id);
    requireValue(String(targetId) !== String(user.id), 400, "invalid");
    requireValue(!(await isBlockedBetween(sql, user.id, targetId)), 403, "denied");

    const [target] = await sql`
      select id, name, username, batch_label, exam_year, (avatar_bytes is not null) as has_avatar
      from account
      where id = ${targetId} and role = 'student' and verified = true
    `;
    requireValue(target, 404, "missing");

    const mySettings = await ensureStudentSettings(sql, user.id);
    const targetSettings = await ensureStudentSettings(sql, targetId);
    requireValue(mySettings.allow_academic_comparison, 403, "comparison_disabled_self");
    requireValue(targetSettings.allow_academic_comparison, 403, "comparison_disabled_target");

    if (targetSettings.is_private_account && user.role === "student") {
      const [rel] = await sql`
        select 1 from student_follow
        where follower_id = ${user.id} and following_id = ${targetId} and status = 'accepted'
      `;
      requireValue(rel, 403, "denied");
    }

    const [meAcc] = await sql`
      select id, name, username, batch_label, exam_year, (avatar_bytes is not null) as has_avatar
      from account where id = ${user.id}
    `;

    // Check shared paper batches / compatible exam year
    const sharedBatches = await sql`
      select pb.id, pb.title, pb.active_window
      from paper_batch pb
      where exists(
        select 1 from paper_mark m1 join paper p1 on p1.id = m1.paper
        where m1.student = ${user.id} and p1.paper_batch = pb.id and p1.paper_release_at <= now() and m1.status = 'scored'
      )
      and exists(
        select 1 from paper_mark m2 join paper p2 on p2.id = m2.paper
        where m2.student = ${targetId} and p2.paper_batch = pb.id and p2.paper_release_at <= now() and m2.status = 'scored'
      )
    `;

    const myAnalytics = await computeStudentAnalytics(sql, user.id);
    const targetAnalytics = await computeStudentAnalytics(sql, targetId);

    // Restrict paper comparison to shared released paper IDs when available, else note clearly
    const myPaperIds = new Set(
      myAnalytics.marks.filter((m) => m.status === "scored").map((m) => m.paper),
    );
    const sharedPaperIds = new Set(
      targetAnalytics.marks
        .filter((m) => m.status === "scored" && myPaperIds.has(m.paper))
        .map((m) => m.paper),
    );

    const avgOnShared = (marks) => {
      const subset = sharedPaperIds.size
        ? marks.filter((m) => m.status === "scored" && sharedPaperIds.has(m.paper))
        : marks.filter((m) => m.status === "scored");
      if (!subset.length) return null;
      return Math.round((subset.reduce((s, m) => s + Number(m.percentage), 0) / subset.length) * 10) / 10;
    };

    const compatibleYear =
      !meAcc.exam_year || !target.exam_year || Number(meAcc.exam_year) === Number(target.exam_year);
    const hasComparableAssessments =
      sharedPaperIds.size > 0 ||
      (compatibleYear &&
        (myAnalytics.personal_bests.completed_papers > 0 ||
          myAnalytics.personal_bests.daily_solved > 0) &&
        (targetAnalytics.personal_bests.completed_papers > 0 ||
          targetAnalytics.personal_bests.daily_solved > 0));

    // Shared topics list (aggregates only — no raw marks)
    const allTopics = new Set([
      ...myAnalytics.topic_accuracy.map((t) => t.topic),
      ...targetAnalytics.topic_accuracy.map((t) => t.topic),
    ]);
    const topicComparison = [...allTopics].map((topic) => ({
      topic,
      me_pct: myAnalytics.topic_accuracy.find((t) => t.topic === topic)?.avg_pct ?? null,
      peer_pct: targetAnalytics.topic_accuracy.find((t) => t.topic === topic)?.avg_pct ?? null,
    }));

    return {
      comparable: hasComparableAssessments,
      shared_paper_count: sharedPaperIds.size,
      shared_batches: sharedBatches.map((b) => ({
        id: Number(b.id),
        title: b.title,
        active_window: b.active_window,
      })),
      same_cohort: compatibleYear,
      note_en:
        sharedPaperIds.size > 0
          ? `Comparing across ${sharedPaperIds.size} shared released paper(s) and daily challenge progress.`
          : hasComparableAssessments
            ? "Comparing overall compatible-cohort aggregates and daily challenge activity."
            : "Insufficient comparable released assessments yet. Complete shared papers or daily challenges to unlock deeper comparisons.",
      note_si:
        sharedPaperIds.size > 0
          ? `පොදු ප්‍රකාශිත ප්‍රශ්න පත්‍ර ${sharedPaperIds.size}ක් සහ දෛනික ගැටලු ප්‍රගතිය සංසන්දනය කෙරේ.`
          : hasComparableAssessments
            ? "සමාන කණ්ඩායම් සමස්ත සාමාන්‍යයන් සහ දෛනික ගැටලු ප්‍රගතිය සංසන්දනය කෙරේ."
            : "සංසන්දනය කිරීමට තවම ප්‍රමාණවත් ප්‍රකාශිත ඇගයීම් නොමැත.",
      me: {
        id: String(meAcc.id),
        name: meAcc.name,
        username: meAcc.username || "",
        batch_label: meAcc.batch_label || (meAcc.exam_year ? `${meAcc.exam_year} A/L` : ""),
        has_avatar: Boolean(meAcc.has_avatar),
        paper_avg: avgOnShared(myAnalytics.marks),
        quiz_avg: myAnalytics.personal_bests.current_quiz_average,
        improvement_delta: myAnalytics.personal_bests.improvement_delta,
        streak: myAnalytics.personal_bests.longest_streak,
        first_attempt_accuracy_pct: myAnalytics.personal_bests.first_attempt_accuracy_pct,
        completed_papers: myAnalytics.personal_bests.completed_papers,
        earned_badges_count:
          myAnalytics.badges.length + myAnalytics.monthly_solver_badges.length,
      },
      peer: {
        id: String(target.id),
        name: target.name,
        username: target.username || "",
        batch_label: targetSettings.show_batch
          ? target.batch_label || (target.exam_year ? `${target.exam_year} A/L` : "")
          : "",
        has_avatar: Boolean(target.has_avatar),
        paper_avg: avgOnShared(targetAnalytics.marks),
        quiz_avg: targetAnalytics.personal_bests.current_quiz_average,
        improvement_delta: targetAnalytics.personal_bests.improvement_delta,
        streak: targetAnalytics.personal_bests.longest_streak,
        first_attempt_accuracy_pct: targetAnalytics.personal_bests.first_attempt_accuracy_pct,
        completed_papers: targetAnalytics.personal_bests.completed_papers,
        earned_badges_count:
          targetAnalytics.badges.length + targetAnalytics.monthly_solver_badges.length,
      },
      topics: topicComparison,
    };
  }

  throw new Problem(404, "missing");
}
