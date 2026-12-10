import Constants from "expo-constants";
import { Platform } from "react-native";

const DEFAULT_PORT = 5180;

/**
 * Resolves the private LAN development server URL automatically:
 * 1. EXPO_PUBLIC_API_URL if explicitly provided
 * 2. Expo Go hostUri LAN IP (e.g. 192.168.1.42:5180) so a physical phone reaches the local server over Wi-Fi
 * 3. Android Emulator loopback alias 10.0.2.2:5180
 * 4. Localhost 127.0.0.1:5180 (iOS simulator / web)
 */
export function defaultApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim()) return envUrl.trim().replace(/\/+$/, "");

  const hostUri = Constants.expoConfig?.hostUri || "";
  const host = hostUri.split(":")[0];
  if (host && /^\d{1,3}(\.\d{1,3}){3}$/.test(host) && host !== "127.0.0.1") {
    return `http://${host}:${DEFAULT_PORT}`;
  }
  if (Platform.OS === "android") {
    return `http://10.0.2.2:${DEFAULT_PORT}`;
  }
  return `http://127.0.0.1:${DEFAULT_PORT}`;
}

export function isPrivateDevUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const h = u.hostname;
    if (["127.0.0.1", "localhost"].includes(h)) return true;
    const p = h.split(".").map(Number);
    if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
    return p[0] === 10 || (p[0] === 192 && p[1] === 168) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31);
  } catch {
    return false;
  }
}

export async function apiCall<T = Record<string, unknown>>(
  baseUrl: string,
  action: string,
  token: string | null,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = {
    "x-ia-client": "mobile",
    "cache-control": "no-store",
  };
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(`${baseUrl.replace(/\/+$/, "")}/api/${action}`, {
      method: body === undefined ? "GET" : "POST",
      headers,
      cache: "no-store",
      credentials: "omit",
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error("network");
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) throw new Error(data.error || "unavailable");
  return data;
}

export async function apiCallRaw<T = Record<string, unknown>>(
  baseUrl: string,
  action: string,
  token: string | null,
  body?: unknown,
): Promise<{ ok: boolean; status: number; data: T }> {
  const headers: Record<string, string> = {
    "x-ia-client": "mobile",
    "cache-control": "no-store",
  };
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(`${baseUrl.replace(/\/+$/, "")}/api/${action}`, {
      method: body === undefined ? "GET" : "POST",
      headers,
      cache: "no-store",
      credentials: "omit",
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error("network");
  }

  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}

/**
 * Downloads a private paper or marking scheme PDF directly into memory (no FileSystem cache or Downloads!).
 * Enforces server-side authorization and strict no-store cache headers.
 */
export async function fetchPrivatePaperBase64(
  baseUrl: string,
  paperId: number,
  kind: "paper" | "scheme",
  token: string,
): Promise<{ base64: string; byteLength: number }> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl.replace(/\/+$/, "")}/api/paper-file/${paperId}/${kind}`, {
      method: "GET",
      headers: {
        "x-ia-client": "mobile",
        authorization: `Bearer ${token}`,
        "cache-control": "no-store",
      },
      cache: "no-store",
      credentials: "omit",
    });
  } catch {
    throw new Error("network");
  }

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || (res.status === 403 ? "denied" : "unavailable"));
  }

  const buf = await res.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  const base64 = globalThis.btoa(binary);
  return { base64, byteLength: bytes.byteLength };
}

/**
 * Downloads an authorized community post image or video into memory (Bearer auth, strict no-store, no cookies).
 */
export async function fetchPostMediaDataUri(
  baseUrl: string,
  postId: number,
  slot: "media" | "poster",
  token: string,
): Promise<{ dataUri: string; mime: string; byteLength: number }> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl.replace(/\/+$/, "")}/api/post-media/${postId}/${slot}`, {
      method: "GET",
      headers: {
        "x-ia-client": "mobile",
        authorization: `Bearer ${token}`,
        "cache-control": "no-store",
      },
      cache: "no-store",
      credentials: "omit",
    });
  } catch {
    throw new Error("network");
  }

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || (res.status === 403 ? "denied" : "unavailable"));
  }

  const mime = res.headers.get("content-type") || "application/octet-stream";
  const buf = await res.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  const base64 = globalThis.btoa(binary);
  return { dataUri: `data:${mime};base64,${base64}`, mime, byteLength: bytes.byteLength };
}

/**
 * Fetches private profile images (avatar or cover) using Bearer auth with no-store.
 * Returns null if the student has not uploaded that slot yet (HTTP 404).
 */
export async function fetchProfileImageDataUri(
  baseUrl: string,
  kind: "avatar" | "cover",
  token: string,
): Promise<string | null> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl.replace(/\/+$/, "")}/api/profile-image/${kind}`, {
      method: "GET",
      headers: {
        "x-ia-client": "mobile",
        authorization: `Bearer ${token}`,
        "cache-control": "no-store",
      },
      cache: "no-store",
      credentials: "omit",
    });
  } catch {
    throw new Error("network");
  }

  if (res.status === 404) return null;
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || (res.status === 403 ? "denied" : "unavailable"));
  }

  const mime = res.headers.get("content-type") || "image/png";
  const buf = await res.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${globalThis.btoa(binary)}`;
}

/**
 * POSTs JSON with real XMLHttpRequest upload progress reporting for mobile image/video uploads.
 * Keeps credentials omitted, x-ia-client: mobile, and Bearer auth identical to apiCall.
 */
export function apiPostWithProgress<T = Record<string, unknown>>(
  baseUrl: string,
  action: string,
  token: string | null,
  body: unknown,
  onProgress?: (pct: number) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${baseUrl.replace(/\/+$/, "")}/api/${action}`);
    xhr.withCredentials = false;
    xhr.setRequestHeader("x-ia-client", "mobile");
    xhr.setRequestHeader("cache-control", "no-store");
    xhr.setRequestHeader("content-type", "application/json");
    if (token) xhr.setRequestHeader("authorization", `Bearer ${token}`);

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
        }
      };
    }

    xhr.onload = () => {
      let data: { error?: string } & T;
      try {
        data = JSON.parse(xhr.responseText || "{}") as { error?: string } & T;
      } catch {
        data = {} as { error?: string } & T;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve(data);
      } else {
        reject(new Error(data.error || (xhr.status === 403 ? "denied" : "unavailable")));
      }
    };

    xhr.onerror = () => reject(new Error("network"));
    xhr.ontimeout = () => reject(new Error("network"));
    xhr.send(JSON.stringify(body));
  });
}
