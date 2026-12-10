import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "ia_mobile_session_token";
const API_URL_KEY = "ia_mobile_api_base_url";
const DEVICE_ID_KEY = "ia_mobile_device_id";

// In-memory fallback ONLY on web preview (never ordinary disk/localStorage cache for credentials!)
let webMemoryToken: string | null = null;
let webMemoryApiUrl: string | null = null;
let webMemoryDeviceId: string | null = null;

export async function loadOrCreateDeviceId(): Promise<string> {
  if (Platform.OS === "web") {
    if (!webMemoryDeviceId) {
      webMemoryDeviceId = `mob_web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    }
    return webMemoryDeviceId;
  }
  try {
    const existing = await SecureStore.getItemAsync(DEVICE_ID_KEY);
    if (existing) return existing;
    const fresh = `mob_${Platform.OS}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    await SecureStore.setItemAsync(DEVICE_ID_KEY, fresh, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    return fresh;
  } catch {
    return `mob_${Platform.OS}_${Date.now().toString(36)}`;
  }
}

export async function saveSessionToken(token: string): Promise<void> {
  if (Platform.OS === "web") {
    webMemoryToken = token;
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function loadSessionToken(): Promise<string | null> {
  if (Platform.OS === "web") return webMemoryToken;
  return await SecureStore.getItemAsync(TOKEN_KEY);
}

export async function clearSessionToken(): Promise<void> {
  webMemoryToken = null;
  if (Platform.OS === "web") return;
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function saveApiBaseUrl(url: string): Promise<void> {
  const clean = url.trim().replace(/\/+$/, "");
  if (Platform.OS === "web") {
    webMemoryApiUrl = clean;
    return;
  }
  await SecureStore.setItemAsync(API_URL_KEY, clean);
}

export async function loadApiBaseUrl(): Promise<string | null> {
  if (Platform.OS === "web") return webMemoryApiUrl;
  return await SecureStore.getItemAsync(API_URL_KEY);
}

const webDraftMemory = new Map<string, string>();

export const nativeDraftStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === "web") return webDraftMemory.get(key) ?? null;
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === "web") {
      webDraftMemory.set(key, value);
      return;
    }
    try {
      await SecureStore.setItemAsync(key, value, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    } catch {
      // Ignore oversized SecureStore write errors gracefully; in-memory state remains intact
    }
  },
  async deleteItem(key: string): Promise<void> {
    webDraftMemory.delete(key);
    if (Platform.OS === "web") return;
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Ignore
    }
  },
};
