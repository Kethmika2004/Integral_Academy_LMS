// Mobile Expo Push client (Expo SDK 52 — compatible with Android FCM v1 & iOS APNs via EAS dev builds).
// - Requests OS notification permission cleanly and returns { granted: false } if declined.
// - Obtains real ExponentPushToken[...] when EAS projectId is configured in a dev/production build,
//   or falls back cleanly to a local simulated endpoint during local LAN / Expo Go testing.
// - Listens for OS token rotation and notification tap responses (opening exact group + notice).

import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export type MobilePushRegistration =
  | {
      granted: true;
      platform: "android" | "ios" | "web";
      endpoint: string;
      isRealExpoToken: boolean;
    }
  | {
      granted: false;
      reason: "denied" | "unsupported";
    };

export async function registerForMobileBatchPush(
  deviceId: string,
): Promise<MobilePushRegistration> {
  const platform: "android" | "ios" | "web" =
    Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web";
  const safeDev = deviceId || `mob_${platform}_local`;

  if (Platform.OS === "web") {
    return {
      granted: true,
      platform: "web",
      endpoint: `expo-local://web/${safeDev}`,
      isRealExpoToken: false,
    };
  }

  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("batch-notices", {
        name: "Batch Notices",
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    const current = await Notifications.getPermissionsAsync();
    let finalStatus = current.status;
    if (finalStatus !== "granted") {
      const asked = await Notifications.requestPermissionsAsync();
      finalStatus = asked.status;
    }
    if (finalStatus !== "granted") {
      return { granted: false, reason: "denied" };
    }

    const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
    const easProjectId = extra?.eas?.projectId || Constants.easConfig?.projectId || "";
    if (easProjectId) {
      const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId: easProjectId });
      if (tokenRes?.data) {
        return {
          granted: true,
          platform,
          endpoint: tokenRes.data,
          isRealExpoToken: true,
        };
      }
    }

    // Local dev / Expo Go without EAS projectId: register deterministic local endpoint
    return {
      granted: true,
      platform,
      endpoint: `expo-local://${platform}/${safeDev}`,
      isRealExpoToken: false,
    };
  } catch {
    return {
      granted: true,
      platform,
      endpoint: `expo-local://${platform}/${safeDev}`,
      isRealExpoToken: false,
    };
  }
}

export function extractNoticeFromNotificationData(data: Record<string, unknown> | undefined): {
  groupId?: number;
  noticeId?: number;
  jobId?: number;
} {
  if (!data || typeof data !== "object") return {};
  const g = Number(data["groupId"]);
  const m = Number(data["messageId"]);
  const j = Number(data["jobId"]);
  return {
    ...(Number.isSafeInteger(g) && g > 0 ? { groupId: g } : {}),
    ...(Number.isSafeInteger(m) && m > 0 ? { noticeId: m } : {}),
    ...(Number.isSafeInteger(j) && j > 0 ? { jobId: j } : {}),
  };
}

export function subscribeMobileNotificationTaps(
  onOpenNotice: (target: { groupId: number; noticeId?: number; jobId?: number }) => void,
): () => void {
  if (Platform.OS === "web") return () => {};

  const handleResponse = (res: Notifications.NotificationResponse | null) => {
    const raw = res?.notification?.request?.content?.data as Record<string, unknown> | undefined;
    const target = extractNoticeFromNotificationData(raw);
    if (target.groupId) {
      onOpenNotice({
        groupId: target.groupId,
        ...(target.noticeId ? { noticeId: target.noticeId } : {}),
        ...(target.jobId ? { jobId: target.jobId } : {}),
      });
    }
  };

  void Notifications.getLastNotificationResponseAsync().then(handleResponse).catch(() => {});
  const sub = Notifications.addNotificationResponseReceivedListener(handleResponse);
  return () => sub.remove();
}

export function subscribeMobilePushTokenChanges(
  onNewToken: (token: string) => void,
): () => void {
  if (Platform.OS === "web") return () => {};
  const sub = Notifications.addPushTokenListener((ev) => {
    if (typeof ev?.data === "string" && ev.data) {
      onNewToken(ev.data);
    }
  });
  return () => sub.remove();
}
