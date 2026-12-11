import { Problem, requireValue, text } from "./accounts.mjs";
import { matches, passwordHash } from "./security.mjs";
import { evaluateMathExpression, isEquivalentExactAnswer } from "./math-eval.mjs";
import { hasPaperBatchAccess } from "./papers.mjs";
import { hasMonthClassAccess, notifyAccount, safeUploadFile } from "./academic.mjs";

const posId = (v) => {
  const n = Number(v);
  requireValue(Number.isSafeInteger(n) && n > 0);
  return n;
};

const OBJECTIVE_TYPES = new Set(["mcq_single", "mcq_multi", "true_false", "numerical", "exact_math"]);

// Strip every answer key, accepted form, or grading secret from student-facing questions
function sanitizeQuestionsForStudent(questions, revealAnswers = false) {
  if (!Array.isArray(questions)) return [];
  return questions.map((q, idx) => {
    const clean = {
      id: String(q.id || `q${idx + 1}`),
      type: String(q.type || "mcq_single"),
      prompt: String(q.prompt || ""),
      prompt_si: String(q.prompt_si || ""),
      marks: Number(q.marks || 1),
      options: Array.isArray(q.options) ? q.options.map((o) => String(o)) : [],
      diagram_url: typeof q.diagram_url === "string" ? q.diagram_url : "",
      allow_upload: Boolean(q.allow_upload || q.type === "handwritten"),
      subparts: Array.isArray(q.subparts)
        ? q.subparts.map((sp) => ({
            label: String(sp.label || ""),
            prompt: String(sp.prompt || ""),
            marks: Number(sp.marks || 0),
          }))
        : [],
    };
    if (revealAnswers) {
      clean.correct_answer = q.correct_answer ?? null;
      clean.explanation = String(q.explanation || "");
    }
    return clean;
  });
}

function deterministicShuffle(arr, seed) {
  const out = [...arr];
  let s = Number(seed) || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function gradeAttemptServerSide(quiz, answers) {
  const questions = Array.isArray(quiz.questions) ? quiz.questions : [];
  const neg = Number(quiz.negative_marking || 0);
  let autoScore = 0;
  let needsManual = false;
  let answeredCount = 0;

  for (let idx = 0; idx < questions.length; idx++) {
    const q = questions[idx];
    const qid = String(q.id || `q${idx + 1}`);
    const marks = Number(q.marks || 1);
    const ans = answers?.[qid];
    const hasVal =
      ans !== undefined &&
      ans !== null &&
      (typeof ans === "string"
        ? ans.trim().length > 0
        : Array.isArray(ans)
          ? ans.length > 0
          : typeof ans === "object"
            ? Boolean(ans.text?.trim() || ans.file_name || ans.file_data)
            : true);
    if (hasVal) answeredCount++;

    if (!OBJECTIVE_TYPES.has(q.type)) {
      if (hasVal) needsManual = true;
      else needsManual = true;
      continue;
    }

    if (!hasVal) continue;

    let correct = false;
    if (q.type === "mcq_single" || q.type === "true_false") {
      correct = String(ans).trim().toLowerCase() === String(q.correct_answer ?? "").trim().toLowerCase();
    } else if (q.type === "mcq_multi") {
      const expected = Array.isArray(q.correct_answer)
        ? q.correct_answer.map((x) => String(x).trim().toLowerCase()).sort()
        : String(q.correct_answer ?? "")
            .split(",")
            .map((x) => x.trim().toLowerCase())
            .filter(Boolean)
            .sort();
      const given = (Array.isArray(ans) ? ans : [ans])
        .map((x) => String(x).trim().toLowerCase())
        .filter(Boolean)
        .sort();
      correct = expected.length === given.length && expected.every((v, i) => v === given[i]);
    } else if (q.type === "numerical") {
      const givenNum = Number(String(ans).trim());
      const expectedNum = Number(q.correct_answer);
      const tol = Number(q.tolerance ?? 0.01);
      correct = Number.isFinite(givenNum) && Number.isFinite(expectedNum) && Math.abs(givenNum - expectedNum) <= tol;
    } else if (q.type === "exact_math") {
      const ev = evaluateMathExpression(String(ans));
      if (ev.ok) {
        const forms = Array.isArray(q.accepted_forms) ? q.accepted_forms : [];
        correct = isEquivalentExactAnswer(ev.value, String(q.correct_answer ?? ""), forms);
      }
    }

    if (correct) autoScore += marks;
    else if (neg > 0) autoScore -= neg;
  }

  autoScore = Math.max(0, Math.min(Number(quiz.max_marks || 100), Math.round(autoScore * 100) / 100));
  return {
    autoScore,
    needsManual,
    answeredCount,
    unansweredCount: Math.max(0, questions.length - answeredCount),
  };
}

async function canStudentAccessScope(sql, userId, { monthId, paperBatchId }, isAdmin = false) {
  if (isAdmin) return true;
  if (monthId && (await hasMonthClassAccess(sql, userId, monthId, false))) return true;
  if (paperBatchId && (await hasPaperBatchAccess(sql, userId, paperBatchId))) return true;
  return false;
}

async function enforceRateLimit(sql, bucket, maxHits, windowMinutes) {
  const [row] = await sql`select count, until_at from attempt where bucket = ${bucket}`;
  const now = Date.now();
  if (row && new Date(row.until_at).getTime() > now) {
    if (Number(row.count) >= maxHits) throw new Problem(429, "rate_limit");
    await sql`update attempt set count = count + 1 where bucket = ${bucket}`;
  } else {
    await sql`
      insert into attempt(bucket, count, until_at)
      values(${bucket}, 1, now() + (${windowMinutes} || ' minutes')::interval)
      on conflict (bucket) do update set count = 1, until_at = now() + (${windowMinutes} || ' minutes')::interval
    `;
  }
}

async function finalizeAttempt(tx, quiz, attempt, mode = "submitted") {
  const graded = gradeAttemptServerSide(quiz, attempt.answers || {});
  const finalStatus = graded.needsManual ? mode : quiz.show_results_immediately || quiz.results_published ? "graded" : mode;
  const finalScore = graded.needsManual ? null : graded.autoScore;
  const receipt = attempt.receipt_code || `QZ-${new Date().getFullYear()}-${String(attempt.id).padStart(5, "0")}`;

  const [updated] = await tx`
    update quiz_attempt
    set
      status = ${finalStatus},
      submitted_at = COALESCE(submitted_at, now()),
      auto_score = ${graded.autoScore},
      final_score = COALESCE(final_score, ${finalScore}),
      needs_manual_grading = ${graded.needsManual},
      receipt_code = ${receipt},
      updated_at = now()
    where id = ${attempt.id}
    returning *
  `;

  // Sync best score into quiz_submission so Top 3 Academic Performers stays synchronized
  if (quiz.paper_batch && finalScore !== null) {
    await tx`
      insert into quiz_submission(quiz_id, student, answers, status, score, submitted_at, graded_at)
      values(${quiz.id}, ${attempt.student}, ${tx.json(attempt.answers || {})}, 'scored', ${finalScore}, now(), now())
      on conflict (quiz_id, student) do update set
        score = greatest(coalesce(quiz_submission.score, 0), excluded.score),
        status = 'scored',
        graded_at = now()
    `;
  }

  await tx`
    insert into quiz_audit_log(quiz_id, attempt_id, actor, event, details)
    values(${quiz.id}, ${attempt.id}, ${attempt.student}, ${mode}, ${tx.json({ answered: graded.answeredCount, unanswered: graded.unansweredCount, receipt })})
  `;

  return { attempt: updated, summary: graded, receipt };
}

export async function assessmentsAction(sql, action, b, user) {
  const isAdmin = ["owner", "admin"].includes(user.role);

  // =========================================================================
  // 1. STUDENT QUIZZES & ASSIGNMENTS DASHBOARD
  // =========================================================================
  if (action === "assessments-dashboard") {
    // Gather student's active months & paper batches
    const activeMonths = isAdmin
      ? await sql`select id, name, exam_year, course_type, category_key from month where published = true and is_synthetic = false`
      : await sql`
          select m.id, m.name, m.exam_year, m.course_type, m.category_key
          from access_grant g
          join month m on m.id = g.month
          where g.student = ${user.id}
            and not g.revoked
            and (now() at time zone 'Asia/Colombo')::date between m.starts and COALESCE(g.extended_until, m.ends)
        `;
    const activeMonthIds = activeMonths.map((m) => Number(m.id));

    const activeBatches = isAdmin
      ? await sql`select id, title, exam_year from paper_batch where published = true and is_synthetic = false`
      : await sql`
          select pb.id, pb.title, pb.exam_year
          from paper_batch pb
          where pb.published = true and pb.is_synthetic = false
            and (
              exists(select 1 from paper_batch_access pba where pba.student = ${user.id} and pba.paper_batch = pb.id and pba.status = 'approved')
              or exists(
                select 1 from access_grant g join month bm on bm.id = g.month
                where (pb.bundled_month = bm.id or bm.linked_paper_batch = pb.id)
                  and g.student = ${user.id} and not g.revoked
                  and (now() at time zone 'Asia/Colombo')::date between bm.starts and COALESCE(g.extended_until, bm.ends)
              )
            )
        `;
    const activeBatchIds = activeBatches.map((pb) => Number(pb.id));

    const quizzes = await sql`
      select
        q.id, q.paper_batch, q.month, q.batch_label, q.title, q.description, q.instructions,
        q.topic, q.difficulty, q.assessment_window, q.max_marks, q.pass_marks, q.duration_minutes,
        q.opens_at, q.closes_at, q.max_attempts, q.password_required, q.manual_start,
        q.teacher_started, q.closed_manually, q.results_published, q.show_results_immediately,
        q.allow_review, q.counts_for_leaderboard, q.questions, q.created_at,
        pb.title as paper_batch_title, pb.exam_year as pb_exam_year,
        m.name as month_name, m.exam_year as m_exam_year, m.course_type as m_course_type
      from quiz q
      left join paper_batch pb on pb.id = q.paper_batch
      left join month m on m.id = q.month
      where q.published = true and not q.archived
        and (
          ${isAdmin}
          or (q.month is not null and q.month = any(${activeMonthIds.length ? activeMonthIds : [-1]}))
          or (q.paper_batch is not null and q.paper_batch = any(${activeBatchIds.length ? activeBatchIds : [-1]}))
        )
      order by q.opens_at asc nulls last, q.id desc
    `;

    const quizIds = quizzes.map((q) => q.id);
    const attempts = quizIds.length
      ? await sql`
          select * from quiz_attempt
          where student = ${user.id} and quiz_id = any(${quizIds})
          order by attempt_number desc
        `
      : [];
    const attemptsByQuiz = new Map();
    for (const a of attempts) {
      const list = attemptsByQuiz.get(Number(a.quiz_id)) || [];
      list.push(a);
      attemptsByQuiz.set(Number(a.quiz_id), list);
    }

    const nowMs = Date.now();
    const formattedQuizzes = [];
    for (const q of quizzes) {
      const qAttempts = attemptsByQuiz.get(Number(q.id)) || [];
      // Auto-finalize any expired in_progress attempt on the server
      let latest = qAttempts[0] || null;
      if (latest && latest.status === "in_progress" && new Date(latest.deadline_at).getTime() <= nowMs) {
        const res = await sql.begin((tx) => finalizeAttempt(tx, q, latest, "auto_submitted"));
        latest = res.attempt;
        qAttempts[0] = latest;
      }

      const opensMs = q.opens_at ? new Date(q.opens_at).getTime() : null;
      const closesMs = q.closes_at ? new Date(q.closes_at).getTime() : null;
      const attemptsUsed = qAttempts.length;
      const maxAtt = Number(q.max_attempts || 1);

      let status = "available";
      if (latest && latest.status === "in_progress") status = "in_progress";
      else if (latest && latest.status === "graded" && (q.results_published || q.show_results_immediately)) status = "graded";
      else if (latest && ["submitted", "auto_submitted", "graded"].includes(latest.status) && attemptsUsed >= maxAtt) status = "submitted";
      else if (q.closed_manually || (closesMs && nowMs > closesMs)) status = latest ? "submitted" : "overdue";
      else if (opensMs && nowMs < opensMs) status = "upcoming";
      else if (q.manual_start && !q.teacher_started) status = "waiting_teacher";

      const groupLabel =
        q.batch_label ||
        (q.paper_batch_title
          ? `${q.pb_exam_year || 2027} A/L Paper Batch`
          : `${q.m_exam_year || 2027} A/L ${q.m_course_type === "paper" ? "Paper Batch" : "Theory"}`);

      const canSeeScore = Boolean(latest && (q.results_published || (q.show_results_immediately && !latest.needs_manual_grading)));

      formattedQuizzes.push({
        id: Number(q.id),
        group_label: groupLabel,
        month: q.month ? Number(q.month) : null,
        month_name: q.month_name || "",
        paper_batch: q.paper_batch ? Number(q.paper_batch) : null,
        paper_batch_title: q.paper_batch_title || "",
        title: q.title,
        description: q.description || "",
        instructions: q.instructions || "",
        topic: q.topic || "",
        difficulty: q.difficulty || "standard",
        question_count: Array.isArray(q.questions) ? q.questions.length : 0,
        max_marks: Number(q.max_marks),
        pass_marks: Number(q.pass_marks || 40),
        duration_minutes: Number(q.duration_minutes || 45),
        opens_at: q.opens_at,
        closes_at: q.closes_at,
        max_attempts: maxAtt,
        attempts_used: attemptsUsed,
        password_required: Boolean(q.password_required),
        manual_start: Boolean(q.manual_start),
        teacher_started: Boolean(q.teacher_started),
        closed_manually: Boolean(q.closed_manually),
        results_published: Boolean(q.results_published),
        allow_review: Boolean(q.allow_review),
        counts_for_leaderboard: Boolean(q.counts_for_leaderboard),
        status,
        active_attempt_id: latest?.status === "in_progress" ? Number(latest.id) : null,
        latest_attempt: latest
          ? {
              id: Number(latest.id),
              attempt_number: Number(latest.attempt_number),
              status: latest.status,
              submitted_at: latest.submitted_at,
              deadline_at: latest.deadline_at,
              receipt_code: latest.receipt_code || "",
              score: canSeeScore && latest.final_score !== null ? Number(latest.final_score) : null,
              teacher_feedback: canSeeScore ? latest.teacher_feedback || "" : "",
            }
          : null,
      });
    }

    // Assignments
    const assignments = await sql`
      select
        a.id, a.month, a.paper_batch, a.batch_label, a.title, a.description, a.topic,
        a.instructions, a.marking_criteria,
        (a.attachment_bytes is not null) as has_attachment, a.attachment_filename,
        a.deadline_at, a.max_marks, a.allowed_types, a.max_file_mb,
        a.allow_late, a.allow_resubmit, a.results_published, a.created_at,
        pb.title as paper_batch_title, pb.exam_year as pb_exam_year,
        m.name as month_name, m.exam_year as m_exam_year, m.course_type as m_course_type,
        s.id as sub_id, s.status as sub_status, s.note as sub_note,
        s.file_filename as sub_filename, s.file_size as sub_file_size,
        s.submission_count, s.submitted_at, s.is_late, s.receipt_code,
        case when a.results_published then s.score else null end as sub_score,
        case when a.results_published then s.feedback else '' end as sub_feedback,
        case when a.results_published and s.corrected_bytes is not null then true else false end as has_corrected_file,
        s.corrected_filename
      from assignment a
      left join paper_batch pb on pb.id = a.paper_batch
      left join month m on m.id = a.month
      left join assignment_submission s on s.assignment_id = a.id and s.student = ${user.id}
      where a.published = true
        and (
          ${isAdmin}
          or (a.month is not null and a.month = any(${activeMonthIds.length ? activeMonthIds : [-1]}))
          or (a.paper_batch is not null and a.paper_batch = any(${activeBatchIds.length ? activeBatchIds : [-1]}))
        )
      order by a.deadline_at asc nulls last, a.id desc
    `;

    const formattedAssignments = assignments.map((a) => {
      const deadlineMs = a.deadline_at ? new Date(a.deadline_at).getTime() : null;
      const pastDeadline = deadlineMs ? nowMs > deadlineMs : false;
      let status = "available";
      if (a.sub_status === "graded" && a.results_published) status = "graded";
      else if (a.sub_status === "submitted" || a.sub_status === "graded") status = "submitted";
      else if (a.sub_status === "draft" || a.sub_status === "resubmit_requested") status = "in_progress";
      else if (pastDeadline) status = "overdue";

      const groupLabel =
        a.batch_label ||
        (a.paper_batch_title
          ? `${a.pb_exam_year || 2027} A/L Paper Batch`
          : `${a.m_exam_year || 2027} A/L ${a.m_course_type === "paper" ? "Paper Batch" : "Theory"}`);

      return {
        id: Number(a.id),
        group_label: groupLabel,
        month: a.month ? Number(a.month) : null,
        month_name: a.month_name || "",
        paper_batch: a.paper_batch ? Number(a.paper_batch) : null,
        title: a.title,
        description: a.description || "",
        topic: a.topic || "",
        instructions: a.instructions || "",
        marking_criteria: a.marking_criteria || "",
        has_attachment: Boolean(a.has_attachment),
        attachment_filename: a.attachment_filename || "",
        deadline_at: a.deadline_at,
        max_marks: Number(a.max_marks),
        allowed_types: a.allowed_types || "pdf,jpg,png",
        max_file_mb: Number(a.max_file_mb || 10),
        allow_late: Boolean(a.allow_late),
        allow_resubmit: Boolean(a.allow_resubmit),
        results_published: Boolean(a.results_published),
        status,
        submission: a.sub_id
          ? {
              id: Number(a.sub_id),
              status: a.sub_status,
              note: a.sub_note || "",
              file_filename: a.sub_filename || "",
              file_size: Number(a.sub_file_size || 0),
              submission_count: Number(a.submission_count || 1),
              submitted_at: a.submitted_at,
              is_late: Boolean(a.is_late),
              receipt_code: a.receipt_code || "",
              score: a.sub_score !== null && a.sub_score !== undefined ? Number(a.sub_score) : null,
              feedback: a.sub_feedback || "",
              has_corrected_file: Boolean(a.has_corrected_file),
              corrected_filename: a.corrected_filename || "",
            }
          : null,
      };
    });

    const groupSet = new Set();
    for (const q of formattedQuizzes) groupSet.add(q.group_label);
    for (const a of formattedAssignments) groupSet.add(a.group_label);

    return {
      groups: Array.from(groupSet),
      quizzes: formattedQuizzes,
      assignments: formattedAssignments,
    };
  }

  // =========================================================================
  // 2. PASSWORD-PROTECTED QUIZ START & TIMED ATTEMPT WORKFLOW
  // =========================================================================
  if (action === "quiz-verify-password") {
    requireValue(!isAdmin, 403, "denied");
    const quizId = posId(b.quiz_id);
    const [q] = await sql`select * from quiz where id = ${quizId} and published = true and not archived`;
    requireValue(q, 404, "missing");
    requireValue(await canStudentAccessScope(sql, user.id, { monthId: q.month, paperBatchId: q.paper_batch }), 403, "denied");
    requireValue(!q.closed_manually, 409, "closed");
    const nowMs = Date.now();
    if (q.opens_at) requireValue(nowMs >= new Date(q.opens_at).getTime(), 409, "not_open");
    if (q.closes_at) requireValue(nowMs <= new Date(q.closes_at).getTime(), 409, "closed");
    if (q.manual_start) requireValue(q.teacher_started, 409, "waiting_teacher");

    const prior = await sql`select id, status from quiz_attempt where quiz_id = ${quizId} and student = ${user.id}`;
    const inProgress = prior.find((a) => a.status === "in_progress");
    if (!inProgress) requireValue(prior.length < Number(q.max_attempts || 1), 409, "no_attempts_left");

    if (q.password_required) {
      await enforceRateLimit(sql, `quiz-pw:${user.id}:${quizId}`, 6, 10);
      const pw = typeof b.password === "string" ? b.password.trim() : "";
      requireValue(pw.length > 0 && q.password_hash && (await matches(pw, q.password_hash)), 403, "wrong_password");
    }

    const extraMin = Number((q.accommodations && q.accommodations[String(user.id)]) || 0);
    return {
      ok: true,
      verified: true,
      quiz: {
        id: Number(q.id),
        title: q.title,
        description: q.description || "",
        instructions: q.instructions || "",
        topic: q.topic || "",
        question_count: Array.isArray(q.questions) ? q.questions.length : 0,
        max_marks: Number(q.max_marks),
        pass_marks: Number(q.pass_marks || 40),
        duration_minutes: Number(q.duration_minutes || 45) + extraMin,
        negative_marking: Number(q.negative_marking || 0),
        closes_at: q.closes_at,
        attempt_number: inProgress ? prior.length : prior.length + 1,
        max_attempts: Number(q.max_attempts || 1),
      },
    };
  }

  if (action === "quiz-attempt-start") {
    requireValue(!isAdmin, 403, "denied");
    const quizId = posId(b.quiz_id);
    const [q] = await sql`select * from quiz where id = ${quizId} and published = true and not archived`;
    requireValue(q, 404, "missing");
    requireValue(await canStudentAccessScope(sql, user.id, { monthId: q.month, paperBatchId: q.paper_batch }), 403, "denied");
    requireValue(!q.closed_manually, 409, "closed");
    const nowMs = Date.now();
    if (q.opens_at) requireValue(nowMs >= new Date(q.opens_at).getTime(), 409, "not_open");
    if (q.closes_at) requireValue(nowMs <= new Date(q.closes_at).getTime(), 409, "closed");
    if (q.manual_start) requireValue(q.teacher_started, 409, "waiting_teacher");

    if (q.password_required) {
      await enforceRateLimit(sql, `quiz-pw:${user.id}:${quizId}`, 8, 10);
      const pw = typeof b.password === "string" ? b.password.trim() : "";
      requireValue(pw.length > 0 && q.password_hash && (await matches(pw, q.password_hash)), 403, "wrong_password");
    }

    return sql.begin(async (tx) => {
      const prior = await tx`select * from quiz_attempt where quiz_id = ${quizId} and student = ${user.id} order by attempt_number desc for update`;
      const active = prior.find((a) => a.status === "in_progress");
      if (active) {
        if (new Date(active.deadline_at).getTime() <= Date.now()) {
          const fin = await finalizeAttempt(tx, q, active, "auto_submitted");
          return { ok: true, expired: true, attempt_id: Number(fin.attempt.id), receipt_code: fin.receipt };
        }
        return { ok: true, attempt_id: Number(active.id), resumed: true };
      }

      requireValue(prior.length < Number(q.max_attempts || 1), 409, "no_attempts_left");
      const attemptNum = prior.length + 1;
      const extraMin = Number((q.accommodations && q.accommodations[String(user.id)]) || 0);
      const durMs = (Number(q.duration_minutes || 45) + extraMin) * 60 * 1000;
      let deadlineMs = Date.now() + durMs;
      if (q.closes_at && extraMin === 0) {
        deadlineMs = Math.min(deadlineMs, new Date(q.closes_at).getTime());
      }
      requireValue(deadlineMs > Date.now(), 409, "closed");

      const baseQs = Array.isArray(q.questions) ? q.questions : [];
      const ids = baseQs.map((item, i) => String(item.id || `q${i + 1}`));
      const order = q.randomize_questions ? deterministicShuffle(ids, Number(user.id) * 31 + attemptNum) : ids;

      const [created] = await tx`
        insert into quiz_attempt(quiz_id, student, attempt_number, status, question_order, deadline_at)
        values(${quizId}, ${user.id}, ${attemptNum}, 'in_progress', ${tx.json(order)}, ${new Date(deadlineMs).toISOString()})
        returning id
      `;
      await tx`
        insert into quiz_audit_log(quiz_id, attempt_id, actor, event, details)
        values(${quizId}, ${created.id}, ${user.id}, 'started', ${tx.json({ attempt_number: attemptNum, deadline_at: new Date(deadlineMs).toISOString() })})
      `;
      return { ok: true, attempt_id: Number(created.id) };
    });
  }

  if (action === "quiz-attempt-get") {
    const attemptId = posId(b.attempt_id);
    const [att] = await sql`select * from quiz_attempt where id = ${attemptId}`;
    requireValue(att, 404, "missing");
    requireValue(isAdmin || Number(att.student) === Number(user.id), 403, "denied");
    const [q] = await sql`select * from quiz where id = ${att.quiz_id}`;
    requireValue(q, 404, "missing");

    let current = att;
    if (current.status === "in_progress" && new Date(current.deadline_at).getTime() <= Date.now()) {
      const fin = await sql.begin((tx) => finalizeAttempt(tx, q, current, "auto_submitted"));
      current = fin.attempt;
    }

    const canRevealAnswers =
      isAdmin ||
      (current.status !== "in_progress" && Boolean(q.allow_review) && Boolean(q.show_correct_answers) && (Boolean(q.results_published) || Boolean(q.show_results_immediately)));
    const canSeeScore =
      isAdmin ||
      (current.status !== "in_progress" && (Boolean(q.results_published) || (Boolean(q.show_results_immediately) && !current.needs_manual_grading)));

    const sanitized = sanitizeQuestionsForStudent(q.questions, canRevealAnswers);
    const byId = new Map(sanitized.map((item) => [item.id, item]));
    const order = Array.isArray(current.question_order) && current.question_order.length ? current.question_order : sanitized.map((i) => i.id);
    const orderedQuestions = order.map((qid) => byId.get(String(qid))).filter(Boolean);

    const remainingSeconds =
      current.status === "in_progress"
        ? Math.max(0, Math.floor((new Date(current.deadline_at).getTime() - Date.now()) / 1000))
        : 0;

    return {
      attempt: {
        id: Number(current.id),
        quiz_id: Number(current.quiz_id),
        attempt_number: Number(current.attempt_number),
        status: current.status,
        answers: current.answers || {},
        flagged: Array.isArray(current.flagged) ? current.flagged : [],
        started_at: current.started_at,
        deadline_at: current.deadline_at,
        submitted_at: current.submitted_at,
        remaining_seconds: remainingSeconds,
        version: Number(current.version || 1),
        receipt_code: current.receipt_code || "",
        score: canSeeScore && current.final_score !== null ? Number(current.final_score) : null,
        needs_manual_grading: Boolean(current.needs_manual_grading),
        teacher_feedback: canSeeScore ? current.teacher_feedback || "" : "",
      },
      quiz: {
        id: Number(q.id),
        title: q.title,
        topic: q.topic || "",
        instructions: q.instructions || "",
        max_marks: Number(q.max_marks),
        pass_marks: Number(q.pass_marks || 40),
        duration_minutes: Number(q.duration_minutes || 45),
        results_published: Boolean(q.results_published),
        show_results_immediately: Boolean(q.show_results_immediately),
        allow_review: Boolean(q.allow_review),
      },
      questions: orderedQuestions,
    };
  }

  if (action === "quiz-attempt-autosave") {
    requireValue(!isAdmin, 403, "denied");
    const attemptId = posId(b.attempt_id);
    const clientVersion = b.version !== undefined ? Number(b.version) : null;
    const answers = b.answers && typeof b.answers === "object" && !Array.isArray(b.answers) ? b.answers : {};
    const flagged = Array.isArray(b.flagged) ? b.flagged.map(String).slice(0, 100) : [];

    return sql.begin(async (tx) => {
      const [att] = await tx`select * from quiz_attempt where id = ${attemptId} and student = ${user.id} for update`;
      requireValue(att, 404, "missing");
      const [q] = await tx`select * from quiz where id = ${att.quiz_id}`;
      requireValue(q, 404, "missing");

      if (att.status !== "in_progress") {
        throw new Problem(409, "already_submitted");
      }
      if (new Date(att.deadline_at).getTime() <= Date.now()) {
        const fin = await finalizeAttempt(tx, q, att, "auto_submitted");
        return { ok: false, expired: true, status: fin.attempt.status, receipt_code: fin.receipt };
      }
      if (clientVersion !== null && Number(att.version) > clientVersion) {
        return {
          ok: false,
          conflict: true,
          version: Number(att.version),
          answers: att.answers || {},
          flagged: att.flagged || [],
        };
      }

      const [updated] = await tx`
        update quiz_attempt
        set answers = ${tx.json(answers)}, flagged = ${tx.json(flagged)}, version = version + 1, updated_at = now()
        where id = ${attemptId}
        returning version, deadline_at
      `;
      return {
        ok: true,
        version: Number(updated.version),
        remaining_seconds: Math.max(0, Math.floor((new Date(updated.deadline_at).getTime() - Date.now()) / 1000)),
      };
    });
  }

  if (action === "quiz-attempt-submit") {
    requireValue(!isAdmin, 403, "denied");
    const attemptId = posId(b.attempt_id);
    const answers = b.answers && typeof b.answers === "object" && !Array.isArray(b.answers) ? b.answers : null;
    const flagged = Array.isArray(b.flagged) ? b.flagged.map(String).slice(0, 100) : null;

    return sql.begin(async (tx) => {
      const [att] = await tx`select * from quiz_attempt where id = ${attemptId} and student = ${user.id} for update`;
      requireValue(att, 404, "missing");
      const [q] = await tx`select * from quiz where id = ${att.quiz_id}`;
      requireValue(q, 404, "missing");

      if (att.status !== "in_progress") {
        // Idempotent duplicate submission prevention
        return {
          ok: true,
          already_submitted: true,
          status: att.status,
          receipt_code: att.receipt_code || `QZ-${att.id}`,
          submitted_at: att.submitted_at,
          attempt_number: Number(att.attempt_number),
        };
      }

      const expired = new Date(att.deadline_at).getTime() <= Date.now();
      let working = att;
      if (!expired && answers) {
        const [saved] = await tx`
          update quiz_attempt
          set answers = ${tx.json(answers)}, flagged = COALESCE(${flagged ? tx.json(flagged) : null}, flagged), updated_at = now()
          where id = ${attemptId}
          returning *
        `;
        working = saved;
      }

      const fin = await finalizeAttempt(tx, q, working, expired ? "auto_submitted" : "submitted");
      const canSeeScore = Boolean(q.results_published || (q.show_results_immediately && !fin.summary.needsManual));
      return {
        ok: true,
        status: fin.attempt.status,
        receipt_code: fin.receipt,
        submitted_at: fin.attempt.submitted_at,
        attempt_number: Number(fin.attempt.attempt_number),
        answered_count: fin.summary.answeredCount,
        unanswered_count: fin.summary.unansweredCount,
        score: canSeeScore && fin.attempt.final_score !== null ? Number(fin.attempt.final_score) : null,
        results_published: canSeeScore,
      };
    });
  }

  // =========================================================================
  // 3. STUDENT ASSIGNMENT SUBMISSION
  // =========================================================================
  if (action === "assignment-submit") {
    requireValue(!isAdmin, 403, "denied");
    const asgId = posId(b.assignment_id);
    const [asg] = await sql`select * from assignment where id = ${asgId} and published = true`;
    requireValue(asg, 404, "missing");
    requireValue(await canStudentAccessScope(sql, user.id, { monthId: asg.month, paperBatchId: asg.paper_batch }), 403, "denied");

    const mode = b.mode === "draft" ? "draft" : "submitted";
    const note = typeof b.note === "string" ? b.note.trim().slice(0, 1500) : "";
    const deadlineMs = asg.deadline_at ? new Date(asg.deadline_at).getTime() : null;
    const isLate = Boolean(deadlineMs && Date.now() > deadlineMs);
    if (mode === "submitted" && isLate) requireValue(asg.allow_late, 409, "past_deadline");

    let file = null;
    if (b.file_data) {
      file = safeUploadFile(b.file_data, {
        maxBytes: Number(asg.max_file_mb || 10) * 1024 * 1024,
        allowPdf: true,
        allowImages: true,
        filename: b.file_filename || "assignment.pdf",
      });
    }

    return sql.begin(async (tx) => {
      const [existing] = await tx`
        select * from assignment_submission where assignment_id = ${asgId} and student = ${user.id} for update
      `;
      if (existing) {
        if (existing.status === "submitted" || existing.status === "graded") {
          requireValue(asg.allow_resubmit || existing.status === "resubmit_requested", 409, "resubmit_disabled");
        }
        const receipt =
          existing.receipt_code ||
          (mode === "submitted" ? `ASG-${new Date().getFullYear()}-${String(existing.id).padStart(5, "0")}` : "");
        const [upd] = await tx`
          update assignment_submission
          set
            status = ${mode},
            note = ${note},
            file_bytes = COALESCE(${file ? file.bytes : null}, file_bytes),
            file_mime = COALESCE(${file ? file.mime : null}, file_mime),
            file_filename = COALESCE(${file ? file.filename : null}, file_filename),
            file_size = COALESCE(${file ? file.size : null}, file_size),
            submission_count = CASE WHEN ${mode} = 'submitted' THEN submission_count + 1 ELSE submission_count END,
            submitted_at = CASE WHEN ${mode} = 'submitted' THEN now() ELSE submitted_at END,
            is_late = CASE WHEN ${mode} = 'submitted' THEN ${isLate} ELSE is_late END,
            receipt_code = ${receipt},
            updated_at = now()
          where id = ${existing.id}
          returning id, status, receipt_code, submitted_at, submission_count
        `;
        return { ok: true, submission: upd };
      }

      if (mode === "submitted") requireValue(file || note.length > 0, 400, "empty_submission");
      const [ins] = await tx`
        insert into assignment_submission(
          assignment_id, student, status, note,
          file_bytes, file_mime, file_filename, file_size,
          submitted_at, is_late
        )
        values(
          ${asgId}, ${user.id}, ${mode}, ${note},
          ${file ? file.bytes : null}, ${file ? file.mime : ""}, ${file ? file.filename : ""}, ${file ? file.size : 0},
          ${mode === "submitted" ? new Date().toISOString() : null}, ${isLate}
        )
        returning id, status, submitted_at, submission_count
      `;
      let receipt = "";
      if (mode === "submitted") {
        receipt = `ASG-${new Date().getFullYear()}-${String(ins.id).padStart(5, "0")}`;
        await tx`update assignment_submission set receipt_code = ${receipt} where id = ${ins.id}`;
      }
      return { ok: true, submission: { ...ins, receipt_code: receipt } };
    });
  }

  // =========================================================================
  // 4. ADMIN QUIZ & ASSIGNMENT MANAGEMENT
  // =========================================================================
  requireValue(isAdmin, 403, "denied");

  if (action === "admin-assessments-data") {
    const quizzes = await sql`
      select
        q.id, q.paper_batch, q.month, q.batch_label, q.title, q.description, q.instructions,
        q.topic, q.difficulty, q.assessment_window, q.max_marks, q.pass_marks, q.duration_minutes,
        q.opens_at, q.closes_at, q.max_attempts, q.password_required, q.manual_start,
        q.teacher_started, q.closed_manually, q.archived, q.published, q.results_published,
        q.randomize_questions, q.randomize_options, q.negative_marking,
        q.show_results_immediately, q.show_correct_answers, q.allow_review,
        q.counts_for_leaderboard, q.accommodations, q.questions, q.created_at,
        (select count(*)::int from quiz_attempt qa where qa.quiz_id = q.id) as attempt_count
      from quiz q
      order by q.id desc
      limit 100
    `;
    const attempts = await sql`
      select
        qa.id, qa.quiz_id, qa.student, qa.attempt_number, qa.status, qa.answers,
        qa.started_at, qa.deadline_at, qa.submitted_at, qa.auto_score, qa.final_score,
        qa.needs_manual_grading, qa.receipt_code, qa.teacher_feedback,
        a.login as student_login, a.name as student_name, q.title as quiz_title, q.max_marks
      from quiz_attempt qa
      join account a on a.id = qa.student
      join quiz q on q.id = qa.quiz_id
      order by qa.id desc
      limit 150
    `;
    const assignments = await sql`
      select
        a.id, a.month, a.paper_batch, a.batch_label, a.title, a.description, a.topic,
        a.instructions, a.marking_criteria, a.attachment_filename, a.deadline_at,
        a.max_marks, a.allowed_types, a.max_file_mb, a.allow_late, a.allow_resubmit,
        a.published, a.results_published, a.created_at,
        (select count(*)::int from assignment_submission s where s.assignment_id = a.id and s.status <> 'draft') as submission_count
      from assignment a
      order by a.id desc
      limit 100
    `;
    const submissions = await sql`
      select
        s.id, s.assignment_id, s.student, s.status, s.note, s.file_filename, s.file_size,
        s.submission_count, s.submitted_at, s.is_late, s.receipt_code,
        s.score, s.feedback, (s.corrected_bytes is not null) as has_corrected_file,
        s.grade_history, a.login as student_login, a.name as student_name,
        asg.title as assignment_title, asg.max_marks, asg.results_published
      from assignment_submission s
      join account a on a.id = s.student
      join assignment asg on asg.id = s.assignment_id
      order by s.updated_at desc
      limit 150
    `;
    return { quizzes, attempts, assignments, submissions };
  }

  if (action === "quiz-save-full") {
    const title = text(b.title, 180);
    const description = typeof b.description === "string" ? b.description.trim().slice(0, 1500) : "";
    const instructions = typeof b.instructions === "string" ? b.instructions.trim().slice(0, 3000) : "";
    const paperBatchId = b.paper_batch ? posId(b.paper_batch) : null;
    const monthId = b.month ? posId(b.month) : null;
    requireValue(paperBatchId || monthId, 400, "scope_required");
    const batchLabel = typeof b.batch_label === "string" ? b.batch_label.trim().slice(0, 80) : "";
    const topic = typeof b.topic === "string" ? b.topic.trim().slice(0, 80) : "";
    const difficulty = ["foundation", "standard", "challenge"].includes(b.difficulty) ? b.difficulty : "standard";
    const activeWindow = typeof b.assessment_window === "string" && b.assessment_window.trim() ? b.assessment_window.trim().slice(0, 80) : "2026-T3";
    const maxMarks = Number(b.max_marks ?? 100);
    const passMarks = Number(b.pass_marks ?? 40);
    const durationMinutes = Math.max(1, Math.min(360, Number(b.duration_minutes ?? 45)));
    const opensAt = b.opens_at ? String(b.opens_at) : null;
    const closesAt = b.closes_at ? String(b.closes_at) : null;
    const maxAttempts = Math.max(1, Math.min(20, Number(b.max_attempts ?? 1)));
    const passwordRequired = Boolean(b.password_required);
    const plainPw = typeof b.password === "string" ? b.password.trim() : "";
    const pwHash = passwordRequired && plainPw ? await passwordHash(plainPw) : null;
    const manualStart = Boolean(b.manual_start);
    const randomizeQuestions = Boolean(b.randomize_questions);
    const randomizeOptions = Boolean(b.randomize_options);
    const negativeMarking = Math.max(0, Math.min(10, Number(b.negative_marking ?? 0)));
    const showResultsImmediately = Boolean(b.show_results_immediately);
    const showCorrectAnswers = Boolean(b.show_correct_answers);
    const allowReview = b.allow_review !== false;
    const countsForLeaderboard = b.counts_for_leaderboard !== false;
    const published = Boolean(b.published);
    const resultsPublished = Boolean(b.results_published);
    const accommodations = b.accommodations && typeof b.accommodations === "object" ? b.accommodations : {};
    const questions = Array.isArray(b.questions) ? b.questions.slice(0, 80) : [];

    if (b.id) {
      const qId = posId(b.id);
      const [cur] = await sql`select password_hash from quiz where id = ${qId}`;
      requireValue(cur, 404, "missing");
      const finalHash = passwordRequired ? pwHash || cur.password_hash : "";
      if (passwordRequired) requireValue(finalHash, 400, "password_required");
      await sql`
        update quiz
        set
          paper_batch = ${paperBatchId}, month = ${monthId}, batch_label = ${batchLabel},
          title = ${title}, description = ${description}, instructions = ${instructions},
          topic = ${topic}, difficulty = ${difficulty}, assessment_window = ${activeWindow},
          max_marks = ${maxMarks}, pass_marks = ${passMarks}, duration_minutes = ${durationMinutes},
          opens_at = ${opensAt}, closes_at = ${closesAt}, max_attempts = ${maxAttempts},
          password_required = ${passwordRequired}, password_hash = ${finalHash},
          manual_start = ${manualStart}, randomize_questions = ${randomizeQuestions},
          randomize_options = ${randomizeOptions}, negative_marking = ${negativeMarking},
          show_results_immediately = ${showResultsImmediately}, show_correct_answers = ${showCorrectAnswers},
          allow_review = ${allowReview}, counts_for_leaderboard = ${countsForLeaderboard},
          published = ${published}, results_published = ${resultsPublished},
          accommodations = ${sql.json(accommodations)}, questions = ${sql.json(questions)}
        where id = ${qId}
      `;
      return { ok: true, id: qId };
    }

    if (passwordRequired) requireValue(pwHash, 400, "password_required");
    const [created] = await sql`
      insert into quiz(
        paper_batch, month, batch_label, title, description, instructions, topic, difficulty,
        assessment_window, max_marks, pass_marks, duration_minutes, opens_at, closes_at, max_attempts,
        password_required, password_hash, manual_start, randomize_questions, randomize_options,
        negative_marking, show_results_immediately, show_correct_answers, allow_review,
        counts_for_leaderboard, published, results_published, accommodations, questions, created_by
      )
      values(
        ${paperBatchId}, ${monthId}, ${batchLabel}, ${title}, ${description}, ${instructions}, ${topic}, ${difficulty},
        ${activeWindow}, ${maxMarks}, ${passMarks}, ${durationMinutes}, ${opensAt}, ${closesAt}, ${maxAttempts},
        ${passwordRequired}, ${pwHash || ""}, ${manualStart}, ${randomizeQuestions}, ${randomizeOptions},
        ${negativeMarking}, ${showResultsImmediately}, ${showCorrectAnswers}, ${allowReview},
        ${countsForLeaderboard}, ${published}, ${resultsPublished}, ${sql.json(accommodations)}, ${sql.json(questions)}, ${user.id}
      )
      returning id
    `;
    return { ok: true, id: Number(created.id) };
  }

  if (action === "quiz-lifecycle") {
    const qId = posId(b.quiz_id);
    const op = String(b.op || "");
    const [q] = await sql`select * from quiz where id = ${qId}`;
    requireValue(q, 404, "missing");

    if (op === "publish") {
      await sql`update quiz set published = true, archived = false where id = ${qId}`;
    } else if (op === "start") {
      await sql`update quiz set published = true, teacher_started = true, teacher_started_at = now(), closed_manually = false where id = ${qId}`;
      await sql`insert into quiz_audit_log(quiz_id, actor, event) values(${qId}, ${user.id}, 'teacher_started')`;
    } else if (op === "close") {
      await sql`update quiz set closed_manually = true where id = ${qId}`;
      await sql`insert into quiz_audit_log(quiz_id, actor, event) values(${qId}, ${user.id}, 'teacher_closed')`;
    } else if (op === "archive") {
      await sql`update quiz set archived = true where id = ${qId}`;
    } else if (op === "publish_results") {
      await sql`update quiz set results_published = true where id = ${qId}`;
      const students = await sql`select distinct student from quiz_attempt where quiz_id = ${qId}`;
      for (const s of students) {
        await notifyAccount(sql, s.student, `Quiz results published: ${q.title}`, "Your quiz marks and review are now available.", "/assessments", "result");
      }
    } else if (op === "duplicate") {
      const [copy] = await sql`
        insert into quiz(
          paper_batch, month, batch_label, title, description, instructions, topic, difficulty,
          assessment_window, max_marks, pass_marks, duration_minutes, max_attempts,
          password_required, password_hash, manual_start, randomize_questions, randomize_options,
          negative_marking, show_results_immediately, show_correct_answers, allow_review,
          counts_for_leaderboard, published, results_published, questions, created_by
        )
        select
          paper_batch, month, batch_label, title || ' (Copy)', description, instructions, topic, difficulty,
          assessment_window, max_marks, pass_marks, duration_minutes, max_attempts,
          password_required, password_hash, manual_start, randomize_questions, randomize_options,
          negative_marking, show_results_immediately, show_correct_answers, allow_review,
          counts_for_leaderboard, false, false, questions, ${user.id}
        from quiz where id = ${qId}
        returning id
      `;
      return { ok: true, id: Number(copy.id) };
    } else {
      throw new Problem(400, "invalid");
    }
    return { ok: true };
  }

  if (action === "quiz-attempt-grade") {
    const attemptId = posId(b.attempt_id);
    const [att] = await sql`select * from quiz_attempt where id = ${attemptId}`;
    requireValue(att, 404, "missing");
    const [q] = await sql`select * from quiz where id = ${att.quiz_id}`;
    requireValue(q, 404, "missing");
    const score = Number(b.score);
    requireValue(Number.isFinite(score) && score >= 0 && score <= Number(q.max_marks), 400, "invalid");
    const feedback = typeof b.feedback === "string" ? b.feedback.trim().slice(0, 1000) : "";
    await sql`
      update quiz_attempt
      set status = 'graded', final_score = ${score}, needs_manual_grading = false,
          teacher_feedback = ${feedback}, graded_by = ${user.id}, graded_at = now(), updated_at = now()
      where id = ${attemptId}
    `;
    if (q.paper_batch) {
      await sql`
        insert into quiz_submission(quiz_id, student, status, score, note, graded_by, graded_at)
        values(${q.id}, ${att.student}, 'scored', ${score}, ${feedback}, ${user.id}, now())
        on conflict (quiz_id, student) do update set
          status = 'scored', score = greatest(coalesce(quiz_submission.score, 0), excluded.score),
          note = excluded.note, graded_by = excluded.graded_by, graded_at = now()
      `;
    }
    return { ok: true };
  }

  if (action === "assignment-save") {
    const title = text(b.title, 180);
    const monthId = b.month ? posId(b.month) : null;
    const paperBatchId = b.paper_batch ? posId(b.paper_batch) : null;
    requireValue(monthId || paperBatchId, 400, "scope_required");
    const batchLabel = typeof b.batch_label === "string" ? b.batch_label.trim().slice(0, 80) : "";
    const description = typeof b.description === "string" ? b.description.trim().slice(0, 1500) : "";
    const topic = typeof b.topic === "string" ? b.topic.trim().slice(0, 80) : "";
    const instructions = typeof b.instructions === "string" ? b.instructions.trim().slice(0, 4000) : "";
    const markingCriteria = typeof b.marking_criteria === "string" ? b.marking_criteria.trim().slice(0, 2000) : "";
    const deadlineAt = b.deadline_at ? String(b.deadline_at) : null;
    const maxMarks = Number(b.max_marks ?? 100);
    const allowedTypes = typeof b.allowed_types === "string" ? b.allowed_types.trim().slice(0, 60) : "pdf,jpg,png";
    const maxFileMb = Math.max(1, Math.min(25, Number(b.max_file_mb ?? 10)));
    const allowLate = Boolean(b.allow_late);
    const allowResubmit = b.allow_resubmit !== false;
    const published = b.published !== false;
    const resultsPublished = Boolean(b.results_published);

    let att = null;
    if (b.attachment_data) {
      att = safeUploadFile(b.attachment_data, { maxBytes: 15 * 1024 * 1024, allowPdf: true, allowImages: true, filename: b.attachment_filename || "brief.pdf" });
    }

    if (b.id) {
      const aId = posId(b.id);
      await sql`
        update assignment
        set
          month = ${monthId}, paper_batch = ${paperBatchId}, batch_label = ${batchLabel},
          title = ${title}, description = ${description}, topic = ${topic},
          instructions = ${instructions}, marking_criteria = ${markingCriteria},
          attachment_bytes = COALESCE(${att ? att.bytes : null}, attachment_bytes),
          attachment_mime = COALESCE(${att ? att.mime : null}, attachment_mime),
          attachment_filename = COALESCE(${att ? att.filename : null}, attachment_filename),
          deadline_at = ${deadlineAt}, max_marks = ${maxMarks}, allowed_types = ${allowedTypes},
          max_file_mb = ${maxFileMb}, allow_late = ${allowLate}, allow_resubmit = ${allowResubmit},
          published = ${published}, results_published = ${resultsPublished}
        where id = ${aId}
      `;
      return { ok: true, id: aId };
    }

    const [created] = await sql`
      insert into assignment(
        month, paper_batch, batch_label, title, description, topic, instructions, marking_criteria,
        attachment_bytes, attachment_mime, attachment_filename,
        deadline_at, max_marks, allowed_types, max_file_mb, allow_late, allow_resubmit,
        published, results_published, created_by
      )
      values(
        ${monthId}, ${paperBatchId}, ${batchLabel}, ${title}, ${description}, ${topic}, ${instructions}, ${markingCriteria},
        ${att ? att.bytes : null}, ${att ? att.mime : ""}, ${att ? att.filename : ""},
        ${deadlineAt}, ${maxMarks}, ${allowedTypes}, ${maxFileMb}, ${allowLate}, ${allowResubmit},
        ${published}, ${resultsPublished}, ${user.id}
      )
      returning id
    `;
    return { ok: true, id: Number(created.id) };
  }

  if (action === "assignment-grade") {
    const subId = posId(b.submission_id);
    const [sub] = await sql`select * from assignment_submission where id = ${subId}`;
    requireValue(sub, 404, "missing");
    const [asg] = await sql`select * from assignment where id = ${sub.assignment_id}`;
    requireValue(asg, 404, "missing");

    const op = String(b.op || "grade");
    if (op === "request_resubmit") {
      const fb = text(b.feedback, 1000);
      await sql`
        update assignment_submission set status = 'resubmit_requested', feedback = ${fb}, updated_at = now()
        where id = ${subId}
      `;
      await notifyAccount(sql, sub.student, `Resubmission requested: ${asg.title}`, fb, "/assessments", "assignment");
      return { ok: true };
    }

    const score = Number(b.score);
    requireValue(Number.isFinite(score) && score >= 0 && score <= Number(asg.max_marks), 400, "invalid");
    const feedback = typeof b.feedback === "string" ? b.feedback.trim().slice(0, 1500) : "";
    const reason = typeof b.reason === "string" ? b.reason.trim().slice(0, 300) : "Graded";
    if (sub.score !== null) requireValue(reason.length > 0, 400, "reason");

    let corrected = null;
    if (b.corrected_data) {
      corrected = safeUploadFile(b.corrected_data, { maxBytes: 15 * 1024 * 1024, allowPdf: true, allowImages: true, filename: b.corrected_filename || "corrected.pdf" });
    }

    const history = Array.isArray(sub.grade_history) ? [...sub.grade_history] : [];
    history.push({
      old_score: sub.score !== null ? Number(sub.score) : null,
      new_score: score,
      reason,
      actor: user.login || String(user.id),
      at: new Date().toISOString(),
    });

    await sql`
      update assignment_submission
      set
        status = 'graded',
        score = ${score},
        feedback = ${feedback},
        corrected_bytes = COALESCE(${corrected ? corrected.bytes : null}, corrected_bytes),
        corrected_mime = COALESCE(${corrected ? corrected.mime : null}, corrected_mime),
        corrected_filename = COALESCE(${corrected ? corrected.filename : null}, corrected_filename),
        graded_by = ${user.id},
        graded_at = now(),
        grade_history = ${sql.json(history)},
        updated_at = now()
      where id = ${subId}
    `;

    if (b.publish_results) {
      await sql`update assignment set results_published = true where id = ${asg.id}`;
      await notifyAccount(sql, sub.student, `Assignment graded: ${asg.title}`, `You scored ${score}/${asg.max_marks}. ${feedback.slice(0, 140)}`, "/assessments", "result");
    }
    return { ok: true };
  }

  if (action === "assignment-publish-results") {
    const asgId = posId(b.assignment_id);
    const [asg] = await sql`select id, title from assignment where id = ${asgId}`;
    requireValue(asg, 404, "missing");
    await sql`update assignment set results_published = ${b.results_published !== false} where id = ${asgId}`;
    if (b.results_published !== false) {
      const subs = await sql`select student from assignment_submission where assignment_id = ${asgId} and status = 'graded'`;
      for (const s of subs) {
        await notifyAccount(sql, s.student, `Assignment results published: ${asg.title}`, "Your grade and teacher feedback are ready.", "/assessments", "result");
      }
    }
    return { ok: true };
  }

  throw new Problem(404, "missing");
}

export async function serveAssignmentFile(sql, subPath, url, user, cacheHeaders) {
  const [kind, rawId] = subPath.split("/");
  requireValue(["brief", "submission", "corrected"].includes(kind) && /^\d{1,9}$/.test(rawId || ""), 400, "invalid");
  const id = Number(rawId);
  const isAdmin = ["owner", "admin"].includes(user.role);
  const download = url.searchParams.get("download") === "1";

  if (kind === "brief") {
    const [asg] = await sql`select * from assignment where id = ${id}`;
    requireValue(asg && asg.attachment_bytes, 404, "missing");
    requireValue(await canStudentAccessScope(sql, user.id, { monthId: asg.month, paperBatchId: asg.paper_batch }, isAdmin), 403, "denied");
    return new Response(asg.attachment_bytes, {
      headers: {
        ...cacheHeaders,
        "content-type": asg.attachment_mime || "application/pdf",
        "content-disposition": `${download ? "attachment" : "inline"}; filename="${asg.attachment_filename || "assignment.pdf"}"`,
      },
    });
  }

  const [sub] = await sql`
    select s.*, a.results_published
    from assignment_submission s
    join assignment a on a.id = s.assignment_id
    where s.id = ${id}
  `;
  requireValue(sub, 404, "missing");
  requireValue(isAdmin || Number(sub.student) === Number(user.id), 403, "denied");

  if (kind === "submission") {
    requireValue(sub.file_bytes, 404, "missing");
    return new Response(sub.file_bytes, {
      headers: {
        ...cacheHeaders,
        "content-type": sub.file_mime || "application/pdf",
        "content-disposition": `${download ? "attachment" : "inline"}; filename="${sub.file_filename || "submission.pdf"}"`,
      },
    });
  }

  // corrected
  requireValue(isAdmin || sub.results_published, 403, "denied");
  requireValue(sub.corrected_bytes, 404, "missing");
  return new Response(sub.corrected_bytes, {
    headers: {
      ...cacheHeaders,
      "content-type": sub.corrected_mime || "application/pdf",
      "content-disposition": `${download ? "attachment" : "inline"}; filename="${sub.corrected_filename || "corrected.pdf"}"`,
    },
  });
}
