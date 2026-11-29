import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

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

  // 1) LUDO EXPRESS (2 tokens each, 24-cell track)
  if (gameType === "ludo") {
    const myTokens: number[] = (isHost ? st.hostTokens : st.guestTokens) || [1, 0];
    const oppTokens: number[] = (isHost ? st.guestTokens : st.hostTokens) || [1, 0];
    return (
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderGlow, gap: 12 }]}>
        <View style={styles.rowBetween}>
          <Text style={{ color: myTurn ? "#34D399" : theme.primary, fontWeight: "900", fontSize: 13.5 }}>
            {myTurn ? "🎲 دورك الآن!" : "⏳ دور خصمك..."}
          </Text>
          <Text style={{ color: "#F59E0B", fontWeight: "900", fontSize: 15 }}>
            النرد: {st.lastRoll ? `🎲 ${st.lastRoll}` : "—"}
          </Text>
        </View>
        {!!st.lastLog && (
          <Text style={{ color: theme.muted, fontSize: 11.5, textAlign: "center", fontWeight: "700" }}>{st.lastLog}</Text>
        )}

        {/* Compact 24-step Track Progress */}
        <View style={styles.ludoTrack}>
          {Array.from({ length: 25 }, (_, i) => {
            const pos = i + 1;
            const hasMine = myTokens.includes(pos);
            const hasOpp = oppTokens.includes(pos);
            const isSafe = pos === 1 || pos === 8 || pos === 13 || pos === 20 || pos === 25;
            return (
              <View
                key={pos}
                style={[
                  styles.ludoCell,
                  {
                    backgroundColor:
                      pos === 25 ? "rgba(16,185,129,0.28)" : isSafe ? "rgba(245,198,92,0.16)" : theme.surface2,
                    borderColor: hasMine ? "#34D399" : hasOpp ? "#EF4444" : theme.border,
                  },
                ]}
              >
                <Text style={{ fontSize: 11, fontWeight: "900", color: theme.text }}>
                  {hasMine && hasOpp ? "⚔️" : hasMine ? "🟢" : hasOpp ? "🔴" : pos === 25 ? "🏁" : isSafe ? "⭐" : pos}
                </Text>
              </View>
            );
          })}
        </View>

        {myTurn && !st.rollReady && (
          <TouchableOpacity
            onPress={() => onMove({ action: "roll" })}
            style={[styles.actionBtn, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}
          >
            <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 15 }}>🎲 ارمِ النرد الآن!</Text>
          </TouchableOpacity>
        )}

        {myTurn && st.rollReady && (
          <View style={{ flexDirection: "row-reverse", gap: 8 }}>
            {myTokens.map((pos, idx) => {
              const disabled = pos === 25 || (pos === 0 && st.lastRoll !== 6);
              return (
                <TouchableOpacity
                  key={idx}
                  disabled={disabled}
                  onPress={() => onMove({ action: "move", tokenIdx: idx })}
                  style={[
                    styles.actionBtn,
                    {
                      flex: 1,
                      opacity: disabled ? 0.4 : 1,
                      backgroundColor: "rgba(16,185,129,0.2)",
                      borderColor: "#10B981",
                    },
                  ]}
                >
                  <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 12.5 }}>
                    🟢 قطعة #{idx + 1} ({pos === 0 ? "القاعدة" : pos === 25 ? "وصلت 🏁" : `خانة ${pos}`})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <TouchableOpacity onPress={onForfeit} style={{ alignSelf: "center" }}>
          <Text style={{ color: "#FCA5A5", fontSize: 12, fontWeight: "700" }}>🏳️ انسحاب</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 2) DOMINOES DZ (7 tiles each)
  if (gameType === "domino") {
    const myHand: [number, number][] = st.myHand || [];
    const chain: [number, number][] = st.chain || [];
    return (
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderGlow, gap: 12 }]}>
        <View style={styles.rowBetween}>
          <Text style={{ color: myTurn ? "#34D399" : theme.primary, fontWeight: "900", fontSize: 13 }}>
            {myTurn ? "🀄 دورك! اختر قطعة للعب" : "⏳ دور خصمك..."}
          </Text>
          <Text style={{ color: theme.muted, fontSize: 11.5, fontWeight: "800" }}>
            خصمك: {st.oppCount ?? 7} قطع · المخزن: {st.poolCount ?? 0}
          </Text>
        </View>

        {/* Domino Table Chain */}
        <View style={[styles.tableBox, { backgroundColor: theme.surface2, borderColor: theme.border }]}>
          {chain.length === 0 ? (
            <Text style={{ color: theme.muted, fontSize: 12, textAlign: "center" }}>الطاولة فارغة — العب أول قطعة دومينو! 🀄</Text>
          ) : (
            <>
              <Text style={{ color: theme.primary, fontSize: 11, fontWeight: "900", textAlign: "center", marginBottom: 6 }}>
                الطرف الأيسر: [{st.leftEnd}]  ◀━━▶  الطرف الأيمن: [{st.rightEnd}]
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {chain.map(([a, b], i) => (
                  <View key={i} style={[styles.dominoChip, { backgroundColor: "#1E293B", borderColor: theme.borderGlow }]}>
                    <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 13 }}>
                      {a} | {b}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </>
          )}
        </View>

        {/* My Hand */}
        <Text style={{ color: theme.text, fontWeight: "800", fontSize: 12, textAlign: "right" }}>قطعك ({myHand.length}):</Text>
        <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 7, justifyContent: "center" }}>
          {myHand.map(([a, b], idx) => {
            const active = dominoTileIdx === idx;
            return (
              <TouchableOpacity
                key={idx}
                disabled={!myTurn}
                onPress={() => {
                  if (chain.length === 0) {
                    onMove({ action: "play", tileIdx: idx, side: "right" });
                    setDominoTileIdx(null);
                  } else {
                    setDominoTileIdx(active ? null : idx);
                  }
                }}
                style={[
                  styles.dominoHandTile,
                  {
                    backgroundColor: active ? theme.primarySoft : theme.surface2,
                    borderColor: active ? theme.primary : theme.borderGlow,
                  },
                ]}
              >
                <Text style={{ color: active ? theme.primary : theme.text, fontWeight: "900", fontSize: 15 }}>
                  {a} | {b}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {myTurn && dominoTileIdx !== null && chain.length > 0 && (
          <View style={{ flexDirection: "row-reverse", gap: 8 }}>
            <TouchableOpacity
              onPress={() => {
                onMove({ action: "play", tileIdx: dominoTileIdx, side: "right" });
                setDominoTileIdx(null);
              }}
              style={[styles.actionBtn, { flex: 1, backgroundColor: "rgba(16,185,129,0.2)", borderColor: "#10B981" }]}
            >
              <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 12.5 }}>العب يمين ({st.rightEnd}) ➡️</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                onMove({ action: "play", tileIdx: dominoTileIdx, side: "left" });
                setDominoTileIdx(null);
              }}
              style={[styles.actionBtn, { flex: 1, backgroundColor: "rgba(56,189,248,0.2)", borderColor: "#38BDF8" }]}
            >
              <Text style={{ color: "#38BDF8", fontWeight: "900", fontSize: 12.5 }}>⬅️ العب يسار ({st.leftEnd})</Text>
            </TouchableOpacity>
          </View>
        )}

        {myTurn && (
          <TouchableOpacity
            onPress={() => {
              setDominoTileIdx(null);
              onMove({ action: "draw" });
            }}
            style={[styles.actionBtn, { backgroundColor: theme.surface2, borderColor: theme.border }]}
          >
            <Text style={{ color: theme.text, fontWeight: "800", fontSize: 12.5 }}>
              {(st.poolCount ?? 0) > 0 ? "🃏 اسحب قطعة من المخزن" : "⏭️ تمرير الدور (Pass)"}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity onPress={onForfeit} style={{ alignSelf: "center" }}>
          <Text style={{ color: "#FCA5A5", fontSize: 12, fontWeight: "700" }}>🏳️ انسحاب</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 3) BATTLESHIP 5x5
  if (gameType === "battleship") {
    const myShots: number[] = (isHost ? st.hostShots : st.guestShots) || [];
    const revealedHits: number[] = st.oppRevealedHits || [];
    return (
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderGlow, alignItems: "center", gap: 10 }]}>
        <View style={[styles.rowBetween, { width: "100%" }]}>
          <Text style={{ color: myTurn ? "#34D399" : theme.primary, fontWeight: "900", fontSize: 13 }}>
            {myTurn ? "🚀 دورك! اقصف شبكة خصمك" : "⏳ خصمك يطلق صاروخاً..."}
          </Text>
          <Text style={{ color: theme.text, fontWeight: "900", fontSize: 12.5 }}>
            إصابات: {st.hostHits || 0} - {st.guestHits || 0} (من 4)
          </Text>
        </View>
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
                    backgroundColor: hit ? "#DC2626" : shot ? "rgba(56,189,248,0.2)" : theme.surface2,
                    borderColor: hit ? "#F87171" : theme.borderGlow,
                  },
                ]}
              >
                <Text style={{ fontSize: 18 }}>{hit ? "💥" : shot ? "🌊" : "🎯"}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <TouchableOpacity onPress={onForfeit}>
          <Text style={{ color: "#FCA5A5", fontSize: 12, fontWeight: "700" }}>🏳️ انسحاب</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 4) CHECKERS 6x6
  if (gameType === "checkers") {
    const board: string[] = st.board || Array(36).fill("");
    const myLower = isHost ? "h" : "g";
    return (
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderGlow, alignItems: "center", gap: 10 }]}>
        <Text style={{ color: myTurn ? "#34D399" : theme.primary, fontWeight: "900", fontSize: 13.5 }}>
          {myTurn ? `♟️ دورك (${isHost ? "🔴" : "⚪"}) — اضغط قطعتك ثم المربع الهدف` : "⏳ انتظر حركة خصمك..."}
        </Text>
        <View style={styles.chkGrid}>
          {board.map((p, idx) => {
            const r = Math.floor(idx / 6);
            const c = idx % 6;
            const dark = (r + c) % 2 === 1;
            const isMine = p && p.toLowerCase() === myLower;
            const isSel = selectedCell === idx;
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
                    backgroundColor: isSel ? theme.primarySoft : dark ? "#1E293B" : "#0F172A",
                    borderColor: isSel ? theme.primary : "rgba(255,255,255,0.08)",
                  },
                ]}
              >
                <Text style={{ fontSize: 20 }}>
                  {p === "H" ? "👑" : p === "h" ? "🔴" : p === "G" ? "⭐" : p === "g" ? "⚪" : ""}
                </Text>
              </TouchableOpacity>
            );
          })}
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
  bsGrid: { width: 270, flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center" },
  bsCell: { width: 48, height: 48, borderRadius: 11, borderWidth: 1.2, alignItems: "center", justifyContent: "center" },
  chkGrid: { width: 288, flexDirection: "row", flexWrap: "wrap", justifyContent: "center" },
  chkCell: { width: 48, height: 48, borderWidth: 0.8, alignItems: "center", justifyContent: "center" },
  mathOpt: { width: "48%", paddingVertical: 16, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
