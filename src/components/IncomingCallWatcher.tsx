import React, { useEffect, useRef, useState } from "react";
import { Animated, AppState, Image, Modal, Pressable, StyleSheet, Text, Vibration, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "../store/AppContext";
import { declineCall, fetchIncomingCall, IncomingCall, subscribeInAppCallUrl } from "../services/calls";
import InAppWebStageModal from "./InAppWebStageModal";

const POLL_MS = 4000;

/** Polls for incoming calls and hosts the in-app WebRTC call screen (zero external browser). */
export default function IncomingCallWatcher() {
  const { token } = useApp();
  const [call, setCall] = useState<IncomingCall | null>(null);
  const [activeCallUrl, setActiveCallUrl] = useState<string | null>(null);
  const handledRef = useRef<Set<string>>(new Set());
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    return subscribeInAppCallUrl((url) => {
      setActiveCallUrl(url);
    });
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    let timer: ReturnType<typeof setInterval> | null = null;

    const check = async () => {
      try {
        const c = await fetchIncomingCall(token);
        if (!active) return;
        if (c && !handledRef.current.has(c.callId)) setCall(c);
        if (!c) setCall(null);
      } catch {
        // network hiccup: keep current state
      }
    };
    const start = () => {
      if (timer) return;
      void check();
      timer = setInterval(check, POLL_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };

    start();
    const sub = AppState.addEventListener("change", (s) => (s === "active" ? start() : stop()));
    return () => {
      active = false;
      stop();
      sub.remove();
    };
  }, [token]);

  useEffect(() => {
    if (!call) {
      Vibration.cancel();
      return;
    }
    Vibration.vibrate([0, 700, 500, 700, 1200], true);
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1400, useNativeDriver: true })
    );
    loop.start();
    const timeout = setTimeout(() => setCall(null), 45_000);
    return () => {
      Vibration.cancel();
      loop.stop();
      pulse.setValue(0);
      clearTimeout(timeout);
    };
  }, [call?.callId]);

  const accept = () => {
    if (!call) return;
    handledRef.current.add(call.callId);
    const url = call.joinUrl;
    setCall(null);
    setActiveCallUrl(url);
  };
  const decline = async () => {
    if (!call) return;
    handledRef.current.add(call.callId);
    const id = call.callId;
    setCall(null);
    if (token) await declineCall(token, id);
  };

  if (!call) {
    return (
      <InAppWebStageModal
        visible={Boolean(activeCallUrl)}
        url={activeCallUrl}
        onClose={() => setActiveCallUrl(null)}
      />
    );
  }

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] });

  return (
    <Modal visible transparent={false} animationType="fade" onRequestClose={decline}>
      <LinearGradient colors={["#2a1f45", "#0d0a18", "#07070c"]} style={styles.root}>
        <Text style={styles.brand}>SHAHINAZ 👑</Text>
        <Text style={styles.kind}>
          {call.type === "video" ? "🎥 مكالمة فيديو واردة" : "📞 مكالمة صوتية واردة"}
        </Text>

        <View style={styles.avatarWrap}>
          <Animated.View style={[styles.ring, { transform: [{ scale: ringScale }], opacity: ringOpacity }]} />
          {call.callerAvatar ? (
            <Image source={{ uri: call.callerAvatar }} style={styles.avatar} />
          ) : (
            <LinearGradient colors={["#F5C451", "#B45309"]} style={styles.avatar}>
              <Text style={styles.initial}>{call.callerName.trim().charAt(0)}</Text>
            </LinearGradient>
          )}
        </View>
        <Text style={styles.name}>{call.callerName}</Text>
        <Text style={styles.sub}>يتصل بك الآن...</Text>

        <View style={styles.actions}>
          <View style={styles.actionCol}>
            <Pressable onPress={decline} style={[styles.actionBtn, { backgroundColor: "#EF4444" }]}>
              <Ionicons name="call" size={30} color="#fff" style={{ transform: [{ rotate: "135deg" }] }} />
            </Pressable>
            <Text style={styles.actionLbl}>رفض</Text>
          </View>
          <View style={styles.actionCol}>
            <Pressable onPress={accept} style={[styles.actionBtn, { backgroundColor: "#22C55E" }]}>
              <Ionicons name={call.type === "video" ? "videocam" : "call"} size={30} color="#fff" />
            </Pressable>
            <Text style={styles.actionLbl}>رد</Text>
          </View>
        </View>
      </LinearGradient>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  brand: { position: "absolute", top: 48, color: "#F5C451", fontWeight: "900", letterSpacing: 2, fontSize: 13 },
  kind: { color: "#cbd5e1", fontSize: 15, fontWeight: "800", marginBottom: 34 },
  avatarWrap: { width: 140, height: 140, alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", width: 140, height: 140, borderRadius: 70, borderWidth: 2, borderColor: "#F5C451" },
  avatar: { width: 130, height: 130, borderRadius: 65, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "rgba(255,255,255,0.15)" },
  initial: { fontSize: 52, fontWeight: "900", color: "#1a1205" },
  name: { color: "#fff", fontSize: 28, fontWeight: "900", marginTop: 22 },
  sub: { color: "#94a3b8", fontSize: 14, marginTop: 6 },
  actions: { position: "absolute", bottom: 70, flexDirection: "row", gap: 90 },
  actionCol: { alignItems: "center", gap: 8 },
  actionBtn: { width: 74, height: 74, borderRadius: 37, alignItems: "center", justifyContent: "center", elevation: 8 },
  actionLbl: { color: "#e2e8f0", fontWeight: "800", fontSize: 13 },
});
