import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Dimensions, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const BOARD_SIZE = Math.min(Dimensions.get("window").width - 40, 345);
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

const SAFE_GLOBAL = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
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
  onRoll: () => void;
  onMoveToken: (tokenIdx: number) => void;
  onForfeit?: () => void;
  forfeitLabel?: string;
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
  onRoll,
  onMoveToken,
  onForfeit,
  forfeitLabel = "🏳️ انسحاب",
}: RealLudoBoardProps) {
  const myTurn = (isHost && turn === "host") || (!isHost && turn === "guest");
  const myTokens = isHost ? hostTokens : guestTokens;

  // Animated display tokens for step-by-step hopping
  const [dispHost, setDispHost] = useState<number[]>(hostTokens);
  const [dispGuest, setDispGuest] = useState<number[]>(guestTokens);
  const prevHostRef = useRef<number[]>(hostTokens);
  const prevGuestRef = useRef<number[]>(guestTokens);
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
    if (lastRoll > 0) {
      diceSpin.setValue(0);
      Animated.timing(diceSpin, { toValue: 1, duration: 320, useNativeDriver: true }).start();
    }
  }, [lastRoll, rollReady, diceSpin]);

  // Step-by-step hop animation whenever token positions advance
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

  // Precompute 15x15 track cells (excluding the four 6x6 corner yards and 3x3 center)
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

        // Colored home columns
        if (c === 7 && r >= 9 && r <= 13) bg = "#FCA5A5"; // Red home stretch
        else if (c === 7 && r >= 1 && r <= 5) bg = "#FDE047"; // Yellow home stretch
        else if (r === 7 && c >= 1 && c <= 5) bg = "#86EFAC"; // Green home stretch
        else if (r === 7 && c >= 9 && c <= 13) bg = "#93C5FD"; // Blue home stretch

        // Colored start squares
        if (r === 13 && c === 6) { bg = "#EF4444"; arrow = "▲"; }
        else if (r === 6 && c === 1) { bg = "#22C55E"; arrow = "▶"; }
        else if (r === 1 && c === 8) { bg = "#EAB308"; arrow = "▼"; }
        else if (r === 8 && c === 13) { bg = "#3B82F6"; arrow = "◀"; }

        // Safe star cells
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

  // Group overlapping tokens on the same coordinate for slight visual offset
  const allTokens = useMemo(() => {
    const list: { side: "host" | "guest"; idx: number; coord: [number, number] }[] = [];
    dispHost.forEach((step, idx) => list.push({ side: "host", idx, coord: getTokenCoord("host", idx, step) }));
    dispGuest.forEach((step, idx) => list.push({ side: "guest", idx, coord: getTokenCoord("guest", idx, step) }));
    return list;
  }, [dispHost, dispGuest]);

  const diceRotate = diceSpin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });

  return (
    <View style={[styles.wrap, { backgroundColor: theme.surface, borderColor: theme.borderGlow }]}>
      {/* Top Turn & Status Header */}
      <View style={styles.headerRow}>
        <View style={[styles.playerBadge, { borderColor: turn === "host" ? "#EF4444" : "transparent", backgroundColor: "rgba(239,68,68,0.14)" }]}>
          <Text style={{ color: "#FCA5A5", fontWeight: "900", fontSize: 12 }}>🔴 {hostLabel}</Text>
          <Text style={{ color: "#fff", fontSize: 10, fontWeight: "800" }}>{dispHost.filter((p) => p === 57).length}/4 👑</Text>
        </View>

        <View style={{ alignItems: "center" }}>
          <Text style={{ color: myTurn ? "#34D399" : theme.primary, fontWeight: "900", fontSize: 13 }}>
            {myTurn ? "🎲 دورك الآن!" : "⏳ دور الخصم..."}
          </Text>
        </View>

        <View style={[styles.playerBadge, { borderColor: turn === "guest" ? "#EAB308" : "transparent", backgroundColor: "rgba(234,179,8,0.14)" }]}>
          <Text style={{ color: "#FDE047", fontWeight: "900", fontSize: 12 }}>🟡 {guestLabel}</Text>
          <Text style={{ color: "#fff", fontSize: 10, fontWeight: "800" }}>{dispGuest.filter((p) => p === 57).length}/4 👑</Text>
        </View>
      </View>

      {!!lastLog && (
        <Text style={{ color: "#E2E8F0", fontSize: 11.5, textAlign: "center", fontWeight: "800" }}>{lastLog}</Text>
      )}

      {/* 15x15 Classic Ludo Board */}
      <View style={styles.board}>
        {/* Track cells */}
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

        {/* Center Crown Home (3x3) */}
        <View style={styles.centerHome}>
          <Text style={{ fontSize: CELL * 1.4 }}>👑</Text>
        </View>

        {/* Yard circles for Host (Red) & Guest (Yellow) */}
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

        {/* Real Movable Tokens */}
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

      {/* Bottom Dice & Controls */}
      <View style={styles.controlsRow}>
        <TouchableOpacity
          disabled={!myTurn || rollReady}
          onPress={onRoll}
          activeOpacity={0.8}
          style={[
            styles.rollBtn,
            {
              backgroundColor: myTurn && !rollReady ? theme.primary : theme.surface2,
              opacity: myTurn && !rollReady ? 1 : 0.55,
            },
          ]}
        >
          <Animated.View style={{ transform: [{ rotate: diceRotate }] }}>
            {lastRoll > 0 ? <DiceFace value={lastRoll} /> : <Text style={{ fontSize: 22 }}>🎲</Text>}
          </Animated.View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ color: myTurn && !rollReady ? theme.btnText : theme.text, fontWeight: "900", fontSize: 13.5 }}>
              {myTurn ? (rollReady ? `اختر حجراً (${lastRoll})` : "ارمِ النرد الآن!") : "انتظر دورك"}
            </Text>
            <Text style={{ color: myTurn && !rollReady ? theme.btnText : theme.muted, fontSize: 10.5, fontWeight: "700" }}>
              {rollReady ? "اضغط على الحجر المضيء للتحرك" : "الرقم 6 يخرج حجراً من القاعدة"}
            </Text>
          </View>
        </TouchableOpacity>

        {onForfeit ? (
          <TouchableOpacity onPress={onForfeit} style={styles.forfeitBtn}>
            <Text style={{ color: "#FCA5A5", fontSize: 11.5, fontWeight: "800" }}>{forfeitLabel}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 12,
    gap: 10,
    alignItems: "center",
  },
  headerRow: {
    width: "100%",
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  playerBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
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
  controlsRow: {
    width: "100%",
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
  },
  rollBtn: {
    flex: 1,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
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
  forfeitBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "rgba(239,68,68,0.14)",
  },
});
