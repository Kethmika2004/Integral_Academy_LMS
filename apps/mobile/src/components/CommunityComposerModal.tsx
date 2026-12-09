import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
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
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as FileSystem from "expo-file-system";
import { WebView } from "react-native-webview";
import { apiPostWithProgress } from "../api";
import {
  clearComposerDraft,
  loadComposerDraft,
  newClientRequestId,
  saveComposerDraft,
} from "../drafts";
import { explainError, makeWords, type Lang } from "../i18n";
import { describeAudienceVisibility, formatMathPreview, hasMathMarkup } from "../mathPreview";
import { nativeDraftStorage } from "../storage";
import type { Palette } from "../theme";
import {
  MAX_SHORT_VIDEO_SEC,
  validateShortVideoSelection,
  type AllowedVideoMime,
} from "../videoValidation";

export type ComposerKind = "question" | "solution" | "tip" | "video";

const TOPICS = ["Integration", "Kinematics", "Differentiation", "Vectors", "Trigonometry"];

export function CommunityComposerModal({
  visible,
  onClose,
  onPublished,
  apiUrl,
  token,
  accountLogin,
  eligibleBatches,
  lang,
  palette,
}: {
  visible: boolean;
  onClose: () => void;
  onPublished: () => Promise<void> | void;
  apiUrl: string;
  token: string;
  accountLogin: string;
  eligibleBatches: { id: number; title: string }[];
  lang: Lang;
  palette: Palette;
}) {
  const w = makeWords(lang);
  const [kind, setKind] = useState<ComposerKind>("question");
  const [topic, setTopic] = useState("");
  const [postLang, setPostLang] = useState<"en" | "si" | "both">(lang === "si" ? "si" : "both");
  const [audience, setAudience] = useState<"academy" | "batch">(
    eligibleBatches.length > 0 ? "batch" : "academy",
  );
  const [selectedBatchId, setSelectedBatchId] = useState<number | null>(
    eligibleBatches[0]?.id ?? null,
  );
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [clientRequestId, setClientRequestId] = useState<string>(() => newClientRequestId());
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftLoadedFor, setDraftLoadedFor] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(true);
  const [imageAttachment, setImageAttachment] = useState<{
    uri: string;
    base64: string;
    mime: "image/png";
    bytes: number;
  } | null>(null);
  const [videoAttachment, setVideoAttachment] = useState<{
    uri: string;
    fileName: string;
    base64: string;
    mime: AllowedVideoMime;
    bytes: number;
    durationSec: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [error, setError] = useState("");
  const [lastUploadFailed, setLastUploadFailed] = useState(false);
  const inFlightRef = useRef(false);

  // Strictly scope draft loading & reset whenever the signed-in student changes
  useEffect(() => {
    let active = true;
    setTitle("");
    setBody("");
    setTopic("");
    setImageAttachment(null);
    setVideoAttachment(null);
    setError("");
    setLastUploadFailed(false);
    setDraftRestored(false);
    setClientRequestId(newClientRequestId());
    setDraftLoadedFor(null);
    void loadComposerDraft(accountLogin, nativeDraftStorage).then((saved) => {
      if (!active) return;
      if (saved && (saved.title.trim() || saved.body.trim() || saved.topic.trim())) {
        setKind(saved.kind);
        setTopic(saved.topic);
        setPostLang(saved.postLang);
        setAudience(saved.audience);
        setSelectedBatchId(saved.selectedBatchId);
        setTitle(saved.title);
        setBody(saved.body);
        setClientRequestId(saved.clientRequestId);
        setDraftRestored(true);
      }
      setDraftLoadedFor(accountLogin);
    });
    return () => {
      active = false;
    };
  }, [accountLogin]);

  // Auto-save compact draft scoped strictly to accountLogin
  useEffect(() => {
    if (draftLoadedFor !== accountLogin) return;
    if (!title.trim() && !body.trim() && !topic.trim()) return;
    const t = setTimeout(() => {
      void saveComposerDraft(
        accountLogin,
        {
          kind,
          topic,
          postLang,
          audience,
          selectedBatchId,
          title,
          body,
          clientRequestId,
          updatedAt: new Date().toISOString(),
        },
        nativeDraftStorage,
      );
    }, 300);
    return () => clearTimeout(t);
  }, [
    accountLogin,
    draftLoadedFor,
    kind,
    topic,
    postLang,
    audience,
    selectedBatchId,
    title,
    body,
    clientRequestId,
  ]);

  async function discardDraft() {
    setTitle("");
    setBody("");
    setTopic("");
    setImageAttachment(null);
    setVideoAttachment(null);
    setError("");
    setLastUploadFailed(false);
    setDraftRestored(false);
    setClientRequestId(newClientRequestId());
    await clearComposerDraft(accountLogin, nativeDraftStorage);
  }

  function selectKind(next: ComposerKind) {
    setKind(next);
    setError("");
    setLastUploadFailed(false);
    if (next === "video") {
      setImageAttachment(null);
    } else {
      setVideoAttachment(null);
    }
  }

  const activeBatch = useMemo(
    () => eligibleBatches.find((b) => b.id === selectedBatchId) ?? eligibleBatches[0] ?? null,
    [eligibleBatches, selectedBatchId],
  );

  const effectiveAudience: "academy" | "batch" =
    audience === "batch" && activeBatch ? "batch" : "academy";

  const visibilityNotice = describeAudienceVisibility(
    effectiveAudience,
    activeBatch?.title ?? null,
    lang,
  );

  const previewText = useMemo(() => {
    const combined = [title.trim(), body.trim()].filter(Boolean).join("\n\n");
    return formatMathPreview(combined);
  }, [title, body]);

  async function pickPhoto(source: "camera" | "gallery") {
    setError("");
    try {
      const perm =
        source === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError(
          source === "camera"
            ? w(
                "Camera permission was denied. Enable Camera access in device Settings to photograph handwritten questions, or pick an existing photo from your gallery.",
                "කැමරා අවසරය ප්‍රතික්ෂේප විය. ප්‍රශ්නය ඡායාරූප ගැනීමට දුරකථන Settings හි කැමරා අවසරය සක්‍රිය කරන්න, නැතහොත් Gallery වෙතින් ඡායාරූපයක් තෝරන්න.",
              )
            : w(
                "Photo library permission was denied. Enable Photos access in device Settings to attach an image.",
                "ඡායාරූප ප්‍රවේශය ප්‍රතික්ෂේප විය. රූපයක් ඇමිණීමට දුරකථන Settings හි අවසර ලබා දෙන්න.",
              ),
        );
        return;
      }
      const res =
        source === "camera"
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ["images"],
              allowsEditing: false,
              quality: 0.85,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ["images"],
              allowsEditing: false,
              quality: 0.85,
            });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const actions: ImageManipulator.Action[] = [];
      if (asset.width && asset.width > 1400) {
        actions.push({ resize: { width: 1400 } });
      }
      const png = await ImageManipulator.manipulateAsync(asset.uri, actions, {
        compress: 0.85,
        format: ImageManipulator.SaveFormat.PNG,
        base64: true,
      });
      if (!png.base64) {
        setError(explainError(new Error("image"), lang));
        return;
      }
      const approxBytes = Math.round((png.base64.length * 3) / 4);
      if (approxBytes > 2 * 1024 * 1024) {
        setError(explainError(new Error("image"), lang));
        return;
      }
      setImageAttachment({
        uri: png.uri,
        base64: png.base64,
        mime: "image/png",
        bytes: approxBytes,
      });
      setLastUploadFailed(false);
    } catch (e) {
      setError(explainError(e, lang));
    }
  }

  async function pickShortVideo(source: "camera" | "gallery") {
    setError("");
    setLastUploadFailed(false);
    try {
      const perm =
        source === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError(
          source === "camera"
            ? w(
                "Camera permission was denied. Enable Camera access in Settings to record a short video, or pick an MP4/WebM clip from your gallery.",
                "කැමරා අවසරය ප්‍රතික්ෂේප විය. කෙටි වීඩියෝවක් පටිගත කිරීමට Settings හි කැමරා අවසරය සක්‍රිය කරන්න.",
              )
            : w(
                "Media library permission was denied. Enable Photos/Videos access in Settings to select a short video.",
                "ගොනු ප්‍රවේශය ප්‍රතික්ෂේප විය. කෙටි වීඩියෝවක් තේරීමට Settings හි අවසර ලබා දෙන්න.",
              ),
        );
        return;
      }
      const res =
        source === "camera"
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ["videos"],
              videoMaxDuration: MAX_SHORT_VIDEO_SEC,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ["videos"],
              videoMaxDuration: MAX_SHORT_VIDEO_SEC,
            });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const info = await FileSystem.getInfoAsync(asset.uri);
      const bytes =
        info.exists && typeof info.size === "number"
          ? info.size
          : typeof asset.fileSize === "number"
            ? asset.fileSize
            : 0;
      const rawDuration = typeof asset.duration === "number" ? asset.duration : 0;
      const durationSec = rawDuration > 0 ? Math.round(rawDuration / 1000) : 0;
      const fileName = asset.fileName || asset.uri.split("/").pop() || "short-video.mp4";
      const check = validateShortVideoSelection({
        mimeRaw: asset.mimeType,
        fileName,
        bytes,
        durationSec,
      });
      if (!check.ok) {
        setError(explainError(new Error(check.code), lang));
        return;
      }
      const base64 = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      setVideoAttachment({
        uri: asset.uri,
        fileName,
        base64,
        mime: check.mime,
        bytes: check.bytes,
        durationSec: check.durationSec,
      });
    } catch (e) {
      setError(explainError(e, lang));
    }
  }

  async function publish() {
    if (inFlightRef.current || busy) return;
    if (!title.trim() || !body.trim()) {
      setError(
        w(
          "Enter both a title and question/solution details before publishing.",
          "පළ කිරීමට පෙර මාතෘකාව සහ විස්තර දෙකම ඇතුළත් කරන්න.",
        ),
      );
      return;
    }
    if (kind === "video" && !videoAttachment) {
      setError(
        w(
          "Select or record a short MP4/WebM video (1–120 s, max 6 MB) before publishing.",
          "පළ කිරීමට පෙර කෙටි MP4/WebM වීඩියෝවක් (තත්පර 1–120, උපරිම 6 MB) තෝරන්න.",
        ),
      );
      return;
    }
    inFlightRef.current = true;
    setBusy(true);
    setUploadPct(5);
    setError("");
    setLastUploadFailed(false);
    try {
      const payload: Record<string, unknown> = {
        kind,
        audience: effectiveAudience,
        ...(effectiveAudience === "batch" && activeBatch ? { paper_batch: activeBatch.id } : {}),
        topic: topic.trim(),
        language: postLang,
        title: title.trim(),
        body: body.trim(),
        client_request_id: clientRequestId,
      };
      if (kind === "video" && videoAttachment) {
        payload.media = videoAttachment.base64;
        payload.media_mime = videoAttachment.mime;
        payload.video_duration_sec = videoAttachment.durationSec;
      } else if (imageAttachment) {
        payload.media = imageAttachment.base64;
        payload.media_mime = imageAttachment.mime;
      }
      await apiPostWithProgress(apiUrl, "post-create", token, payload, (pct) => setUploadPct(pct));
      // Clear only AFTER confirmed publish; failures preserve all typed text, draft & attachment!
      await clearComposerDraft(accountLogin, nativeDraftStorage);
      setTitle("");
      setBody("");
      setTopic("");
      setImageAttachment(null);
      setVideoAttachment(null);
      setDraftRestored(false);
      setLastUploadFailed(false);
      setClientRequestId(newClientRequestId());
      setUploadPct(0);
      await onPublished();
      onClose();
    } catch (e) {
      setLastUploadFailed(true);
      setError(
        `${explainError(e, lang)} ${w("Your text and attachment are preserved — tap Retry upload.", "ඔබේ ලිවීම සහ අමුණා ඇති ගොනුව සුරැකී ඇත — නැවත උඩුගත කරන්න.")}`,
      );
    } finally {
      inFlightRef.current = false;
      setBusy(false);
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
            <Text style={[styles.eyebrow, { color: palette.primary }]}>
              {w("COMMUNITY COMPOSER", "නව පළ කිරීම")}
            </Text>
            <Text style={[styles.heading, { color: palette.text }]}>
              {w("Ask a question or share steps", "ගැටලුවක් අසන්න හෝ විසඳුමක් බෙදාගන්න")}
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            style={[styles.pillBtn, { backgroundColor: palette.pillBg, borderColor: palette.border }]}
          >
            <Text style={{ color: palette.text, fontWeight: "700", fontSize: 12 }}>
              {w("Close", "වසන්න")}
            </Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {draftRestored && (
            <View style={[styles.visibilityBox, { backgroundColor: palette.bgSoft, borderColor: palette.warm, marginTop: 0 }]}>
              <View style={styles.rowBetween}>
                <Text style={{ color: palette.warm, fontSize: 12, fontWeight: "700", flex: 1 }}>
                  {w(`Draft restored for ${accountLogin}`, `${accountLogin} සඳහා කෙටුම්පත ප්‍රතිසාධනය විය`)}
                </Text>
                <Pressable onPress={discardDraft} style={[styles.smallChip, { borderColor: palette.border }]}>
                  <Text style={{ color: palette.muted, fontSize: 11, fontWeight: "700" }}>
                    {w("Discard", "ඉවත් කරන්න")}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
          {/* Post Kind */}
          <Text style={[styles.label, { color: palette.text }]}>{w("Post type", "වර්ගය")}</Text>
          <View style={styles.chipRow}>
            {(
              [
                ["question", w("Question", "ගැටලුව")],
                ["solution", w("Worked solution", "විසඳුම")],
                ["tip", w("Study tip", "උපදෙස")],
                ["video", w("Short video", "කෙටි වීඩියෝව")],
              ] as const
            ).map(([id, label]) => (
              <Pressable
                key={id}
                onPress={() => selectKind(id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: kind === id ? palette.primary : palette.card,
                    borderColor: kind === id ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: kind === id ? palette.primaryText : palette.text,
                    fontSize: 12,
                    fontWeight: "700",
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Audience & Batch Selector */}
          <Text style={[styles.label, { color: palette.text }]}>
            {w("Who can see this post?", "මෙය දැකිය හැක්කේ කාටද?")}
          </Text>
          <View style={styles.chipRow}>
            {eligibleBatches.length > 0 && (
              <Pressable
                onPress={() => setAudience("batch")}
                style={[
                  styles.chip,
                  {
                    backgroundColor: effectiveAudience === "batch" ? palette.primary : palette.card,
                    borderColor: effectiveAudience === "batch" ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: effectiveAudience === "batch" ? palette.primaryText : palette.text,
                    fontSize: 12,
                    fontWeight: "700",
                  }}
                >
                  {w("My batch only", "මගේ කණ්ඩායමට පමණයි")}
                </Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => setAudience("academy")}
              style={[
                styles.chip,
                {
                  backgroundColor: effectiveAudience === "academy" ? palette.primary : palette.card,
                  borderColor: effectiveAudience === "academy" ? palette.primary : palette.border,
                },
              ]}
            >
              <Text
                style={{
                  color: effectiveAudience === "academy" ? palette.primaryText : palette.text,
                  fontSize: 12,
                  fontWeight: "700",
                }}
              >
                {w("All academy members", "සියලුම ඇකඩමි සිසුන්")}
              </Text>
            </Pressable>
          </View>

          {effectiveAudience === "batch" && eligibleBatches.length > 0 && (
            <View style={[styles.chipRow, { marginTop: 6 }]}>
              {eligibleBatches.map((b) => {
                const chosen = activeBatch?.id === b.id;
                return (
                  <Pressable
                    key={b.id}
                    onPress={() => setSelectedBatchId(b.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: chosen ? palette.pillBg : palette.card,
                        borderColor: chosen ? palette.primary : palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: chosen ? palette.primary : palette.text,
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      {b.title}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Language & Topic */}
          <Text style={[styles.label, { color: palette.text }]}>{w("Language", "භාෂාව")}</Text>
          <View style={styles.chipRow}>
            {(
              [
                ["en", "English"],
                ["si", "සිංහල"],
                ["both", w("Mixed", "මිශ්‍ර")],
              ] as const
            ).map(([id, label]) => (
              <Pressable
                key={id}
                onPress={() => setPostLang(id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: postLang === id ? palette.primary : palette.card,
                    borderColor: postLang === id ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: postLang === id ? palette.primaryText : palette.text,
                    fontSize: 12,
                    fontWeight: "700",
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.label, { color: palette.text }]}>{w("Topic", "මාතෘකාව")}</Text>
          <TextInput
            value={topic}
            onChangeText={setTopic}
            placeholder={w("e.g. Integration, Kinematics", "උදා: අනුකලනය, චාලකය")}
            placeholderTextColor={palette.muted}
            style={[
              styles.input,
              { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
            ]}
          />
          <View style={[styles.chipRow, { marginTop: 6 }]}>
            {TOPICS.map((t) => (
              <Pressable
                key={t}
                onPress={() => setTopic(t)}
                style={[styles.smallChip, { borderColor: palette.border, backgroundColor: palette.bgSoft }]}
              >
                <Text style={{ color: palette.muted, fontSize: 11 }}>{t}</Text>
              </Pressable>
            ))}
          </View>

          {/* Title & Body */}
          <Text style={[styles.label, { color: palette.text }]}>{w("Title", "මාතෘකාව")}</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={w("e.g. Help with $\\int_0^2 (2 - t)\\,dt$", "උදා: අනුකලන ගැටලුව")}
            placeholderTextColor={palette.muted}
            style={[
              styles.input,
              { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
            ]}
          />

          <Text style={[styles.label, { color: palette.text }]}>
            {w("Question or worked steps (supports $LaTeX$ & Sinhala)", "ගැටලුව හෝ පියවර ($LaTeX$ සහ සිංහල)")}
          </Text>
          <TextInput
            value={body}
            onChangeText={setBody}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
            placeholder={w(
              "Type your steps or equation, e.g. Find $\\int_0^\\pi \\sin^2 x\\,dx$ ...",
              "ඔබේ ගැටලුව හෝ විසඳුම් පියවර මෙහි ලියන්න...",
            )}
            placeholderTextColor={palette.muted}
            style={[
              styles.textarea,
              { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
            ]}
          />

          {/* Live Equation Preview */}
          <View style={styles.rowBetween}>
            <Text style={[styles.label, { color: palette.primary, marginTop: 8 }]}>
              {w("Equation & post preview", "සමීකරණ පෙරදසුන")}
            </Text>
            <Pressable onPress={() => setShowPreview((v) => !v)}>
              <Text style={{ color: palette.muted, fontSize: 12, fontWeight: "700" }}>
                {showPreview ? w("Hide", "සඟවන්න") : w("Show", "පෙන්වන්න")}
              </Text>
            </Pressable>
          </View>
          {showPreview && (
            <View style={[styles.previewBox, { backgroundColor: palette.card, borderColor: palette.border }]}>
              {previewText ? (
                <>
                  <Text style={{ color: palette.text, fontSize: 14, lineHeight: 22 }}>{previewText}</Text>
                  {hasMathMarkup(`${title} ${body}`) && (
                    <Text style={{ color: palette.primary, fontSize: 11, marginTop: 6 }}>
                      ✓ {w("Math notation detected & formatted", "ගණිත සංකේත පෙරදසුන සූදානම්")}
                    </Text>
                  )}
                </>
              ) : (
                <Text style={{ color: palette.muted, fontSize: 12.5 }}>
                  {w(
                    "Start typing above to preview equations (e.g. $\\frac{1}{2}$, $\\sqrt{x+3}$, $\\int_0^2 v(t)\\,dt$).",
                    "සමීකරණ පෙරදසුන බැලීමට ඉහතින් ලියන්න.",
                  )}
                </Text>
              )}
            </View>
          )}

          {/* Camera & Gallery Attachment (Photo for question/solution/tip, or Short Video for video posts) */}
          {kind === "video" ? (
            <>
              <Text style={[styles.label, { color: palette.text }]}>
                {w("Short video clip (MP4 or WebM · 1–120s · max 6 MB)", "කෙටි වීඩියෝව (MP4 හෝ WebM · තත්පර 1–120 · උපරිම 6 MB)")}
              </Text>
              <View style={styles.chipRow}>
                <Pressable
                  disabled={busy}
                  onPress={() => pickShortVideo("camera")}
                  style={[styles.chip, { borderColor: palette.primary, backgroundColor: palette.pillBg }]}
                >
                  <Text style={{ color: palette.primary, fontSize: 12, fontWeight: "800" }}>
                    🎥 {w("Record clip", "පටිගත කරන්න")}
                  </Text>
                </Pressable>
                <Pressable
                  disabled={busy}
                  onPress={() => pickShortVideo("gallery")}
                  style={[styles.chip, { borderColor: palette.border, backgroundColor: palette.card }]}
                >
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>
                    🎞 {w("Choose video", "වීඩියෝවක් තෝරන්න")}
                  </Text>
                </Pressable>
              </View>

              {videoAttachment && (
                <View style={[styles.attachCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
                  {Platform.OS !== "web" ? (
                    <View style={[styles.videoPreviewWrap, { borderColor: palette.border }]}>
                      <WebView
                        source={{
                          html: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"/>
                            <style>html,body{margin:0;padding:0;width:100%;height:100%;background:#000;display:flex;align-items:center;justify-content:center}
                            video{width:100%;height:100%;object-fit:contain;background:#000}</style></head>
                            <body><video controls playsinline preload="metadata" src=${JSON.stringify(`data:${videoAttachment.mime};base64,${videoAttachment.base64}`)}></video></body></html>`,
                        }}
                        originWhitelist={["*"]}
                        allowsInlineMediaPlayback
                        allowsFullscreenVideo
                        cacheEnabled={false}
                        incognito
                        style={{ flex: 1, backgroundColor: "#000" }}
                      />
                    </View>
                  ) : null}
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }} numberOfLines={1}>
                        {videoAttachment.fileName}
                      </Text>
                      <Text style={{ color: palette.muted, fontSize: 11.5 }}>
                        {videoAttachment.mime === "video/webm" ? "WebM" : "MP4"} · {videoAttachment.durationSec}s ·{" "}
                        {Math.max(0.01, videoAttachment.bytes / (1024 * 1024)).toFixed(2)} MB
                      </Text>
                    </View>
                    <Pressable
                      disabled={busy}
                      onPress={() => setVideoAttachment(null)}
                      style={[styles.smallChip, { borderColor: palette.danger }]}
                    >
                      <Text style={{ color: palette.danger, fontSize: 11.5, fontWeight: "700" }}>
                        {w("Remove video", "ඉවත් කරන්න")}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </>
          ) : (
            <>
              <Text style={[styles.label, { color: palette.text }]}>
                {w("Attach handwritten question photo (optional)", "අතින් ලියූ ගැටලු ඡායාරූපය (විකල්ප)")}
              </Text>
              <View style={styles.chipRow}>
                <Pressable
                  disabled={busy}
                  onPress={() => pickPhoto("camera")}
                  style={[styles.chip, { borderColor: palette.primary, backgroundColor: palette.pillBg }]}
                >
                  <Text style={{ color: palette.primary, fontSize: 12, fontWeight: "800" }}>
                    📷 {w("Take photo", "ඡායාරූප ගන්න")}
                  </Text>
                </Pressable>
                <Pressable
                  disabled={busy}
                  onPress={() => pickPhoto("gallery")}
                  style={[styles.chip, { borderColor: palette.border, backgroundColor: palette.card }]}
                >
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>
                    🖼 {w("Choose from gallery", "Gallery වෙතින් තෝරන්න")}
                  </Text>
                </Pressable>
              </View>

              {imageAttachment && (
                <View style={[styles.attachCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
                  <Image source={{ uri: imageAttachment.uri }} style={styles.attachImg} resizeMode="contain" />
                  <View style={styles.rowBetween}>
                    <Text style={{ color: palette.muted, fontSize: 11.5 }}>
                      PNG · {(imageAttachment.bytes / 1024).toFixed(0)} KB
                    </Text>
                    <Pressable
                      disabled={busy}
                      onPress={() => setImageAttachment(null)}
                      style={[styles.smallChip, { borderColor: palette.danger }]}
                    >
                      <Text style={{ color: palette.danger, fontSize: 11.5, fontWeight: "700" }}>
                        {w("Remove photo", "ඉවත් කරන්න")}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </>
          )}

          {/* Explicit Visibility Summary Before Publishing */}
          <View style={[styles.visibilityBox, { backgroundColor: palette.bgSoft, borderColor: palette.primary }]}>
            <Text style={{ color: palette.text, fontSize: 12.5, lineHeight: 18, fontWeight: "600" }}>
              {visibilityNotice}
            </Text>
          </View>

          {busy && uploadPct > 0 && (
            <View style={{ gap: 4 }}>
              <View style={[styles.progressTrack, { backgroundColor: palette.border }]}>
                <View
                  style={[
                    styles.progressFill,
                    { backgroundColor: palette.primary, width: `${uploadPct}%` },
                  ]}
                />
              </View>
              <Text style={{ color: palette.muted, fontSize: 11.5 }}>
                {w(`Uploading… ${uploadPct}%`, `උඩුගත වෙමින්… ${uploadPct}%`)}
              </Text>
            </View>
          )}

          {error ? (
            <View style={[styles.alert, { borderColor: palette.danger, backgroundColor: palette.card }]}>
              <Text style={{ color: palette.danger, fontSize: 12.5 }}>{error}</Text>
              {lastUploadFailed && !busy && (
                <Pressable
                  onPress={publish}
                  style={[styles.retryBtn, { backgroundColor: palette.primary }]}
                >
                  <Text style={{ color: palette.primaryText, fontSize: 12.5, fontWeight: "800" }}>
                    ↻ {w("Retry upload", "නැවත උඩුගත කරන්න")}
                  </Text>
                </Pressable>
              )}
            </View>
          ) : null}

          <Pressable
            disabled={busy || !title.trim() || !body.trim() || (kind === "video" && !videoAttachment)}
            onPress={publish}
            style={[
              styles.publishBtn,
              {
                backgroundColor: palette.primary,
                opacity: busy || !title.trim() || !body.trim() || (kind === "video" && !videoAttachment) ? 0.6 : 1,
              },
            ]}
          >
            {busy ? (
              <ActivityIndicator color={palette.primaryText} />
            ) : (
              <Text style={{ color: palette.primaryText, fontSize: 15, fontWeight: "800" }}>
                {lastUploadFailed
                  ? w("Retry publish", "නැවත පළ කරන්න")
                  : w("Publish post", "පළ කරන්න")}
              </Text>
            )}
          </Pressable>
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
  heading: { fontSize: 18, fontWeight: "800" },
  pillBtn: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  content: { padding: 16, paddingBottom: 48, gap: 8 },
  label: { fontSize: 12.5, fontWeight: "700", marginTop: 6 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  smallChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  textarea: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 108,
  },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  previewBox: { borderWidth: 1, borderRadius: 14, padding: 12 },
  attachCard: { borderWidth: 1, borderRadius: 14, padding: 10, gap: 8, marginTop: 6 },
  attachImg: { width: "100%", height: 190, borderRadius: 10, backgroundColor: "#000" },
  videoPreviewWrap: {
    width: "100%",
    aspectRatio: 16 / 9,
    borderRadius: 10,
    overflow: "hidden",
    borderWidth: 1,
    backgroundColor: "#000",
  },
  visibilityBox: { borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 8 },
  progressTrack: { height: 7, borderRadius: 999, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999 },
  alert: { borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 6, gap: 8 },
  retryBtn: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  publishBtn: {
    marginTop: 12,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
