import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "ia_mobile_session_token";
const API_URL_KEY = "ia_mobile_api_base_url";

// In-memory fallback ONLY on web preview (never ordinary disk/localStorage cache for credentials!)
let webMemoryToken: string | null = null;
let webMemoryApiUrl: string | null = null;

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
