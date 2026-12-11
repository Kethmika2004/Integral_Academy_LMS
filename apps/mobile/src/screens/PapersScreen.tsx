import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import * as Linking from "expo-linking";
import { apiCall, fetchPrivatePaperBase64 } from "../api";
import { explainError, makeWords, type Lang } from "../i18n";
import type { Palette } from "../theme";
import type { PapersData } from "../types";

export function PapersScreen({
  apiUrl,
  token,
  lang,
  palette,
  deepLinkPaperId,
  onClearDeepLink,
  onGoFeed,
  onGoProfile,
}: {
  apiUrl: string;
  token: string;
  lang: Lang;
  palette: Palette;
  deepLinkPaperId: number | null;
  onClearDeepLink: () => void;
  onGoFeed?: () => void;
  onGoProfile?: () => void;
}) {
  const w = makeWords(lang);
  const [data, setData] = useState<PapersData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedBatchId, setSelectedBatchId] = useState<number | null>(null);
  const [viewer, setViewer] = useState<{ title: string; base64: string; bytes: number } | null>(null);
  const [openingId, setOpeningId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const res = await apiCall<PapersData & { papers: (PapersData["papers"][number] & { paper_number_label?: string; paper_type?: string; duration_minutes?: number })[] }>(apiUrl, "papers-overview", token);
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

  const openPrivatePdf = useCallback(
    async (paperId: number, kind: "paper" | "scheme", title: string) => {
      setError("");
      setNotice("");
      setOpeningId(paperId);
      try {
        const res = await fetchPrivatePaperBase64(apiUrl, paperId, kind, token);
        setViewer({ title, base64: res.base64, bytes: res.byteLength });
      } catch (e) {
        setError(explainError(e, lang));
      } finally {
        setOpeningId(null);
      }
    },
    [apiUrl, token, lang],
  );

  // Handle copied deep link: integralacademy://papers/<id>
  // Always verifies server-side access using current student's Bearer token (Student B receives 403 denied!)
  useEffect(() => {
    if (deepLinkPaperId) {
      const targetId = deepLinkPaperId;
      onClearDeepLink();
      void openPrivatePdf(targetId, "paper", `${w("Paper", "ප්‍රශ්න පත්‍රය")} #${targetId}`);
    }
  }, [deepLinkPaperId, onClearDeepLink, openPrivatePdf, w]);

  async function requestBatchAccess(batchId: number) {
    setError("");
    try {
      await apiCall(apiUrl, "paper-access-request", token, { paper_batch: batchId });
      setNotice(w("Paper batch access requested.", "ප්‍රශ්න පත්‍ර කණ්ඩායම් ප්‍රවේශය ඉල්ලුවා."));
      await load();
    } catch (e) {
      setError(explainError(e, lang));
    }
  }

  async function shareDeepLink(paperId: number, title: string) {
    const link = Linking.createURL(`papers/${paperId}`);
    try {
      await Share.share({
        message: `${title}: ${link}`,
        url: link,
      });
    } catch {
      Alert.alert(w("Paper deep link", "පත්‍ර සබැඳිය"), link);
    }
  }

  // Incognito in-memory multi-page PDF viewer (never writes PDF bytes to cacheDirectory or Downloads).
  // - On iOS WKWebView: native PDF rendering via inline data URI
  // - On Android WebView (no built-in PDFium): PDF.js canvas rendering of every page, with offline pure-JS PDF page fallback
  const viewerHtml = viewer
    ? Platform.OS === "ios"
      ? `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"/>
         <style>body{margin:0;background:#091224;color:#EAF2FF;font-family:system-ui;display:flex;flex-direction:column;height:100vh}
         .bar{padding:10px 14px;font-size:12px;background:#111F3D;border-bottom:1px solid #23365D}
         iframe{flex:1;width:100%;border:0;background:#fff}</style></head>
         <body><div class="bar">Private no-cache viewer · ${(viewer.bytes / 1024).toFixed(1)} KB · Not saved to device cache</div>
         <iframe src="data:application/pdf;base64,${viewer.base64}"></iframe></body></html>`
      : `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=4"/>
         <style>
           body{margin:0;background:#091224;color:#EAF2FF;font-family:system-ui,-apple-system,sans-serif;}
           .bar{position:sticky;top:0;z-index:10;padding:10px 14px;font-size:12px;background:#111F3D;border-bottom:1px solid #23365D;display:flex;justify-content:space-between;align-items:center;}
           #pages{padding:12px;display:flex;flex-direction:column;gap:14px;align-items:center;}
           .pageWrap{width:100%;max-width:680px;background:#ffffff;color:#0f172a;border-radius:10px;overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,.35);}
           .pageTag{background:#1e293b;color:#93c5fd;font-size:11px;font-weight:700;padding:6px 12px;}
           canvas{display:block;width:100%;height:auto;}
           .fallback{padding:16px;font-size:13px;line-height:1.6;white-space:pre-wrap;font-family:ui-monospace,Menlo,monospace;}
         </style>
         </head><body>
         <div class="bar"><span>Private no-cache viewer · ${(viewer.bytes / 1024).toFixed(1)} KB</span><span id="status">Rendering…</span></div>
         <div id="pages"></div>
         <script>
           const b64 = ${JSON.stringify(viewer.base64)};
           function b64ToBytes(s){const bin=atob(s);const a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return a;}
           function renderFallback(bytes){
             const raw = new TextDecoder('latin1').decode(bytes);
             const streams = [...raw.matchAll(/stream\\r?\\n([\\s\\S]*?)\\r?\\nendstream/g)].map(m => m[1]);
             const root = document.getElementById('pages');
             root.innerHTML = '';
             let pageNo = 0;
             for (const st of streams) {
               const lines = [...st.matchAll(/\\(([^()]*(?:\\\\.[^()]*)*)\\)\\s*Tj/g)].map(m => m[1].replace(/\\\\([()\\\\])/g, '$1'));
               if (!lines.length) continue;
               pageNo++;
               const wrap = document.createElement('div');
               wrap.className = 'pageWrap';
               wrap.innerHTML = '<div class="pageTag">Page ' + pageNo + '</div><div class="fallback"></div>';
               wrap.querySelector('.fallback').textContent = lines.join('\\n');
               root.appendChild(wrap);
             }
             document.getElementById('status').textContent = pageNo ? (pageNo + ' page(s) · offline renderer') : 'PDF loaded';
           }
           const bytes = b64ToBytes(b64);
           const s = document.createElement('script');
           s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
           s.onload = async () => {
             try {
               pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
               const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
               document.getElementById('status').textContent = pdf.numPages + ' page(s) · PDF.js';
               const root = document.getElementById('pages');
               root.innerHTML = '';
               for (let p = 1; p <= pdf.numPages; p++) {
                 const page = await pdf.getPage(p);
                 const viewport = page.getViewport({ scale: 1.6 });
                 const wrap = document.createElement('div');
                 wrap.className = 'pageWrap';
                 const tag = document.createElement('div');
                 tag.className = 'pageTag';
                 tag.textContent = 'Page ' + p + ' of ' + pdf.numPages;
                 const canvas = document.createElement('canvas');
                 canvas.width = viewport.width;
                 canvas.height = viewport.height;
                 wrap.appendChild(tag);
                 wrap.appendChild(canvas);
                 root.appendChild(wrap);
                 await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
               }
             } catch (e) {
               renderFallback(bytes);
             }
           };
           s.onerror = () => renderFallback(bytes);
           document.head.appendChild(s);
         </script></body></html>`
    : "";

  const visiblePapers = data
    ? data.papers.filter((p) => (selectedBatchId ? p.paper_batch === selectedBatchId : true))
    : [];
  const sortedPapers = visiblePapers;
  const sortedBatches = data
    ? [...data.batches].sort((a, b) => (a.status === "approved" || a.status === "bundled" ? -1 : 1) - (b.status === "approved" || b.status === "bundled" ? -1 : 1))
    : [];

  return (
    <View style={{ flex: 1, backgroundColor: palette.bg }}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={palette.primary} />}
      >
        <Text style={[styles.eyebrow, { color: palette.primary }]}>
          {w("PAPERS & MARKING SCHEMES", "ප්‍රශ්න පත්‍ර සහ ලකුණු දීමේ පටිපාටි")}
        </Text>
        <Text style={[styles.heading, { color: palette.text }]}>
          {w("Released papers (private, no-cache)", "නිකුත් කළ පත්‍ර")}
        </Text>

        {error ? (
          <View style={[styles.alert, { borderColor: palette.danger, backgroundColor: palette.card }]}>
            <Text style={{ color: palette.danger, fontSize: 13, fontWeight: "700" }}>{error}</Text>
            {(onGoFeed || onGoProfile) && (
              <View style={styles.btnRow}>
                {onGoFeed && (
                  <Pressable
                    onPress={() => {
                      setError("");
                      onGoFeed();
                    }}
                    style={[styles.actionBtn, { borderColor: palette.border, marginTop: 0 }]}
                  >
                    <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>
                      {w("Back to Feed", "පුවරු වෙත ආපසු")}
                    </Text>
                  </Pressable>
                )}
                {onGoProfile && (
                  <Pressable
                    onPress={() => {
                      setError("");
                      onGoProfile();
                    }}
                    style={[styles.actionBtn, { borderColor: palette.primary, marginTop: 0 }]}
                  >
                    <Text style={{ color: palette.primary, fontSize: 12, fontWeight: "700" }}>
                      {w("Account / Log out", "ගිණුම / පිටවන්න")}
                    </Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        ) : null}
        {notice ? (
          <View style={[styles.alert, { borderColor: palette.success, backgroundColor: palette.card }]}>
            <Text style={{ color: palette.success, fontSize: 13 }}>{notice}</Text>
          </View>
        ) : null}

        {loading && !data ? <ActivityIndicator color={palette.primary} style={{ marginTop: 24 }} /> : null}

        {data && (
          <>
            {sortedBatches.length > 0 && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                <Pressable
                  onPress={() => setSelectedBatchId(null)}
                  style={[
                    styles.actionBtn,
                    {
                      borderColor: selectedBatchId === null ? palette.primary : palette.border,
                      backgroundColor: selectedBatchId === null ? palette.pillBg : palette.card,
                    },
                  ]}
                >
                  <Text style={{ color: selectedBatchId === null ? palette.primary : palette.text, fontSize: 12, fontWeight: "700" }}>
                    {w("All Paper Batches", "සියලු කණ්ඩායම්")}
                  </Text>
                </Pressable>
                {sortedBatches.map((b) => (
                  <Pressable
                    key={b.id}
                    onPress={() => setSelectedBatchId(b.id)}
                    style={[
                      styles.actionBtn,
                      {
                        borderColor: selectedBatchId === b.id ? palette.primary : palette.border,
                        backgroundColor: selectedBatchId === b.id ? palette.pillBg : palette.card,
                      },
                    ]}
                  >
                    <Text style={{ color: selectedBatchId === b.id ? palette.primary : palette.text, fontSize: 12, fontWeight: "700" }}>
                      {b.title}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {w("Papers", "ප්‍රශ්න පත්‍ර")} ({sortedPapers.length})
            </Text>
            {!sortedPapers.length && (
              <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
                <Text style={{ color: palette.muted, fontSize: 13 }}>
                  {w("No released papers in your approved batches yet.", "ඔබේ කණ්ඩායම්වල තවම නිකුත් කළ පත්‍ර නැත.")}
                </Text>
              </View>
            )}
            {sortedPapers.map((p) => {
              const pExt = p as typeof p & { exam_year?: number; paper_number_label?: string; paper_type?: string; duration_minutes?: number };
              return (
              <View key={p.id} style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                  <View style={[styles.badge, { backgroundColor: "#050C38" }]}>
                    <Text style={{ color: "#F5A623", fontSize: 11, fontWeight: "800" }}>
                      {pExt.exam_year || 2027} A/L · PAPER {pExt.paper_number_label || String(p.id).padStart(2, "0")}
                    </Text>
                  </View>
                  <Text style={{ color: palette.muted, fontSize: 11, fontWeight: "700" }}>
                    {pExt.duration_minutes ? `${Math.floor(pExt.duration_minutes / 60)}h ${pExt.duration_minutes % 60}m` : "3h 10m"}
                  </Text>
                </View>
                <Text style={[styles.cardTitle, { color: palette.text }]}>{p.title}</Text>
                <Text style={{ color: palette.muted, fontSize: 12, marginTop: 3 }}>
                  {p.batch_title} · {pExt.paper_type || "Combined Mathematics"} · {p.max_marks} {w("marks", "ලකුණු")}
                </Text>

                <View style={styles.btnRow}>
                  {p.paper_status === "available" ? (
                    <Pressable
                      disabled={openingId === p.id}
                      onPress={() => openPrivatePdf(p.id, "paper", p.title)}
                      style={[styles.primaryPill, { backgroundColor: palette.primary }]}
                    >
                      <Text style={{ color: palette.primaryText, fontSize: 12, fontWeight: "800" }}>
                        {openingId === p.id
                          ? w("Opening…", "විවෘත වෙමින්…")
                          : w("Open paper PDF", "පත්‍රය විවෘත කරන්න")}
                      </Text>
                    </Pressable>
                  ) : (
                    <View style={[styles.badge, { backgroundColor: palette.pillBg }]}>
                      <Text style={{ color: palette.muted, fontSize: 11 }}>{p.paper_status}</Text>
                    </View>
                  )}

                  {p.scheme_status === "available" ? (
                    <Pressable
                      disabled={openingId === p.id}
                      onPress={() => openPrivatePdf(p.id, "scheme", `${p.title} (Scheme)`)}
                      style={[styles.actionBtn, { borderColor: palette.warm, marginTop: 0 }]}
                    >
                      <Text style={{ color: palette.warm, fontSize: 12, fontWeight: "700" }}>
                        {w("Marking scheme", "ලකුණු පටිපාටිය")}
                      </Text>
                    </Pressable>
                  ) : null}

                  <Pressable
                    onPress={() => shareDeepLink(p.id, p.title)}
                    style={[styles.actionBtn, { borderColor: palette.border, marginTop: 0 }]}
                  >
                    <Text style={{ color: palette.muted, fontSize: 12, fontWeight: "700" }}>
                      {w("Copy deep link", "සබැඳිය පිටපත්")}
                    </Text>
                  </Pressable>
                </View>
              </View>
              );
            })}

            <Text style={[styles.sectionTitle, { color: palette.text, marginTop: 14 }]}>
              {w("Paper batches", "ප්‍රශ්න පත්‍ර කණ්ඩායම්")} ({sortedBatches.length})
            </Text>
            {sortedBatches.map((b) => (
              <View key={b.id} style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.cardTitle, { color: palette.text }]}>{b.title}</Text>
                  <View style={[styles.badge, { backgroundColor: palette.pillBg }]}>
                    <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700" }}>{b.status}</Text>
                  </View>
                </View>
                {(b.status === "none" || b.status === "rejected" || b.status === "revoked") && (
                  <Pressable
                    onPress={() => requestBatchAccess(b.id)}
                    style={[styles.actionBtn, { borderColor: palette.primary }]}
                  >
                    <Text style={{ color: palette.primary, fontSize: 12, fontWeight: "700" }}>
                      {w("Request batch access", "ප්‍රවේශය ඉල්ලන්න")}
                    </Text>
                  </Pressable>
                )}
              </View>
            ))}
          </>
        )}
      </ScrollView>

      {/* Non-cached private PDF reader modal: buffer wiped immediately on close */}
      <Modal
        visible={Boolean(viewer)}
        animationType="slide"
        onRequestClose={() => setViewer(null)}
      >
        <View style={{ flex: 1, backgroundColor: palette.bg, paddingTop: 48 }}>
          <View style={[styles.rowBetween, { paddingHorizontal: 16, paddingBottom: 12 }]}>
            <Text style={[styles.cardTitle, { color: palette.text }]} numberOfLines={1}>
              {viewer?.title}
            </Text>
            <Pressable
              onPress={() => setViewer(null)}
              style={[styles.badge, { backgroundColor: palette.pillBg, paddingHorizontal: 14, paddingVertical: 8 }]}
            >
              <Text style={{ color: palette.text, fontWeight: "700" }}>{w("Close & clear", "වසා මකන්න")}</Text>
            </Pressable>
          </View>
          {viewer && Platform.OS !== "web" ? (
            <WebView
              originWhitelist={["*"]}
              source={{ html: viewerHtml }}
              cacheEnabled={false}
              incognito={true}
              style={{ flex: 1, backgroundColor: palette.bg }}
            />
          ) : viewer ? (
            <View style={{ flex: 1, padding: 20 }}>
              <Text style={{ color: palette.text }}>
                {w("Private PDF loaded in memory", "පෞද්ගලික PDF මතකයට පූරණය විය")} (
                {(viewer.bytes / 1024).toFixed(1)} KB, no-store).
              </Text>
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 96, gap: 10 },
  eyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  heading: { fontSize: 21, fontWeight: "800" },
  sectionTitle: { fontSize: 15, fontWeight: "800", marginTop: 8 },
  card: { borderWidth: 1, borderRadius: 18, padding: 15 },
  cardTitle: { fontSize: 15, fontWeight: "700", flex: 1 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  alert: { borderWidth: 1, borderRadius: 14, padding: 12 },
  btnRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12, alignItems: "center" },
  primaryPill: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  actionBtn: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginTop: 10,
    alignSelf: "flex-start",
  },
});
