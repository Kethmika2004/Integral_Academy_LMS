import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { apiCall } from "../api";
import { YouTubeLessonPlayer } from "../components/YouTubeLessonPlayer";
import { explainError, makeWords, type Lang } from "../i18n";
import type { Palette } from "../theme";
import type { LessonDetail, StudentData } from "../types";
import { extractYouTubeId } from "../youtube";

function statusLabel(status: string, w: (en: string, si: string) => string): string {
  const map: Record<string, [string, string]> = {
    pending: ["Pending review", "සමාලෝචනයට පොරොත්තුවෙන්"],
    approved: ["Approved", "අනුමතයි"],
    requested: ["Clearer slip requested", "පැහැදිලි රිසිට්පතක් ඉල්ලා ඇත"],
    rejected: ["Rejected", "ප්‍රතික්ෂේපිතයි"],
    revoked: ["Access revoked", "ප්‍රවේශය ඉවත් කර ඇත"],
  };
  return map[status] ? w(...map[status]) : status;
}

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
  const [notice, setNotice] = useState("");
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [lessonError, setLessonError] = useState("");
  const [selectedSlips, setSelectedSlips] = useState<Record<number, { uri: string; base64: string }>>({});
  const [submittingMonth, setSubmittingMonth] = useState<number | null>(null);
  const [activeSection, setActiveSection] = useState<"classes" | "assessments">("classes");
  const [assessments, setAssessments] = useState<{
    quizzes: { id: number; title: string; group_label: string; duration_minutes: number; max_marks: number; status: string; password_required: boolean }[];
    assignments: { id: number; title: string; group_label: string; max_marks: number; status: string; deadline_at: string | null }[];
  } | null>(null);

  const load = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const [res, asg] = await Promise.all([
        apiCall<StudentData>(apiUrl, "student-data", token),
        apiCall<{
          quizzes: { id: number; title: string; group_label: string; duration_minutes: number; max_marks: number; status: string; password_required: boolean }[];
          assignments: { id: number; title: string; group_label: string; max_marks: number; status: string; deadline_at: string | null }[];
        }>(apiUrl, "assessments-dashboard", token).catch(() => null),
      ]);
      setData(res);
      if (asg) setAssessments(asg);
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, token, lang]);

  useEffect(() => {
    void load();
  }, [load]);

  async function openLesson(id: number, openPlayerImmediately: boolean) {
    setLessonError("");
    try {
      const detail = await apiCall<LessonDetail>(apiUrl, `lesson?id=${id}`, token);
      setLesson(detail);
      const vid = detail.video_id || (detail.video_url ? extractYouTubeId(detail.video_url) : null);
      setPlayerOpen(openPlayerImmediately && Boolean(vid));
    } catch (e) {
      setLessonError(explainError(e, lang));
    }
  }

  async function pickSlip(monthId: number) {
    setError("");
    setNotice("");
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError(
          w(
            "Allow photo library access to choose your bank slip image.",
            "බැංකු රිසිට්පත තේරීමට ඡායාරූප ප්‍රවේශය ලබා දෙන්න.",
          ),
        );
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 0.9,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      // Convert any picked photo/screenshot into a clean PNG under 4 MP & 2 MB to match server slipBytes rules
      const actions: ImageManipulator.Action[] = [];
      if (asset.width && asset.width > 1400) {
        actions.push({ resize: { width: 1400 } });
      }
      const png = await ImageManipulator.manipulateAsync(asset.uri, actions, {
        compress: 0.9,
        format: ImageManipulator.SaveFormat.PNG,
        base64: true,
      });
      if (!png.base64) {
        setError(explainError(new Error("image"), lang));
        return;
      }
      setSelectedSlips((prev) => ({
        ...prev,
        [monthId]: { uri: png.uri, base64: png.base64! },
      }));
    } catch (e) {
      setError(explainError(e, lang));
    }
  }

  async function submitSlip(monthId: number, existingRequestId?: number) {
    const slip = selectedSlips[monthId];
    if (!slip?.base64) {
      setError(
        w(
          "Choose a bank slip image first.",
          "පළමුව බැංකු රිසිට්පත් රූපයක් තෝරන්න.",
        ),
      );
      return;
    }
    setError("");
    setNotice("");
    setSubmittingMonth(monthId);
    try {
      if (existingRequestId) {
        await apiCall(apiUrl, "replace", token, {
          id: existingRequestId,
          image: slip.base64,
        });
        setNotice(
          w(
            "Replacement bank slip submitted for teacher review.",
            "නව බැංකු රිසිට්පත ගුරු සමාලෝචනය සඳහා ඉදිරිපත් කළා.",
          ),
        );
      } else {
        await apiCall(apiUrl, "enroll", token, {
          month: monthId,
          image: slip.base64,
        });
        setNotice(
          w(
            "Enrollment and bank slip submitted! Status is now Pending review.",
            "ලියාපදිංචිය සහ බැංකු රිසිට්පත ඉදිරිපත් කළා! දැන් සමාලෝචනයට පොරොත්තුවෙන්.",
          ),
        );
      }
      setSelectedSlips((prev) => {
        const next = { ...prev };
        delete next[monthId];
        return next;
      });
      await load();
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setSubmittingMonth(null);
    }
  }

  const lessonVideoId = lesson
    ? lesson.video_id || (lesson.video_url ? extractYouTubeId(lesson.video_url) : null)
    : null;

  return (
    <View style={{ flex: 1, backgroundColor: palette.bg }}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={palette.primary} />}
      >
        <Text style={[styles.eyebrow, { color: palette.primary }]}>{w("ACADEMIC WORKSPACE", "අධ්‍යයන අවකාශය")}</Text>
        <Text style={[styles.heading, { color: palette.text }]}>
          {activeSection === "classes"
            ? w("My Classes & Enrollments", "මගේ පන්ති සහ ලියාපදිංචි")
            : w("Quizzes & Assignments", "කෙටි පරීක්ෂණ සහ පැවරුම්")}
        </Text>

        <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
          <Pressable
            onPress={() => setActiveSection("classes")}
            style={[
              styles.badge,
              {
                paddingHorizontal: 14,
                paddingVertical: 8,
                backgroundColor: activeSection === "classes" ? palette.primary : palette.card,
                borderWidth: 1,
                borderColor: palette.border,
              },
            ]}
          >
            <Text style={{ color: activeSection === "classes" ? "#FFFFFF" : palette.text, fontSize: 12, fontWeight: "700" }}>
              {w("Classes & Enrollments", "පන්ති")}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setActiveSection("assessments")}
            style={[
              styles.badge,
              {
                paddingHorizontal: 14,
                paddingVertical: 8,
                backgroundColor: activeSection === "assessments" ? palette.primary : palette.card,
                borderWidth: 1,
                borderColor: palette.border,
              },
            ]}
          >
            <Text style={{ color: activeSection === "assessments" ? "#FFFFFF" : palette.text, fontSize: 12, fontWeight: "700" }}>
              {w("Quizzes & Assignments", "පරීක්ෂණ")} ({(assessments?.quizzes.length || 0) + (assessments?.assignments.length || 0)})
            </Text>
          </Pressable>
        </View>

        {activeSection === "assessments" && (
          <View style={{ gap: 10, marginBottom: 18 }}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {w("Authorized Quizzes", "කෙටි පරීක්ෂණ")} ({assessments?.quizzes.length || 0})
            </Text>
            {(!assessments || assessments.quizzes.length === 0) && (
              <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
                <Text style={{ color: palette.muted, fontSize: 13 }}>
                  {w("No active quizzes right now.", "දැනට සක්‍රිය කෙටි පරීක්ෂණ නැත.")}
                </Text>
              </View>
            )}
            {assessments?.quizzes.map((q) => (
              <View key={q.id} style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
                <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "800" }}>{q.group_label}</Text>
                <Text style={[styles.cardTitle, { color: palette.text }]}>{q.title}</Text>
                <Text style={{ color: palette.muted, fontSize: 12, marginTop: 3 }}>
                  {q.duration_minutes} min · {q.max_marks} {w("marks", "ලකුණු")} · {q.status}
                  {q.password_required ? " · 🔒" : ""}
                </Text>
              </View>
            ))}

            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {w("Assignments", "පැවරුම්")} ({assessments?.assignments.length || 0})
            </Text>
            {(!assessments || assessments.assignments.length === 0) && (
              <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
                <Text style={{ color: palette.muted, fontSize: 13 }}>
                  {w("No active assignments right now.", "දැනට පැවරුම් නැත.")}
                </Text>
              </View>
            )}
            {assessments?.assignments.map((a) => (
              <View key={a.id} style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
                <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "800" }}>{a.group_label}</Text>
                <Text style={[styles.cardTitle, { color: palette.text }]}>{a.title}</Text>
                <Text style={{ color: palette.muted, fontSize: 12, marginTop: 3 }}>
                  {a.max_marks} {w("marks", "ලකුණු")} · {a.status}
                </Text>
              </View>
            ))}
          </View>
        )}

        {notice ? (
          <View style={[styles.alert, { borderColor: palette.success, backgroundColor: palette.card }]}>
            <Text style={{ color: palette.success, fontSize: 13, fontWeight: "700" }}>{notice}</Text>
          </View>
        ) : null}
        {error ? (
          <View style={[styles.alert, { borderColor: palette.danger, backgroundColor: palette.card }]}>
            <Text style={{ color: palette.danger, fontSize: 13 }}>{error}</Text>
          </View>
        ) : null}
        {lessonError ? (
          <View style={[styles.alert, { borderColor: palette.danger, backgroundColor: palette.card }]}>
            <Text style={{ color: palette.danger, fontSize: 13 }}>{lessonError}</Text>
          </View>
        ) : null}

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
                    "No approved lessons yet. Request a class month below and upload your bank slip — once approved by the teacher, lessons appear here.",
                    "තවම අනුමත පාඩම් නැත. පහතින් පන්ති මාසයක් තෝරා බැංකු රිසිට්පත ඉදිරිපත් කරන්න — ගුරුවරයා අනුමත කළ පසු පාඩම් මෙහි දිස්වේ.",
                  )}
                </Text>
              </View>
            )}
            {data.lessons.map((l) => (
              <View
                key={l.id}
                style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
              >
                <View style={styles.rowBetween}>
                  <Text style={[styles.cardTitle, { color: palette.text }]}>{l.title}</Text>
                  {l.has_video && (
                    <View style={[styles.badge, { backgroundColor: palette.pillBg }]}>
                      <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700" }}>
                        {w("Recording", "පටිගත කිරීම")}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={{ color: palette.muted, fontSize: 12, marginTop: 4 }}>{l.month_name}</Text>
                <View style={styles.btnRow}>
                  {l.has_video ? (
                    <Pressable
                      onPress={() => openLesson(l.id, true)}
                      style={[styles.primaryPill, { backgroundColor: palette.primary }]}
                    >
                      <Text style={{ color: palette.primaryText, fontSize: 12.5, fontWeight: "800" }}>
                        ▶ {w("Watch recording", "පටිගත කිරීම නරඹන්න")}
                      </Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() => openLesson(l.id, false)}
                    style={[styles.outlinePill, { borderColor: palette.border }]}
                  >
                    <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>
                      {w("Lesson notes", "පාඩම් සටහන්")}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}

            <Text style={[styles.sectionTitle, { color: palette.text, marginTop: 18 }]}>
              {w("Enroll in a class month (bank slip)", "පන්ති මාසයකට ලියාපදිංචි වන්න")} ({data.catalog.length})
            </Text>
            {data.catalog.map((m) => {
              const req = data.requests.find((r) => r.month === m.id);
              const picked = selectedSlips[m.id];
              const canSubmit = !req || req.status === "requested";
              const isBusy = submittingMonth === m.id;
              return (
                <View
                  key={m.id}
                  style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
                >
                  <Text style={[styles.eyebrow, { color: palette.warm, marginBottom: 2 }]}>
                    {m.batch_name} · {m.course_name}
                  </Text>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.cardTitle, { color: palette.text }]}>{m.name}</Text>
                    <Text style={{ color: palette.primary, fontWeight: "800", fontSize: 14 }}>
                      LKR {(req?.amount ?? m.price).toLocaleString()}
                    </Text>
                  </View>
                  <Text style={{ color: palette.muted, fontSize: 12, marginTop: 4 }}>
                    {m.starts.slice(0, 10)} → {m.ends.slice(0, 10)}
                  </Text>
                  <Text style={{ color: palette.text, fontSize: 12.5, marginTop: 6, lineHeight: 18 }}>
                    {req?.instructions ?? m.instructions}
                  </Text>

                  {req && (
                    <View
                      style={[
                        styles.statusBox,
                        {
                          backgroundColor: palette.bgSoft,
                          borderColor:
                            req.status === "approved"
                              ? palette.success
                              : req.status === "rejected" || req.status === "revoked"
                                ? palette.danger
                                : palette.warm,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color:
                            req.status === "approved"
                              ? palette.success
                              : req.status === "rejected" || req.status === "revoked"
                                ? palette.danger
                                : palette.warm,
                          fontSize: 12.5,
                          fontWeight: "800",
                        }}
                      >
                        {statusLabel(req.status, w)}
                      </Text>
                      {req.note ? (
                        <Text style={{ color: palette.text, fontSize: 12.5, marginTop: 4 }}>{req.note}</Text>
                      ) : null}
                      {req.reviewed ? (
                        <Text style={{ color: palette.muted, fontSize: 11, marginTop: 4 }}>
                          {w("Reviewed", "සමාලෝචනය")}:{" "}
                          {new Date(req.reviewed).toLocaleString("en-GB", { timeZone: "Asia/Colombo" })}
                        </Text>
                      ) : null}
                    </View>
                  )}

                  {canSubmit && (
                    <View style={{ marginTop: 12, gap: 10 }}>
                      {picked ? (
                        <View style={styles.previewRow}>
                          <Image source={{ uri: picked.uri }} style={styles.thumb} />
                          <Text style={{ color: palette.muted, fontSize: 12, flex: 1 }}>
                            {w(
                              "Bank slip ready (converted to private PNG).",
                              "බැංකු රිසිට්පත සූදානම් (PNG).",
                            )}
                          </Text>
                        </View>
                      ) : null}
                      <View style={styles.btnRow}>
                        <Pressable
                          disabled={isBusy}
                          onPress={() => pickSlip(m.id)}
                          style={[styles.outlinePill, { borderColor: palette.primary }]}
                        >
                          <Text style={{ color: palette.primary, fontSize: 12, fontWeight: "700" }}>
                            {picked
                              ? w("Change slip photo", "රිසිට්පත මාරු කරන්න")
                              : w("Choose bank slip photo", "බැංකු රිසිට්පත තෝරන්න")}
                          </Text>
                        </Pressable>
                        {picked && (
                          <Pressable
                            disabled={isBusy}
                            onPress={() => submitSlip(m.id, req?.status === "requested" ? req.id : undefined)}
                            style={[styles.primaryPill, { backgroundColor: palette.primary }]}
                          >
                            {isBusy ? (
                              <ActivityIndicator size="small" color={palette.primaryText} />
                            ) : (
                              <Text style={{ color: palette.primaryText, fontSize: 12.5, fontWeight: "800" }}>
                                {req?.status === "requested"
                                  ? w("Replace slip", "රිසිට්පත වෙනස් කරන්න")
                                  : w("Submit enrollment", "ලියාපදිංචිය ඉදිරිපත් කරන්න")}
                              </Text>
                            )}
                          </Pressable>
                        )}
                      </View>
                    </View>
                  )}
                </View>
              );
            })}
          </>
        )}
      </ScrollView>

      {/* In-lesson viewer modal: keeps title, notes, navigation, and embedded YouTube player inside the app */}
      <Modal
        visible={Boolean(lesson)}
        animationType="slide"
        onRequestClose={() => {
          setPlayerOpen(false);
          setLesson(null);
        }}
      >
        <View style={{ flex: 1, backgroundColor: palette.bg, padding: 16, paddingTop: 50 }}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              {lesson?.month_name ? (
                <Text style={[styles.eyebrow, { color: palette.primary }]}>{lesson.month_name}</Text>
              ) : null}
              <Text style={[styles.heading, { color: palette.text }]} numberOfLines={2}>
                {lesson?.title}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setPlayerOpen(false);
                setLesson(null);
              }}
              style={[styles.badge, { backgroundColor: palette.pillBg, paddingHorizontal: 14, paddingVertical: 8 }]}
            >
              <Text style={{ color: palette.text, fontWeight: "700" }}>{w("← Lessons", "← පාඩම්")}</Text>
            </Pressable>
          </View>

          <ScrollView style={{ marginTop: 14 }} contentContainerStyle={{ paddingBottom: 40 }}>
            {lessonVideoId && playerOpen ? (
              <YouTubeLessonPlayer
                videoId={lessonVideoId}
                title={lesson?.title || "Lesson recording"}
                lang={lang}
                palette={palette}
                onClose={() => setPlayerOpen(false)}
              />
            ) : lessonVideoId ? (
              <Pressable
                onPress={() => setPlayerOpen(true)}
                style={[styles.videoBtn, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: "800", fontSize: 14 }}>
                  ▶ {w("Watch recording", "පටිගත කිරීම නරඹන්න")}
                </Text>
              </Pressable>
            ) : lesson?.video_url ? (
              <View style={[styles.alert, { borderColor: palette.danger, backgroundColor: palette.card, marginBottom: 12 }]}>
                <Text style={{ color: palette.danger, fontSize: 13 }}>
                  {w(
                    "This recording link is unavailable. Please contact your teacher.",
                    "මෙම පටිගත කිරීමේ සබැඳිය ලබාගත නොහැක. කරුණාකර ගුරුවරයා අමතන්න.",
                  )}
                </Text>
              </View>
            ) : null}

            <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <Text style={[styles.eyebrow, { color: palette.primary, marginBottom: 8 }]}>
                {w("LESSON NOTES", "පාඩම් සටහන්")}
              </Text>
              <Text style={{ color: palette.text, fontSize: 15, lineHeight: 24 }}>{lesson?.body}</Text>
            </View>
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
  alert: { borderWidth: 1, borderRadius: 14, padding: 12 },
  btnRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10, alignItems: "center" },
  primaryPill: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  outlinePill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  statusBox: { borderWidth: 1, borderRadius: 12, padding: 10, marginTop: 10 },
  previewRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  thumb: { width: 56, height: 56, borderRadius: 10, backgroundColor: "#111" },
  videoBtn: {
    marginBottom: 14,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
  },
});
