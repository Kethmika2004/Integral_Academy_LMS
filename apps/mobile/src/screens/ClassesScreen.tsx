import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { apiCall } from "../api";
import { explainError, makeWords, type Lang } from "../i18n";
import type { Palette } from "../theme";
import type { LessonDetail, StudentData } from "../types";

export function ClassesScreen({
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
  const [data, setData] = useState<StudentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [lessonError, setLessonError] = useState("");

  const load = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const res = await apiCall<StudentData>(apiUrl, "student-data", token);
      setData(res);
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, token, lang]);

  useEffect(() => {
    void load();
  }, [load]);

  async function openLesson(id: number) {
    setLessonError("");
    try {
      const detail = await apiCall<LessonDetail>(apiUrl, `lesson?id=${id}`, token);
      setLesson(detail);
    } catch (e) {
      setLessonError(explainError(e, lang));
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: palette.bg }}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={palette.primary} />}
      >
        <Text style={[styles.eyebrow, { color: palette.primary }]}>{w("MY CLASSES", "මගේ පන්ති")}</Text>
        <Text style={[styles.heading, { color: palette.text }]}>
          {w("Approved lessons & course months", "අනුමත පාඩම් සහ පාඨමාලා මාස")}
        </Text>

        {error ? <Text style={{ color: palette.danger, marginVertical: 8 }}>{error}</Text> : null}
        {lessonError ? <Text style={{ color: palette.danger, marginVertical: 8 }}>{lessonError}</Text> : null}

        {loading && !data ? <ActivityIndicator color={palette.primary} style={{ marginTop: 24 }} /> : null}

        {data && (
          <>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {w("Unlocked lessons", "විවෘත පාඩම්")} ({data.lessons.length})
            </Text>
            {!data.lessons.length && (
              <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
                <Text style={{ color: palette.muted, fontSize: 13 }}>
                  {w(
                    "No approved lessons yet. Once your bank slip is verified by the teacher, approved lessons appear here.",
                    "තවම අනුමත පාඩම් නැත. ගුරුවරයා ඔබේ ගෙවීම් රිසිට්පත අනුමත කළ පසු පාඩම් මෙහි දිස්වේ.",
                  )}
                </Text>
              </View>
            )}
            {data.lessons.map((l) => (
              <Pressable
                key={l.id}
                onPress={() => openLesson(l.id)}
                style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
              >
                <View style={styles.rowBetween}>
                  <Text style={[styles.cardTitle, { color: palette.text }]}>{l.title}</Text>
                  {l.has_video && (
                    <View style={[styles.badge, { backgroundColor: palette.pillBg }]}>
                      <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700" }}>
                        {w("Video", "වීඩියෝ")}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={{ color: palette.muted, fontSize: 12, marginTop: 4 }}>{l.month_name}</Text>
                <Text style={{ color: palette.primary, fontSize: 12, fontWeight: "700", marginTop: 8 }}>
                  {w("Open lesson →", "පාඩම විවෘත කරන්න →")}
                </Text>
              </Pressable>
            ))}

            <Text style={[styles.sectionTitle, { color: palette.text, marginTop: 18 }]}>
              {w("Course catalog (bank transfer via web; native purchases disabled)", "පාඨමාලා නාමාවලිය")}
            </Text>
            {data.catalog.map((m) => (
              <View
                key={m.id}
                style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
              >
                <Text style={[styles.cardTitle, { color: palette.text }]}>
                  {m.batch_name} · {m.course_name} · {m.name}
                </Text>
                <Text style={{ color: palette.muted, fontSize: 12, marginTop: 4 }}>
                  LKR {m.price.toLocaleString()} · {m.starts} to {m.ends}
                </Text>
              </View>
            ))}
          </>
        )}
      </ScrollView>

      <Modal visible={Boolean(lesson)} animationType="slide" onRequestClose={() => setLesson(null)}>
        <View style={{ flex: 1, backgroundColor: palette.bg, padding: 20, paddingTop: 52 }}>
          <View style={styles.rowBetween}>
            <Text style={[styles.heading, { color: palette.text, flex: 1 }]}>{lesson?.title}</Text>
            <Pressable
              onPress={() => setLesson(null)}
              style={[styles.badge, { backgroundColor: palette.pillBg, paddingHorizontal: 14, paddingVertical: 8 }]}
            >
              <Text style={{ color: palette.text, fontWeight: "700" }}>{w("Close", "වසන්න")}</Text>
            </Pressable>
          </View>
          <ScrollView style={{ marginTop: 16 }}>
            <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <Text style={{ color: palette.text, fontSize: 15, lineHeight: 24 }}>{lesson?.body}</Text>
            </View>
            {lesson?.video_url ? (
              <Pressable
                onPress={() => Linking.openURL(lesson.video_url)}
                style={[styles.videoBtn, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: "800", fontSize: 14 }}>
                  {w("Open lesson recording on YouTube", "YouTube පාඩම් පටිගත කිරීම විවෘත කරන්න")}
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 96, gap: 10 },
  eyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  heading: { fontSize: 21, fontWeight: "800" },
  sectionTitle: { fontSize: 15, fontWeight: "800", marginTop: 10 },
  card: { borderWidth: 1, borderRadius: 18, padding: 15 },
  cardTitle: { fontSize: 15, fontWeight: "700", flex: 1 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  videoBtn: {
    marginTop: 14,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
  },
});
