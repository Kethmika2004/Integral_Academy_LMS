import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiCall } from "../api";
import { TutorDiagramView } from "./MathSvg";
import { explainError, makeWords, type Lang } from "../i18n";
import type { Palette } from "../theme";
import type { TutorSourceDetail, TutorTurn } from "../types";

const MODES = [
  { id: "explain_simply", en: "Explain Simply", si: "සරලව" },
  { id: "guide_me", en: "Guide Me", si: "ඉඟි" },
  { id: "step_by_step", en: "Step-by-Step", si: "පියවරෙන්" },
  { id: "check_answer", en: "Check Answer", si: "පිළිතුර" },
  { id: "check_working", en: "Check Working", si: "විසඳුම" },
  { id: "another_method", en: "Another Method", si: "වෙනත් ක්‍රම" },
  { id: "exam_mode", en: "Exam Mode", si: "විභාග" },
  { id: "practice_mode", en: "Practice", si: "පුහුණු" },
  { id: "revision_mode", en: "Revision", si: "සටහන" },
  { id: "visual_mode", en: "Visual", si: "ප්‍රස්තාර" },
] as const;

const MATH_KEYS = ["∫", "d/dx", "√", "π", "θ", "^2", "/", "≤", "≥", "sin(", "cos(", "ln("];

type ThreadRow = { id: number; title: string; updated: string; pinned?: boolean };

export function TutorModal({
  visible,
  onClose,
  apiUrl,
  token,
  lang,
  palette,
  contextKey,
  postId,
  dailyQuestionId,
  problemTitle,
}: {
  visible: boolean;
  onClose: () => void;
  apiUrl: string;
  token: string;
  lang: Lang;
  palette: Palette;
  contextKey: string;
  postId: number | null;
  dailyQuestionId?: number | null;
  problemTitle: string;
}) {
  const w = makeWords(lang);
  const [tutorLang, setTutorLang] = useState<"auto" | "en" | "si" | "singlish" | "both">("auto");
  const [mode, setMode] = useState<string>("explain_simply");
  const [threadId, setThreadId] = useState<number | null>(null);
  const [threads, setThreads] = useState<ThreadRow[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showMathKeys, setShowMathKeys] = useState(false);
  const [turns, setTurns] = useState<TutorTurn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [activeReqId, setActiveReqId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [citation, setCitation] = useState<TutorSourceDetail | null>(null);
  const [notice, setNotice] = useState("");
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (!visible) return;
    apiCall<{ threads: ThreadRow[] }>(apiUrl, "tutor-threads", token)
      .then((res) => setThreads(res.threads || []))
      .catch(() => {});
  }, [visible, apiUrl, token]);

  async function openThread(id: number) {
    setError("");
    try {
      const detail = await apiCall<{ thread: ThreadRow; turns: TutorTurn[] }>(
        apiUrl,
        `tutor-thread?id=${id}`,
        token,
      );
      setThreadId(detail.thread.id);
      setTurns(detail.turns || []);
      setShowHistory(false);
    } catch (e) {
      setError(explainError(e, lang));
    }
  }

  async function stopRequest() {
    if (activeReqId) {
      await apiCall(apiUrl, "tutor-cancel", token, { request_id: activeReqId }).catch(() => {});
    }
    setBusy(false);
    setActiveReqId(null);
  }

  async function ask(promptText: string, selectedMode = mode, isContinueTurn = false) {
    const clean = promptText.trim();
    if (!clean || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    const reqId = `mob-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setActiveReqId(reqId);

    const optimistic: TutorTurn = {
      id: Date.now(),
      role: "student",
      action: selectedMode,
      teaching_mode: selectedMode,
      language: tutorLang,
      content: clean,
      diagram: null,
      verification: null,
      citations: [],
      provider_mode: "student",
      hint_only_applied: false,
      created: new Date().toISOString(),
    };
    setTurns((prev) => [...prev, optimistic]);
    setInput("");
    try {
      const res = await apiCall<{ thread_id: number; student_turn_id: number; turn: TutorTurn }>(
        apiUrl,
        "tutor-ask",
        token,
        {
          thread_id: threadId,
          post_id: postId,
          daily_question_id: dailyQuestionId ?? null,
          context_key: contextKey || "integral-ai",
          teaching_mode: selectedMode,
          action: selectedMode,
          language: tutorLang,
          prompt: clean,
          continue_turn: isContinueTurn,
          client_request_id: reqId,
        },
      );
      setThreadId(res.thread_id);
      setTurns((prev) => [...prev, res.turn]);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setBusy(false);
      setActiveReqId(null);
    }
  }

  async function openSource(sourceId: number) {
    setError("");
    try {
      const detail = await apiCall<TutorSourceDetail>(apiUrl, `tutor-source-open?id=${sourceId}`, token);
      setCitation(detail);
    } catch (e) {
      setError(explainError(e, lang));
    }
  }

  async function toggleSave(turnId: number, current?: boolean) {
    setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, saved: !current } : t)));
    await apiCall(apiUrl, "tutor-turn-feedback", token, { turn_id: turnId, saved: !current }).catch(() => {});
  }

  async function reportError(turnId: number) {
    try {
      await apiCall(apiUrl, "tutor-report-error", token, {
        turn_id: turnId,
        reason: w("Student reported a mathematical error from mobile Integral AI.", "ජංගම Integral AI වෙතින් ගණිතමය දෝෂයක් වාර්තා විය."),
      });
      setNotice(w("Reported for teacher review.", "ගුරුවරයාගේ පරීක්ෂාවට වාර්තා කරන ලදී."));
    } catch (e) {
      setError(explainError(e, lang));
    }
  }

  const verifyLabel = (turn: TutorTurn) => {
    const respStatus = turn.response_status || turn.verification?.response_status;
    if (respStatus === "interrupted") return w("Incomplete — interrupted", "අසම්පූර්ණයි — බාධා විය");
    if (respStatus === "cancelled") return w("Stopped", "නවත්වන ලදී");
    const status = turn.verification_status || turn.verification?.status;
    if (status === "verified") {
      return lang === "si"
        ? String(turn.verification?.label_si || "✓ අවසන් පිළිතුර තහවුරු කළා")
        : String(turn.verification?.label_en || "✓ Final answer verified");
    }
    if (status === "partial") {
      return lang === "si"
        ? String(turn.verification?.label_si || "තෝරාගත් ගණනය කිරීම් තහවුරු කළා")
        : String(turn.verification?.label_en || "Partially verified");
    }
    return "";
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: palette.bg }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
        style={[styles.root, { backgroundColor: palette.bg }]}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: palette.border, backgroundColor: palette.card }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.eyebrow, { color: palette.warm }]}>∫A INTEGRAL AI</Text>
            <Text style={[styles.title, { color: palette.text }]} numberOfLines={1}>
              {problemTitle || w("How can I help you today?", "අද ඔබට උදව් වෙන්නෙ කොහොමද?")}
            </Text>
          </View>
          <Pressable
            onPress={() => setShowHistory((h) => !h)}
            style={[styles.headerBtn, { borderColor: palette.border }]}
          >
            <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>
              {showHistory ? w("Chat", "සංවාදය") : w("History", "ඉතිහාසය")}
            </Text>
          </Pressable>
          <Pressable onPress={onClose} style={[styles.headerBtn, { borderColor: palette.border }]}>
            <Text style={{ color: palette.text, fontWeight: "700" }}>✕</Text>
          </Pressable>
        </View>

        {/* Language & New Chat bar */}
        <View style={[styles.langBar, { borderBottomColor: palette.border }]}>
          {(["auto", "en", "si", "singlish", "both"] as const).map((code) => (
            <Pressable
              key={code}
              onPress={() => setTutorLang(code)}
              style={[
                styles.langChip,
                {
                  borderColor: tutorLang === code ? palette.primary : palette.border,
                  backgroundColor: tutorLang === code ? palette.primary : palette.card,
                },
              ]}
            >
              <Text style={{ color: tutorLang === code ? "#fff" : palette.text, fontSize: 11, fontWeight: "700" }}>
                {code === "auto" ? "Auto" : code === "en" ? "EN" : code === "si" ? "සිං" : code === "singlish" ? "Singlish" : "Both"}
              </Text>
            </Pressable>
          ))}
          <Pressable
            onPress={() => {
              setThreadId(null);
              setTurns([]);
              setShowHistory(false);
            }}
            style={[styles.langChip, { borderColor: palette.border, marginLeft: "auto" }]}
          >
            <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700" }}>+ {w("New", "නව")}</Text>
          </Pressable>
        </View>

        {/* 10 Teaching Modes Strip */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.actionsBar, { borderBottomColor: palette.border }]}>
          {MODES.map((m) => (
            <Pressable
              key={m.id}
              onPress={() => setMode(m.id)}
              style={[
                styles.actionChip,
                {
                  borderColor: mode === m.id ? palette.primary : palette.border,
                  backgroundColor: mode === m.id ? palette.primary : palette.card,
                },
              ]}
            >
              <Text style={{ color: mode === m.id ? "#fff" : palette.text, fontSize: 12, fontWeight: "600" }}>
                {lang === "si" ? m.si : m.en}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {showHistory ? (
          <ScrollView style={styles.body} contentContainerStyle={{ gap: 8, paddingBottom: 24 }}>
            <Text style={{ color: palette.muted, fontSize: 12, fontWeight: "700" }}>
              {w("Saved Conversations", "සුරැකි සංවාද")}
            </Text>
            {threads.length === 0 ? (
              <Text style={{ color: palette.muted, fontSize: 13 }}>{w("No chats yet.", "තවම සංවාද නොමැත.")}</Text>
            ) : (
              threads.map((th) => (
                <Pressable
                  key={th.id}
                  onPress={() => void openThread(th.id)}
                  style={[styles.historyRow, { backgroundColor: palette.card, borderColor: palette.border }]}
                >
                  <Text style={{ color: palette.text, fontSize: 13, fontWeight: "700" }} numberOfLines={1}>
                    {th.title}
                  </Text>
                </Pressable>
              ))
            )}
          </ScrollView>
        ) : (
          <ScrollView ref={scrollRef} style={styles.body} contentContainerStyle={{ gap: 10, paddingBottom: 20 }}>
            {turns.length === 0 && (
              <View style={[styles.welcomeBox, { backgroundColor: palette.card, borderColor: palette.border }]}>
                <Text style={[styles.welcomeTitle, { color: palette.text }]}>
                  {w("How can I help you today?", "අද ඔබට උදව් වෙන්නෙ කොහොමද?")}
                </Text>
                <Text style={{ color: palette.muted, fontSize: 13, marginTop: 4 }}>
                  {w(
                    "Ask in English, සිංහල or Singlish.",
                    "ඉංග්‍රීසි, සිංහල හෝ Singlish වලින් අසන්න.",
                  )}
                </Text>
              </View>
            )}

            {turns.map((turn, idx) => (
              <View
                key={`${turn.id}-${idx}`}
                style={[
                  styles.bubble,
                  turn.role === "student"
                    ? { alignSelf: "flex-end", backgroundColor: palette.primary, borderColor: palette.primary }
                    : { alignSelf: "stretch", backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                {turn.role === "tutor" && (
                  <View style={styles.turnMetaRow}>
                    <Text
                      style={{
                        color:
                          (turn.response_status || turn.verification?.response_status) === "interrupted"
                            ? palette.warm
                            : palette.primary,
                        fontSize: 11,
                        fontWeight: "700",
                      }}
                    >
                      {verifyLabel(turn)}
                    </Text>
                    {turn.hint_only_applied && (
                      <Text style={{ color: palette.warm, fontSize: 11, fontWeight: "700" }}>
                        {w("Hint-only", "ඉඟි පමණි")}
                      </Text>
                    )}
                  </View>
                )}

                <Text
                  selectable
                  style={{
                    color: turn.role === "student" ? "#fff" : palette.text,
                    fontSize: 14,
                    lineHeight: /[\u0D80-\u0DFF]/.test(turn.content) ? 25 : 21,
                    paddingTop: /[\u0D80-\u0DFF]/.test(turn.content) ? 2 : 0,
                  }}
                >
                  {turn.content}
                </Text>

                {turn.role === "tutor" &&
                  ((turn.response_status || turn.verification?.response_status) === "interrupted" ||
                    (turn.response_status || turn.verification?.response_status) === "cancelled") && (
                    <Pressable
                      disabled={busy}
                      onPress={() =>
                        void ask(
                          w("Continue from where you stopped.", "නතර කළ තැනින් ඉතුරු ටික සම්පූර්ණ කරන්න."),
                          turn.teaching_mode || mode,
                          true,
                        )
                      }
                      style={{
                        marginTop: 8,
                        alignSelf: "flex-start",
                        backgroundColor: palette.primary,
                        borderRadius: 10,
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                      }}
                    >
                      <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>
                        {w("Continue response", "පිළිතුර දිගටම ලබාගන්න")}
                      </Text>
                    </Pressable>
                  )}

                {turn.working_steps && turn.working_steps.length > 0 && (
                  <View style={{ marginTop: 8, gap: 4 }}>
                    {turn.working_steps.map((s) => (
                      <View
                        key={s.index}
                        style={{
                          borderRadius: 8,
                          padding: 6,
                          backgroundColor:
                            s.status === "correct"
                              ? "rgba(16,185,129,0.12)"
                              : s.status === "error"
                                ? "rgba(239,68,68,0.14)"
                                : "rgba(245,158,11,0.12)",
                        }}
                      >
                        <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>
                          #{s.index}: {s.raw} ({s.status})
                        </Text>
                        <Text style={{ color: palette.muted, fontSize: 11 }}>
                          {lang === "si" ? s.note_si : s.note_en}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                {turn.diagram && (
                  <View style={{ marginTop: 8 }}>
                    <TutorDiagramView diagram={turn.diagram} palette={palette} />
                  </View>
                )}

                {turn.citations?.length > 0 && (
                  <View style={styles.citationRow}>
                    {turn.citations.map((c, ci) => (
                      <Pressable
                        key={`${c.source_id}-${ci}`}
                        onPress={() => void openSource(c.source_id)}
                        style={[styles.citationChip, { borderColor: palette.primary }]}
                      >
                        <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "600" }}>
                          {c.title}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}

                {turn.role === "tutor" && (
                  <View style={styles.footerRow}>
                    <Pressable onPress={() => void toggleSave(turn.id, turn.saved)}>
                      <Text style={{ color: turn.saved ? palette.warm : palette.muted, fontSize: 11, fontWeight: "600" }}>
                        {turn.saved ? w("★ Saved", "★ සුරැකි") : w("☆ Save", "☆ සුරකින්න")}
                      </Text>
                    </Pressable>
                    <Pressable onPress={() => void reportError(turn.id)}>
                      <Text style={{ color: palette.muted, fontSize: 11 }}>
                        {w("Report error", "දෝෂයක් වාර්තා")}
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>
            ))}

            {busy && (
              <View style={[styles.busyRow, { backgroundColor: palette.card, borderColor: palette.border }]}>
                <ActivityIndicator size="small" color={palette.primary} />
                <Text style={{ color: palette.text, fontSize: 12, flex: 1 }}>
                  {w("Integral AI is thinking...", "Integral AI සිතමින්...")}
                </Text>
                <Pressable onPress={() => void stopRequest()} style={styles.stopBtn}>
                  <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>{w("Stop", "නවතන්න")}</Text>
                </Pressable>
              </View>
            )}

            {error ? <Text style={{ color: palette.danger, fontSize: 12 }}>{error}</Text> : null}
            {notice ? <Text style={{ color: palette.success, fontSize: 12 }}>{notice}</Text> : null}

            {citation && (
              <View style={[styles.citationBox, { backgroundColor: palette.card, borderColor: palette.primary }]}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ color: palette.text, fontWeight: "700", fontSize: 13 }}>{citation.title}</Text>
                  <Pressable onPress={() => setCitation(null)}>
                    <Text style={{ color: palette.muted, fontWeight: "700" }}>✕</Text>
                  </Pressable>
                </View>
                <Text style={{ color: palette.text, fontSize: 12, marginTop: 6 }}>{citation.content}</Text>
              </View>
            )}
          </ScrollView>
        )}

        {/* Optional Math Keyboard */}
        {showMathKeys && (
          <View style={[styles.mathKeyBar, { borderTopColor: palette.border, backgroundColor: palette.card }]}>
            {MATH_KEYS.map((k) => (
              <Pressable
                key={k}
                onPress={() => setInput((prev) => prev + k)}
                style={[styles.mathKey, { borderColor: palette.border }]}
              >
                <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>{k}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {/* Composer */}
        <View style={[styles.composer, { borderTopColor: palette.border, backgroundColor: palette.card }]}>
          <Pressable
            onPress={() => setShowMathKeys((s) => !s)}
            style={[styles.keyToggle, { borderColor: showMathKeys ? palette.primary : palette.border }]}
          >
            <Text style={{ color: showMathKeys ? palette.primary : palette.text, fontWeight: "700" }}>∫x</Text>
          </Pressable>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={w("Ask Integral AI anything...", "Integral AI වෙතින් ඕනෑම දෙයක් අසන්න...")}
            placeholderTextColor={palette.muted}
            multiline
            style={[styles.input, { color: palette.text, borderColor: palette.border }]}
          />
          <Pressable
            onPress={() => void ask(input)}
            disabled={busy || !input.trim()}
            style={[styles.sendBtn, { backgroundColor: palette.primary, opacity: busy || !input.trim() ? 0.5 : 1 }]}
          >
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>{w("Send", "යවන්න")}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
  eyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  title: { fontSize: 14, fontWeight: "700", marginTop: 2 },
  headerBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  langBar: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1 },
  langChip: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 9, paddingVertical: 4 },
  actionsBar: { maxHeight: 46, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1 },
  actionChip: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5, marginRight: 6 },
  body: { flex: 1, padding: 12 },
  welcomeBox: { borderWidth: 1, borderRadius: 16, padding: 14 },
  welcomeTitle: { fontSize: 16, fontWeight: "700" },
  historyRow: { borderWidth: 1, borderRadius: 12, padding: 12 },
  bubble: { borderWidth: 1, borderRadius: 16, padding: 12, maxWidth: "92%" },
  turnMetaRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  citationRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  citationChip: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  footerRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(128,128,128,0.25)" },
  busyRow: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 12, padding: 10 },
  stopBtn: { backgroundColor: "#e11d48", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  citationBox: { borderWidth: 1, borderRadius: 12, padding: 12 },
  mathKeyBar: { flexDirection: "row", flexWrap: "wrap", gap: 6, padding: 8, borderTopWidth: 1 },
  mathKey: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 10, borderTopWidth: 1 },
  keyToggle: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 9 },
  input: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, maxHeight: 96, fontSize: 14, lineHeight: 22 },
  sendBtn: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
});
