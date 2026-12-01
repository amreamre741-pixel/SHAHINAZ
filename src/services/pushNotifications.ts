import { AppState, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { apiFetch } from "./api";

const EAS_PROJECT_ID = "c5558cb5-f819-4663-83eb-ee9c1963a68c";

Notifications.setNotificationHandler({
  handleNotification: async () => {
    const isForeground = AppState.currentState === "active";
    return {
      shouldShowAlert: !isForeground,
      shouldPlaySound: !isForeground,
      shouldSetBadge: !isForeground,
    };
  },
});

export async function registerForPushNotifications(authToken: string | null) {
  if (Platform.OS === "web" || !authToken) return;
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "SHAHINAZ Notifications",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 200, 250],
        lightColor: "#F5C451",
        sound: "default",
      });
    }

    const { status: existing } = await Notifications.getPermissionsAsync();
    let finalStatus = existing;
    if (existing !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== "granted") return;

    const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId: EAS_PROJECT_ID }).catch(() => null);
    if (tokenRes?.data) {
      await apiFetch("/api/notifications/push-token", authToken, {
        method: "POST",
        body: JSON.stringify({ token: tokenRes.data }),
      }).catch(() => {});
    }
  } catch {
    // non-fatal on simulators or web
  }
}

export async function showLocalSystemNotification(title: string, body: string) {
  if (Platform.OS === "web" || AppState.currentState === "active") return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: "default",
      },
      trigger: null,
    });
  } catch {
    // ignore if permission not granted
  }
}
