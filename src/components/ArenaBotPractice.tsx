import React, { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { AppTheme } from "../theme";
import { apiFetch } from "../services/api";
import RealLudoBoard from "./RealLudoBoard";

type BotMode = "ludo" | "xo" | "rps" | "math";

const SAFE_GLOBAL = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export default function ArenaBotPractice({
  theme,
  token,
  onPointsUpdated,
  onClose,
}: {
  theme: AppTheme;
  token: string | null;
  onPointsUpdated: (pts: number) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<BotMode>("ludo");
  const [ludoFullOpen, setLudoFullOpen] = useState(true);

  // Solo Ludo vs Bot state
  const [ludo, setLudo] = useState({
    hostTokens: [0, 0, 0, 0],
    guestTokens: [0, 0, 0, 0],
    turn: "host" as "host" | "guest",
    lastRoll: 0,
    rollReady: false,
    chat: [] as { id: string; isHost: boolean; text: string; ts: number }[],
    lastLog: "اضغط 🎲 لرمي النرد! (تحتاج 6 لإخراج حجر من القاعدة)",
    winner: null as "host" | "guest" | null,
  });

  // XO state
  const [xoBoard, setXoBoard] = useState<string[]>(Array(9).fill(""));
  const [xoResult, setXoResult] = useState<"WIN" | "LOSE" | "DRAW" | null>(null);

  // RPS state
  const [rpsScore, setRpsScore] = useState({ me: 0, bot: 0, round: 1, lastNote: "اختر حجر أو ورقة أو مقص!" });

  // Math state
  const [mathQ, setMathQ] = useState(() => makeMathQuestion());
  const [mathScore, setMathScore] = useState(0);
  const [mathDone, setMathDone] = useState(false);

  function makeMathQuestion() {
    const a = Math.floor(11 + Math.random() * 29);
    const b = Math.floor(4 + Math.random() * 19);
    const op = Math.random() < 0.5 ? "+" : "×";
    const ans = op === "+" ? a + b : a * Math.min(9, b);
    const opts = new Set<number>([ans]);
    while (opts.size < 4) {
      opts.add(Math.max(2, ans + Math.floor((Math.random() - 0.5) * 16)));
    }
    return {
      text: `${a} ${op} ${op === "×" ? Math.min(9, b) : b} = ؟`,
      ans,
      options: Array.from(opts).sort(() => Math.random() - 0.5),
    };
  }

  async function grantBotWinReward() {
    if (!token) {
      Alert.alert("🎉 فزت على الروبوت!", "أحسنت! سجّل الدخول بحسابك لحفظ مكافأة +25 🪙 في رصيدك الدائم.");
      return;
    }
    try {
      const res = await apiFetch<{ ok: boolean; reward?: number; wallet?: { points: number } }>(
        "/api/arena/bot-reward",
        token,
        { method: "POST" }
      );
      if (typeof res?.wallet?.points === "number") {
        onPointsUpdated(res.wallet.points);
      }
      Alert.alert("🏆 انتصار على الروبوت الذكي!", "تم إضافة +25 🪙 إلى محفظتك تلقائياً!");
    } catch {}
  }

  function checkXo(b: string[]): "X" | "O" | "DRAW" | null {
    const lines = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ];
    for (const [a, c, d] of lines) {
      if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a] as "X" | "O";
    }
    return b.every(Boolean) ? "DRAW" : null;
  }

  function handleXoMove(idx: number) {
    if (xoResult || xoBoard[idx]) return;
    const next = [...xoBoard];
    next[idx] = "X";
    const w1 = checkXo(next);
    if (w1 === "X") {
      setXoBoard(next);
      setXoResult("WIN");
      grantBotWinReward();
      return;
    }
    if (w1 === "DRAW") {
      setXoBoard(next);
      setXoResult("DRAW");
      return;
    }
    // Smart Bot move: win if possible, block X, center, else random
    const empty = next.map((v, i) => (!v ? i : -1)).filter((i) => i >= 0);
    let pick = empty[0];
    for (const sym of ["O", "X"]) {
      const found = empty.find((pos) => {
        const test = [...next];
        test[pos] = sym;
        return checkXo(test) === sym;
      });
      if (found !== undefined) {
        pick = found;
        break;
      }
    }
    if (pick === empty[0] && next[4] === "") pick = 4;
    else if (pick === empty[0] && Math.random() < 0.7) pick = empty[Math.floor(Math.random() * empty.length)];
    next[pick] = "O";
    setXoBoard(next);
    const w2 = checkXo(next);
    if (w2 === "O") setXoResult("LOSE");
    else if (w2 === "DRAW") setXoResult("DRAW");
  }

  function playRps(pick: "rock" | "paper" | "scissors") {
    if (rpsScore.me >= 2 || rpsScore.bot >= 2) return;
    const opts = ["rock", "paper", "scissors"] as const;
    const labels: Record<string, string> = { rock: "🪨 حجر", paper: "📄 ورقة", scissors: "✂️ مقص" };
    const bot = opts[Math.floor(Math.random() * 3)];
    let mePts = rpsScore.me;
    let botPts = rpsScore.bot;
    let status = "تعادل الجولة!";
    if (
      (pick === "rock" && bot === "scissors") ||
      (pick === "paper" && bot === "rock") ||
      (pick === "scissors" && bot === "paper")
    ) {
      mePts += 1;
      status = "أنت ربحت الجولة 🔥";
    } else if (pick !== bot) {
      botPts += 1;
      status = "الروبوت كسب الجولة 🤖";
    }
    setRpsScore({
      me: mePts,
      bot: botPts,
      round: rpsScore.round + 1,
      lastNote: `أنت: ${labels[pick]} | الروبوت: ${labels[bot]} ← ${status}`,
    });
    if (mePts >= 2) grantBotWinReward();
  }

  function answerMath(val: number) {
    if (mathDone) return;
    if (val === mathQ.ans) {
      const nextScore = mathScore + 1;
      setMathScore(nextScore);
      if (nextScore >= 5) {
        setMathDone(true);
        grantBotWinReward();
        return;
      }
    } else {
      Alert.alert("إجابة خاطئة", `الجواب الصحيح كان ${mathQ.ans} — حاول في السؤال التالي!`);
    }
    setMathQ(makeMathQuestion());
  }

  useEffect(() => {
    setXoBoard(Array(9).fill(""));
    setXoResult(null);
  }, [mode]);

  const canLudoMove = (pos: number, roll: number) => (pos === 0 ? roll === 6 : pos < 57 && pos + roll <= 57);

  function applyLudoMove(side: "host" | "guest", idx: number, curState = ludo) {
    const my = [...(side === "host" ? curState.hostTokens : curState.guestTokens)];
    const opp = [...(side === "host" ? curState.guestTokens : curState.hostTokens)];
    const myOff = side === "host" ? 0 : 26;
    const oppOff = side === "host" ? 26 : 0;
    const roll = curState.lastRoll;
    const cur = my[idx];
    const nextPos = cur === 0 ? 1 : cur + roll;
    my[idx] = nextPos;

    let captured = false;
    if (nextPos >= 1 && nextPos <= 51) {
      const myGlobal = (myOff + nextPos - 1) % 52;
      if (!SAFE_GLOBAL.has(myGlobal)) {
        opp.forEach((opPos, oi) => {
          if (opPos >= 1 && opPos <= 51 && (oppOff + opPos - 1) % 52 === myGlobal) {
            opp[oi] = 0;
            captured = true;
          }
        });
      }
    }

    const reachedHome = nextPos === 57;
    const won = my.every((p) => p === 57);
    const bonus = roll === 6 || captured || reachedHome;
    const nextTurn: "host" | "guest" = won ? side : bonus ? side : side === "host" ? "guest" : "host";

    const nextState = {
      hostTokens: side === "host" ? my : opp,
      guestTokens: side === "guest" ? my : opp,
      turn: nextTurn,
      lastRoll: roll,
      rollReady: false,
      chat: curState.chat,
      lastLog: won
        ? side === "host"
          ? "🏆 مبروك! فزت في لعبة لودو!"
          : "🤖 فاز الروبوت هذه الجولة!"
        : captured
        ? "💥 أكلت حجراً وأعدته للقاعدة! دور إضافي!"
        : reachedHome
        ? "👑 وصل حجر إلى التاج! دور إضافي!"
        : cur === 0
        ? "🚀 خرج حجر جديد إلى الساحة!"
        : `تحرّك الحجر ${roll} خطوات`,
      winner: won ? side : null,
    };
    setLudo(nextState);
    if (won && side === "host") void grantBotWinReward();
  }

  function handleLudoChat(text: string) {
    const clean = text.trim();
    if (!clean) return;
    const myMsg = { id: `lc_${Date.now()}`, isHost: true, text: clean, ts: Date.now() };
    setLudo((s) => ({ ...s, chat: [...s.chat, myMsg].slice(-30) }));
    setTimeout(() => {
      const replies = ["بالتوفيق يا بطل! 🎲", "لعبة ممتعة جداً 🔥", "استعد، دوري قادم! 😎", "أحسنت 👏"];
      const botMsg = {
        id: `lc_b_${Date.now()}`,
        isHost: false,
        text: replies[Math.floor(Math.random() * replies.length)],
        ts: Date.now(),
      };
      setLudo((s) => ({ ...s, chat: [...s.chat, botMsg].slice(-30) }));
    }, 650);
  }

  function handlePlayerLudoRoll() {
    if (ludo.turn !== "host" || ludo.rollReady || ludo.winner) return;
    const roll = Math.floor(1 + Math.random() * 6);
    const canMove = ludo.hostTokens.some((p) => canLudoMove(p, roll));
    if (!canMove) {
      setLudo((s) => ({
        ...s,
        lastRoll: roll,
        rollReady: false,
        turn: "guest",
        lastLog: `🎲 نرد ${roll} — لا توجد حركة متاحة، دور الروبوت!`,
      }));
    } else {
      setLudo((s) => ({
        ...s,
        lastRoll: roll,
        rollReady: true,
        lastLog: `🎲 ظهر ${roll} — اضغط على الحجر المضيء للتحرك!`,
      }));
    }
  }

  // Smart AI turn for Solo Ludo
  useEffect(() => {
    if (mode !== "ludo" || ludo.turn !== "guest" || ludo.winner) return;
    const t = setTimeout(() => {
      const roll = Math.floor(1 + Math.random() * 6);
      const valid = ludo.guestTokens
        .map((pos, idx) => ({ pos, idx }))
        .filter((x) => canLudoMove(x.pos, roll));
      if (valid.length === 0) {
        setLudo((s) => ({
          ...s,
          lastRoll: roll,
          rollReady: false,
          turn: "host",
          lastLog: `🤖 رمى الروبوت ${roll} — لا توجد حركة، دورك الآن!`,
        }));
        return;
      }
      // Prefer: home (57) -> capture -> leave base (0) -> furthest token
      const pick =
        valid.find((x) => x.pos + roll === 57) ||
        valid.find((x) => {
          const np = x.pos === 0 ? 1 : x.pos + roll;
          if (np > 51) return false;
          const g = (26 + np - 1) % 52;
          return !SAFE_GLOBAL.has(g) && ludo.hostTokens.some((hp) => hp >= 1 && hp <= 51 && (hp - 1) % 52 === g);
        }) ||
        valid.find((x) => x.pos === 0) ||
        valid.sort((a, b) => b.pos - a.pos)[0];

      applyLudoMove("guest", pick.idx, { ...ludo, lastRoll: roll, rollReady: true });
    }, 850);
    return () => clearTimeout(t);
  }, [mode, ludo.turn, ludo.rollReady, ludo.winner, JSON.stringify(ludo.guestTokens), JSON.stringify(ludo.hostTokens)]);

  return (
    <View style={[styles.wrap, { backgroundColor: theme.surface, borderColor: theme.borderGlow }]}>
      <View style={styles.topRow}>
        <TouchableOpacity onPress={onClose} style={[styles.exitPill, { backgroundColor: theme.surface2 }]}>
          <Text style={{ color: theme.muted, fontSize: 11.5, fontWeight: "800" }}>✕ إغلاق التدريب</Text>
        </TouchableOpacity>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 14.5 }}>🤖 وضع اللعب الفردي</Text>
          <Text style={{ color: theme.success, fontSize: 11, fontWeight: "800" }}>العب الآن في أي وقت · الفوز = +25 🪙</Text>
        </View>
      </View>

      <View style={{ flexDirection: "row-reverse", gap: 6, flexWrap: "wrap" }}>
        {[
          { id: "ludo" as const, label: "🎲 لودو" },
          { id: "xo" as const, label: "❌⭕ إكس-أو" },
          { id: "rps" as const, label: "🪨 حجر ورقة" },
          { id: "math" as const, label: "🧮 سرعة حساب" },
        ].map((m) => (
          <TouchableOpacity
            key={m.id}
            onPress={() => {
              setMode(m.id);
              if (m.id === "ludo") setLudoFullOpen(true);
            }}
            style={[
              styles.tab,
              {
                backgroundColor: mode === m.id ? theme.primarySoft : theme.surface2,
                borderColor: mode === m.id ? theme.primary : theme.border,
              },
            ]}
          >
            <Text style={{ color: mode === m.id ? theme.primary : theme.text, fontWeight: "900", fontSize: 12 }}>
              {m.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {mode === "ludo" && (
        <View style={{ gap: 10, alignItems: "center", paddingVertical: 14 }}>
          <TouchableOpacity
            onPress={() => setLudoFullOpen(true)}
            style={{ backgroundColor: theme.primary, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 14 }}
          >
            <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 14 }}>🎲 فتح لودو بشاشة كاملة 👑</Text>
          </TouchableOpacity>
          {ludoFullOpen && (
            <RealLudoBoard
              hostTokens={ludo.hostTokens}
              guestTokens={ludo.guestTokens}
              turn={ludo.turn}
              lastRoll={ludo.lastRoll}
              rollReady={ludo.rollReady}
              lastLog={ludo.lastLog}
              isHost={true}
              theme={theme}
              hostLabel="أنت 🔴"
              guestLabel="الروبوت 🟡"
              chat={ludo.chat}
              onSendChat={handleLudoChat}
              onRoll={handlePlayerLudoRoll}
              onMoveToken={(idx) => applyLudoMove("host", idx)}
              onExitFullscreen={() => setLudoFullOpen(false)}
              forfeitLabel="خروج"
            />
          )}
        </View>
      )}

      {mode === "xo" && (
        <View style={{ alignItems: "center", gap: 10 }}>
          <View style={styles.xoGrid}>
            {xoBoard.map((cell, idx) => (
              <TouchableOpacity
                key={idx}
                onPress={() => handleXoMove(idx)}
                style={[styles.xoCell, { backgroundColor: theme.surface2, borderColor: theme.borderGlow }]}
              >
                <Text style={{ fontSize: 28, fontWeight: "900", color: cell === "X" ? "#F5C65C" : "#38BDF8" }}>
                  {cell}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {xoResult && (
            <TouchableOpacity
              onPress={() => {
                setXoBoard(Array(9).fill(""));
                setXoResult(null);
              }}
            >
              <LinearGradient colors={theme.btnGrad} style={styles.retryBtn}>
                <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 12.5 }}>
                  {xoResult === "WIN" ? "🏆 فزت! العب جولة أخرى (+25 🪙)" : xoResult === "DRAW" ? "🤝 تعادل! أعد اللعب" : "🤖 فاز الروبوت! انتقم الآن"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      )}

      {mode === "rps" && (
        <View style={{ alignItems: "center", gap: 10 }}>
          <Text style={{ color: theme.text, fontWeight: "900", fontSize: 14 }}>
            أنت {rpsScore.me} — {rpsScore.bot} الروبوت (أول من يصل لـ 2)
          </Text>
          <Text style={{ color: theme.muted, fontSize: 12, textAlign: "center" }}>{rpsScore.lastNote}</Text>
          <View style={{ flexDirection: "row-reverse", gap: 10 }}>
            {[
              { id: "rock" as const, icon: "🪨", label: "حجر" },
              { id: "paper" as const, icon: "📄", label: "ورقة" },
              { id: "scissors" as const, icon: "✂️", label: "مقص" },
            ].map((b) => (
              <TouchableOpacity
                key={b.id}
                onPress={() => playRps(b.id)}
                style={[styles.rpsBtn, { backgroundColor: theme.surface2, borderColor: theme.borderGlow }]}
              >
                <Text style={{ fontSize: 24 }}>{b.icon}</Text>
                <Text style={{ color: theme.text, fontSize: 11.5, fontWeight: "800" }}>{b.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {(rpsScore.me >= 2 || rpsScore.bot >= 2) && (
            <TouchableOpacity onPress={() => setRpsScore({ me: 0, bot: 0, round: 1, lastNote: "جولة جديدة!" })}>
              <LinearGradient colors={theme.btnGrad} style={styles.retryBtn}>
                <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 12.5 }}>
                  {rpsScore.me >= 2 ? "🏆 مبروك +25 🪙! العب مجدداً" : "🔄 جولة جديدة"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      )}

      {mode === "math" && (
        <View style={{ alignItems: "center", gap: 10 }}>
          <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 13 }}>
            التقدم نحو +25 🪙: {mathScore} / 5 إجابات صحيحة
          </Text>
          <Text style={{ color: theme.text, fontSize: 22, fontWeight: "900" }}>{mathQ.text}</Text>
          <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
            {mathQ.options.map((opt) => (
              <TouchableOpacity
                key={opt}
                onPress={() => answerMath(opt)}
                style={[styles.mathOpt, { backgroundColor: theme.surface2, borderColor: theme.borderGlow }]}
              >
                <Text style={{ color: theme.text, fontWeight: "900", fontSize: 16 }}>{opt}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {mathDone && (
            <TouchableOpacity
              onPress={() => {
                setMathScore(0);
                setMathDone(false);
                setMathQ(makeMathQuestion());
              }}
            >
              <LinearGradient colors={theme.btnGrad} style={styles.retryBtn}>
                <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 12.5 }}>🔄 تحدي حساب جديد (+25 🪙)</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 20, padding: 14, borderWidth: 1, gap: 12 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  exitPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 12, borderWidth: 1, alignItems: "center" },
  xoGrid: { width: 228, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  xoCell: { width: 72, height: 72, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  retryBtn: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999 },
  rpsBtn: { width: 82, height: 76, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center", gap: 3 },
  mathOpt: { width: "44%", paddingVertical: 12, borderRadius: 14, borderWidth: 1, alignItems: "center" },
});
