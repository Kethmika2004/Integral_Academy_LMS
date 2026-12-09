// Account-scoped composer draft persistence for mobile.
// Strictly isolates drafts by normalized account login so switching accounts on the same phone
// NEVER exposes Student A's draft to Student B.

export type ComposerDraft = {
  kind: "question" | "solution" | "tip" | "video";
  topic: string;
  postLang: "en" | "si" | "both";
  audience: "academy" | "batch";
  selectedBatchId: number | null;
  title: string;
  body: string;
  clientRequestId: string;
  updatedAt: string;
};

export interface DraftStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  deleteItem(key: string): Promise<void>;
}

const memoryStore = new Map<string, string>();

export const memoryDraftStorage: DraftStorage = {
  async getItem(key) {
    return memoryStore.get(key) ?? null;
  },
  async setItem(key, value) {
    memoryStore.set(key, value);
  },
  async deleteItem(key) {
    memoryStore.delete(key);
  },
};

export function draftKeyForAccount(accountLogin: string): string {
  const safe = String(accountLogin || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9._-]/g, "_");
  if (!safe) throw new Error("Account login required for scoped draft");
  return `ia_composer_draft_${safe}`;
}

export function newClientRequestId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `mob_${Date.now().toString(36)}_${rand}`;
}

export async function saveComposerDraft(
  accountLogin: string,
  draft: ComposerDraft,
  storage: DraftStorage = memoryDraftStorage,
): Promise<void> {
  const key = draftKeyForAccount(accountLogin);
  // Keep compact JSON well under Android Keystore SecureStore limits
  const compact: ComposerDraft = {
    kind: draft.kind,
    topic: draft.topic.slice(0, 80),
    postLang: draft.postLang,
    audience: draft.audience,
    selectedBatchId: draft.selectedBatchId,
    title: draft.title.slice(0, 180),
    body: draft.body.slice(0, 1400),
    clientRequestId: draft.clientRequestId,
    updatedAt: draft.updatedAt || new Date().toISOString(),
  };
  await storage.setItem(key, JSON.stringify(compact));
}

export async function loadComposerDraft(
  accountLogin: string,
  storage: DraftStorage = memoryDraftStorage,
): Promise<ComposerDraft | null> {
  const key = draftKeyForAccount(accountLogin);
  const raw = await storage.getItem(key);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ComposerDraft>;
    if (typeof parsed.title !== "string" && typeof parsed.body !== "string") return null;
    return {
      kind:
        parsed.kind && ["question", "solution", "tip", "video"].includes(parsed.kind)
          ? parsed.kind
          : "question",
      topic: typeof parsed.topic === "string" ? parsed.topic : "",
      postLang:
        parsed.postLang && ["en", "si", "both"].includes(parsed.postLang) ? parsed.postLang : "both",
      audience: parsed.audience === "academy" ? "academy" : "batch",
      selectedBatchId: typeof parsed.selectedBatchId === "number" ? parsed.selectedBatchId : null,
      title: typeof parsed.title === "string" ? parsed.title : "",
      body: typeof parsed.body === "string" ? parsed.body : "",
      clientRequestId:
        typeof parsed.clientRequestId === "string" && parsed.clientRequestId.length >= 8
          ? parsed.clientRequestId
          : newClientRequestId(),
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function clearComposerDraft(
  accountLogin: string,
  storage: DraftStorage = memoryDraftStorage,
): Promise<void> {
  const key = draftKeyForAccount(accountLogin);
  await storage.deleteItem(key);
}
