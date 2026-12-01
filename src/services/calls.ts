import { Alert } from "react-native";
import { apiFetch } from "./api";

export type CallKind = "audio" | "video";

type StageListener = (url: string) => void;
const stageListeners = new Set<StageListener>();

export function subscribeInAppCallUrl(fn: StageListener) {
  stageListeners.add(fn);
  return () => {
    stageListeners.delete(fn);
  };
}

export function openCallInsideApp(url: string) {
  stageListeners.forEach((fn) => fn(url));
}

/** Starts a real voice/video call inside SHAHINAZ (no external browser). */
export async function startCall(token: string | null, calleeId: string, type: CallKind): Promise<boolean> {
  if (!token) {
    Alert.alert("تسجيل الدخول مطلوب", "سجّل الدخول بحسابك السحابي لإجراء المكالمات.");
    return false;
  }
  if (!calleeId || calleeId.startsWith("u_")) {
    Alert.alert("غير متاح", "المكالمات متاحة فقط مع الأعضاء المسجلين في سحابة SHAHINAZ.");
    return false;
  }
  try {
    const res = await apiFetch<{ ok: boolean; joinUrl: string }>("/api/calls", token, {
      method: "POST",
      body: JSON.stringify({ calleeId, type }),
    });
    if (!res?.joinUrl) throw new Error("تعذر بدء المكالمة");
    openCallInsideApp(res.joinUrl);
    return true;
  } catch (err) {
    Alert.alert("تعذر الاتصال", err instanceof Error ? err.message : "حاول مرة أخرى");
    return false;
  }
}

export interface IncomingCall {
  callId: string;
  type: CallKind;
  callerId: string;
  callerName: string;
  callerAvatar: string;
  createdAt: number;
  joinUrl: string;
}

export async function fetchIncomingCall(token: string): Promise<IncomingCall | null> {
  const res = await apiFetch<{ ok: boolean; call: IncomingCall | null }>("/api/calls/incoming", token);
  return res?.call ?? null;
}

export async function declineCall(token: string, callId: string) {
  await apiFetch(`/api/calls/${callId}/decline`, token, { method: "POST" }).catch(() => {});
}
