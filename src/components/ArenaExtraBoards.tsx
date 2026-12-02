import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

interface BoardProps {
  gameType: "penalty" | "connect4" | "mines" | "reflex" | "number" | "memory";
  state: any;
  isHost: boolean;
  winnerPayout: number;
  theme: any;
  onMove: (payload: Record<string, any>) => void;
  onForfeit: () => void;
}

const PENALTY_DIRS: { id: "left" | "center" | "right"; label: string }[] = [
  { id: "right", label: "➡️ يمين" },
  { id: "center", label: "⬆️ وسط" },
  { id: "left", label: "⬅️ يسار" },
];

export default function ArenaExtraBoards({
  gameType,
  state,
  isHost,
  winnerPayout,
  theme,
  onMove,
  onForfeit,
}: BoardProps) {
  const st = state || {};
  const myTurn = (isHost && st.turn === "host") || (!isHost && st.turn === "guest");

  // Local state for Secret Number
  const [guessInput, setGuessInput] = useState("");

  // Local state for Memory pair selection
  const [pickedCards, setPickedCards] = useState<number[]>([]);

  // Local state for Reflex 3-round timer
  const [reflexPhase, setReflexPhase] = useState<"idle" | "wait" | "go">("idle");
  const [reflexTimes, setReflexTimes] = useState<number[]>([]);
  const reflexGoAtRef = useRef<number>(0);
  const reflexTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (reflexTimerRef.current) clearTimeout(reflexTimerRef.current);
    };
  }, []);

  function startReflexRound() {
    if (reflexTimerRef.current) clearTimeout(reflexTimerRef.current);
    setReflexPhase("wait");
    const delay = 1400 + Math.floor(Math.random() * 2400);
    reflexTimerRef.current = setTimeout(() => {
      reflexGoAtRef.current = Date.now();
      setReflexPhase("go");
    }, delay);
  }

  function handleReflexTap() {
    if (reflexPhase === "idle") {
      startReflexRound();
      return;
    }
    if (reflexPhase === "wait") {
      // Early tap penalty: restart wait
      if (reflexTimerRef.current) clearTimeout(reflexTimerRef.current);
      setReflexPhase("idle");
      return;
    }
    const elapsed = Math.max(120, Date.now() - reflexGoAtRef.current);
    const next = [...reflexTimes, elapsed];
    setReflexTimes(next);
    setReflexPhase("idle");
    if (next.length >= 3) {
      onMove({ timesMs: next });
    }
  }

  // 1) PENALTY SHOOTOUT (Lush Stadium Pitch + Goal Net)
  if (gameType === "penalty") {
    const hostShoots = (st.round || 1) % 2 === 1;
    const amShooter = (isHost && hostShoots) || (!isHost && !hostShoots);
    const myPick = isHost ? st.hostPick : st.guestPick;
    const lastHist = Array.isArray(st.history) && st.history.length > 0 ? st.history[st.history.length - 1] : null;
    return (
      <View style={[styles.card, { backgroundColor: "#042419", borderColor: "#34D399", gap: 12 }]}>
        <View style={styles.rowBetween}>
          <Text style={{ color: "#6EE7B7", fontWeight: "900", fontSize: 13 }}>
            الركلة {st.round || 1} / {st.maxRounds || 6}
          </Text>
          <View style={styles.scorePill}>
            <Text style={{ color: "#fff", fontWeight: "900", fontSize: 13.5 }}>
              ⚽ {st.hostScore || 0} - {st.guestScore || 0}
            </Text>
          </View>
        </View>
        <LinearGradient colors={["#064E3B", "#047857", "#065F46"]} style={styles.pitchBox}>
          <View style={styles.goalNet}>
            <Text style={{ fontSize: 30, alignSelf: "center" }}>🧤</Text>
          </View>
          <Text style={{ fontSize: 28 }}>⚽</Text>
        </LinearGradient>
        <Text style={{ color: amShooter ? "#34D399" : "#38BDF8", fontWeight: "900", fontSize: 13.5, textAlign: "center" }}>
          {amShooter ? "⚽ دورك في التسديد! اختر زاوية المرمى" : "🧤 دورك كحارس مرمى! توقّع زاوية الخصم"}
        </Text>
        {myPick ? (
          <View style={{ alignItems: "center", paddingVertical: 14, gap: 8 }}>
            <ActivityIndicator color="#34D399" />
            <Text style={{ color: "#6EE7B7", fontWeight: "800", fontSize: 13 }}>تم تثبيت اختيارك — بانتظار خصمك...</Text>
          </View>
        ) : (
          <View style={{ flexDirection: "row-reverse", gap: 8 }}>
            {PENALTY_DIRS.map((d) => (
              <TouchableOpacity
                key={d.id}
                onPress={() => onMove({ pick: d.id })}
                style={[styles.choiceBtn, { backgroundColor: "rgba(255,255,255,0.08)", borderColor: "#34D399" }]}
              >
                <Text style={{ color: "#fff", fontWeight: "900", fontSize: 13 }}>{d.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        {lastHist && (
          <Text style={{ color: "#FDE68A", fontSize: 12, textAlign: "center", fontWeight: "800" }}>
            آخر ركلة ({lastHist.round}): {lastHist.goal ? "⚽ جوووول!" : "🧤 تصدي الحارس!"}
          </Text>
        )}
        <TouchableOpacity onPress={onForfeit} style={{ alignSelf: "center" }}>
          <Text style={{ color: "#FCA5A5", fontSize: 12, fontWeight: "700" }}>🏳️ انسحاب</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 2) CONNECT 4 (3D Royal Arcade Frame + Glossy Discs)
  if (gameType === "connect4") {
    const board: string[] = st.board || Array(42).fill("");
    return (
      <View style={[styles.card, { backgroundColor: "#09132B", borderColor: "#60A5FA", alignItems: "center", gap: 10 }]}>
        <Text style={{ color: myTurn ? "#34D399" : "#FDE68A", fontWeight: "900", fontSize: 14 }}>
          {myTurn ? `⚡ دورك! اختر عموداً لإسقاط قرصك (${isHost ? "🔴" : "🟡"})` : "⏳ انتظر حركة خصمك..."}
        </Text>
        {/* Column drop buttons */}
        <View style={{ flexDirection: "row", gap: 5 }}>
          {[0, 1, 2, 3, 4, 5, 6].map((col) => (
            <TouchableOpacity
              key={col}
              disabled={!myTurn}
              onPress={() => onMove({ col })}
              style={[
                styles.c4DropBtn,
                { backgroundColor: myTurn ? "rgba(59,130,246,0.28)" : "#1E293B", borderColor: "#60A5FA" },
              ]}
            >
              <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 12 }}>▼</Text>
            </TouchableOpacity>
          ))}
        </View>
        {/* 6x7 3D Arcade Grid */}
        <View style={styles.c4Frame}>
          <View style={styles.c4Grid}>
            {board.map((v, idx) => (
              <TouchableOpacity
                key={idx}
                disabled={!myTurn}
                onPress={() => onMove({ col: idx % 7 })}
                style={[
                  styles.c4Cell,
                  {
                    backgroundColor: v === "R" ? "#EF4444" : v === "Y" ? "#FACC15" : "#070D1D",
                    borderColor: st.lastMove === idx ? "#FFFFFF" : v ? "rgba(255,255,255,0.45)" : "#1E3A8A",
                  },
                ]}
              >
                {!!v && <View style={[styles.c4Shine, { backgroundColor: v === "R" ? "#FCA5A5" : "#FEF9C3" }]} />}
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <TouchableOpacity onPress={onForfeit}>
          <Text style={{ color: "#FCA5A5", fontSize: 12, fontWeight: "700" }}>🏳️ انسحاب</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 3) MINES DUEL (4x4 Cyber-Vault Grid)
  if (gameType === "mines") {
    const opened: number[] = st.opened || [];
    return (
      <View style={[styles.card, { backgroundColor: "#0B1120", borderColor: "#F5C451", alignItems: "center", gap: 12 }]}>
        <Text style={{ color: myTurn ? "#34D399" : "#FDE68A", fontWeight: "900", fontSize: 14, textAlign: "center" }}>
          {myTurn ? "💎 دورك! افتح خزنة وتجنّب القنابل الـ 3 💣" : "⏳ دور خصمك في فتح خزنة..."}
        </Text>
        <View style={styles.minesGrid}>
          {Array.from({ length: 16 }, (_, idx) => {
            const isOpen = opened.includes(idx);
            const isBoom = st.explodedCell === idx;
            return (
              <TouchableOpacity
                key={idx}
                disabled={!myTurn || isOpen}
                onPress={() => onMove({ cell: idx })}
                style={[
                  styles.mineCell,
                  {
                    backgroundColor: isBoom ? "#DC2626" : isOpen ? "rgba(16,185,129,0.22)" : "#1E293B",
                    borderColor: isBoom ? "#FCA5A5" : isOpen ? "#34D399" : "#475569",
                  },
                ]}
              >
                <Text style={{ fontSize: 24 }}>{isBoom ? "💥" : isOpen ? "💎" : "🛡️"}</Text>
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

  // 4) REFLEX 1v1 (3 rounds)
  if (gameType === "reflex") {
    const done = isHost ? st.hostDone : st.guestDone;
    return (
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderGlow, alignItems: "center", gap: 12 }]}>
        {done ? (
          <View style={{ alignItems: "center", paddingVertical: 18, gap: 8 }}>
            <ActivityIndicator color={theme.primary} />
            <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 15 }}>
              ⚡ متوسط سرعتك: {isHost ? st.hostAvgMs : st.guestAvgMs} ms
            </Text>
            <Text style={{ color: theme.muted, fontSize: 12 }}>بانتظار خصمك لإعلان الفائز بـ {winnerPayout} 🪙...</Text>
          </View>
        ) : (
          <>
            <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 13 }}>
              الجولة {reflexTimes.length + 1} / 3 — الأسرع بالميلي-ثانية يفوز! ⚡
            </Text>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleReflexTap}
              style={[
                styles.reflexPad,
                {
                  backgroundColor:
                    reflexPhase === "go" ? "#10B981" : reflexPhase === "wait" ? "#DC2626" : theme.surface2,
                  borderColor: theme.borderGlow,
                },
              ]}
            >
              <Text style={{ color: "#fff", fontWeight: "900", fontSize: 18, textAlign: "center" }}>
                {reflexPhase === "idle"
                  ? "اضغط للبدء 👆"
                  : reflexPhase === "wait"
                  ? "انتظر اللون الأخضر... 🔴"
                  : "اضغط الآن!! 🟢⚡"}
              </Text>
            </TouchableOpacity>
            {reflexTimes.length > 0 && (
              <Text style={{ color: theme.muted, fontSize: 12, fontWeight: "800" }}>
                نتائجك: {reflexTimes.map((t) => `${t}ms`).join(" · ")}
              </Text>
            )}
          </>
        )}
      </View>
    );
  }

  // 5) SECRET NUMBER (1..100)
  if (gameType === "number") {
    return (
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderGlow, gap: 10 }]}>
        <Text style={{ color: myTurn ? "#34D399" : theme.primary, fontWeight: "900", fontSize: 14, textAlign: "center" }}>
          {myTurn ? "🔢 دورك! خمن الرقم السري بين 1 و 100" : "⏳ انتظر تخمين خصمك..."}
        </Text>
        <View style={{ flexDirection: "row-reverse", gap: 8 }}>
          <TextInput
            style={[styles.numInput, { backgroundColor: theme.surface2, color: theme.text, borderColor: theme.border }]}
            placeholder="1 - 100"
            placeholderTextColor={theme.muted}
            keyboardType="numeric"
            maxLength={3}
            editable={myTurn}
            value={guessInput}
            onChangeText={setGuessInput}
          />
          <TouchableOpacity
            disabled={!myTurn || !guessInput.trim()}
            onPress={() => {
              const n = Number(guessInput);
              if (n >= 1 && n <= 100) {
                onMove({ guess: n });
                setGuessInput("");
              }
            }}
            style={[styles.choiceBtn, { flex: 0, paddingHorizontal: 18, backgroundColor: theme.primarySoft, borderColor: theme.primary }]}
          >
            <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 13 }}>تخمين 🎯</Text>
          </TouchableOpacity>
        </View>
        {(st.guesses || []).slice(0, 6).map((g: any, i: number) => (
          <View key={i} style={[styles.rowBetween, { backgroundColor: theme.surface2, padding: 8, borderRadius: 10 }]}>
            <Text style={{ color: theme.primary, fontWeight: "800", fontSize: 12 }}>{g.hint}</Text>
            <Text style={{ color: theme.text, fontWeight: "800", fontSize: 12 }}>
              {g.name}: {g.value}
            </Text>
          </View>
        ))}
        <TouchableOpacity onPress={onForfeit} style={{ alignSelf: "center" }}>
          <Text style={{ color: "#FCA5A5", fontSize: 12, fontWeight: "700" }}>🏳️ انسحاب</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 6) MEMORY MATCH (12 cards)
  const cards: string[] = st.cards || Array(12).fill("");
  const matched: number[] = st.matched || [];
  const lastFlip = st.lastFlip;

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderGlow, alignItems: "center", gap: 10 }]}>
      <View style={[styles.rowBetween, { width: "100%" }]}>
        <Text style={{ color: myTurn ? "#34D399" : theme.primary, fontWeight: "900", fontSize: 13 }}>
          {myTurn ? "🃏 دورك! اختر بطاقتين" : "⏳ دور خصمك..."}
        </Text>
        <Text style={{ color: theme.text, fontWeight: "900", fontSize: 13 }}>
          الأزواج: {st.hostScore || 0} - {st.guestScore || 0}
        </Text>
      </View>
      {lastFlip && (
        <Text style={{ color: lastFlip.hit ? "#34D399" : theme.muted, fontSize: 11.5, fontWeight: "800" }}>
          آخر كشف: {lastFlip.ea} و {lastFlip.eb} {lastFlip.hit ? "✅ تطابق!" : "❌"}
        </Text>
      )}
      <View style={styles.memGrid}>
        {cards.map((em, idx) => {
          const isMatched = matched.includes(idx);
          const isPicked = pickedCards.includes(idx);
          const showLast = lastFlip && (lastFlip.a === idx || lastFlip.b === idx);
          const display = isMatched ? em : showLast ? (lastFlip.a === idx ? lastFlip.ea : lastFlip.eb) : isPicked ? "✨" : "❓";
          return (
            <TouchableOpacity
              key={idx}
              disabled={!myTurn || isMatched || isPicked}
              onPress={() => {
                const next = [...pickedCards, idx];
                if (next.length === 2) {
                  setPickedCards([]);
                  onMove({ first: next[0], second: next[1] });
                } else {
                  setPickedCards(next);
                }
              }}
              style={[
                styles.memCell,
                {
                  backgroundColor: isMatched ? "rgba(16,185,129,0.22)" : isPicked ? theme.primarySoft : theme.surface2,
                  borderColor: isMatched ? "#10B981" : isPicked ? theme.primary : theme.border,
                },
              ]}
            >
              <Text style={{ fontSize: 24 }}>{display}</Text>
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

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, padding: 14 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  scorePill: { backgroundColor: "rgba(255,255,255,0.1)", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pitchBox: { width: "100%", height: 135, borderRadius: 16, padding: 10, alignItems: "center", justifyContent: "space-between", borderWidth: 1.5, borderColor: "#34D399" },
  goalNet: { width: "84%", height: 46, borderTopWidth: 3, borderLeftWidth: 3, borderRightWidth: 3, borderColor: "#fff", borderTopLeftRadius: 8, borderTopRightRadius: 8, justifyContent: "center" },
  choiceBtn: { flex: 1, borderRadius: 14, borderWidth: 1.2, paddingVertical: 13, alignItems: "center", justifyContent: "center" },
  c4DropBtn: { width: 38, height: 28, borderRadius: 8, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  c4Frame: { padding: 7, borderRadius: 14, backgroundColor: "#1D4ED8", borderWidth: 2, borderColor: "#60A5FA" },
  c4Grid: { width: 296, flexDirection: "row", flexWrap: "wrap", gap: 5, justifyContent: "center" },
  c4Cell: { width: 38, height: 38, borderRadius: 19, borderWidth: 1.8, alignItems: "center", justifyContent: "center" },
  c4Shine: { width: 16, height: 16, borderRadius: 8, opacity: 0.55 },
  minesGrid: { width: 272, flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
  mineCell: { width: 62, height: 62, borderRadius: 14, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  reflexPad: { width: "100%", height: 150, borderRadius: 20, borderWidth: 1.5, alignItems: "center", justifyContent: "center", padding: 16 },
  numInput: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, textAlign: "center", fontWeight: "900" },
  memGrid: { width: 272, flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
  memCell: { width: 62, height: 66, borderRadius: 14, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
});
