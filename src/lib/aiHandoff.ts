import type { AiAttachment, TutorTurn } from "./client";

const HANDOFF_KEY = "ia-integral-ai-handoff-v1";
const DRAFT_KEY = "ia-integral-ai-draft-v1";

export type AiHandoffState = {
  threadId: number | null;
  turns?: TutorTurn[] | undefined;
  draft: string;
  teachingMode: string;
  responseLang: "auto" | "en" | "si" | "singlish" | "both";
  isTemporary: boolean;
  contextKey: string;
  postId: number | null;
  dailyQuestionId: number | null;
  contextTitle: string;
  pendingAttachment: AiAttachment | null;
  ocrDraft: string;
  ocrConfirmed: boolean;
  scrollTop: number;
  autoOpenFloating?: boolean;
  savedAt: number;
};

export function saveAiHandoff(state: Omit<AiHandoffState, "savedAt">) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({ ...state, savedAt: Date.now() }));
  } catch {
    // ignore storage quota errors
  }
}

export function consumeAiHandoff(peek = false): AiHandoffState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(HANDOFF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AiHandoffState;
    if (!parsed || Date.now() - (parsed.savedAt || 0) > 10 * 60 * 1000) {
      sessionStorage.removeItem(HANDOFF_KEY);
      return null;
    }
    if (!peek) sessionStorage.removeItem(HANDOFF_KEY);
    return parsed;
  } catch {
    return null;
  }
}

export function saveAiDraft(draft: string) {
  if (typeof window === "undefined") return;
  try {
    if (draft) sessionStorage.setItem(DRAFT_KEY, draft);
    else sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}

export function loadAiDraft(): string {
  if (typeof window === "undefined") return "";
  try {
    return sessionStorage.getItem(DRAFT_KEY) || "";
  } catch {
    return "";
  }
}
