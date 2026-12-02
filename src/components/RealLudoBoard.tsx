import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { getLudoMuted, ludoSounds, setLudoMuted } from "../services/ludoSounds";

const { width: SCREEN_W } = Dimensions.get("window");
const BOARD_SIZE = Math.min(SCREEN_W - 18, 384);
const CELL = BOARD_SIZE / 15;

// 52-cell clockwise outer Ludo ring [row, col] starting from Red's start (13, 6)
const RING: [number, number][] = [
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0],
  [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7],
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14],
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7],
  [14, 6],
];

const STAR_GLOBAL = new Set([8, 21, 34, 47]);

const RED_HOME_PATH: [number, number][] = [
  [13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [7.6, 7],
];
const YELLOW_HOME_PATH: [number, number][] = [
  [1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6.4, 7],
];

const RED_YARD_SLOTS: [number, number][] = [
  [10.7, 1.7], [10.7, 3.3], [12.3, 1.7], [12.3, 3.3],
];
const YELLOW_YARD_SLOTS: [number, number][] = [
  [1.7, 10.7], [1.7, 12.3], [3.3, 10.7], [3.3, 12.3],
];

const QUICK_CHATS = ["هلا 👋", "حظ موفق 🎲", "ضربة قوية 💥", "ههه 😂", "أحسنت 👏"];

function getTokenCoord(side: "host" | "guest", idx: number, step: number): [number, number] {
  if (step <= 0) {
    return side === "host" ? RED_YARD_SLOTS[idx] : YELLOW_YARD_SLOTS[idx];
  }
  if (step <= 51) {
    const offset = side === "host" ? 0 : 26;
    const g = (offset + step - 1) % 52;
    return RING[g];
  }
  const hIdx = Math.min(5, step - 52);
  return side === "host" ? RED_HOME_PATH[hIdx] : YELLOW_HOME_PATH[hIdx];
}

function DiceFace({ value }: { value: number }) {
  const pipsMap: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const active = new Set(pipsMap[value] || [4]);
  return (
    <View style={styles.diceBox}>
      {Array.from({ length: 9 }, (_, i) => (
        <View key={i} style={styles.diceSlot}>
          {active.has(i) && <View style={styles.dicePip} />}
        </View>
      ))}
    </View>
  );
}

export interface LudoChatMsg {
  id: string;
  isHost: boolean;
  text: string;
  ts?: number;
}

interface RealLudoBoardProps {
  hostTokens: number[];
  guestTokens: number[];
  turn: "host" | "guest";
  lastRoll: number;
  rollReady: boolean;
  lastLog?: string;
  isHost: boolean;
  theme: any;
  hostLabel?: string;
  guestLabel?: string;
  chat?: LudoChatMsg[];
  onSendChat?: (text: string) => void;
  onRoll: () => void;
  onMoveToken: (tokenIdx: number) => void;
  onForfeit?: () => void;
  forfeitLabel?: string;
  onExitFullscreen?: () => void;
}

export default function RealLudoBoard({
  hostTokens,
  guestTokens,
  turn,
  lastRoll,
  rollReady,
  lastLog,
  isHost,
  theme,
  hostLabel = "الأحمر",
  guestLabel = "الأصفر",
  chat = [],
  onSendChat,
  onRoll,
  onMoveToken,
  onForfeit,
  forfeitLabel = "🏳️ انسحاب",
  onExitFullscreen,
}: RealLudoBoardProps) {
  const myTurn = (isHost && turn === "host") || (!isHost && turn === "guest");
  const myTokens = isHost ? hostTokens : guestTokens;

  const [muted, setMuted] = useState(getLudoMuted());
  const [chatText, setChatText] = useState("");
  const [eventBanner, setEventBanner] = useState<string | null>(null);
  const chatScrollRef = useRef<ScrollView>(null);

  // Animated display tokens for step-by-step hopping
  const [dispHost, setDispHost] = useState<number[]>(hostTokens);
  const [dispGuest, setDispGuest] = useState<number[]>(guestTokens);
  const prevHostRef = useRef<number[]>(hostTokens);
  const prevGuestRef = useRef<number[]>(guestTokens);
  const prevRollKeyRef = useRef<string>("");
  const prevLogRef = useRef<string>("");
  const prevChatLenRef = useRef<number>(chat.length);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const diceSpin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.24, duration: 480, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 480, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  useEffect(() => {
    const key = `${lastRoll}_${rollReady}_${turn}`;
    if (lastRoll > 0 && prevRollKeyRef.current !== key) {
      prevRollKeyRef.current = key;
      diceSpin.setValue(0);
      Animated.timing(diceSpin, { toValue: 1, duration: 320, useNativeDriver: true }).start();
      if (rollReady) ludoSounds.dice();
    }
  }, [lastRoll, rollReady, turn, diceSpin]);

  // Sound cues + floating celebration banner for captures, reaching crown, and winning
  useEffect(() => {
    if (!lastLog || lastLog === prevLogRef.current) return;
    prevLogRef.current = lastLog;
    if (lastLog.includes("فزت") || lastLog.includes("🏆")) {
      ludoSounds.win();
      setEventBanner("🏆 مبروك الفوز!");
    } else if (lastLog.includes("أكلت")) {
      ludoSounds.capture();
      setEventBanner("💥 أكلت حجر الخصم!");
    } else if (lastLog.includes("التاج")) {
      ludoSounds.home();
      setEventBanner("👑 وصل للتاج!");
    } else {
      return;
    }
    const t = setTimeout(() => setEventBanner(null), 2100);
    return () => clearTimeout(t);
  }, [lastLog]);

  // Chat sound + auto-scroll
  useEffect(() => {
    if (chat.length > prevChatLenRef.current) {
      const newest = chat[chat.length - 1];
      if (newest && newest.isHost !== isHost) ludoSounds.chat();
      setTimeout(() => chatScrollRef.current?.scrollToEnd({ animated: true }), 60);
    }
    prevChatLenRef.current = chat.length;
  }, [chat.length, isHost]);

  // Step-by-step hop animation + step sound
  useEffect(() => {
    const prev = prevHostRef.current;
    prevHostRef.current = [...hostTokens];
    const changedIdx = hostTokens.findIndex((v, i) => v > (prev[i] ?? 0) && (prev[i] ?? 0) > 0);
    if (changedIdx === -1) {
      setDispHost(hostTokens);
      return;
    }
    let step = prev[changedIdx];
    const target = hostTokens[changedIdx];
    const timer = setInterval(() => {
      step += 1;
      ludoSounds.step();
      setDispHost((cur) => {
        const next = [...cur];
        next[changedIdx] = Math.min(step, target);
        return next;
      });
      if (step >= target) clearInterval(timer);
    }, 115);
    return () => clearInterval(timer);
  }, [JSON.stringify(hostTokens)]);

  useEffect(() => {
    const prev = prevGuestRef.current;
    prevGuestRef.current = [...guestTokens];
    const changedIdx = guestTokens.findIndex((v, i) => v > (prev[i] ?? 0) && (prev[i] ?? 0) > 0);
    if (changedIdx === -1) {
      setDispGuest(guestTokens);
      return;
    }
    let step = prev[changedIdx];
    const target = guestTokens[changedIdx];
    const timer = setInterval(() => {
      step += 1;
      ludoSounds.step();
      setDispGuest((cur) => {
        const next = [...cur];
        next[changedIdx] = Math.min(step, target);
        return next;
      });
      if (step >= target) clearInterval(timer);
    }, 115);
    return () => clearInterval(timer);
  }, [JSON.stringify(guestTokens)]);

  const canMoveIdx = (idx: number) => {
    if (!myTurn || !rollReady) return false;
    const pos = myTokens[idx];
    if (pos === 57) return false;
    if (pos === 0) return lastRoll === 6;
    return pos + lastRoll <= 57;
  };

  // Precompute 15x15 track cells
  const trackCells = useMemo(() => {
    const cells: { r: number; c: number; bg: string; star?: boolean; arrow?: string }[] = [];
    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        const inYard = (r < 6 && c < 6) || (r < 6 && c > 8) || (r > 8 && c < 6) || (r > 8 && c > 8);
        const inCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;
        if (inYard || inCenter) continue;

        let bg = "#F8FAFC";
        let star = false;
        let arrow = "";

        if (c === 7 && r >= 9 && r <= 13) bg = "#FCA5A5";
        else if (c === 7 && r >= 1 && r <= 5) bg = "#FDE047";
        else if (r === 7 && c >= 1 && c <= 5) bg = "#86EFAC";
        else if (r === 7 && c >= 9 && c <= 13) bg = "#93C5FD";

        if (r === 13 && c === 6) { bg = "#EF4444"; arrow = "▲"; }
        else if (r === 6 && c === 1) { bg = "#22C55E"; arrow = "▶"; }
        else if (r === 1 && c === 8) { bg = "#EAB308"; arrow = "▼"; }
        else if (r === 8 && c === 13) { bg = "#3B82F6"; arrow = "◀"; }

        const ringIdx = RING.findIndex(([rr, cc]) => rr === r && cc === c);
        if (ringIdx !== -1 && STAR_GLOBAL.has(ringIdx)) {
          star = true;
          bg = "#E2E8F0";
        }
        cells.push({ r, c, bg, star, arrow });
      }
    }
    return cells;
  }, []);

  const allTokens = useMemo(() => {
    const list: { side: "host" | "guest"; idx: number; coord: [number, number] }[] = [];
    dispHost.forEach((step, idx) => list.push({ side: "host", idx, coord: getTokenCoord("host", idx, step) }));
    dispGuest.forEach((step, idx) => list.push({ side: "guest", idx, coord: getTokenCoord("guest", idx, step) }));
    return list;
  }, [dispHost, dispGuest]);

  const diceRotate = diceSpin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    setLudoMuted(next);
  }

  function handleSend(msg?: string) {
    const clean = (msg ?? chatText).trim();
    if (!clean || !onSendChat) return;
    if (!msg) setChatText("");
    onSendChat(clean);
  }

  return (
    <Modal
      visible
      animationType="fade"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={() => (onExitFullscreen ? onExitFullscreen() : onForfeit?.())}
    >
      <LinearGradient colors={["#090D1A", "#05070E", "#0B1120"]} style={styles.fullRoot}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {/* Full-Screen Top Bar */}
          <View style={styles.topBar}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TouchableOpacity
                onPress={onExitFullscreen || onForfeit}
                style={styles.iconPill}
              >
                <Ionicons name="close" size={18} color="#FCA5A5" />
                <Text style={{ color: "#FCA5A5", fontSize: 11.5, fontWeight: "900" }}>
                  {onExitFullscreen ? "خروج" : forfeitLabel}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={toggleMute} style={styles.soundPill}>
                <Ionicons name={muted ? "volume-mute" : "volume-high"} size={18} color="#F5C451" />
              </TouchableOpacity>
            </View>

            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 15 }}>🎲 لودو كلاسيك 👑</Text>
              <Text style={{ color: myTurn ? "#34D399" : "#94A3B8", fontWeight: "800", fontSize: 11 }}>
                {myTurn ? "دورك الآن!" : "انتظر دور الخصم..."}
              </Text>
            </View>
          </View>

          {/* Players HUD */}
          <View style={styles.headerRow}>
            <View style={[styles.playerBadge, { borderColor: turn === "host" ? "#EF4444" : "rgba(255,255,255,0.1)", backgroundColor: "rgba(239,68,68,0.16)" }]}>
              <Text style={{ color: "#FCA5A5", fontWeight: "900", fontSize: 12.5 }}>🔴 {hostLabel}</Text>
              <Text style={{ color: "#fff", fontSize: 10.5, fontWeight: "800" }}>{dispHost.filter((p) => p === 57).length}/4 👑</Text>
            </View>

            <View style={styles.logPill}>
              <Text style={{ color: "#FDE68A", fontSize: 11, fontWeight: "800", textAlign: "center" }} numberOfLines={2}>
                {lastLog || "اضغط على النرد للبدء"}
              </Text>
            </View>

            <View style={[styles.playerBadge, { borderColor: turn === "guest" ? "#EAB308" : "rgba(255,255,255,0.1)", backgroundColor: "rgba(234,179,8,0.16)" }]}>
              <Text style={{ color: "#FDE047", fontWeight: "900", fontSize: 12.5 }}>🟡 {guestLabel}</Text>
              <Text style={{ color: "#fff", fontSize: 10.5, fontWeight: "800" }}>{dispGuest.filter((p) => p === 57).length}/4 👑</Text>
            </View>
          </View>

          {/* 15x15 Classic Ludo Board */}
          <View style={{ alignItems: "center", justifyContent: "center" }}>
            <View style={styles.board}>
              {trackCells.map((cell) => (
                <View
                  key={`${cell.r}_${cell.c}`}
                  style={[
                    styles.cell,
                    {
                      top: cell.r * CELL,
                      left: cell.c * CELL,
                      backgroundColor: cell.bg,
                    },
                  ]}
                >
                  {cell.star ? <Text style={{ fontSize: CELL * 0.62, color: "#475569", fontWeight: "900" }}>★</Text> : null}
                  {cell.arrow ? <Text style={{ fontSize: CELL * 0.55, color: "#fff", fontWeight: "900" }}>{cell.arrow}</Text> : null}
                </View>
              ))}

              {/* 4 Corner Yards */}
              <View style={[styles.yard, { top: 0, left: 0, backgroundColor: "#22C55E" }]}>
                <View style={styles.yardInner}>
                  {[0, 1, 2, 3].map((i) => <View key={i} style={[styles.yardDot, { borderColor: "#22C55E" }]} />)}
                </View>
              </View>
              <View style={[styles.yard, { top: 0, left: 9 * CELL, backgroundColor: "#EAB308" }]}>
                <View style={styles.yardInner} />
              </View>
              <View style={[styles.yard, { top: 9 * CELL, left: 0, backgroundColor: "#EF4444" }]}>
                <View style={styles.yardInner} />
              </View>
              <View style={[styles.yard, { top: 9 * CELL, left: 9 * CELL, backgroundColor: "#3B82F6" }]}>
                <View style={styles.yardInner}>
                  {[0, 1, 2, 3].map((i) => <View key={i} style={[styles.yardDot, { borderColor: "#3B82F6" }]} />)}
                </View>
              </View>

              {/* 4-Color Luxury Center Crown Home */}
              <View style={styles.centerHome}>
                <View style={[styles.centerCorner, { top: 0, left: 0, backgroundColor: "rgba(34,197,94,0.35)" }]} />
                <View style={[styles.centerCorner, { top: 0, right: 0, backgroundColor: "rgba(234,179,8,0.35)" }]} />
                <View style={[styles.centerCorner, { bottom: 0, left: 0, backgroundColor: "rgba(239,68,68,0.35)" }]} />
                <View style={[styles.centerCorner, { bottom: 0, right: 0, backgroundColor: "rgba(59,130,246,0.35)" }]} />
                <Text style={{ fontSize: CELL * 1.45, zIndex: 2 }}>👑</Text>
              </View>

              {eventBanner && (
                <View style={styles.eventBanner} pointerEvents="none">
                  <Text style={{ color: "#111", fontWeight: "900", fontSize: 15 }}>{eventBanner}</Text>
                </View>
              )}

              {/* Yard circles */}
              {RED_YARD_SLOTS.map(([r, c], i) => (
                <View
                  key={`ry_${i}`}
                  style={[styles.yardSlotCircle, { top: r * CELL - CELL * 0.52, left: c * CELL - CELL * 0.52, borderColor: "#DC2626" }]}
                />
              ))}
              {YELLOW_YARD_SLOTS.map(([r, c], i) => (
                <View
                  key={`yy_${i}`}
                  style={[styles.yardSlotCircle, { top: r * CELL - CELL * 0.52, left: c * CELL - CELL * 0.52, borderColor: "#CA8A04" }]}
                />
              ))}

              {/* Movable Tokens */}
              {allTokens.map((t, listIdx) => {
                const isMine = (isHost && t.side === "host") || (!isHost && t.side === "guest");
                const movable = isMine && canMoveIdx(t.idx);
                const sameCellBefore = allTokens
                  .slice(0, listIdx)
                  .filter((o) => Math.abs(o.coord[0] - t.coord[0]) < 0.1 && Math.abs(o.coord[1] - t.coord[1]) < 0.1).length;
                const dx = sameCellBefore ? ((sameCellBefore % 2 === 0 ? -1 : 1) * CELL * 0.18) : 0;
                const dy = sameCellBefore > 1 ? -CELL * 0.18 : 0;

                const top = t.coord[0] * CELL + CELL * 0.08 + dy;
                const left = t.coord[1] * CELL + CELL * 0.08 + dx;
                const bg = t.side === "host" ? "#EF4444" : "#FACC15";
                const ringColor = t.side === "host" ? "#7F1D1D" : "#854D0E";

                return (
                  <Animated.View
                    key={`${t.side}_${t.idx}`}
                    style={[
                      styles.tokenWrap,
                      {
                        top,
                        left,
                        zIndex: movable ? 30 : 15,
                        transform: [{ scale: movable ? pulseAnim : 1 }],
                      },
                    ]}
                  >
                    <TouchableOpacity
                      disabled={!movable}
                      onPress={() => onMoveToken(t.idx)}
                      activeOpacity={0.7}
                      style={[
                        styles.tokenPiece,
                        {
                          backgroundColor: bg,
                          borderColor: movable ? "#FFFFFF" : ringColor,
                          borderWidth: movable ? 2.5 : 1.8,
                          shadowColor: movable ? "#FFFFFF" : "#000",
                          shadowOpacity: movable ? 0.95 : 0.45,
                          shadowRadius: movable ? 6 : 3,
                          elevation: movable ? 8 : 3,
                        },
                      ]}
                    >
                      <View style={[styles.tokenInnerDot, { backgroundColor: t.side === "host" ? "#FECACA" : "#FEF9C3" }]} />
                    </TouchableOpacity>
                  </Animated.View>
                );
              })}
            </View>
          </View>

          {/* Dice Action Bar + Quick Auto-Move when 1 valid token */}
          <View style={[styles.diceBar, { flexDirection: "row-reverse", gap: 8, alignItems: "center" }]}>
            <TouchableOpacity
              disabled={!myTurn || rollReady}
              onPress={onRoll}
              activeOpacity={0.82}
              style={[
                styles.rollBtn,
                {
                  flex: 1,
                  backgroundColor: myTurn && !rollReady ? theme.primary : "#1E293B",
                  opacity: myTurn && !rollReady ? 1 : 0.6,
                },
              ]}
            >
              <Animated.View style={{ transform: [{ rotate: diceRotate }] }}>
                {lastRoll > 0 ? <DiceFace value={lastRoll} /> : <Text style={{ fontSize: 22 }}>🎲</Text>}
              </Animated.View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ color: myTurn && !rollReady ? theme.btnText : "#F8FAFC", fontWeight: "900", fontSize: 13.5 }}>
                  {myTurn ? (rollReady ? `اختر حجراً (${lastRoll})` : "ارمِ النرد الآن!") : "انتظر دور الخصم"}
                </Text>
                <Text style={{ color: myTurn && !rollReady ? theme.btnText : "#94A3B8", fontSize: 10.5, fontWeight: "700" }}>
                  {rollReady ? "اضغط على الحجر المضيء على اللوحة" : "الرقم 6 يخرج حجراً من القاعدة"}
                </Text>
              </View>
            </TouchableOpacity>
            {myTurn && rollReady && (() => {
              const valid = [0, 1, 2, 3].filter((i) => canMoveIdx(i));
              if (valid.length === 0) return null;
              return (
                <TouchableOpacity
                  onPress={() => onMoveToken(valid[0])}
                  style={styles.quickMoveBtn}
                >
                  <Text style={{ color: "#111", fontWeight: "900", fontSize: 12 }}>⚡ تحريك</Text>
                </TouchableOpacity>
              );
            })()}
          </View>

          {/* Opponent Live Chat Panel */}
          <View style={styles.chatPanel}>
            <ScrollView
              ref={chatScrollRef}
              style={styles.chatMessages}
              contentContainerStyle={{ gap: 4, paddingVertical: 4 }}
              showsVerticalScrollIndicator={false}
            >
              {chat.length === 0 ? (
                <Text style={{ color: "#64748B", fontSize: 11, textAlign: "center" }}>
                  💬 أرسل رسالة أو تحية للخصم أثناء اللعب!
                </Text>
              ) : (
                chat.slice(-15).map((m) => {
                  const mine = m.isHost === isHost;
                  return (
                    <View
                      key={m.id}
                      style={[
                        styles.chatBubble,
                        {
                          alignSelf: mine ? "flex-end" : "flex-start",
                          backgroundColor: mine ? "rgba(245,196,81,0.22)" : "rgba(56,189,248,0.18)",
                          borderColor: mine ? "rgba(245,196,81,0.45)" : "rgba(56,189,248,0.4)",
                        },
                      ]}
                    >
                      <Text style={{ color: mine ? "#FDE68A" : "#BAE6FD", fontSize: 11.5, fontWeight: "800" }}>
                        {mine ? "أنت: " : `${isHost ? guestLabel : hostLabel}: `}
                        <Text style={{ color: "#fff", fontWeight: "600" }}>{m.text}</Text>
                      </Text>
                    </View>
                  );
                })
              )}
            </ScrollView>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingBottom: 4 }}>
              {QUICK_CHATS.map((q) => (
                <TouchableOpacity key={q} onPress={() => handleSend(q)} style={styles.quickChip}>
                  <Text style={{ color: "#FDE68A", fontSize: 11, fontWeight: "800" }}>{q}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.chatInputRow}>
              <TouchableOpacity onPress={() => handleSend()} style={styles.chatSendBtn}>
                <Ionicons name="send" size={16} color="#111" />
              </TouchableOpacity>
              <TextInput
                value={chatText}
                onChangeText={setChatText}
                placeholder="اكتب رسالة للخصم..."
                placeholderTextColor="#64748B"
                style={styles.chatInput}
                returnKeyType="send"
                onSubmitEditing={() => handleSend()}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </LinearGradient>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fullRoot: {
    flex: 1,
    paddingTop: Platform.OS === "ios" ? 50 : 34,
    paddingBottom: Platform.OS === "ios" ? 22 : 12,
    paddingHorizontal: 9,
    justifyContent: "space-between",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    marginBottom: 4,
  },
  iconPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(239,68,68,0.16)",
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.4)",
  },
  soundPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(245,196,81,0.16)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.4)",
  },
  headerRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    marginBottom: 4,
  },
  playerBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    minWidth: 80,
  },
  logPill: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  board: {
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    backgroundColor: "#0F172A",
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#F5C451",
    position: "relative",
  },
  cell: {
    position: "absolute",
    width: CELL,
    height: CELL,
    borderWidth: 0.5,
    borderColor: "rgba(15,23,42,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  yard: {
    position: "absolute",
    width: CELL * 6,
    height: CELL * 6,
    padding: CELL * 0.85,
    borderWidth: 0.5,
    borderColor: "rgba(0,0,0,0.25)",
  },
  yardInner: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-evenly",
    padding: CELL * 0.4,
  },
  yardDot: {
    width: CELL * 1.15,
    height: CELL * 1.15,
    borderRadius: CELL * 0.6,
    borderWidth: 2,
    backgroundColor: "#F1F5F9",
    margin: CELL * 0.15,
  },
  yardSlotCircle: {
    position: "absolute",
    width: CELL * 1.04,
    height: CELL * 1.04,
    borderRadius: CELL * 0.52,
    borderWidth: 2,
    backgroundColor: "#F8FAFC",
    zIndex: 4,
  },
  centerHome: {
    position: "absolute",
    top: CELL * 6,
    left: CELL * 6,
    width: CELL * 3,
    height: CELL * 3,
    backgroundColor: "#1E293B",
    borderWidth: 1.5,
    borderColor: "#F5C451",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  centerCorner: {
    position: "absolute",
    width: "50%",
    height: "50%",
  },
  eventBanner: {
    position: "absolute",
    top: "42%",
    alignSelf: "center",
    backgroundColor: "#F5C451",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    zIndex: 50,
    shadowColor: "#000",
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 10,
  },
  quickMoveBtn: {
    backgroundColor: "#34D399",
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  tokenWrap: {
    position: "absolute",
    width: CELL * 0.84,
    height: CELL * 0.84,
  },
  tokenPiece: {
    width: "100%",
    height: "100%",
    borderRadius: CELL * 0.45,
    alignItems: "center",
    justifyContent: "center",
  },
  tokenInnerDot: {
    width: "42%",
    height: "42%",
    borderRadius: 99,
  },
  diceBar: {
    marginTop: 6,
  },
  rollBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  diceBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#0F172A",
    padding: 4,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  diceSlot: {
    width: "33.33%",
    height: "33.33%",
    alignItems: "center",
    justifyContent: "center",
  },
  dicePip: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: "#0F172A",
  },
  chatPanel: {
    marginTop: 6,
    backgroundColor: "rgba(15,23,42,0.86)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.28)",
    padding: 8,
    gap: 5,
  },
  chatMessages: {
    maxHeight: 68,
  },
  chatBubble: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    maxWidth: "88%",
  },
  quickChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(245,196,81,0.14)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.3)",
  },
  chatInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  chatInput: {
    flex: 1,
    backgroundColor: "#0B1120",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    color: "#fff",
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 12,
    textAlign: "right",
  },
  chatSendBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F5C451",
    alignItems: "center",
    justifyContent: "center",
  },
});
