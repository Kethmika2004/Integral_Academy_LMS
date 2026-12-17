import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiCall, apiCallRaw } from "../api";
import { makeWords, type Lang } from "../i18n";
import { formatMathPreview } from "../mathPreview";
import type { Palette } from "../theme";
import type { DailyCalendarData, DailyCalendarDay, DailySubmitResult } from "../types";

const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const MONTHS_SI = [
  "ජනවාරි",
  "පෙබරවාරි",
  "මාර්තු",
  "අප්‍රේල්",
  "මැයි",
  "ජූනි",
  "ජූලි",
  "අගෝස්තු",
  "සැප්තැම්බර්",
  "ඔක්තෝබර්",
  "නොවැම්බර්",
  "දෙසැම්බර්",
];

const WEEKDAYS_EN = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAYS_SI = ["ඉරි", "සඳු", "අඟ", "බදා", "බ්‍රහ", "සිකු", "සෙන"];

function shiftMonth(monthKey: string, delta: number): string {
  const y = Number(monthKey.slice(0, 4));
  const m = Number(monthKey.slice(5, 7));
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
}

function firstWeekdayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
}

function newIdemKey(): string {
  return `mob-dq-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function MobileDailyCalendar({
  apiUrl,
  token,
  lang,
  palette,
}: {
  apiUrl: string;
  token: string;
  lang: Lang;
  palette: Palette;
}) {
  const w = makeWords(lang);
  const [data, setData] = useState<DailyCalendarData | null>(null);
  const [loading, setLoading] = useState(true);
  const [answer, setAnswer] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [countdownSec, setCountdownSec] = useState<number | null>(null);
  const [unlockingHint, setUnlockingHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "tick" | "practice" | "wrong" | "format"; text: string } | null>(
    null,
  );
  const idemRef = useRef<string>(newIdemKey());

  const load = useCallback(
    async (month = "", date = "") => {
      setLoading(true);
      try {
        const qs: string[] = [];
        if (month) qs.push(`month=${encodeURIComponent(month)}`);
        if (date) qs.push(`date=${encodeURIComponent(date)}`);
        const action = qs.length ? `daily-calendar?${qs.join("&")}` : "daily-calendar";
        const res = await apiCall<DailyCalendarData>(apiUrl, action, token);
        setData(res);
        if (res.countdown?.seconds_until_next_challenge != null) {
          setCountdownSec(res.countdown.seconds_until_next_challenge);
        }
      } catch {
        // Keep previous state visible if offline
      } finally {
        setLoading(false);
      }
    },
    [apiUrl, token],
  );

  useEffect(() => {
    const nextIso = data?.countdown?.next_midnight_iso;
    if (!nextIso) return;
    const targetMs = Date.parse(nextIso);
    if (!Number.isFinite(targetMs)) return;
    const id = setInterval(() => {
      setCountdownSec(Math.max(0, Math.ceil((targetMs - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(id);
  }, [data?.countdown?.next_midnight_iso]);

  async function unlockNextHint() {
    const q = data?.selected_question;
    if (!q || unlockingHint) return;
    const nextLevel = (q.unlocked_hints?.length || 0) + 1;
    if (nextLevel > (q.hints_count || 3)) return;
    setUnlockingHint(true);
    try {
      await apiCall(apiUrl, "daily-hint-unlock", token, { question_id: q.id, hint_level: nextLevel });
      await load(data.month_key, q.scheduled_date);
    } catch {
      // ignore offline
    } finally {
      setUnlockingHint(false);
    }
  }

  async function toggleBookmark() {
    const q = data?.selected_question;
    if (!q || !data) return;
    try {
      await apiCall(apiUrl, "daily-bookmark", token, { question_id: q.id });
      await load(data.month_key, q.scheduled_date);
    } catch {
      // ignore offline
    }
  }

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    idemRef.current = newIdemKey();
  }, [data?.selected_question?.id, answer]);

  async function submitAnswer() {
    const q = data?.selected_question;
    if (!q || submitting) return;
    const trimmed = answer.trim();
    if (!trimmed) {
      setFeedback({
        kind: "format",
        text: w(
          "Enter an exact mathematical expression. No attempt was consumed.",
          "නිවැරදි ගණිත ප්‍රකාශනයක් ඇතුළත් කරන්න. උත්සාහය ගණන් ගෙන නැත.",
        ),
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await apiCallRaw<DailySubmitResult>(apiUrl, "daily-submit", token, {
        question_id: q.id,
        answer: trimmed,
        idempotency_key: idemRef.current,
      });

      if (!res.ok && res.data?.error === "format") {
        setFeedback({
          kind: "format",
          text:
            lang === "si"
              ? res.data.message_si || "වලංගු නොවන ආකෘතියකි. උත්සාහය ගණන් ගෙන නැත."
              : res.data.message_en || "Unsupported answer syntax. No attempt was consumed.",
        });
        return;
      }

      if (!res.ok) {
        setFeedback({
          kind: "format",
          text: w("Submission failed. No attempt was consumed.", "යොමු කිරීම අසාර්ථක විය."),
        });
        return;
      }

      const d = res.data;
      idemRef.current = newIdemKey();
      setFeedback({
        kind: d.earned_tick ? "tick" : d.is_correct ? "practice" : "wrong",
        text: lang === "si" ? d.feedback_si || "" : d.feedback_en || "",
      });
      await load(data.month_key, q.scheduled_date);
    } catch {
      setFeedback({
        kind: "format",
        text: w("Connection error. No attempt was consumed.", "සම්බන්ධතා දෝෂයකි."),
      });
    } finally {
      setSubmitting(false);
    }
  }

  function onSelectDay(day: DailyCalendarDay) {
    if (!day.selectable || day.is_future || !data) return;
    setAnswer("");
    setFeedback(null);
    void load(data.month_key, day.date);
  }

  function onShiftMonth(delta: number) {
    if (!data) return;
    const nextMonth = shiftMonth(data.month_key, delta);
    if (nextMonth > data.today_colombo.slice(0, 7)) return;
    setAnswer("");
    setFeedback(null);
    void load(nextMonth, "");
  }

  if (loading && !data) {
    return (
      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <ActivityIndicator color={palette.primary} />
      </View>
    );
  }

  if (!data) return null;

  const q = data.selected_question;
  const leading = firstWeekdayOfMonth(data.year, data.month);
  const canGoNext = data.month_key < data.today_colombo.slice(0, 7);
  const monthLabel =
    lang === "si"
      ? `${data.year} ${MONTHS_SI[data.month - 1] ?? data.month}`
      : `${MONTHS_EN[data.month - 1] ?? data.month} ${data.year}`;

  return (
    <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
      <View style={styles.rowBetween}>
        <Text style={[styles.eyebrow, { color: palette.warm }]}>
          {q?.is_sunday_supreme
            ? w("★ SUNDAY SUPREME CHALLENGE", "★ ඉරිදා අග්‍ර අභියෝගය")
            : w("QUESTION OF THE DAY", "අද දවසේ ගැටලුව")}
          {q?.challenge_number ? ` #${String(q.challenge_number).padStart(3, "0")}` : ""}
        </Text>
        <Text style={{ color: palette.muted, fontSize: 11.5, fontWeight: "700" }}>
          {countdownSec !== null
            ? `${String(Math.floor(countdownSec / 3600)).padStart(2, "0")}:${String(Math.floor((countdownSec % 3600) / 60)).padStart(2, "0")}:${String(countdownSec % 60).padStart(2, "0")}`
            : data.selected_date}
        </Text>
      </View>

      {data.streaks ? (
        <View style={[styles.tagRow, { marginTop: 6 }]}>
          <Text style={[styles.tag, { color: palette.success, backgroundColor: palette.bgSoft }]}>
            🔥 {data.streaks.first_attempt.current}d {w("streak", "රැල්ල")}
          </Text>
          <Text style={[styles.tag, { color: palette.primary, backgroundColor: palette.bgSoft }]}>
            🏆 {w("Best", "හොඳම")}: {data.streaks.first_attempt.longest}d
          </Text>
        </View>
      ) : null}

      {q ? (
        <View style={{ marginTop: 8, gap: 8 }}>
          <View style={styles.tagRow}>
            <Text style={[styles.tag, { color: palette.primary, backgroundColor: palette.pillBg }]}>
              {q.topic}
            </Text>
            <Text style={[styles.tag, { color: palette.warm, backgroundColor: palette.bgSoft }]}>
              {q.difficulty === "challenge"
                ? w("Challenge", "අභියෝගාත්මක")
                : q.difficulty}
            </Text>
            {q.my_progress?.earned_tick ? (
              <Text style={[styles.tag, { color: palette.success, backgroundColor: palette.bgSoft }]}>
                ✓ {w("1st-try", "පළමු උත්සාහය")}
              </Text>
            ) : q.my_progress?.solved_in_practice ? (
              <Text style={[styles.tag, { color: palette.primary, backgroundColor: palette.bgSoft }]}>
                ○ {w("Practice solved", "පුහුණු විසඳුම")}
              </Text>
            ) : null}
          </View>

          <Text style={{ color: palette.text, fontSize: 13.5, lineHeight: 20 }}>
            {lang === "si" ? q.prompt_si || q.prompt_en : q.prompt_en}
          </Text>

          {q.equation_latex ? (
            <View
              style={[
                styles.equationBox,
                { backgroundColor: palette.bgSoft, borderColor: palette.border },
              ]}
            >
              <Text style={{ color: palette.text, fontSize: 16, fontWeight: "800", textAlign: "center" }}>
                {formatMathPreview(q.equation_latex)}
              </Text>
              <Text style={{ color: palette.muted, fontSize: 11, textAlign: "center", marginTop: 4 }}>
                {w("Use radians.", "රේඩියන භාවිත කරන්න.")}
              </Text>
            </View>
          ) : null}

          {!q.is_archived && (
            <>
              <View style={styles.inputRow}>
                <TextInput
                  value={answer}
                  onChangeText={(v) => {
                    setAnswer(v);
                    setFeedback(null);
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder={w("Enter your exact answer", "ඔබගේ නිවැරදි පිළිතුර ඇතුළත් කරන්න")}
                  placeholderTextColor={palette.muted}
                  style={[
                    styles.input,
                    { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                  ]}
                />
                <Pressable
                  disabled={submitting}
                  onPress={submitAnswer}
                  style={[styles.submitBtn, { backgroundColor: palette.warm }]}
                >
                  <Text style={{ color: "#010528", fontWeight: "800", fontSize: 13 }}>
                    {submitting ? "…" : w("Submit", "යොමු")}
                  </Text>
                </Pressable>
              </View>
              <View style={styles.tagRow}>
                {["sqrt(", "pi", "/", "^2", "ln(", "sin(", "cos(", "()"].map((sym) => (
                  <Pressable
                    key={sym}
                    onPress={() => setAnswer((prev) => prev + sym)}
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 4,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: palette.border,
                      backgroundColor: palette.bgSoft,
                    }}
                  >
                    <Text style={{ color: palette.text, fontSize: 11.5, fontWeight: "700" }}>{sym}</Text>
                  </Pressable>
                ))}
                {q.required_unit ? (
                  <Pressable
                    onPress={() => setAnswer((prev) => `${prev} ${q.required_unit}`)}
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 4,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: palette.warm,
                      backgroundColor: palette.bgSoft,
                    }}
                  >
                    <Text style={{ color: palette.warm, fontSize: 11.5, fontWeight: "800" }}>
                      +{q.required_unit}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
              <View style={styles.rowBetween}>
                {(q.hints_count || 0) > (q.unlocked_hints?.length || 0) ? (
                  <Pressable
                    onPress={unlockNextHint}
                    disabled={unlockingHint}
                    style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: palette.bgSoft }}
                  >
                    <Text style={{ color: palette.warm, fontSize: 11.5, fontWeight: "700" }}>
                      💡 {w(`Hint ${(q.unlocked_hints?.length || 0) + 1}/${q.hints_count}`, `ඉඟිය ${(q.unlocked_hints?.length || 0) + 1}/${q.hints_count}`)}
                    </Text>
                  </Pressable>
                ) : <View />}
                <Pressable
                  onPress={toggleBookmark}
                  style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: palette.bgSoft }}
                >
                  <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: "700" }}>
                    {q.bookmarked ? w("★ Saved", "★ සුරකින ලදී") : w("☆ Save", "☆ සුරකින්න")}
                  </Text>
                </Pressable>
              </View>
              {(q.unlocked_hints || []).map((h) => (
                <View key={h.level} style={{ padding: 8, borderRadius: 10, backgroundColor: palette.bgSoft }}>
                  <Text style={{ color: palette.warm, fontSize: 11, fontWeight: "800" }}>
                    {lang === "si" ? h.label_si : h.label_en}
                  </Text>
                  <Text style={{ color: palette.text, fontSize: 12, marginTop: 2 }}>
                    {lang === "si" ? h.text_si : h.text_en}
                  </Text>
                </View>
              ))}
              <Text style={{ color: palette.muted, fontSize: 11 }}>
                {lang === "si" ? q.notation_hint_si : q.notation_hint_en}
              </Text>
              {q.solution_released && (q.solution_en || q.solution_si) ? (
                <View style={{ marginTop: 4 }}>
                  <Pressable onPress={() => setShowSolution((v) => !v)}>
                    <Text style={{ color: palette.success, fontSize: 12, fontWeight: "800" }}>
                      {showSolution ? w("Hide worked solution", "විසඳුම සඟවන්න") : w("View worked solution", "නිල විසඳුම බලන්න")}
                    </Text>
                  </Pressable>
                  {showSolution ? (
                    <Text style={{ color: palette.text, fontSize: 12, marginTop: 4, lineHeight: 18 }}>
                      {lang === "si" ? q.solution_si || q.solution_en : q.solution_en || q.solution_si}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </>
          )}

          {feedback && (
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: "700",
                color:
                  feedback.kind === "tick"
                    ? palette.success
                    : feedback.kind === "practice"
                      ? palette.primary
                      : palette.warm,
              }}
            >
              {feedback.kind === "tick" ? "✓ " : ""}
              {feedback.text}
            </Text>
          )}
        </View>
      ) : (
        <Text style={{ color: palette.muted, fontSize: 13, marginTop: 8 }}>
          {w(
            "No Question of the Day is scheduled for this date.",
            "මෙම දිනය සඳහා ගැටලුවක් සැලසුම් කර නොමැත.",
          )}
        </Text>
      )}

      {/* Compact LeetCode-Style Monthly Calendar */}
      <View style={[styles.calDivider, { borderTopColor: palette.border }]}>
        <View style={styles.rowBetween}>
          <Text style={{ color: palette.text, fontWeight: "800", fontSize: 14 }}>{monthLabel}</Text>
          <View style={{ flexDirection: "row", gap: 6 }}>
            <Pressable
              accessibilityLabel={w("Previous month", "පෙර මාසය")}
              onPress={() => onShiftMonth(-1)}
              style={[styles.navBtn, { borderColor: palette.border, backgroundColor: palette.bgSoft }]}
            >
              <Text style={{ color: palette.text, fontWeight: "800" }}>‹</Text>
            </Pressable>
            <Pressable
              accessibilityLabel={w("Next month", "ඊළඟ මාසය")}
              disabled={!canGoNext}
              onPress={() => onShiftMonth(1)}
              style={[
                styles.navBtn,
                { borderColor: palette.border, backgroundColor: palette.bgSoft, opacity: canGoNext ? 1 : 0.4 },
              ]}
            >
              <Text style={{ color: palette.text, fontWeight: "800" }}>›</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.weekRow}>
          {(lang === "si" ? WEEKDAYS_SI : WEEKDAYS_EN).map((d, i) => (
            <Text key={`${d}-${i}`} style={[styles.weekCell, { color: palette.muted }]}>
              {d}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {Array.from({ length: leading }).map((_, i) => (
            <View key={`b-${i}`} style={styles.daySlot} />
          ))}
          {data.days.map((day) => {
            const selected = data.selected_date === day.date;
            const mark =
              day.state === "first_attempt_correct"
                ? "✓"
                : day.state === "practice_solved"
                  ? "○"
                  : day.state === "attempted"
                    ? "×"
                    : day.state === "unattempted"
                      ? "•"
                      : "";
            const borderColor = selected
              ? palette.primary
              : day.is_today
                ? palette.warm
                : day.state === "first_attempt_correct"
                  ? palette.success
                  : palette.border;
            const bgColor =
              day.state === "first_attempt_correct"
                ? palette.pillBg
                : day.selectable
                  ? palette.bgSoft
                  : "transparent";

            return (
              <Pressable
                key={day.date}
                disabled={!day.selectable || day.is_future}
                onPress={() => onSelectDay(day)}
                accessibilityLabel={`${day.date} ${day.state}`}
                style={[
                  styles.dayCell,
                  {
                    borderColor: day.selectable || day.is_today ? borderColor : "transparent",
                    backgroundColor: bgColor,
                    opacity: day.is_future ? 0.35 : 1,
                  },
                ]}
              >
                <Text style={{ color: palette.text, fontSize: 12, fontWeight: day.is_today ? "800" : "600" }}>
                  {day.day}
                </Text>
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: "800",
                    color:
                      day.state === "first_attempt_correct"
                        ? palette.success
                        : day.state === "practice_solved"
                          ? palette.primary
                          : palette.warm,
                  }}
                >
                  {mark || " "}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.rowBetween, { marginTop: 10 }]}>
          <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>
            {lang === "si"
              ? `පළමු උත්සාහයෙන් විසඳීම් ${data.summary.first_attempt_solves}`
              : `${data.summary.first_attempt_solves} first-attempt ${data.summary.first_attempt_solves === 1 ? "solve" : "solves"}`}
          </Text>
          <Text style={{ color: palette.muted, fontSize: 11 }}>
            {data.month_status === "closed" ? w("Finalized", "අවසන්") : w("In progress", "මේ මාසය")}
          </Text>
        </View>

        {data.my_badge && (
          <View
            style={[
              styles.badgeBox,
              { borderColor: palette.warm, backgroundColor: palette.bgSoft },
            ]}
          >
            <Text style={{ color: palette.warm, fontWeight: "800", fontSize: 12.5 }}>
              🏆 {lang === "si" ? data.my_badge.title_si : data.my_badge.title_en}
            </Text>
            <Text style={{ color: palette.muted, fontSize: 11, marginTop: 2 }}>
              {lang === "si"
                ? `කොළ සලකුණු ${data.my_badge.qualifying_count}ක්`
                : `${data.my_badge.qualifying_count} qualifying first-attempt solves`}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 18, padding: 15 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  eyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: { fontSize: 11, fontWeight: "700", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  equationBox: { borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 10 },
  inputRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  input: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13.5 },
  submitBtn: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11 },
  calDivider: { borderTopWidth: 1, marginTop: 14, paddingTop: 12 },
  navBtn: {
    width: 34,
    height: 34,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  weekRow: { flexDirection: "row", marginTop: 8 },
  weekCell: { width: "14.285%", textAlign: "center", fontSize: 10.5, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 6 },
  daySlot: { width: "14.285%", height: 42 },
  dayCell: {
    width: "14.285%",
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 2,
  },
  badgeBox: { borderWidth: 1, borderRadius: 12, padding: 10, marginTop: 10 },
});
