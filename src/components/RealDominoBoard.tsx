import React, { useEffect, useRef, useState } from "react";
import {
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
import { gameSounds, getLudoMuted, setLudoMuted } from "../services/ludoSounds";

const PIP_MAP: Record<number, number[]> = {
  0: [],
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function PipHalf({ value, size = 26, dark = false }: { value: number; size?: number; dark?: boolean }) {
  const active = new Set(PIP_MAP[value] || []);
  const dotSize = Math.max(4, Math.round(size * 0.2));
  const pipColor = value === 6 ? "#DC2626" : value === 5 ? "#2563EB" : value === 1 ? "#D97706" : dark ? "#F8FAFC" : "#0F172A";
  return (
    <View style={{ width: size, height: size, flexDirection: "row", flexWrap: "wrap", padding: 2 }}>
      {Array.from({ length: 9 }, (_, i) => (
        <View key={i} style={{ width: "33.33%", height: "33.33%", alignItems: "center", justifyContent: "center" }}>
          {active.has(i) && (
            <View style={{ width: dotSize, height: dotSize, borderRadius: dotSize / 2, backgroundColor: pipColor }} />
          )}
        </View>
      ))}
    </View>
  );
}

function DominoTile({
  a,
  b,
  vertical = true,
  size = 28,
  highlight = false,
  selected = false,
  dimmed = false,
}: {
  a: number;
  b: number;
  vertical?: boolean;
  size?: number;
  highlight?: boolean;
  selected?: boolean;
  dimmed?: boolean;
}) {
  return (
    <View
      style={[
        styles.tileBase,
        {
          flexDirection: vertical ? "column" : "row",
          borderColor: selected ? "#38BDF8" : highlight ? "#F5C451" : "#CBD5E1",
          borderWidth: selected || highlight ? 2 : 1.2,
          opacity: dimmed ? 0.48 : 1,
          transform: [{ translateY: selected ? -6 : highlight ? -2 : 0 }],
          shadowColor: highlight ? "#F5C451" : "#000",
          shadowOpacity: highlight ? 0.55 : 0.35,
          shadowRadius: highlight ? 6 : 3,
          elevation: highlight ? 6 : 3,
        },
      ]}
    >
      <PipHalf value={a} size={size} />
      <View
        style={
          vertical
            ? { height: 1.5, width: "80%", backgroundColor: "#94A3B8", alignSelf: "center" }
            : { width: 1.5, height: "80%", backgroundColor: "#94A3B8", alignSelf: "center" }
        }
      />
      <PipHalf value={b} size={size} />
    </View>
  );
}

export interface DominoChatMsg {
  id: string;
  isHost: boolean;
  text: string;
  ts?: number;
}

interface RealDominoBoardProps {
  myHand: [number, number][];
  oppCount: number;
  poolCount: number;
  chain: [number, number][];
  leftEnd: number;
  rightEnd: number;
  myTurn: boolean;
  isHost: boolean;
  oppLabel?: string;
  lastLog?: string;
  chat?: DominoChatMsg[];
  onPlayTile: (tileIdx: number, side: "left" | "right") => void;
  onDrawOrPass: () => void;
  onSendChat?: (text: string) => void;
  onExit: () => void;
  exitLabel?: string;
}

const QUICK_CHATS = ["هلا 👋", "حظ موفق 🎲", "قفلت عليك 😎", "ههه 😂", "أحسنت 👏"];

export default function RealDominoBoard({
  myHand,
  oppCount,
  poolCount,
  chain,
  leftEnd,
  rightEnd,
  myTurn,
  isHost,
  oppLabel = "الخصم",
  lastLog,
  chat = [],
  onPlayTile,
  onDrawOrPass,
  onSendChat,
  onExit,
  exitLabel = "خروج",
}: RealDominoBoardProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [muted, setMuted] = useState(getLudoMuted());
  const [chatText, setChatText] = useState("");
  const chainScrollRef = useRef<ScrollView>(null);
  const chatScrollRef = useRef<ScrollView>(null);
  const prevChainLenRef = useRef<number>(chain.length);
  const prevChatLenRef = useRef<number>(chat.length);

  useEffect(() => {
    if (chain.length > prevChainLenRef.current) {
      gameSounds.drop();
      setTimeout(() => chainScrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
    prevChainLenRef.current = chain.length;
  }, [chain.length]);

  useEffect(() => {
    if (chat.length > prevChatLenRef.current) {
      const newest = chat[chat.length - 1];
      if (newest && newest.isHost !== isHost) gameSounds.chat();
      setTimeout(() => chatScrollRef.current?.scrollToEnd({ animated: true }), 60);
    }
    prevChatLenRef.current = chat.length;
  }, [chat.length, isHost]);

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

  function handleTilePress(idx: number, [a, b]: [number, number]) {
    if (!myTurn) return;
    if (chain.length === 0) {
      setSelectedIdx(null);
      onPlayTile(idx, "right");
      return;
    }
    const fitsLeft = a === leftEnd || b === leftEnd;
    const fitsRight = a === rightEnd || b === rightEnd;
    if (!fitsLeft && !fitsRight) {
      gameSounds.wrong();
      return;
    }
    if (fitsLeft && !fitsRight) {
      setSelectedIdx(null);
      onPlayTile(idx, "left");
    } else if (fitsRight && !fitsLeft) {
      setSelectedIdx(null);
      onPlayTile(idx, "right");
    } else {
      gameSounds.tap();
      setSelectedIdx(selectedIdx === idx ? null : idx);
    }
  }

  const hasAnyPlayable =
    chain.length === 0 || myHand.some(([a, b]) => a === leftEnd || b === leftEnd || a === rightEnd || b === rightEnd);

  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={onExit}>
      <LinearGradient colors={["#042F2E", "#064E3B", "#022C22"]} style={styles.fullRoot}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TouchableOpacity onPress={onExit} style={styles.exitPill}>
                <Ionicons name="close" size={18} color="#FCA5A5" />
                <Text style={{ color: "#FCA5A5", fontSize: 11.5, fontWeight: "900" }}>{exitLabel}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={toggleMute} style={styles.soundPill}>
                <Ionicons name={muted ? "volume-mute" : "volume-high"} size={18} color="#F5C451" />
              </TouchableOpacity>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 15 }}>🀄 دومينو الكافيه VIP</Text>
              <Text style={{ color: myTurn ? "#6EE7B7" : "#CBD5E1", fontWeight: "800", fontSize: 11 }}>
                {myTurn ? "دورك الآن — العب قطعة!" : `⏳ دور ${oppLabel}...`}
              </Text>
            </View>
          </View>

          {/* Opponent Face-Down Hand */}
          <View style={styles.oppTray}>
            <Text style={{ color: "#A7F3D0", fontSize: 11.5, fontWeight: "900" }}>
              {oppLabel} ({oppCount} قطع) · المخزن: {poolCount} 🃏
            </Text>
            <View style={{ flexDirection: "row", gap: 4, flexWrap: "wrap", justifyContent: "center" }}>
              {Array.from({ length: Math.min(10, oppCount) }, (_, i) => (
                <View key={i} style={styles.oppTileBack}>
                  <View style={styles.oppTileInner} />
                </View>
              ))}
            </View>
          </View>

          {!!lastLog && (
            <View style={styles.logPill}>
              <Text style={{ color: "#FDE68A", fontSize: 11.5, fontWeight: "800", textAlign: "center" }}>{lastLog}</Text>
            </View>
          )}

          {/* Felt Table Chain */}
          <View style={styles.feltTable}>
            {chain.length === 0 ? (
              <View style={{ alignItems: "center", gap: 6 }}>
                <Text style={{ fontSize: 36 }}>🀄</Text>
                <Text style={{ color: "#A7F3D0", fontSize: 13, fontWeight: "800" }}>
                  الطاولة جاهزة — ارمِ أول قطعة دومينو!
                </Text>
              </View>
            ) : (
              <>
                <View style={styles.endsRow}>
                  <View style={styles.endBadge}>
                    <Text style={{ color: "#38BDF8", fontWeight: "900", fontSize: 11.5 }}>⬅️ يسار: {leftEnd}</Text>
                  </View>
                  <View style={styles.endBadge}>
                    <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 11.5 }}>يمين: {rightEnd} ➡️</Text>
                  </View>
                </View>
                <ScrollView
                  ref={chainScrollRef}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ alignItems: "center", gap: 4, paddingHorizontal: 10 }}
                >
                  {chain.map(([a, b], i) => (
                    <DominoTile key={i} a={a} b={b} vertical={a === b} size={23} />
                  ))}
                </ScrollView>
              </>
            )}
          </View>

          {/* Choice if tile fits both ends */}
          {myTurn && selectedIdx !== null && chain.length > 0 && (
            <View style={{ flexDirection: "row-reverse", gap: 8, marginTop: 6 }}>
              <TouchableOpacity
                onPress={() => {
                  onPlayTile(selectedIdx, "right");
                  setSelectedIdx(null);
                }}
                style={[styles.sideBtn, { backgroundColor: "rgba(16,185,129,0.28)", borderColor: "#34D399" }]}
              >
                <Text style={{ color: "#fff", fontWeight: "900", fontSize: 13 }}>العب يمين ({rightEnd}) ➡️</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  onPlayTile(selectedIdx, "left");
                  setSelectedIdx(null);
                }}
                style={[styles.sideBtn, { backgroundColor: "rgba(56,189,248,0.28)", borderColor: "#38BDF8" }]}
              >
                <Text style={{ color: "#fff", fontWeight: "900", fontSize: 13 }}>⬅️ العب يسار ({leftEnd})</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* My Domino Hand */}
          <View style={styles.myHandBox}>
            <View style={{ flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 12 }}>قطعك ({myHand.length}):</Text>
              {myTurn && (
                <TouchableOpacity
                  onPress={() => {
                    gameSounds.flip();
                    setSelectedIdx(null);
                    onDrawOrPass();
                  }}
                  style={[
                    styles.drawBtn,
                    { backgroundColor: !hasAnyPlayable ? "#F5C451" : "rgba(255,255,255,0.12)" },
                  ]}
                >
                  <Text style={{ color: !hasAnyPlayable ? "#111" : "#fff", fontWeight: "900", fontSize: 11.5 }}>
                    {poolCount > 0 ? `🃏 اسحب من المخزن (${poolCount})` : "⏭️ تمرير الدور"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 8, paddingHorizontal: 4 }}>
              {myHand.map(([a, b], idx) => {
                const playable =
                  myTurn && (chain.length === 0 || a === leftEnd || b === leftEnd || a === rightEnd || b === rightEnd);
                return (
                  <TouchableOpacity key={idx} disabled={!myTurn} onPress={() => handleTilePress(idx, [a, b])} activeOpacity={0.8}>
                    <DominoTile
                      a={a}
                      b={b}
                      vertical
                      size={27}
                      highlight={playable}
                      selected={selectedIdx === idx}
                      dimmed={myTurn && !playable}
                    />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Opponent Chat Panel */}
          <View style={styles.chatPanel}>
            <ScrollView ref={chatScrollRef} style={{ maxHeight: 58 }} contentContainerStyle={{ gap: 4 }} showsVerticalScrollIndicator={false}>
              {chat.length === 0 ? (
                <Text style={{ color: "#94A3B8", fontSize: 11, textAlign: "center" }}>💬 دردش مع {oppLabel} أثناء اللعب!</Text>
              ) : (
                chat.slice(-12).map((m) => {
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
                      <Text style={{ color: mine ? "#FDE68A" : "#BAE6FD", fontSize: 11, fontWeight: "800" }}>
                        {mine ? "أنت: " : `${oppLabel}: `}
                        <Text style={{ color: "#fff", fontWeight: "600" }}>{m.text}</Text>
                      </Text>
                    </View>
                  );
                })
              )}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {QUICK_CHATS.map((q) => (
                <TouchableOpacity key={q} onPress={() => handleSend(q)} style={styles.quickChip}>
                  <Text style={{ color: "#FDE68A", fontSize: 11, fontWeight: "800" }}>{q}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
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
    paddingHorizontal: 10,
    justifyContent: "space-between",
  },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  exitPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(239,68,68,0.18)",
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.45)",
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
  oppTray: {
    backgroundColor: "rgba(0,0,0,0.28)",
    borderRadius: 14,
    padding: 8,
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  oppTileBack: {
    width: 18,
    height: 30,
    borderRadius: 5,
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#F5C451",
    alignItems: "center",
    justifyContent: "center",
  },
  oppTileInner: { width: 8, height: 14, borderRadius: 2, borderWidth: 1, borderColor: "rgba(245,196,81,0.4)" },
  logPill: {
    backgroundColor: "rgba(0,0,0,0.32)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  feltTable: {
    flex: 1,
    maxHeight: 205,
    backgroundColor: "rgba(6, 78, 59, 0.72)",
    borderRadius: 20,
    borderWidth: 2.5,
    borderColor: "#B45309",
    justifyContent: "center",
    paddingVertical: 10,
    gap: 10,
  },
  endsRow: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 12 },
  endBadge: {
    backgroundColor: "rgba(0,0,0,0.45)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tileBase: {
    backgroundColor: "#FFFBEB",
    borderRadius: 7,
    padding: 2,
  },
  sideBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
  },
  myHandBox: {
    backgroundColor: "rgba(0,0,0,0.35)",
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.3)",
  },
  drawBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  chatPanel: {
    backgroundColor: "rgba(15,23,42,0.86)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.28)",
    padding: 8,
    gap: 5,
  },
  chatBubble: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, borderWidth: 1, maxWidth: "88%" },
  quickChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(245,196,81,0.14)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.3)",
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
