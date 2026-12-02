import React, { useEffect, useRef, useState } from "react";
import { Animated, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import type { AppTheme } from "../theme";
import RealLudoBoard from "./RealLudoBoard";
import RealDominoBoard from "./RealDominoBoard";
import { gameSounds, getLudoMuted, setLudoMuted } from "../services/ludoSounds";

type BotMode = "ludo" | "domino" | "connect4" | "penalty" | "memory" | "xo" | "rps" | "math";

const SAFE_GLOBAL = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const MEMORY_ICONS = ["👑", "💎", "🔥", "⚡", "🦁", "🚀"];

function makeMemoryDeck() {
  const deck = [...MEMORY_ICONS, ...MEMORY_ICONS]
    .sort(() => Math.random() - 0.5)
    .map((emoji, idx) => ({ id: idx, emoji, flipped: false, matched: false }));
  return deck;
}

function checkC4Winner(b: string[]): "R" | "Y" | "DRAW" | null {
  const R = 6;
  const C = 7;
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      const v = b[r * C + c];
      if (!v) continue;
      for (const [dr, dc] of dirs) {
        let count = 1;
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr >= 0 && nr < R && nc >= 0 && nc < C && b[nr * C + nc] === v) count++;
          else break;
        }
        if (count === 4) return v as "R" | "Y";
      }
    }
  }
  if (b.every((x) => x !== "")) return "DRAW";
  return null;
}

export default function ArenaBotPractice({
  theme,
  onClose,
}: {
  theme: AppTheme;
  token?: string | null;
  onPointsUpdated?: (pts: number) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<BotMode>("ludo");
  const [muted, setMuted] = useState(getLudoMuted());
  const [ludoFullOpen, setLudoFullOpen] = useState(false);
  const [dominoFullOpen, setDominoFullOpen] = useState(false);

  function makeDominoState() {
    const tiles: [number, number][] = [];
    for (let i = 0; i <= 6; i++) for (let j = i; j <= 6; j++) tiles.push([i, j]);
    tiles.sort(() => Math.random() - 0.5);
    return {
      myHand: tiles.slice(0, 7),
      botHand: tiles.slice(7, 14),
      pool: tiles.slice(14),
      chain: [] as [number, number][],
      leftEnd: -1,
      rightEnd: -1,
      turn: "host" as "host" | "guest",
      passes: 0,
      chat: [] as { id: string; isHost: boolean; text: string; ts: number }[],
      lastLog: "العب أول قطعة دومينو على الطاولة! 🀄",
      winner: null as "host" | "guest" | "DRAW" | null,
    };
  }

  const [domino, setDomino] = useState(() => makeDominoState());

  // 1) Ludo vs AI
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

  // 2) Connect-4 vs AI
  const [c4Board, setC4Board] = useState<string[]>(Array(42).fill(""));
  const [c4Turn, setC4Turn] = useState<"R" | "Y">("R");
  const [c4Winner, setC4Winner] = useState<"R" | "Y" | "DRAW" | null>(null);

  // 3) Penalty Shootout vs AI
  const [penRound, setPenRound] = useState(1);
  const [penScore, setPenScore] = useState({ me: 0, bot: 0 });
  const [penKeeperDir, setPenKeeperDir] = useState<"left" | "center" | "right">("center");
  const [penBallDir, setPenBallDir] = useState<"left" | "center" | "right" | null>(null);
  const [penMsg, setPenMsg] = useState("⚽ اختر زاوية التسديد في المرمى!");
  const ballAnim = useRef(new Animated.Value(0)).current;

  // 4) Memory Cards
  const [cards, setCards] = useState(() => makeMemoryDeck());
  const [picked, setPicked] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [memLock, setMemLock] = useState(false);

  // 5) XO
  const [xoBoard, setXoBoard] = useState<string[]>(Array(9).fill(""));
  const [xoResult, setXoResult] = useState<"WIN" | "LOSE" | "DRAW" | null>(null);

  // 6) RPS
  const [rpsScore, setRpsScore] = useState({ me: 0, bot: 0, lastNote: "اختر حجر أو ورقة أو مقص!" });

  // 7) Speed Math
  const [mathQ, setMathQ] = useState(() => makeMathQuestion());
  const [mathScore, setMathScore] = useState(0);
  const [mathDone, setMathDone] = useState(false);

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    setLudoMuted(next);
  }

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

  // ===== LUDO LOGIC =====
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

    setLudo({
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
    });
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
      gameSounds.wrong();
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

  useEffect(() => {
    if (mode !== "ludo" || ludo.turn !== "guest" || ludo.winner || !ludoFullOpen) return;
    const t = setTimeout(() => {
      const roll = Math.floor(1 + Math.random() * 6);
      const valid = ludo.guestTokens.map((pos, idx) => ({ pos, idx })).filter((x) => canLudoMove(x.pos, roll));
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
  }, [mode, ludoFullOpen, ludo.turn, ludo.rollReady, ludo.winner, JSON.stringify(ludo.guestTokens), JSON.stringify(ludo.hostTokens)]);

  // ===== CONNECT-4 LOGIC =====
  function dropC4(col: number) {
    if (c4Turn !== "R" || c4Winner) return;
    const next = [...c4Board];
    let placedRow = -1;
    for (let r = 5; r >= 0; r--) {
      if (!next[r * 7 + col]) {
        next[r * 7 + col] = "R";
        placedRow = r;
        break;
      }
    }
    if (placedRow === -1) return;
    gameSounds.drop();
    setC4Board(next);
    const w = checkC4Winner(next);
    if (w) {
      setC4Winner(w);
      if (w === "R") gameSounds.win();
      return;
    }
    setC4Turn("Y");
    setTimeout(() => {
      const availCols = [0, 1, 2, 3, 4, 5, 6].filter((c) => !next[c]);
      if (availCols.length === 0) return;
      // Smart AI: try winning move, then block player, else center/random
      let pickCol = availCols[Math.floor(Math.random() * availCols.length)];
      for (const sym of ["Y", "R"]) {
        for (const c of availCols) {
          const sim = [...next];
          for (let r = 5; r >= 0; r--) {
            if (!sim[r * 7 + c]) { sim[r * 7 + c] = sym; break; }
          }
          if (checkC4Winner(sim) === sym) { pickCol = c; break; }
        }
        if (pickCol !== undefined && next[pickCol] === "") {
          // check if found
          const sim = [...next];
          for (let r = 5; r >= 0; r--) { if (!sim[r * 7 + pickCol]) { sim[r * 7 + pickCol] = sym; break; } }
          if (checkC4Winner(sim) === sym) break;
        }
      }
      const afterBot = [...next];
      for (let r = 5; r >= 0; r--) {
        if (!afterBot[r * 7 + pickCol]) {
          afterBot[r * 7 + pickCol] = "Y";
          break;
        }
      }
      gameSounds.drop();
      setC4Board(afterBot);
      const bw = checkC4Winner(afterBot);
      if (bw) {
        setC4Winner(bw);
        if (bw === "Y") gameSounds.lose();
      } else {
        setC4Turn("R");
      }
    }, 450);
  }

  // ===== PENALTY LOGIC =====
  function shootPenalty(dir: "left" | "center" | "right") {
    if (penRound > 5 || penBallDir) return;
    gameSounds.kick();
    const dirs: ("left" | "center" | "right")[] = ["left", "center", "right"];
    const keeper = dirs[Math.floor(Math.random() * 3)];
    setPenBallDir(dir);
    setPenKeeperDir(keeper);
    ballAnim.setValue(0);
    Animated.timing(ballAnim, { toValue: 1, duration: 420, useNativeDriver: true }).start(() => {
      const scored = dir !== keeper;
      if (scored) {
        gameSounds.goal();
        setPenScore((s) => ({ ...s, me: s.me + 1 }));
        setPenMsg("⚽ جوووول! تسديدة صاروخية في الشباك! 🔥");
      } else {
        gameSounds.save();
        setPenScore((s) => ({ ...s, bot: s.bot + 1 }));
        setPenMsg("🧤 تصدى الحارس للكرة!");
      }
      setTimeout(() => {
        setPenBallDir(null);
        setPenKeeperDir("center");
        setPenRound((r) => r + 1);
      }, 950);
    });
  }

  // ===== MEMORY LOGIC =====
  function flipCard(idx: number) {
    if (memLock || cards[idx].flipped || cards[idx].matched) return;
    gameSounds.flip();
    const nextCards = cards.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    setCards(nextCards);
    const nextPicked = [...picked, idx];
    setPicked(nextPicked);

    if (nextPicked.length === 2) {
      setMoves((m) => m + 1);
      setMemLock(true);
      const [a, b] = nextPicked;
      if (nextCards[a].emoji === nextCards[b].emoji) {
        setTimeout(() => {
          const matchedDeck = nextCards.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
          setCards(matchedDeck);
          setPicked([]);
          setMemLock(false);
          if (matchedDeck.every((c) => c.matched)) gameSounds.win();
          else gameSounds.match();
        }, 280);
      } else {
        setTimeout(() => {
          setCards(nextCards.map((c, i) => (i === a || i === b ? { ...c, flipped: false } : c)));
          setPicked([]);
          setMemLock(false);
        }, 700);
      }
    }
  }

  // ===== XO LOGIC =====
  function checkXoWinner(b: string[]): "X" | "O" | "DRAW" | null {
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6],
    ];
    for (const [a, c, d] of lines) {
      if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a] as "X" | "O";
    }
    if (b.every((x) => x !== "")) return "DRAW";
    return null;
  }

  function handleXoMove(idx: number) {
    if (xoBoard[idx] || xoResult) return;
    gameSounds.tap();
    const next = [...xoBoard];
    next[idx] = "X";
    const w1 = checkXoWinner(next);
    if (w1) {
      setXoBoard(next);
      setXoResult(w1 === "X" ? "WIN" : "DRAW");
      if (w1 === "X") gameSounds.win();
      return;
    }
    const empty = next.map((v, i) => (v === "" ? i : -1)).filter((i) => i !== -1);
    const findBest = (sym: string) =>
      empty.find((i) => {
        const copy = [...next];
        copy[i] = sym;
        return checkXoWinner(copy) === sym;
      });
    const botPick = findBest("O") ?? findBest("X") ?? (empty.includes(4) ? 4 : empty[Math.floor(Math.random() * empty.length)]);
    if (botPick !== undefined) next[botPick] = "O";
    const w2 = checkXoWinner(next);
    setXoBoard(next);
    if (w2) {
      setXoResult(w2 === "O" ? "LOSE" : "DRAW");
      if (w2 === "O") gameSounds.lose();
    }
  }

  // ===== RPS LOGIC =====
  function playRps(pick: "rock" | "paper" | "scissors") {
    if (rpsScore.me >= 2 || rpsScore.bot >= 2) return;
    gameSounds.tap();
    const opts: ("rock" | "paper" | "scissors")[] = ["rock", "paper", "scissors"];
    const bot = opts[Math.floor(Math.random() * 3)];
    let myPts = rpsScore.me;
    let botPts = rpsScore.bot;
    const win =
      (pick === "rock" && bot === "scissors") ||
      (pick === "paper" && bot === "rock") ||
      (pick === "scissors" && bot === "paper");
    if (win) { myPts += 1; gameSounds.match(); }
    else if (pick !== bot) { botPts += 1; gameSounds.wrong(); }
    const labels = { rock: "🪨 حجر", paper: "📄 ورقة", scissors: "✂️ مقص" };
    const status = win ? "فزت بالجولة! 🔥" : pick === bot ? "تعادل! 🤝" : "فاز الروبوت 🤖";
    setRpsScore({ me: myPts, bot: botPts, lastNote: `أنت: ${labels[pick]} | الروبوت: ${labels[bot]} ← ${status}` });
    if (myPts >= 2) gameSounds.win();
    else if (botPts >= 2) gameSounds.lose();
  }

  // ===== MATH LOGIC =====
  function answerMath(val: number) {
    if (mathDone) return;
    if (val === mathQ.ans) {
      const next = mathScore + 1;
      setMathScore(next);
      if (next >= 5) {
        setMathDone(true);
        gameSounds.win();
      } else {
        gameSounds.match();
        setMathQ(makeMathQuestion());
      }
    } else {
      gameSounds.wrong();
      setMathQ(makeMathQuestion());
    }
  }

  // ===== DOMINOES LOGIC =====
  function playDominoTile(side: "host" | "guest", tileIdx: number, endSide: "left" | "right", cur = domino) {
    if (cur.winner) return;
    const hand = [...(side === "host" ? cur.myHand : cur.botHand)];
    const [a, b] = hand[tileIdx];
    const chain = [...cur.chain];
    let leftEnd = cur.leftEnd;
    let rightEnd = cur.rightEnd;

    if (chain.length === 0) {
      chain.push([a, b]);
      leftEnd = a;
      rightEnd = b;
    } else if (endSide === "left") {
      if (b === leftEnd) { chain.unshift([a, b]); leftEnd = a; }
      else if (a === leftEnd) { chain.unshift([b, a]); leftEnd = b; }
      else return;
    } else {
      if (a === rightEnd) { chain.push([a, b]); rightEnd = b; }
      else if (b === rightEnd) { chain.push([b, a]); rightEnd = a; }
      else return;
    }
    hand.splice(tileIdx, 1);
    const won = hand.length === 0 ? side : null;
    if (won === "host") gameSounds.win();
    else if (won === "guest") gameSounds.lose();

    setDomino({
      ...cur,
      myHand: side === "host" ? hand : cur.myHand,
      botHand: side === "guest" ? hand : cur.botHand,
      chain,
      leftEnd,
      rightEnd,
      passes: 0,
      turn: won ? side : side === "host" ? "guest" : "host",
      lastLog: won
        ? won === "host" ? "🏆 مبروك! فزت في الدومينو!" : "🤖 فاز الروبوت في الدومينو!"
        : `${side === "host" ? "أنت" : "الروبوت"} لعب [${a}|${b}]`,
      winner: won,
    });
  }

  function drawOrPassDomino(side: "host" | "guest", cur = domino) {
    if (cur.winner) return;
    const hand = [...(side === "host" ? cur.myHand : cur.botHand)];
    const pool = [...cur.pool];
    if (pool.length > 0) {
      const drawn = pool.pop()!;
      hand.push(drawn);
      setDomino({
        ...cur,
        myHand: side === "host" ? hand : cur.myHand,
        botHand: side === "guest" ? hand : cur.botHand,
        pool,
        passes: 0,
        lastLog: `${side === "host" ? "سحبت قطعة من المخزن 🃏" : "سحب الروبوت قطعة من المخزن 🃏"}`,
      });
    } else {
      const passes = cur.passes + 1;
      let winner: "host" | "guest" | "DRAW" | null = null;
      if (passes >= 2) {
        const sum = (h: [number, number][]) => h.reduce((s, [x, y]) => s + x + y, 0);
        const ms = sum(cur.myHand);
        const bs = sum(cur.botHand);
        winner = ms < bs ? "host" : bs < ms ? "guest" : "DRAW";
        if (winner === "host") gameSounds.win();
        else if (winner === "guest") gameSounds.lose();
      }
      setDomino({
        ...cur,
        passes,
        turn: winner ? cur.turn : side === "host" ? "guest" : "host",
        winner,
        lastLog: winner
          ? winner === "host" ? "🏆 فزت بأقل مجموع نقاط!" : winner === "guest" ? "🤖 فاز الروبوت بأقل مجموع!" : "🤝 تعادل!"
          : `${side === "host" ? "مررت الدور" : "مرر الروبوت الدور"} ⏭️`,
      });
    }
  }

  function handleDominoChat(text: string) {
    const clean = text.trim();
    if (!clean) return;
    const myMsg = { id: `dc_${Date.now()}`, isHost: true, text: clean, ts: Date.now() };
    setDomino((s) => ({ ...s, chat: [...s.chat, myMsg].slice(-30) }));
    setTimeout(() => {
      const replies = ["ضربة معلم! 🀄", "لعب نظيف 🔥", "انتبه من المخزن! 😎", "أحسنت 👏"];
      const botMsg = { id: `dc_b_${Date.now()}`, isHost: false, text: replies[Math.floor(Math.random() * replies.length)], ts: Date.now() };
      setDomino((s) => ({ ...s, chat: [...s.chat, botMsg].slice(-30) }));
    }, 650);
  }

  useEffect(() => {
    if (mode !== "domino" || domino.turn !== "guest" || domino.winner || !dominoFullOpen) return;
    const t = setTimeout(() => {
      const idx = domino.botHand.findIndex(
        ([a, b]) => domino.chain.length === 0 || a === domino.leftEnd || b === domino.leftEnd || a === domino.rightEnd || b === domino.rightEnd
      );
      if (idx !== -1) {
        const [a, b] = domino.botHand[idx];
        const endSide: "left" | "right" = domino.chain.length === 0 || a === domino.rightEnd || b === domino.rightEnd ? "right" : "left";
        playDominoTile("guest", idx, endSide, domino);
      } else {
        drawOrPassDomino("guest", domino);
      }
    }, 850);
    return () => clearTimeout(t);
  }, [mode, dominoFullOpen, domino.turn, domino.winner, domino.botHand.length, domino.pool.length, domino.chain.length]);

  const ballTranslateY = ballAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -82] });
  const ballTranslateX = ballAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, penBallDir === "left" ? -78 : penBallDir === "right" ? 78 : 0],
  });

  return (
    <View style={[styles.wrap, { backgroundColor: theme.surface, borderColor: theme.borderGlow }]}>
      <View style={styles.topRow}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <TouchableOpacity onPress={onClose} style={[styles.exitPill, { backgroundColor: theme.surface2 }]}>
            <Text style={{ color: theme.muted, fontSize: 11.5, fontWeight: "800" }}>✕ إغلاق</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={toggleMute} style={[styles.soundPill, { borderColor: theme.borderGlow }]}>
            <Ionicons name={muted ? "volume-mute" : "volume-high"} size={16} color={theme.primary} />
          </TouchableOpacity>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 14.5 }}>🎮 صالة الألعاب الفردية</Text>
          <Text style={{ color: theme.success, fontSize: 11, fontWeight: "800" }}>لعب مجاني بالكامل · بدون عملات ✨</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, flexDirection: "row-reverse" }}>
        {[
          { id: "ludo" as const, label: "🎲 لودو" },
          { id: "domino" as const, label: "🀄 دومينو" },
          { id: "connect4" as const, label: "🔴 4 على التوالي" },
          { id: "penalty" as const, label: "⚽ ركلات الترجيح" },
          { id: "memory" as const, label: "🃏 الذاكرة" },
          { id: "xo" as const, label: "❌⭕ إكس-أو" },
          { id: "rps" as const, label: "🪨 حجر ورقة" },
          { id: "math" as const, label: "🧮 الحساب" },
        ].map((m) => (
          <TouchableOpacity
            key={m.id}
            onPress={() => {
              gameSounds.tap();
              setMode(m.id);
              if (m.id === "ludo") setLudoFullOpen(true);
              if (m.id === "domino") setDominoFullOpen(true);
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
      </ScrollView>

      {/* 1b) DOMINOES VIP */}
      {mode === "domino" && (
        <View style={{ gap: 10, alignItems: "center", paddingVertical: 14 }}>
          <Text style={{ color: theme.muted, fontSize: 12, textAlign: "center" }}>
            طاولة دومينو خضراء VIP بنقاط حقيقية 3D، أصوات، ودردشة ضد الذكاء الاصطناعي!
          </Text>
          <View style={{ flexDirection: "row-reverse", gap: 8, width: "100%" }}>
            <TouchableOpacity onPress={() => setDominoFullOpen(true)} style={{ flex: 1 }}>
              <LinearGradient colors={theme.btnGrad} style={styles.launchFullBtn}>
                <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 14 }}>🀄 دخول الدومينو بشاشة كاملة</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => { setDomino(makeDominoState()); setDominoFullOpen(true); }}
              style={[styles.tab, { justifyContent: "center", borderColor: theme.borderGlow, backgroundColor: theme.surface2 }]}
            >
              <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 12 }}>🔄 جديدة</Text>
            </TouchableOpacity>
          </View>
          {dominoFullOpen && (
            <RealDominoBoard
              myHand={domino.myHand}
              oppCount={domino.botHand.length}
              poolCount={domino.pool.length}
              chain={domino.chain}
              leftEnd={domino.leftEnd}
              rightEnd={domino.rightEnd}
              myTurn={domino.turn === "host" && !domino.winner}
              isHost={true}
              oppLabel="الروبوت 🤖"
              lastLog={domino.lastLog}
              chat={domino.chat}
              onPlayTile={(idx, side) => playDominoTile("host", idx, side)}
              onDrawOrPass={() => drawOrPassDomino("host")}
              onSendChat={handleDominoChat}
              onExit={() => setDominoFullOpen(false)}
              exitLabel="خروج"
            />
          )}
        </View>
      )}

      {/* 1) LUDO */}
      {mode === "ludo" && (
        <View style={{ gap: 10, alignItems: "center", paddingVertical: 14 }}>
          <Text style={{ color: theme.muted, fontSize: 12, textAlign: "center" }}>
            لوحة 15×15 حقيقية بأحجار متحركة، أصوات، ودردشة ضد الذكاء الاصطناعي!
          </Text>
          <TouchableOpacity onPress={() => setLudoFullOpen(true)} style={{ width: "100%" }}>
            <LinearGradient colors={theme.btnGrad} style={styles.launchFullBtn}>
              <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 14.5 }}>🎲 دخول لودو بشاشة كاملة 👑</Text>
            </LinearGradient>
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

      {/* 2) CONNECT-4 */}
      {mode === "connect4" && (
        <View style={{ alignItems: "center", gap: 10 }}>
          <Text style={{ color: c4Winner ? "#34D399" : theme.primary, fontWeight: "900", fontSize: 13.5 }}>
            {c4Winner === "R" ? "🏆 مبروك! فزت بـ 4 على التوالي!" : c4Winner === "Y" ? "🤖 فاز الروبوت!" : c4Winner === "DRAW" ? "🤝 تعادل!" : c4Turn === "R" ? "🔴 دورك — اضغط على أي عمود" : "🟡 الروبوت يفكر..."}
          </Text>
          <View style={styles.c4Frame}>
            {Array.from({ length: 6 }, (_, r) => (
              <View key={r} style={{ flexDirection: "row", gap: 5 }}>
                {Array.from({ length: 7 }, (_, c) => {
                  const val = c4Board[r * 7 + c];
                  return (
                    <TouchableOpacity
                      key={c}
                      onPress={() => dropC4(c)}
                      style={[
                        styles.c4Slot,
                        {
                          backgroundColor: val === "R" ? "#EF4444" : val === "Y" ? "#FACC15" : "#070D1D",
                          borderColor: val ? "rgba(255,255,255,0.55)" : "#1E3A8A",
                          alignItems: "center",
                          justifyContent: "center",
                        },
                      ]}
                    >
                      {!!val && (
                        <View
                          style={{
                            width: 14,
                            height: 14,
                            borderRadius: 7,
                            backgroundColor: val === "R" ? "#FCA5A5" : "#FEF9C3",
                            opacity: 0.55,
                          }}
                        />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>
          {c4Winner && (
            <TouchableOpacity onPress={() => { setC4Board(Array(42).fill("")); setC4Turn("R"); setC4Winner(null); }}>
              <LinearGradient colors={theme.btnGrad} style={styles.retryBtn}>
                <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 12.5 }}>🔄 مباراة جديدة</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* 3) PENALTY SHOOTOUT */}
      {mode === "penalty" && (
        <View style={{ alignItems: "center", gap: 10 }}>
          <Text style={{ color: theme.text, fontWeight: "900", fontSize: 13.5 }}>
            ⚽ أنت {penScore.me} — {penScore.bot} الحارس (الركلة {Math.min(5, penRound)} / 5)
          </Text>
          <LinearGradient colors={["#064E3B", "#047857", "#065F46"]} style={styles.pitchBox}>
            <View style={styles.goalNet}>
              <Text
                style={{
                  fontSize: 32,
                  alignSelf: penKeeperDir === "left" ? "flex-start" : penKeeperDir === "right" ? "flex-end" : "center",
                }}
              >
                🧤
              </Text>
            </View>
            <Animated.Text
              style={{
                fontSize: 28,
                marginTop: 48,
                transform: [{ translateY: ballTranslateY }, { translateX: ballTranslateX }],
              }}
            >
              ⚽
            </Animated.Text>
          </LinearGradient>
          <Text style={{ color: "#FDE68A", fontSize: 12, fontWeight: "800", textAlign: "center" }}>{penMsg}</Text>
          {penRound <= 5 ? (
            <View style={{ flexDirection: "row-reverse", gap: 8, width: "100%" }}>
              {[
                { id: "right" as const, label: "➡️ يمين" },
                { id: "center" as const, label: "⬆️ وسط" },
                { id: "left" as const, label: "⬅️ يسار" },
              ].map((d) => (
                <TouchableOpacity
                  key={d.id}
                  disabled={Boolean(penBallDir)}
                  onPress={() => shootPenalty(d.id)}
                  style={[styles.choiceBtn, { backgroundColor: theme.surface2, borderColor: theme.borderGlow }]}
                >
                  <Text style={{ color: theme.text, fontWeight: "900", fontSize: 13 }}>{d.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => { setPenRound(1); setPenScore({ me: 0, bot: 0 }); setPenMsg("⚽ اختر زاوية التسديد في المرمى!"); }}
            >
              <LinearGradient colors={theme.btnGrad} style={styles.retryBtn}>
                <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 12.5 }}>
                  {penScore.me > penScore.bot ? "🏆 فزت! العب مجدداً" : "🔄 جولة جديدة"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* 4) MEMORY CARDS */}
      {mode === "memory" && (
        <View style={{ alignItems: "center", gap: 10 }}>
          <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 13 }}>
            🃏 المحاولات: {moves} · المطابقة: {cards.filter((c) => c.matched).length / 2} / 6
          </Text>
          <View style={styles.memGrid}>
            {cards.map((c, idx) => (
              <TouchableOpacity
                key={c.id}
                onPress={() => flipCard(idx)}
                style={[
                  styles.memCard,
                  {
                    backgroundColor: c.matched ? "rgba(34,197,94,0.25)" : c.flipped ? "#1E293B" : theme.surface2,
                    borderColor: c.matched ? "#22C55E" : c.flipped ? theme.primary : theme.borderGlow,
                  },
                ]}
              >
                <Text style={{ fontSize: 26 }}>{c.flipped || c.matched ? c.emoji : "❔"}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {cards.every((c) => c.matched) && (
            <TouchableOpacity onPress={() => { setCards(makeMemoryDeck()); setPicked([]); setMoves(0); }}>
              <LinearGradient colors={theme.btnGrad} style={styles.retryBtn}>
                <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 12.5 }}>🏆 ممتاز! جولة جديدة</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* 5) XO */}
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
            <TouchableOpacity onPress={() => { setXoBoard(Array(9).fill("")); setXoResult(null); }}>
              <LinearGradient colors={theme.btnGrad} style={styles.retryBtn}>
                <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 12.5 }}>
                  {xoResult === "WIN" ? "🏆 فزت! العب جولة أخرى" : xoResult === "DRAW" ? "🤝 تعادل! أعد اللعب" : "🤖 فاز الروبوت! انتقم الآن"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* 6) RPS */}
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
            <TouchableOpacity onPress={() => setRpsScore({ me: 0, bot: 0, lastNote: "جولة جديدة!" })}>
              <LinearGradient colors={theme.btnGrad} style={styles.retryBtn}>
                <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 12.5 }}>
                  {rpsScore.me >= 2 ? "🏆 مبروك! العب مجدداً" : "🔄 جولة جديدة"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* 7) MATH */}
      {mode === "math" && (
        <View style={{ alignItems: "center", gap: 10 }}>
          <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 13 }}>
            التقدم: {mathScore} / 5 إجابات صحيحة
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
            <TouchableOpacity onPress={() => { setMathScore(0); setMathDone(false); setMathQ(makeMathQuestion()); }}>
              <LinearGradient colors={theme.btnGrad} style={styles.retryBtn}>
                <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 12.5 }}>🏆 ممتاز! تحدي جديد</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 12 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  exitPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  soundPill: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  tab: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, alignItems: "center" },
  launchFullBtn: { borderRadius: 14, paddingVertical: 13, alignItems: "center" },
  c4Frame: { backgroundColor: "#1D4ED8", padding: 8, borderRadius: 14, gap: 5, borderWidth: 2, borderColor: "#60A5FA" },
  c4Slot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5 },
  pitchBox: { width: "100%", height: 155, borderRadius: 16, padding: 12, alignItems: "center", justifyContent: "space-between", borderWidth: 1.5, borderColor: "#34D399" },
  goalNet: { width: "86%", height: 48, borderTopWidth: 3, borderLeftWidth: 3, borderRightWidth: 3, borderColor: "#fff", borderTopLeftRadius: 8, borderTopRightRadius: 8, paddingHorizontal: 10, justifyContent: "center" },
  choiceBtn: { flex: 1, paddingVertical: 11, borderRadius: 12, borderWidth: 1, alignItems: "center" },
  memGrid: { flexDirection: "row", flexWrap: "wrap", width: 256, gap: 8, justifyContent: "center" },
  memCard: { width: 56, height: 56, borderRadius: 12, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  xoGrid: { flexDirection: "row", flexWrap: "wrap", width: 210, gap: 6, justifyContent: "center" },
  xoCell: { width: 64, height: 64, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  rpsBtn: { width: 82, height: 76, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center", gap: 4 },
  mathOpt: { width: 96, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: "center" },
  retryBtn: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 12 },
});
