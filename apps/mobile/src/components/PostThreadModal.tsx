import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiCall } from "../api";
import { explainError, makeWords, type Lang } from "../i18n";
import { formatMathPreview, hasMathMarkup } from "../mathPreview";
import type { Palette } from "../theme";
import type { CommunityPost, CommunityReply } from "../types";
import { PostMediaView } from "./PostMediaView";

export function PostThreadModal({
  post,
  visible,
  onClose,
  onChanged,
  apiUrl,
  token,
  lang,
  palette,
  dataSaver,
}: {
  post: CommunityPost | null;
  visible: boolean;
  onClose: () => void;
  onChanged: () => Promise<void>;
  apiUrl: string;
  token: string;
  lang: Lang;
  palette: Palette;
  dataSaver: boolean;
}) {
  const w = makeWords(lang);
  const [editingPost, setEditingPost] = useState(false);
  const [postTitleDraft, setPostTitleDraft] = useState("");
  const [postTopicDraft, setPostTopicDraft] = useState("");
  const [postBodyDraft, setPostBodyDraft] = useState("");

  const [replyBody, setReplyBody] = useState("");
  const [replyLang, setReplyLang] = useState<"en" | "si" | "both">(lang === "si" ? "si" : "both");
  const [isWorked, setIsWorked] = useState(true);

  const [editingReplyId, setEditingReplyId] = useState<number | null>(null);
  const [replyEditDraft, setReplyEditDraft] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setEditingPost(false);
    setEditingReplyId(null);
    setError("");
    setNotice("");
    if (post) {
      setPostTitleDraft(post.title);
      setPostTopicDraft(post.topic || "");
      setPostBodyDraft(post.body);
    }
  }, [post?.id]);

  if (!post) return null;

  async function savePostEdit() {
    if (!post || !postTitleDraft.trim() || !postBodyDraft.trim() || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiCall(apiUrl, "post-edit", token, {
        id: post.id,
        title: postTitleDraft.trim(),
        topic: postTopicDraft.trim(),
        body: postBodyDraft.trim(),
      });
      setEditingPost(false);
      setNotice(w("Post updated.", "පළ කිරීම යාවත්කාලීන විය."));
      await onChanged();
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setBusy(false);
    }
  }

  async function submitReply() {
    if (!post || !replyBody.trim() || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiCall(apiUrl, "reply-create", token, {
        post: post.id,
        body: replyBody.trim(),
        language: replyLang,
        is_worked_solution: isWorked,
      });
      setReplyBody("");
      setNotice(
        isWorked
          ? w("Worked reply posted.", "විසඳුම් පිළිතුර පළ කළා.")
          : w("Reply posted.", "පිළිතුර පළ කළා."),
      );
      await onChanged();
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setBusy(false);
    }
  }

  async function saveReplyEdit(reply: CommunityReply) {
    if (!replyEditDraft.trim() || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await apiCall<{ ok: boolean; endorsement_cleared?: boolean }>(
        apiUrl,
        "reply-edit",
        token,
        { id: reply.id, body: replyEditDraft.trim() },
      );
      setEditingReplyId(null);
      setNotice(
        res.endorsement_cleared
          ? w(
              "Reply updated. Previous teacher endorsement was cleared and queued for teacher re-review.",
              "පිළිතුර යාවත්කාලීන විය. පෙර ගුරු අනුමැතිය ඉවත් කර නැවත සමාලෝචනයට යොමු කළා.",
            )
          : w("Reply updated.", "පිළිතුර යාවත්කාලීන විය."),
      );
      await onChanged();
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setBusy(false);
    }
  }

  const replies = post.replies || [];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: palette.bg }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={[styles.header, { backgroundColor: palette.card, borderBottomColor: palette.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.eyebrow, { color: palette.primary }]}>
              {post.audience === "batch"
                ? post.batch_title || w("Batch thread", "කණ්ඩායම් සාකච්ඡාව")
                : post.audience === "public"
                  ? w("Public challenge", "පොදු අභියෝගය")
                  : w("Academy thread", "ඇකඩමි සාකච්ඡාව")}
            </Text>
            <Text style={[styles.heading, { color: palette.text }]} numberOfLines={1}>
              {formatMathPreview(post.title)}
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            style={[styles.pillBtn, { backgroundColor: palette.pillBg, borderColor: palette.border }]}
          >
            <Text style={{ color: palette.text, fontWeight: "700", fontSize: 12 }}>
              {w("← Feed", "← පුවරු")}
            </Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {notice ? (
            <View style={[styles.alert, { borderColor: palette.success, backgroundColor: palette.card }]}>
              <Text style={{ color: palette.success, fontSize: 12.5, fontWeight: "700" }}>{notice}</Text>
            </View>
          ) : null}
          {error ? (
            <View style={[styles.alert, { borderColor: palette.danger, backgroundColor: palette.card }]}>
              <Text style={{ color: palette.danger, fontSize: 12.5 }}>{error}</Text>
            </View>
          ) : null}

          {/* Post Detail & Author Edit */}
          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.rowBetween}>
              <Text style={{ color: palette.muted, fontSize: 12 }}>
                {post.author_name} {post.topic ? `· ${post.topic}` : ""}
              </Text>
              {post.is_mine && !editingPost && (
                <Pressable
                  onPress={() => {
                    setPostTitleDraft(post.title);
                    setPostTopicDraft(post.topic || "");
                    setPostBodyDraft(post.body);
                    setEditingPost(true);
                  }}
                  style={[styles.smallChip, { borderColor: palette.primary }]}
                >
                  <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: "700" }}>
                    {w("Edit post", "සංස්කරණය")}
                  </Text>
                </Pressable>
              )}
            </View>

            {editingPost ? (
              <View style={{ gap: 8, marginTop: 8 }}>
                <TextInput
                  value={postTitleDraft}
                  onChangeText={setPostTitleDraft}
                  style={[
                    styles.input,
                    { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                  ]}
                />
                <TextInput
                  value={postTopicDraft}
                  onChangeText={setPostTopicDraft}
                  placeholder={w("Topic", "මාතෘකාව")}
                  placeholderTextColor={palette.muted}
                  style={[
                    styles.input,
                    { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                  ]}
                />
                <TextInput
                  value={postBodyDraft}
                  onChangeText={setPostBodyDraft}
                  multiline
                  textAlignVertical="top"
                  style={[
                    styles.textarea,
                    { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                  ]}
                />
                <View style={styles.chipRow}>
                  <Pressable
                    disabled={busy}
                    onPress={savePostEdit}
                    style={[styles.primaryChip, { backgroundColor: palette.primary }]}
                  >
                    <Text style={{ color: palette.primaryText, fontSize: 12, fontWeight: "800" }}>
                      {w("Save post", "සුරකින්න")}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setEditingPost(false)}
                    style={[styles.smallChip, { borderColor: palette.border }]}
                  >
                    <Text style={{ color: palette.muted, fontSize: 12 }}>{w("Cancel", "අවලංගු")}</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <>
                <Text style={[styles.postTitle, { color: palette.text }]}>
                  {formatMathPreview(post.title)}
                </Text>
                <Text style={{ color: palette.text, fontSize: 14, lineHeight: 22, marginTop: 6 }}>
                  {formatMathPreview(post.body)}
                </Text>
                {post.has_media && (
                  <PostMediaView
                    post={post}
                    apiUrl={apiUrl}
                    token={token}
                    lang={lang}
                    palette={palette}
                    dataSaver={dataSaver}
                  />
                )}
              </>
            )}
          </View>

          {/* Replies Section */}
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            {w("Worked replies & discussion", "විසඳුම් පිළිතුරු සහ සාකච්ඡාව")} ({replies.length})
          </Text>

          {!replies.length && (
            <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <Text style={{ color: palette.muted, fontSize: 13 }}>
                {w(
                  "No replies yet. Add the first worked step-by-step reply below!",
                  "තවම පිළිතුරු නැත. පහතින් පළමු විසඳුම් පිළිතුර එක් කරන්න!",
                )}
              </Text>
            </View>
          )}

          {replies.map((r) => {
            const isEditing = editingReplyId === r.id;
            return (
              <View
                key={r.id}
                style={[
                  styles.card,
                  {
                    backgroundColor: palette.card,
                    borderColor: r.endorsed ? palette.success : palette.border,
                  },
                ]}
              >
                <View style={styles.rowBetween}>
                  <Text style={{ color: palette.text, fontWeight: "700", fontSize: 13 }}>
                    {r.author_name}
                  </Text>
                  {r.is_mine && !isEditing && (
                    <Pressable
                      onPress={() => {
                        setEditingReplyId(r.id);
                        setReplyEditDraft(r.body);
                      }}
                      style={[styles.smallChip, { borderColor: palette.border }]}
                    >
                      <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700" }}>
                        {w("Edit", "සංස්කරණය")}
                      </Text>
                    </Pressable>
                  )}
                </View>

                <View style={[styles.chipRow, { marginTop: 6 }]}>
                  {r.is_worked_solution && (
                    <View style={[styles.badge, { backgroundColor: palette.pillBg }]}>
                      <Text style={{ color: palette.primary, fontSize: 10.5, fontWeight: "700" }}>
                        {w("Worked solution", "විසඳුම් පිළිතුර")}
                      </Text>
                    </View>
                  )}
                  {r.endorsed && (
                    <View style={[styles.badge, { backgroundColor: palette.bgSoft, borderWidth: 1, borderColor: palette.success }]}>
                      <Text style={{ color: palette.success, fontSize: 10.5, fontWeight: "800" }}>
                        ✓ {w("Endorsed by teacher", "ගුරුවරයා විසින් අනුමතයි")}
                        {r.endorsed_by_login ? ` (${r.endorsed_by_login})` : ""}
                      </Text>
                    </View>
                  )}
                  {r.needs_re_review && !r.endorsed && (
                    <View style={[styles.badge, { backgroundColor: palette.bgSoft, borderWidth: 1, borderColor: palette.warm }]}>
                      <Text style={{ color: palette.warm, fontSize: 10.5, fontWeight: "700" }}>
                        {w("Edited · Pending teacher re-review", "සංස්කරණය කළා · ගුරු නැවත සමාලෝචනයට")}
                      </Text>
                    </View>
                  )}
                </View>

                {isEditing ? (
                  <View style={{ gap: 8, marginTop: 8 }}>
                    {r.endorsed && (
                      <Text style={{ color: palette.warm, fontSize: 11.5, fontWeight: "600" }}>
                        {w(
                          "Editing this endorsed solution clears the teacher endorsement until re-reviewed.",
                          "අනුමත කළ විසඳුම සංස්කරණය කිරීමෙන් නැවත සමාලෝචනය තෙක් අනුමැතිය ඉවත් වේ.",
                        )}
                      </Text>
                    )}
                    <TextInput
                      value={replyEditDraft}
                      onChangeText={setReplyEditDraft}
                      multiline
                      textAlignVertical="top"
                      style={[
                        styles.textarea,
                        { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                      ]}
                    />
                    <View style={styles.chipRow}>
                      <Pressable
                        disabled={busy}
                        onPress={() => saveReplyEdit(r)}
                        style={[styles.primaryChip, { backgroundColor: palette.primary }]}
                      >
                        <Text style={{ color: palette.primaryText, fontSize: 12, fontWeight: "800" }}>
                          {w("Save reply", "සුරකින්න")}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setEditingReplyId(null)}
                        style={[styles.smallChip, { borderColor: palette.border }]}
                      >
                        <Text style={{ color: palette.muted, fontSize: 12 }}>{w("Cancel", "අවලංගු")}</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <Text style={{ color: palette.text, fontSize: 13.5, lineHeight: 21, marginTop: 8 }}>
                    {formatMathPreview(r.body)}
                  </Text>
                )}
              </View>
            );
          })}

          {/* Add Worked Reply Composer */}
          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.primary }]}>
            <Text style={[styles.sectionTitle, { color: palette.text, marginTop: 0 }]}>
              {w("Write a worked reply", "විසඳුම් පිළිතුරක් ලියන්න")}
            </Text>
            <View style={[styles.chipRow, { marginTop: 8 }]}>
              {(
                [
                  ["en", "EN"],
                  ["si", "සිංහල"],
                  ["both", w("Mixed", "මිශ්‍ර")],
                ] as const
              ).map(([id, label]) => (
                <Pressable
                  key={id}
                  onPress={() => setReplyLang(id)}
                  style={[
                    styles.smallChip,
                    {
                      backgroundColor: replyLang === id ? palette.primary : palette.bgSoft,
                      borderColor: replyLang === id ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: replyLang === id ? palette.primaryText : palette.text,
                      fontSize: 11.5,
                      fontWeight: "700",
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={[styles.rowBetween, { marginTop: 10 }]}>
              <Text style={{ color: palette.text, fontSize: 12.5, fontWeight: "600", flex: 1 }}>
                {w("Mark as worked solution", "විසඳුම් පිළිතුරක් ලෙස සලකුණු කරන්න")}
              </Text>
              <Switch value={isWorked} onValueChange={setIsWorked} trackColor={{ true: palette.primary }} />
            </View>

            <TextInput
              value={replyBody}
              onChangeText={setReplyBody}
              multiline
              textAlignVertical="top"
              placeholder={w(
                "Type worked steps in Sinhala or English (e.g. $\\int_0^2 (2-t)\\,dt = 2$)",
                "සිංහල හෝ ඉංග්‍රීසි භාෂාවෙන් විසඳුම් පියවර ලියන්න...",
              )}
              placeholderTextColor={palette.muted}
              style={[
                styles.textarea,
                { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text, marginTop: 8 },
              ]}
            />

            {hasMathMarkup(replyBody) && (
              <View style={[styles.previewBox, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}>
                <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700", marginBottom: 4 }}>
                  {w("Equation preview", "සමීකරණ පෙරදසුන")}
                </Text>
                <Text style={{ color: palette.text, fontSize: 13 }}>{formatMathPreview(replyBody)}</Text>
              </View>
            )}

            <Pressable
              disabled={busy || !replyBody.trim()}
              onPress={submitReply}
              style={[
                styles.publishBtn,
                { backgroundColor: palette.primary, opacity: busy || !replyBody.trim() ? 0.6 : 1 },
              ]}
            >
              {busy ? (
                <ActivityIndicator color={palette.primaryText} />
              ) : (
                <Text style={{ color: palette.primaryText, fontSize: 14, fontWeight: "800" }}>
                  {w("Post reply", "පිළිතුර පළ කරන්න")}
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  eyebrow: { fontSize: 10.5, fontWeight: "800", letterSpacing: 0.7 },
  heading: { fontSize: 17, fontWeight: "800" },
  pillBtn: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  content: { padding: 16, paddingBottom: 60, gap: 10 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14 },
  postTitle: { fontSize: 16, fontWeight: "800", marginTop: 6 },
  sectionTitle: { fontSize: 14.5, fontWeight: "800", marginTop: 8 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  smallChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  primaryChip: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  badge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14 },
  textarea: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, minHeight: 86 },
  previewBox: { borderWidth: 1, borderRadius: 12, padding: 10, marginTop: 8 },
  alert: { borderWidth: 1, borderRadius: 12, padding: 10 },
  publishBtn: { marginTop: 10, borderRadius: 999, paddingVertical: 12, alignItems: "center" },
});
