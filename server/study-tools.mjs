import { Problem, requireValue } from "./accounts.mjs";
import { colomboDateString } from "./daily-question.mjs";

const clampInt = (v, min, max, fallback) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
};

function normalizeLaps(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 100).map((lap, idx) => ({
    index: Number(lap?.index) || idx + 1,
    elapsed_ms: Math.max(0, Math.round(Number(lap?.elapsed_ms) || 0)),
    split_ms: Math.max(0, Math.round(Number(lap?.split_ms) || 0)),
    recorded_at: typeof lap?.recorded_at === "string" ? lap.recorded_at.slice(0, 40) : new Date().toISOString(),
  }));
}

async function computeStudyTotals(sql, studentId, now = new Date()) {
  const todayStr = colomboDateString(now);
  // Asia/Colombo week start (Monday) and month start (YYYY-MM-01)
  const dt = new Date(`${todayStr}T00:00:00Z`);
  const dow = (dt.getUTCDay() + 6) % 7; // Monday = 0
  const weekStartDt = new Date(dt.getTime() - dow * 86400000);
  const weekStartStr = weekStartDt.toISOString().slice(0, 10);
  const monthStartStr = `${todayStr.slice(0, 7)}-01`;

  const [totals] = await sql`
    select
      coalesce(sum(case when study_date = ${todayStr}::date then active_seconds else 0 end), 0)::bigint as today_seconds,
      coalesce(sum(case when study_date >= ${weekStartStr}::date and study_date <= ${todayStr}::date then active_seconds else 0 end), 0)::bigint as week_seconds,
      coalesce(sum(case when study_date >= ${monthStartStr}::date and study_date <= ${todayStr}::date then active_seconds else 0 end), 0)::bigint as month_seconds,
      coalesce(sum(active_seconds), 0)::bigint as total_seconds
    from study_activity_daily
    where student = ${studentId}
  `;

  return {
    today_colombo: todayStr,
    today_seconds: Number(totals?.today_seconds || 0),
    week_seconds: Number(totals?.week_seconds || 0),
    month_seconds: Number(totals?.month_seconds || 0),
    total_seconds: Number(totals?.total_seconds || 0),
  };
}

export async function studyToolsAction(sql, action, body, user, now = new Date()) {
  if (action === "study-dashboard") {
    await sql`
      insert into study_timer_state(student)
      values(${user.id})
      on conflict (student) do nothing
    `;
    const [state] = await sql`select * from study_timer_state where student = ${user.id}`;
    const totals = await computeStudyTotals(sql, user.id, now);
    const sessions = await sql`
      select id, kind, label, duration_sec, laps, created_at
      from study_session_log
      where student = ${user.id}
      order by created_at desc
      limit 15
    `;

    // Drift-free server-corrected remaining / elapsed calculation
    let timerRunning = Boolean(state.timer_running);
    let timerRemainingSec = Number(state.timer_remaining_sec);
    if (timerRunning && state.timer_ends_at) {
      const rem = Math.ceil((new Date(state.timer_ends_at).getTime() - now.getTime()) / 1000);
      if (rem <= 0) {
        timerRemainingSec = 0;
        timerRunning = false;
      } else {
        timerRemainingSec = rem;
      }
    }

    let stopwatchElapsedMs = Number(state.stopwatch_elapsed_ms || 0);
    const stopwatchRunning = Boolean(state.stopwatch_running);
    if (stopwatchRunning && state.stopwatch_started_at) {
      stopwatchElapsedMs += Math.max(0, now.getTime() - new Date(state.stopwatch_started_at).getTime());
    }

    return {
      server_now: now.toISOString(),
      session_started_at: user.session_started_at || now.toISOString(),
      totals,
      timer: {
        mode: state.mode,
        timer_duration_sec: Number(state.timer_duration_sec),
        timer_remaining_sec: timerRemainingSec,
        timer_running: timerRunning,
        timer_ends_at: timerRunning && state.timer_ends_at ? new Date(state.timer_ends_at).toISOString() : null,
        stopwatch_elapsed_ms: Math.round(stopwatchElapsedMs),
        stopwatch_running: stopwatchRunning,
        stopwatch_started_at:
          stopwatchRunning && state.stopwatch_started_at
            ? new Date(state.stopwatch_started_at).toISOString()
            : null,
        stopwatch_laps: Array.isArray(state.stopwatch_laps) ? state.stopwatch_laps : [],
        sound_enabled: Boolean(state.sound_enabled),
        notify_enabled: Boolean(state.notify_enabled),
      },
      recent_sessions: sessions.map((s) => ({
        id: Number(s.id),
        kind: s.kind,
        label: s.label || "",
        duration_sec: Number(s.duration_sec),
        laps: Array.isArray(s.laps) ? s.laps : [],
        created_at: s.created_at,
      })),
    };
  }

  if (action === "study-timer-save") {
    const mode = body.mode === "stopwatch" ? "stopwatch" : "timer";
    const durationSec = clampInt(body.timer_duration_sec, 10, 86400, 1500);
    const remainingSec = clampInt(body.timer_remaining_sec, 0, 86400, durationSec);
    const timerRunning = Boolean(body.timer_running) && remainingSec > 0;
    const timerEndsAt = timerRunning ? new Date(now.getTime() + remainingSec * 1000) : null;

    const stopwatchElapsedMs = Math.max(0, Math.min(86400000, Math.round(Number(body.stopwatch_elapsed_ms) || 0)));
    const stopwatchRunning = Boolean(body.stopwatch_running);
    const stopwatchStartedAt = stopwatchRunning ? now : null;
    const laps = normalizeLaps(body.stopwatch_laps);

    await sql`
      insert into study_timer_state(
        student, mode, timer_duration_sec, timer_remaining_sec, timer_running, timer_ends_at,
        stopwatch_elapsed_ms, stopwatch_running, stopwatch_started_at, stopwatch_laps,
        sound_enabled, notify_enabled, updated_at
      )
      values(
        ${user.id}, ${mode}, ${durationSec}, ${remainingSec}, ${timerRunning}, ${timerEndsAt},
        ${stopwatchElapsedMs}, ${stopwatchRunning}, ${stopwatchStartedAt}, ${sql.json(laps)},
        ${body.sound_enabled !== false}, ${body.notify_enabled !== false}, now()
      )
      on conflict (student) do update set
        mode = excluded.mode,
        timer_duration_sec = excluded.timer_duration_sec,
        timer_remaining_sec = excluded.timer_remaining_sec,
        timer_running = excluded.timer_running,
        timer_ends_at = excluded.timer_ends_at,
        stopwatch_elapsed_ms = excluded.stopwatch_elapsed_ms,
        stopwatch_running = excluded.stopwatch_running,
        stopwatch_started_at = excluded.stopwatch_started_at,
        stopwatch_laps = excluded.stopwatch_laps,
        sound_enabled = excluded.sound_enabled,
        notify_enabled = excluded.notify_enabled,
        updated_at = now()
    `;
    return {
      ok: true,
      server_now: now.toISOString(),
      timer_ends_at: timerEndsAt ? timerEndsAt.toISOString() : null,
      stopwatch_started_at: stopwatchStartedAt ? stopwatchStartedAt.toISOString() : null,
    };
  }

  if (action === "study-heartbeat") {
    // Anti-double-count: each server 1-minute epoch slot can only be credited ONCE per student across all tabs/devices
    const active = body.active !== false;
    const source = String(body.source || "web").slice(0, 32);
    const todayStr = colomboDateString(now);
    const slotMinute = Math.floor(now.getTime() / 60000);
    let credited = false;

    if (active) {
      await sql.begin(async (tx) => {
        const [claimed] = await tx`
          insert into study_heartbeat_slot(student, slot_minute, source)
          values(${user.id}, ${slotMinute}, ${source})
          on conflict (student, slot_minute) do nothing
          returning slot_minute
        `;
        if (claimed) {
          credited = true;
          await tx`
            insert into study_activity_daily(student, study_date, active_seconds, updated_at)
            values(${user.id}, ${todayStr}::date, 60, now())
            on conflict (student, study_date) do update set
              active_seconds = least(86400, study_activity_daily.active_seconds + 60),
              updated_at = now()
          `;
        }
        await tx`update account set last_active_at = now() where id = ${user.id}`;
      });
    }

    const totals = await computeStudyTotals(sql, user.id, now);
    return { ok: true, credited, slot_minute: slotMinute, totals };
  }

  if (action === "study-session-save") {
    const kind = body.kind === "stopwatch" ? "stopwatch" : "timer";
    const durationSec = clampInt(body.duration_sec, 1, 86400, 60);
    const label = String(body.label || "").trim().slice(0, 140);
    const laps = normalizeLaps(body.laps);
    const [row] = await sql`
      insert into study_session_log(student, kind, label, duration_sec, laps)
      values(${user.id}, ${kind}, ${label}, ${durationSec}, ${sql.json(laps)})
      returning id, kind, label, duration_sec, laps, created_at
    `;
    return { ok: true, session: { ...row, id: Number(row.id) } };
  }

  throw new Problem(404, "missing");
}
