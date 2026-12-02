import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import RealLudoBoard from "./RealLudoBoard";
import RealDominoBoard from "./RealDominoBoard";

interface ProBoardProps {
  gameType: "ludo" | "domino" | "battleship" | "checkers" | "math";
  state: any;
  isHost: boolean;
  winnerPayout: number;
  theme: any;
  onMove: (payload: Record<string, any>) => void;
  onForfeit: () => void;
}

export default function ArenaProBoards({
  gameType,
  state,
  isHost,
  winnerPayout,
  theme,
  onMove,
  onForfeit,
}: ProBoardProps) {
  const st = state || {};
  const myTurn = (isHost && st.turn === "host") || (!isHost && st.turn === "guest");

  // Local state for Domino selected tile
  const [dominoTileIdx, setDominoTileIdx] = useState<number | null>(null);

  // Local state for Checkers selected piece
  const [selectedCell, setSelectedCell] = useState<number | null>(null);

  // Local state for Math Blitz
  const [mathStep, setMathStep] = useState(0);
  const [mathAnswers, setMathAnswers] = useState<number[]>([]);
  const mathStartRef = useRef<number>(Date.now());

  useEffect(() => {
    setMathStep(0);
    setMathAnswers([]);
    mathStartRef.current = Date.now();
  }, [gameType]);

  // 1) REAL 15x15 CLASSIC LUDO (4 tokens each, 52-cell ring + home stretch)
  if (gameType === "ludo") {
    return (
      <RealLudoBoard
        hostTokens={Array.isArray(st.hostTokens) ? st.hostTokens : [0, 0, 0, 0]}
        guestTokens={Array.isArray(st.guestTokens) ? st.guestTokens : [0, 0, 0, 0]}
        turn={st.turn === "guest" ? "guest" : "host"}
        lastRoll={Number(st.lastRoll || 0)}
        rollReady={Boolean(st.rollReady)}
        lastLog={st.lastLog}
        isHost={isHost}
        theme={theme}
        hostLabel={isHost ? "أنت 🔴" : "المضيف 🔴"}
        guestLabel={!isHost ? "أنت 🟡" : "الضيف 🟡"}
        chat={Array.isArray(st.chat) ? st.chat : []}
        onSendChat={(text) => onMove({ action: "chat", text })}
        onRoll={() => onMove({ action: "roll" })}
        onMoveToken={(tokenIdx) => onMove({ action: "move", tokenIdx })}
        onForfeit={onForfeit}
      />
    );
  }

  // 2) REAL DOMINOES VIP (7 tiles each, felt table + pip dots + sound + chat)
  if (gameType === "domino") {
    return (
      <RealDominoBoard
        myHand={st.myHand || []}
        oppCount={Number(st.oppCount ?? 7)}
        poolCount={Number(st.poolCount ?? 0)}
        chain={st.chain || []}
        leftEnd={Number(st.leftEnd ?? -1)}
        rightEnd={Number(st.rightEnd ?? -1)}
        myTurn={myTurn}
        isHost={isHost}
        oppLabel={isHost ? "الضيف" : "المضيف"}
        chat={Array.isArray(st.chat) ? st.chat : []}
        onPlayTile={(tileIdx, side) => onMove({ action: "play", tileIdx, side })}
        onDrawOrPass={() => onMove({ action: "draw" })}
        onSendChat={(text) => onMove({ action: "chat", text })}
        onExit={onForfeit}
        exitLabel="🏳️ انسحاب"
      />
    );
  }

  // 3) BATTLESHIP 5x5 (Naval Sonar Radar)
  if (gameType === "battleship") {
    const myShots: number[] = (isHost ? st.hostShots : st.guestShots) || [];
    const revealedHits: number[] = st.oppRevealedHits || [];
    return (
      <View style={[styles.card, { backgroundColor: "#041628", borderColor: "#38BDF8", alignItems: "center", gap: 12 }]}>
        <View style={[styles.rowBetween, { width: "100%" }]}>
          <Text style={{ color: myTurn ? "#34D399" : "#38BDF8", fontWeight: "900", fontSize: 13 }}>
            {myTurn ? "🚀 دورك! اطلق صاروخاً على الرادار" : "📡 خصمك يحدد الهدف..."}
          </Text>
          <View style={styles.radarScorePill}>
            <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 12 }}>
              💥 {st.hostHits || 0} - {st.guestHits || 0} / 4
            </Text>
          </View>
        </View>
        <View style={styles.bsFrame}>
          <View style={styles.bsGrid}>
            {Array.from({ length: 25 }, (_, idx) => {
              const shot = myShots.includes(idx);
              const hit = revealedHits.includes(idx);
              return (
                <TouchableOpacity
                  key={idx}
                  disabled={!myTurn || shot}
                  onPress={() => onMove({ cell: idx })}
                  style={[
                    styles.bsCell,
                    {
                      backgroundColor: hit ? "#B91C1C" : shot ? "rgba(56,189,248,0.16)" : "#0B2942",
                      borderColor: hit ? "#FCA5A5" : shot ? "#38BDF8" : "rgba(56,189,248,0.35)",
                    },
                  ]}
                >
                  <Text style={{ fontSize: hit ? 22 : shot ? 18 : 15 }}>{hit ? "💥" : shot ? "🌊" : "⌖"}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
        <TouchableOpacity onPress={onForfeit}>
          <Text style={{ color: "#FCA5A5", fontSize: 12, fontWeight: "700" }}>🏳️ انسحاب</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 4) CHECKERS 6x6 (3D Mahogany & Ivory Wood Board)
  if (gameType === "checkers") {
    const board: string[] = st.board || Array(36).fill("");
    const myLower = isHost ? "h" : "g";
    return (
      <View style={[styles.card, { backgroundColor: "#1C1008", borderColor: "#D97706", alignItems: "center", gap: 12 }]}>
        <Text style={{ color: myTurn ? "#34D399" : "#FDE68A", fontWeight: "900", fontSize: 13.5 }}>
          {myTurn ? `♟️ دورك (${isHost ? "أحمر 🔴" : "عاجي ⚪"}) — اختر قطعة ثم مربعاً` : "⏳ انتظر حركة خصمك..."}
        </Text>
        <View style={styles.chkWoodFrame}>
          <View style={styles.chkGrid}>
            {board.map((p, idx) => {
              const r = Math.floor(idx / 6);
              const c = idx % 6;
              const dark = (r + c) % 2 === 1;
              const isMine = p && p.toLowerCase() === myLower;
              const isSel = selectedCell === idx;
              const isKing = p === "H" || p === "G";
              const isHostPiece = p.toLowerCase() === "h";
              return (
                <TouchableOpacity
                  key={idx}
                  disabled={!myTurn || !dark}
                  onPress={() => {
                    if (isMine) {
                      setSelectedCell(isSel ? null : idx);
                    } else if (selectedCell !== null && p === "") {
                      onMove({ from: selectedCell, to: idx });
                      setSelectedCell(null);
                    }
                  }}
                  style={[
                    styles.chkCell,
                    {
                      backgroundColor: isSel ? "#CA8A04" : dark ? "#5C2D12" : "#FDE68A",
                      borderColor: isSel ? "#FFFFFF" : "rgba(0,0,0,0.2)",
                    },
                  ]}
                >
                  {!!p && (
                    <View
                      style={[
                        styles.chkPiece3D,
                        {
                          backgroundColor: isHostPiece ? "#EF4444" : "#F8FAFC",
                          borderColor: isHostPiece ? "#7F1D1D" : "#94A3B8",
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.chkPieceInner,
                          { backgroundColor: isHostPiece ? "#FCA5A5" : "#E2E8F0" },
                        ]}
                      >
                        {isKing ? <Text style={{ fontSize: 13 }}>👑</Text> : null}
                      </View>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
        <TouchableOpacity onPress={onForfeit}>
          <Text style={{ color: "#FCA5A5", fontSize: 12, fontWeight: "700" }}>🏳️ انسحاب</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 5) MATH BLITZ (8 fast questions)
  const done = isHost ? st.hostDone : st.guestDone;
  const qs = st.questions || [];
  const curQ = qs[mathStep];

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderGlow, gap: 12 }]}>
      {done ? (
        <View style={{ alignItems: "center", paddingVertical: 18, gap: 8 }}>
          <ActivityIndicator color={theme.primary} />
          <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 15 }}>
            🧮 نتيجتك: {isHost ? st.hostScore : st.guestScore} / {qs.length || 8}
          </Text>
          <Text style={{ color: theme.muted, fontSize: 12 }}>بانتظار خصمك لإعلان الفائز بـ {winnerPayout} 🪙...</Text>
        </View>
      ) : curQ ? (
        <View style={{ gap: 10 }}>
          <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 12, textAlign: "right" }}>
            المسألة {mathStep + 1} / {qs.length} ⚡ أسرع إجابة صحيحة تفوز!
          </Text>
          <Text style={{ color: theme.text, fontWeight: "900", fontSize: 26, textAlign: "center", paddingVertical: 10 }}>
            {curQ.q}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "space-between" }}>
            {(curQ.options || []).map((opt: number, idx: number) => (
              <TouchableOpacity
                key={idx}
                style={[styles.mathOpt, { backgroundColor: theme.surface2, borderColor: theme.borderGlow }]}
                onPress={() => {
                  const next = [...mathAnswers, idx];
                  setMathAnswers(next);
                  if (mathStep + 1 >= qs.length) {
                    onMove({ answers: next, elapsedMs: Date.now() - mathStartRef.current });
                  } else {
                    setMathStep(mathStep + 1);
                  }
                }}
              >
                <Text style={{ color: theme.text, fontWeight: "900", fontSize: 18 }}>{opt}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, padding: 14 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  actionBtn: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 13, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  ludoTrack: { flexDirection: "row", flexWrap: "wrap", gap: 5, justifyContent: "center" },
  ludoCell: { width: 46, height: 34, borderRadius: 9, borderWidth: 1.2, alignItems: "center", justifyContent: "center" },
  tableBox: { borderRadius: 14, borderWidth: 1, padding: 10 },
  dominoChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9, borderWidth: 1 },
  dominoHandTile: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5 },
  radarScorePill: { backgroundColor: "rgba(56,189,248,0.16)", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: "rgba(56,189,248,0.4)" },
  bsFrame: { padding: 8, borderRadius: 16, backgroundColor: "#06213B", borderWidth: 2, borderColor: "#0284C7" },
  bsGrid: { width: 266, flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center" },
  bsCell: { width: 48, height: 48, borderRadius: 11, borderWidth: 1.2, alignItems: "center", justifyContent: "center" },
  chkWoodFrame: { padding: 6, borderRadius: 12, backgroundColor: "#92400E", borderWidth: 2.5, borderColor: "#F5C451" },
  chkGrid: { width: 288, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", borderRadius: 6, overflow: "hidden" },
  chkCell: { width: 48, height: 48, borderWidth: 0.5, alignItems: "center", justifyContent: "center" },
  chkPiece3D: { width: 36, height: 36, borderRadius: 18, borderWidth: 2.5, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 3, elevation: 4 },
  chkPieceInner: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", opacity: 0.85 },
  mathOpt: { width: "48%", paddingVertical: 16, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
