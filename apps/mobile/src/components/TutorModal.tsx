import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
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

const ACTIONS = [
  { id: "hint", en: "Hint", si: "ඉඟිය", promptEn: "Give me a hint.", promptSi: "මට ඉඟියක් දෙන්න." },
  {
    id: "step_by_step",
    en: "Step by step",
    si: "පියවරෙන් පියවර",
    promptEn: "Show the step by step solution.",
    promptSi: "පියවරෙන් පියවර විසඳුම පෙන්වන්න.",
  },
  {
    id: "shortest_method",
    en: "Shortest method",
    si: "කෙටිම ක්‍රමය",
    promptEn: "Show the shortest valid exam method.",
    promptSi: "කෙටිම විභාග ක්‍රමය පෙන්වන්න.",
  },
  {
    id: "draw_graph",
    en: "Draw graph",
    si: "ප්‍රස්තාරය",
    promptEn: "Show me on the graph.",
    promptSi: "ප්‍රස්තාරයේ පෙන්වන්න.",
  },
  {
    id: "short_note",
    en: "Short note",
    si: "කෙටි සටහන",
    promptEn: "Make a short note.",
    promptSi: "කෙටි සටහනක් දෙන්න.",
  },
  {
    id: "practice",
    en: "Practice",
    si: "පුහුණු ගැටලු",
    promptEn: "Generate practice questions.",
    promptSi: "පුහුණු ගැටලු දෙන්න.",
  },
  {
    id: "check_working",
    en: "Check working",
    si: "විසඳුම පරීක්ෂා",
    promptEn: "Step 1: v(2) = 0 so the particle returns at t = 2 s.",
    promptSi: "පියවර 1: v(2) = 0 නිසා අංශුව t = 2 s දී ආපසු පැමිණේ.",
  },
] as const;

export function TutorModal({
  visible,
  onClose,
  apiUrl,
  token,
  lang,
  palette,
  contextKey,
  postId,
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
  problemTitle: string;
}) {
  const w = makeWords(lang);
  const [tutorLang, setTutorLang] = useState<"en" | "si" | "both">(lang === "si" ? "si" : "en");
  const [threadId, setThreadId] = useState<number | null>(null);
  const [turns, setTurns] = useState<TutorTurn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [citation, setCitation] = useState<TutorSourceDetail | null>(null);
  const [notice, setNotice] = useState("");
  const scrollRef = useRef<ScrollView>(null);

  async function ask(promptText: string, action = "ask") {
    const clean = promptText.trim();
    if (!clean || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    const optimistic: TutorTurn = {
      id: Date.now(),
      role: "student",
      action,
      language: tutorLang,
      content: clean,
      diagram: null,
      verification: null,
      citations: [],
      provider_mode: "local-demo",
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
          context_key: contextKey,
          action,
          language: tutorLang,
          prompt: clean,
        },
      );
      setThreadId(res.thread_id);
      setTurns((prev) => [...prev.slice(0, -1), { ...optimistic, id: res.student_turn_id }, res.turn]);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch (e) {
      setTurns((prev) => prev.slice(0, -1));
      setInput(clean);
      setError(explainError(e, lang));
    } finally {
      setBusy(false);
    }
  }

  async function openCitation(sourceId: number) {
    setError("");
    try {
      const src = await apiCall<TutorSourceDetail>(apiUrl, `tutor-source-open?id=${sourceId}`, token);
      setCitation(src);
    } catch (e) {
      setError(explainError(e, lang));
    }
  }

  async function reportError(turnId: number) {
    try {
      await apiCall(apiUrl, "tutor-report-error", token, {
        turn_id: turnId,
        reason: "Reported from mobile companion app for teacher mathematical review.",
      });
      setNotice(w("Error report sent to teacher.", "දෝෂ වාර්තාව ගුරුවරයාට යැවුවා."));
    } catch (e) {
      setError(explainError(e, lang));
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: palette.bg }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={[styles.header, { backgroundColor: palette.card, borderBottomColor: palette.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, { color: palette.text }]}>
              ✦ {w("Combined Maths Tutor", "සංයුක්ත ගණිත ගුරුවරයා")}
            </Text>
            <Text style={{ color: palette.muted, fontSize: 11.5 }} numberOfLines={1}>
              {w("Local demo · $0.00 · Private", "දේශීය ආදර්ශන · $0.00")} · {problemTitle}
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            style={[styles.closeBtn, { backgroundColor: palette.pillBg, borderColor: palette.border }]}
          >
            <Text style={{ color: palette.text, fontWeight: "700", fontSize: 12 }}>{w("Close", "වසන්න")}</Text>
          </Pressable>
        </View>

        <View style={[styles.langBar, { backgroundColor: palette.bgSoft, borderBottomColor: palette.border }]}>
          {(
            [
              ["en", "EN"],
              ["si", "සිංහල"],
              ["both", w("Mixed", "මිශ්‍ර")],
            ] as const
          ).map(([code, label]) => (
            <Pressable
              key={code}
              onPress={() => setTutorLang(code)}
              style={[
                styles.langPill,
                {
                  backgroundColor: tutorLang === code ? palette.primary : palette.card,
                  borderColor: tutorLang === code ? palette.primary : palette.border,
                },
              ]}
            >
              <Text
                style={{
                  color: tutorLang === code ? palette.primaryText : palette.text,
                  fontSize: 11.5,
                  fontWeight: "700",
                }}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>

        <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={styles.messages}>
          {!turns.length && (
            <View style={[styles.bubble, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <Text style={{ color: palette.text, fontWeight: "700", fontSize: 14 }}>
                {w("Ask in Sinhala, English, or Mixed language.", "සිංහල, ඉංග්‍රීසි හෝ මිශ්‍ර භාෂාවෙන් අසන්න.")}
              </Text>
              <Text style={{ color: palette.muted, fontSize: 12.5, marginTop: 4 }}>
                {w(
                  "Runs strictly in local-demo mode ($0.00). Pick a quick action below or type a question.",
                  "දේශීය ආදර්ශන මාදිලිය ($0.00). පහත ක්‍රියාවක් තෝරන්න හෝ ප්‍රශ්නයක් ලියන්න.",
                )}
              </Text>
            </View>
          )}

          {turns.map((turn) => (
            <View
              key={turn.id}
              style={[
                styles.bubble,
                turn.role === "student"
                  ? { backgroundColor: palette.primary, borderColor: palette.primary, marginLeft: 32 }
                  : { backgroundColor: palette.card, borderColor: palette.border, marginRight: 10 },
              ]}
            >
              <Text
                style={{
                  color: turn.role === "student" ? palette.primaryText : palette.text,
                  fontSize: 13.5,
                  lineHeight: 20,
                }}
              >
                {turn.content}
              </Text>

              {turn.diagram && <TutorDiagramView diagram={turn.diagram} palette={palette} />}

              {turn.role === "tutor" && turn.verification?.auto_verified && (
                <Text style={{ color: palette.success, fontSize: 11, fontWeight: "700", marginTop: 8 }}>
                  ✓ {w("Calculation auto verified", "ගණනය ස්වයංක්‍රීයව තහවුරු කළා")}
                </Text>
              )}

              {turn.role === "tutor" && turn.citations.length > 0 && (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                  {turn.citations.map((c) => (
                    <Pressable
                      key={c.source_id}
                      onPress={() => openCitation(c.source_id)}
                      style={[styles.citeBtn, { borderColor: palette.primary }]}
                    >
                      <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700" }}>{c.title}</Text>
                    </Pressable>
                  ))}
                </View>
              )}

              {turn.role === "tutor" && (
                <Pressable onPress={() => reportError(turn.id)} style={{ marginTop: 8 }}>
                  <Text style={{ color: palette.muted, fontSize: 11, fontWeight: "700" }}>
                    ⚠ {w("Report a mathematical error", "ගණිත දෝෂයක් වාර්තා කරන්න")}
                  </Text>
                </Pressable>
              )}
            </View>
          ))}

          {citation && (
            <View style={[styles.bubble, { backgroundColor: palette.bgSoft, borderColor: palette.primary }]}>
              <Text style={{ color: palette.text, fontWeight: "800", fontSize: 13 }}>{citation.title}</Text>
              <Text style={{ color: palette.muted, fontSize: 11, marginTop: 2 }}>
                {citation.topic} · {citation.syllabus_version}
              </Text>
              <Text style={{ color: palette.text, fontSize: 12.5, marginTop: 6 }}>{citation.content}</Text>
              <Pressable onPress={() => setCitation(null)} style={{ marginTop: 8 }}>
                <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: "700" }}>
                  {w("Close citation", "මූලාශ්‍රය වසන්න")}
                </Text>
              </Pressable>
            </View>
          )}

          {busy && <ActivityIndicator color={palette.primary} />}
          {notice ? <Text style={{ color: palette.success, fontSize: 12, fontWeight: "700" }}>{notice}</Text> : null}
          {error ? <Text style={{ color: palette.danger, fontSize: 12, fontWeight: "700" }}>{error}</Text> : null}
        </ScrollView>

        <View style={[styles.composerWrap, { backgroundColor: palette.card, borderTopColor: palette.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.actionsBar}>
            {ACTIONS.map((a) => (
              <Pressable
                key={a.id}
                disabled={busy}
                onPress={() => ask(tutorLang === "si" ? a.promptSi : a.promptEn, a.id)}
                style={[styles.actionChip, { borderColor: palette.border, backgroundColor: palette.bgSoft }]}
              >
                <Text style={{ color: palette.text, fontSize: 11.5, fontWeight: "700" }}>
                  {tutorLang === "si" ? a.si : a.en}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.inputRow}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder={w("Ask a maths question…", "ගණිත ප්‍රශ්නයක් අසන්න…")}
              placeholderTextColor={palette.muted}
              style={[
                styles.input,
                { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
              ]}
            />
            <Pressable
              disabled={busy || !input.trim()}
              onPress={() => ask(input, "ask")}
              style={[
                styles.sendBtn,
                { backgroundColor: palette.primary, opacity: busy || !input.trim() ? 0.5 : 1 },
              ]}
            >
              <Text style={{ color: palette.primaryText, fontWeight: "800", fontSize: 13 }}>
                {w("Send", "යවන්න")}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerTitle: { fontSize: 16, fontWeight: "800" },
  closeBtn: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  langBar: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1 },
  langPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  messages: { padding: 14, gap: 10 },
  bubble: { borderWidth: 1, borderRadius: 16, padding: 12 },
  citeBtn: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  composerWrap: { borderTopWidth: 1, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 24, gap: 8 },
  actionsBar: { gap: 6, paddingBottom: 4 },
  actionChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  inputRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  input: { flex: 1, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  sendBtn: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 11 },
});
