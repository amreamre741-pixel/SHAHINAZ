import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "../store/AppContext";
import { apiFetch } from "../services/api";
import ArenaExtraBoards from "./ArenaExtraBoards";
import ArenaProBoards from "./ArenaProBoards";
import ArenaBotPractice from "./ArenaBotPractice";
import { gameSounds } from "../services/ludoSounds";

type GameType =
  | "xo"
  | "rps"
  | "quiz"
  | "penalty"
  | "connect4"
  | "mines"
  | "reflex"
  | "number"
  | "memory"
  | "ludo"
  | "domino"
  | "battleship"
  | "checkers"
  | "math";

interface ArenaWallet {
  userId: string;
  points: number;
  wins: number;
  losses: number;
  draws: number;
}

interface ArenaMatch {
  id: string;
  roomCode: string;
  gameType: GameType;
  entryFee: number;
  feePercent: number;
  potTotal: number;
  winnerPayout: number;
  platformFee: number;
  isPrivate: boolean;
  status: "WAITING" | "PLAYING" | "FINISHED" | "CANCELLED";
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  winnerId: string;
  state: any;
}

const GAMES: { id: GameType; emoji: string; title: string; desc: string }[] = [
  { id: "ludo", emoji: "🎲", title: "لودو كلاسيك 👑", desc: "4 أحجار + لوحة حقيقية" },
  { id: "domino", emoji: "🀄", title: "دومينو DZ", desc: "7 قطع مقهى جزائري" },
  { id: "penalty", emoji: "⚽", title: "ركلات الترجيح", desc: "6 ركلات ضد الحارس" },
  { id: "battleship", emoji: "⚓", title: "معركة السفن", desc: "أغرق 4 سفن مخفية" },
  { id: "checkers", emoji: "♟️", title: "الدامة 1v1", desc: "أكل + دامة ملكية 👑" },
  { id: "math", emoji: "🧮", title: "سرعة الحساب", desc: "8 مسائل في ثوانٍ" },
  { id: "connect4", emoji: "🔴🟡", title: "4 على التوالي", desc: "لوحة 7×6 ذكية" },
  { id: "mines", emoji: "💣", title: "تحدي الألغام", desc: "تجنّب القنابل الـ 3" },
  { id: "xo", emoji: "❌⭕", title: "إكس-أو 1v1", desc: "تحدي سريع 3×3" },
  { id: "rps", emoji: "🪨📄✂️", title: "حجر ورقة مقص", desc: "أفضل من 3 جولات" },
  { id: "quiz", emoji: "🧠", title: "تحدي الثقافة", desc: "5 أسئلة جزائرية" },
  { id: "reflex", emoji: "⚡", title: "سرعة رد الفعل", desc: "الأسرع بالميلي-ثانية" },
  { id: "number", emoji: "🔢", title: "الرقم السري", desc: "خمن بين 1 و 100" },
  { id: "memory", emoji: "🃏", title: "ذاكرة البطاقات", desc: "6 أزواج متطابقة" },
];

const ENTRY_FEES = [50, 100, 250, 500, 1000];

const RPS_LABELS: Record<string, string> = {
  rock: "🪨 حجر",
  paper: "📄 ورقة",
  scissors: "✂️ مقص",
};

export default function ArenaModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { currentUser, token, theme, setMyPoints, pendingArenaCode, setPendingArenaCode } = useApp();
  const [wallet, setWallet] = useState<ArenaWallet>({
    userId: currentUser?.id || "",
    points: currentUser?.points ?? 150,
    wins: 0,
    losses: 0,
    draws: 0,
  });
  const [treasury, setTreasury] = useState({ totalEarned: 0, totalMatches: 0 });
  const [openMatches, setOpenMatches] = useState<ArenaMatch[]>([]);
  const [myMatches, setMyMatches] = useState<ArenaMatch[]>([]);
  const [leaders, setLeaders] = useState<{ userId: string; name: string; username: string; wins: number; points: number; verified?: boolean }[]>([]);
  const [activeMatch, setActiveMatch] = useState<ArenaMatch | null>(null);
  const [botOpen, setBotOpen] = useState(false);

  const [selectedGame, setSelectedGame] = useState<GameType>("ludo");
  const [selectedFee, setSelectedFee] = useState<number>(100);
  const [isPrivate, setIsPrivate] = useState<boolean>(false);
  const [joinCode, setJoinCode] = useState("");
  const [loading, setLoading] = useState(false);

  // Quiz local state
  const [quizAnswers, setQuizAnswers] = useState<number[]>([]);
  const [quizStep, setQuizStep] = useState(0);
  const quizStartRef = useRef<number>(Date.now());

  const potTotal = selectedFee * 2;
  const platformFee = Math.round(potTotal * 0.1);
  const winnerPayout = potTotal - platformFee;

  function applyServerWallet(w?: ArenaWallet) {
    if (!w) return;
    setWallet(w);
    if (typeof w.points === "number") {
      setMyPoints(w.points);
    }
  }

  async function syncAndRefreshLobby(syncFromApp = false) {
    if (!token) {
      setWallet((prev) => ({ ...prev, points: currentUser?.points ?? prev.points }));
      return;
    }
    try {
      if (syncFromApp && typeof currentUser?.points === "number") {
        const synced = await apiFetch<any>("/api/arena/wallet/sync", token, {
          method: "POST",
          body: JSON.stringify({ points: currentUser.points }),
        }).catch(() => null);
        if (synced?.wallet) applyServerWallet(synced.wallet);
      }
      const [data, lb] = await Promise.all([
        apiFetch<any>("/api/arena/lobby", token),
        apiFetch<any>("/api/arena/leaderboard").catch(() => null),
      ]);
      if (data?.wallet) applyServerWallet(data.wallet);
      if (Array.isArray(data?.openMatches)) setOpenMatches(data.openMatches);
      if (Array.isArray(data?.myMatches)) setMyMatches(data.myMatches);
      if (data?.treasury) setTreasury(data.treasury);
      if (Array.isArray(lb?.leaders)) setLeaders(lb.leaders);
    } catch {}
  }

  async function handleRematch(prevMatch: ArenaMatch) {
    if (!token) return;
    setLoading(true);
    try {
      const data = await apiFetch<any>("/api/arena/create", token, {
        method: "POST",
        body: JSON.stringify({
          gameType: prevMatch.gameType,
          entryFee: prevMatch.entryFee,
          isPrivate: prevMatch.isPrivate,
        }),
      });
      if (data?.wallet) applyServerWallet(data.wallet);
      if (data?.match) setActiveMatch(data.match);
    } catch (err) {
      Alert.alert("تعذر إعادة التحدي", err instanceof Error ? err.message : "تحقق من رصيدك");
    } finally {
      setLoading(false);
    }
  }

  async function refreshLobby() {
    await syncAndRefreshLobby(false);
  }

  useEffect(() => {
    if (!visible) return;
    if (typeof currentUser?.points === "number") {
      setWallet((prev) => ({ ...prev, points: currentUser.points! }));
    }
    syncAndRefreshLobby(true);
    if (pendingArenaCode) {
      const code = pendingArenaCode;
      setPendingArenaCode(null);
      handleJoinMatch({ roomCode: code });
    }
    const t = setInterval(() => syncAndRefreshLobby(false), 5000);
    return () => clearInterval(t);
  }, [visible, token, pendingArenaCode]);

  // Poll active match every 1.6s when WAITING or PLAYING
  useEffect(() => {
    if (!visible || !activeMatch || !token) return;
    if (activeMatch.status === "FINISHED" || activeMatch.status === "CANCELLED") return;
    const t = setInterval(async () => {
      try {
        const data = await apiFetch<any>(`/api/arena/match/${activeMatch.id}`, token);
        if (data?.match) setActiveMatch(data.match);
        if (data?.wallet) applyServerWallet(data.wallet);
      } catch {}
    }, 1600);
    return () => clearInterval(t);
  }, [visible, activeMatch?.id, activeMatch?.status, token]);

  // Reset quiz local state when entering a new quiz match
  useEffect(() => {
    if (activeMatch?.gameType === "quiz" && activeMatch.status === "PLAYING") {
      setQuizAnswers([]);
      setQuizStep(0);
      quizStartRef.current = Date.now();
    }
  }, [activeMatch?.id, activeMatch?.status]);

  async function handleCreateMatch() {
    if (!token) {
      Alert.alert("تسجيل الدخول", "يرجى تسجيل الدخول بحسابك أونلاين للدخول إلى ساحة التحديات 1v1.");
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<any>("/api/arena/create", token, {
        method: "POST",
        body: JSON.stringify({ gameType: selectedGame, entryFee: selectedFee, isPrivate }),
      });
      if (data?.wallet) applyServerWallet(data.wallet);
      if (data?.match) setActiveMatch(data.match);
    } catch (err) {
      Alert.alert("تعذر إنشاء التحدي", err instanceof Error ? err.message : "حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }

  async function handleJoinMatch(payload: { matchId?: string; roomCode?: string }) {
    if (!token) {
      Alert.alert("تسجيل الدخول", "يرجى تسجيل الدخول أونلاين أولاً.");
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<any>("/api/arena/join", token, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (data?.wallet) applyServerWallet(data.wallet);
      if (data?.match) {
        setActiveMatch(data.match);
        setJoinCode("");
      }
    } catch (err) {
      Alert.alert("تعذر الانضمام", err instanceof Error ? err.message : "تحقق من الكود أو رصيدك");
    } finally {
      setLoading(false);
    }
  }

  async function handleMove(body: Record<string, any>) {
    if (!token || !activeMatch) return;
    try {
      const gt = activeMatch.gameType;
      if (gt === "connect4") gameSounds.drop();
      else if (gt === "penalty") gameSounds.kick();
      else if (gt === "memory") gameSounds.flip();
      else if (gt !== "ludo") gameSounds.tap();

      const data = await apiFetch<any>(`/api/arena/match/${activeMatch.id}/move`, token, {
        method: "POST",
        body: JSON.stringify(body),
      });
      if (data?.match) {
        setActiveMatch(data.match);
        if (data.match.status === "FINISHED") {
          if (data.match.winnerId === currentUser?.id) gameSounds.win();
          else if (data.match.winnerId && data.match.winnerId !== "DRAW") gameSounds.lose();
        }
      }
      if (data?.wallet) applyServerWallet(data.wallet);
    } catch (err) {
      Alert.alert("تنبيه", err instanceof Error ? err.message : "تعذر تنفيذ الحركة");
    }
  }

  async function handleCancelOrForfeit() {
    if (!token || !activeMatch) return;
    const isWaiting = activeMatch.status === "WAITING";
    Alert.alert(
      isWaiting ? "إلغاء الغرفة؟" : "الانسحاب من المباراة؟",
      isWaiting
        ? `سيتم إلغاء الغرفة وإرجاع ${activeMatch.entryFee} 🪙 كاملة إلى رصيدك.`
        : `انسحابك يعني فوز خصمك بـ ${activeMatch.winnerPayout} 🪙 وخصم ${activeMatch.platformFee} 🪙 أرباح الساحة.`,
      [
        { text: "تراجع", style: "cancel" },
        {
          text: isWaiting ? "إلغاء واسترجاع" : "انسحاب",
          style: "destructive",
          onPress: async () => {
            try {
              const data = await apiFetch<any>(`/api/arena/match/${activeMatch.id}/cancel`, token, { method: "POST" });
              if (data?.wallet) applyServerWallet(data.wallet);
              setActiveMatch(null);
              refreshLobby();
            } catch (err) {
              Alert.alert("خطأ", err instanceof Error ? err.message : "تعذر الإلغاء");
            }
          },
        },
      ]
    );
  }

  function handleShareRoomCode(m: ArenaMatch) {
    const g = GAMES.find((x) => x.id === m.gameType);
    Share.share({
      message: `⚔️ اتحداك في ${g?.title || "SHAHINAZ Arena"} (1v1)!\n🪙 الدخول: ${m.entryFee} نقطة — الفائز يربح ${m.winnerPayout} نقطة!\n🔑 كود الغرفة: ${m.roomCode}\n📲 افتح تطبيق SHAHINAZ ← ساحة التحديات 1v1 وأدخل الكود!`,
    }).catch(() => {});
  }

  function renderActiveMatch() {
    if (!activeMatch) return null;
    const isHost = activeMatch.hostId === currentUser?.id;
    const gameMeta = GAMES.find((g) => g.id === activeMatch.gameType) || GAMES[0];
    const st = activeMatch.state || {};
    const iWon = activeMatch.status === "FINISHED" && activeMatch.winnerId === currentUser?.id;
    const isDraw = activeMatch.status === "FINISHED" && activeMatch.winnerId === "DRAW";

    return (
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        {/* Match Header Card */}
        <LinearGradient colors={[theme.surface, theme.bgAlt]} style={[styles.card, { borderColor: theme.borderGlow }]}>
          <View style={styles.rowBetween}>
            <View style={[styles.codeBadge, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}>
              <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 13 }}>🔑 #{activeMatch.roomCode}</Text>
            </View>
            <Text style={{ color: theme.text, fontWeight: "900", fontSize: 16 }}>
              {gameMeta.emoji} {gameMeta.title}
            </Text>
          </View>

          <View style={[styles.potStrip, { backgroundColor: theme.surface2, borderColor: theme.border }]}>
            <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 13 }}>
              🏆 جائزة الفائز: {activeMatch.winnerPayout} 🪙
            </Text>
            <Text style={{ color: theme.muted, fontWeight: "700", fontSize: 11.5 }}>
              (المجموع {activeMatch.potTotal} 🪙 · رسوم التطبيق {activeMatch.platformFee} 🪙)
            </Text>
          </View>

          <View style={styles.vsRow}>
            <View style={styles.playerBox}>
              <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 13 }} numberOfLines={1}>
                {activeMatch.hostName} {isHost ? "(أنت)" : ""}
              </Text>
              <Text style={{ color: theme.muted, fontSize: 11 }}>المضيف · {activeMatch.gameType === "xo" ? "X" : "لاعب 1"}</Text>
            </View>
            <Text style={{ color: "#F59E0B", fontWeight: "900", fontSize: 18 }}>⚔️ VS</Text>
            <View style={styles.playerBox}>
              <Text style={{ color: theme.text, fontWeight: "900", fontSize: 13 }} numberOfLines={1}>
                {activeMatch.guestName || "بانتظار منافس..."} {!isHost && activeMatch.guestId ? "(أنت)" : ""}
              </Text>
              <Text style={{ color: theme.muted, fontSize: 11 }}>الخصم · {activeMatch.gameType === "xo" ? "O" : "لاعب 2"}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* WAITING STATE */}
        {activeMatch.status === "WAITING" && (
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderGlow, alignItems: "center", gap: 12 }]}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={{ color: theme.text, fontWeight: "900", fontSize: 15, textAlign: "center" }}>
              بانتظار دخول لاعب حقيقي ضدك (1v1)...
            </Text>
            <Text style={{ color: theme.muted, fontSize: 12.5, textAlign: "center" }}>
              تم حجز {activeMatch.entryFee} 🪙 من رصيدك. أرسل كود الغرفة لصديقك أو انتظر انضمام لاعب من الساحة العامة!
            </Text>
            <TouchableOpacity style={{ width: "100%" }} onPress={() => handleShareRoomCode(activeMatch)}>
              <LinearGradient colors={theme.btnGrad} style={styles.bigBtn}>
                <Ionicons name="share-social" size={18} color={theme.btnText} />
                <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 14 }}>
                  📤 مشاركة كود التحدي (#{activeMatch.roomCode})
                </Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleCancelOrForfeit} style={{ paddingVertical: 8 }}>
              <Text style={{ color: "#FCA5A5", fontWeight: "800", fontSize: 12.5 }}>✕ إلغاء الغرفة واسترجاع {activeMatch.entryFee} 🪙</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* PLAYING: TIC-TAC-TOE (XO) */}
        {activeMatch.status === "PLAYING" && activeMatch.gameType === "xo" && (
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderGlow, alignItems: "center", gap: 12 }]}>
            <Text style={{ color: (isHost && st.turn === "host") || (!isHost && st.turn === "guest") ? "#34D399" : theme.primary, fontWeight: "900", fontSize: 14 }}>
              {(isHost && st.turn === "host") || (!isHost && st.turn === "guest")
                ? `⚡ دورك الآن! العب (${isHost ? "X" : "O"})`
                : "⏳ انتظر حركة خصمك..."}
            </Text>
            <View style={styles.xoGrid}>
              {(st.board || Array(9).fill("")).map((cell: string, idx: number) => (
                <TouchableOpacity
                  key={idx}
                  activeOpacity={0.8}
                  disabled={cell !== "" || !((isHost && st.turn === "host") || (!isHost && st.turn === "guest"))}
                  onPress={() => handleMove({ cell: idx })}
                  style={[
                    styles.xoCell,
                    {
                      backgroundColor: theme.surface2,
                      borderColor: st.lastMove === idx ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 34, fontWeight: "900", color: cell === "X" ? "#F59E0B" : "#38BDF8" }}>
                    {cell}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity onPress={handleCancelOrForfeit}>
              <Text style={{ color: "#FCA5A5", fontSize: 12, fontWeight: "700" }}>🏳️ انسحاب من المباراة</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* PLAYING: ROCK PAPER SCISSORS (RPS) */}
        {activeMatch.status === "PLAYING" && activeMatch.gameType === "rps" && (
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderGlow, gap: 12 }]}>
            <View style={styles.rowBetween}>
              <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 13 }}>
                الجولة {st.round || 1} / {st.maxRounds || 3}
              </Text>
              <Text style={{ color: theme.text, fontWeight: "900", fontSize: 14 }}>
                النتيجة: {st.hostScore || 0} - {st.guestScore || 0}
              </Text>
            </View>
            {(isHost ? st.hostPick : st.guestPick) ? (
              <View style={{ alignItems: "center", paddingVertical: 18, gap: 8 }}>
                <ActivityIndicator color={theme.primary} />
                <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 14 }}>
                  تم تثبيت اختيارك ({RPS_LABELS[isHost ? st.hostPick : st.guestPick]}) — بانتظار خصمك...
                </Text>
              </View>
            ) : (
              <View style={{ flexDirection: "row-reverse", justifyContent: "space-between", gap: 8 }}>
                {(["rock", "paper", "scissors"] as const).map((ch) => (
                  <TouchableOpacity
                    key={ch}
                    onPress={() => handleMove({ choice: ch })}
                    style={[styles.rpsBtn, { backgroundColor: theme.surface2, borderColor: theme.borderGlow }]}
                  >
                    <Text style={{ fontSize: 28 }}>{ch === "rock" ? "🪨" : ch === "paper" ? "📄" : "✂️"}</Text>
                    <Text style={{ color: theme.text, fontWeight: "900", fontSize: 12.5, marginTop: 4 }}>
                      {ch === "rock" ? "حجر" : ch === "paper" ? "ورقة" : "مقص"}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {Array.isArray(st.history) && st.history.length > 0 && (
              <View style={{ gap: 4, marginTop: 6 }}>
                {st.history.map((h: any, i: number) => (
                  <Text key={i} style={{ color: theme.muted, fontSize: 11.5, textAlign: "right" }}>
                    جولة {h.round}: {RPS_LABELS[h.hostPick]} ضد {RPS_LABELS[h.guestPick]}
                  </Text>
                ))}
              </View>
            )}
            <TouchableOpacity onPress={handleCancelOrForfeit} style={{ alignSelf: "center" }}>
              <Text style={{ color: "#FCA5A5", fontSize: 12, fontWeight: "700" }}>🏳️ انسحاب من المباراة</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* PLAYING: QUIZ DUEL */}
        {activeMatch.status === "PLAYING" && activeMatch.gameType === "quiz" && (
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderGlow, gap: 12 }]}>
            {(isHost ? st.hostDone : st.guestDone) ? (
              <View style={{ alignItems: "center", paddingVertical: 20, gap: 8 }}>
                <ActivityIndicator color={theme.primary} />
                <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 15 }}>
                  ✅ أنهيت الأسئلة! نتيجتك: {isHost ? st.hostScore : st.guestScore} / 5
                </Text>
                <Text style={{ color: theme.muted, fontSize: 12 }}>بانتظار خصمك لإعلان الفائز بالـ {activeMatch.winnerPayout} 🪙...</Text>
              </View>
            ) : (
              (() => {
                const questions = st.questions || [];
                const q = questions[quizStep];
                if (!q) return null;
                return (
                  <View style={{ gap: 10 }}>
                    <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 12, textAlign: "right" }}>
                      السؤال {quizStep + 1} من {questions.length} ⚡ الأسرع والأدق يفوز!
                    </Text>
                    <Text style={{ color: theme.text, fontWeight: "900", fontSize: 16, textAlign: "right", lineHeight: 24 }}>
                      {q.q}
                    </Text>
                    {(q.options || []).map((opt: string, idx: number) => (
                      <TouchableOpacity
                        key={idx}
                        style={[styles.quizOpt, { backgroundColor: theme.surface2, borderColor: theme.border }]}
                        onPress={() => {
                          const nextAns = [...quizAnswers, idx];
                          setQuizAnswers(nextAns);
                          if (quizStep + 1 >= questions.length) {
                            handleMove({ answers: nextAns, elapsedMs: Date.now() - quizStartRef.current });
                          } else {
                            setQuizStep(quizStep + 1);
                          }
                        }}
                      >
                        <Text style={{ color: theme.text, fontWeight: "800", fontSize: 14, textAlign: "right" }}>{opt}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                );
              })()
            )}
          </View>
        )}

        {/* PLAYING: 6 NEW ARENA GAMES (Penalty, Connect4, Mines, Reflex, Secret Number, Memory) */}
        {activeMatch.status === "PLAYING" &&
          (activeMatch.gameType === "penalty" ||
            activeMatch.gameType === "connect4" ||
            activeMatch.gameType === "mines" ||
            activeMatch.gameType === "reflex" ||
            activeMatch.gameType === "number" ||
            activeMatch.gameType === "memory") && (
            <ArenaExtraBoards
              gameType={activeMatch.gameType}
              state={st}
              isHost={isHost}
              winnerPayout={activeMatch.winnerPayout}
              theme={theme}
              onMove={handleMove}
              onForfeit={handleCancelOrForfeit}
            />
          )}

        {/* PLAYING: 5 PRO ARENA GAMES (Ludo, Domino, Battleship, Checkers, Math Blitz) */}
        {activeMatch.status === "PLAYING" &&
          (activeMatch.gameType === "ludo" ||
            activeMatch.gameType === "domino" ||
            activeMatch.gameType === "battleship" ||
            activeMatch.gameType === "checkers" ||
            activeMatch.gameType === "math") && (
            <ArenaProBoards
              gameType={activeMatch.gameType}
              state={st}
              isHost={isHost}
              winnerPayout={activeMatch.winnerPayout}
              theme={theme}
              onMove={handleMove}
              onForfeit={handleCancelOrForfeit}
            />
          )}

        {/* FINISHED RESULT BANNER */}
        {activeMatch.status === "FINISHED" && (
          <LinearGradient
            colors={iWon ? ["#065F46", "#047857"] : isDraw ? ["#1E3A8A", "#1D4ED8"] : ["#7F1D1D", "#991B1B"]}
            style={[styles.card, { borderColor: "rgba(255,255,255,0.22)", alignItems: "center", gap: 8 }]}
          >
            <Text style={{ fontSize: 40 }}>{iWon ? "🏆" : isDraw ? "🤝" : "⚔️"}</Text>
            <Text style={{ color: "#fff", fontWeight: "900", fontSize: 19, textAlign: "center" }}>
              {iWon
                ? `مبروك! ربحت +${activeMatch.winnerPayout} 🪙`
                : isDraw
                ? `تعادل! تم إرجاع ${activeMatch.entryFee} 🪙 لرصيدك`
                : "حظ أوفر في التحدي القادم!"}
            </Text>
            {!isDraw && (
              <Text style={{ color: "rgba(255,255,255,0.85)", fontSize: 12, textAlign: "center" }}>
                تم خصم {activeMatch.platformFee} 🪙 (10%) تلقائياً كأرباح لخزينة تطبيق SHAHINAZ.
              </Text>
            )}
            <View style={{ flexDirection: "row-reverse", gap: 10, marginTop: 8 }}>
              <TouchableOpacity
                onPress={() => handleRematch(activeMatch)}
                style={{ backgroundColor: "#F59E0B", paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 }}
              >
                <Text style={{ color: "#0B0D14", fontWeight: "900", fontSize: 13 }}>🔄 إعادة التحدي</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setActiveMatch(null);
                  refreshLobby();
                }}
                style={{ backgroundColor: "rgba(0,0,0,0.35)", paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 }}
              >
                <Text style={{ color: "#fff", fontWeight: "900", fontSize: 13 }}>الساحة</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        )}
      </ScrollView>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        {/* Top Bar */}
        <View style={[styles.header, { backgroundColor: theme.glass, borderBottomColor: theme.border }]}>
          <TouchableOpacity onPress={activeMatch ? () => setActiveMatch(null) : onClose} style={[styles.iconBtn, { backgroundColor: theme.surface2 }]}>
            <Ionicons name={activeMatch ? "arrow-forward" : "close"} size={20} color={theme.text} />
          </TouchableOpacity>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ color: theme.text, fontWeight: "900", fontSize: 16 }}>🎮 ساحة تحديات SHAHINAZ (1v1)</Text>
            <Text style={{ color: theme.primary, fontWeight: "800", fontSize: 11.5 }}>
              🪙 رصيدك: {wallet.points.toLocaleString("fr-DZ")} · 🏆 {wallet.wins} فوز
            </Text>
          </View>
        </View>

        {activeMatch ? (
          renderActiveMatch()
        ) : (
          <ScrollView contentContainerStyle={{ padding: 14, gap: 14, paddingBottom: 36 }} showsVerticalScrollIndicator={false}>
            {/* Instant AI Bot Solo Practice Card (Always Playable 24/7!) */}
            {botOpen ? (
              <ArenaBotPractice
                theme={theme}
                token={token}
                onPointsUpdated={(pts) => setMyPoints(pts)}
                onClose={() => setBotOpen(false)}
              />
            ) : (
              <TouchableOpacity activeOpacity={0.9} onPress={() => setBotOpen(true)}>
                <LinearGradient
                  colors={["#1E1B4B", "#312E81"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.card, { borderColor: "#818CF8", flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" }]}
                >
                  <View style={{ alignItems: "flex-end", flex: 1 }}>
                    <Text style={{ color: "#E0E7FF", fontWeight: "900", fontSize: 13.5 }}>
                      🤖 تحدّى روبوت شاهيناز الآن (لعب فوري!)
                    </Text>
                    <Text style={{ color: "#A5B4FC", fontSize: 11, marginTop: 2 }}>
                      العب مجاناً ضد الذكاء الاصطناعي في أي وقت · بدون عملات 🎮
                    </Text>
                  </View>
                  <View style={{ backgroundColor: "#F5C65C", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 }}>
                    <Text style={{ color: "#090A0F", fontWeight: "900", fontSize: 11.5 }}>العب الآن ▶</Text>
                  </View>
                </LinearGradient>
              </TouchableOpacity>
            )}

            {/* Transparent 1v1 Economics Banner */}
            <LinearGradient colors={[theme.surface, theme.bgAlt]} style={[styles.card, { borderColor: theme.borderGlow }]}>
              <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 13.5, textAlign: "right", marginBottom: 4 }}>
                ⚔️ نظام التحدي الثنائي المباشر (1 ضد 1 فقط)
              </Text>
              <Text style={{ color: theme.muted, fontSize: 12, textAlign: "right", lineHeight: 19 }}>
                يدفع كل لاعب <Text style={{ color: theme.text, fontWeight: "900" }}>{selectedFee} 🪙</Text> ← المجموع{" "}
                <Text style={{ color: theme.text, fontWeight: "900" }}>{potTotal} 🪙</Text> ← الفائز يأخذ{" "}
                <Text style={{ color: "#34D399", fontWeight: "900" }}>{winnerPayout} 🪙</Text> و{" "}
                <Text style={{ color: "#F59E0B", fontWeight: "900" }}>{platformFee} 🪙</Text> أرباح للساحة!
              </Text>
              <Text style={{ color: theme.muted, fontSize: 10.5, textAlign: "right", marginTop: 6 }}>
                🏦 إجمالي المباريات: {treasury.totalMatches} · خزينة الساحة: {treasury.totalEarned.toLocaleString("fr-DZ")} 🪙
              </Text>
            </LinearGradient>

            {/* Choose Game (9 Games 3x3 Grid) */}
            <View style={{ gap: 8 }}>
              <Text style={{ color: theme.text, fontWeight: "900", fontSize: 13.5, textAlign: "right" }}>
                1) اختر اللعبة ({GAMES.length} ألعاب 1v1):
              </Text>
              <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 }}>
                {GAMES.map((g) => {
                  const active = selectedGame === g.id;
                  return (
                    <TouchableOpacity
                      key={g.id}
                      activeOpacity={0.85}
                      onPress={() => {
                        gameSounds.tap();
                        setSelectedGame(g.id);
                      }}
                      style={{ width: "31.5%" }}
                    >
                      <LinearGradient
                        colors={active ? ["#2B2108", "#17140A"] : [theme.surface, theme.surface2]}
                        style={[
                          styles.gameCard,
                          {
                            flex: 0,
                            width: "100%",
                            borderColor: active ? "#F5C451" : theme.border,
                            borderWidth: active ? 1.8 : 1,
                          },
                        ]}
                      >
                        <View
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 19,
                            backgroundColor: active ? "rgba(245,196,81,0.22)" : "rgba(255,255,255,0.06)",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Text style={{ fontSize: 21 }}>{g.emoji}</Text>
                        </View>
                        <Text style={{ color: active ? "#FDE68A" : theme.text, fontWeight: "900", fontSize: 11, textAlign: "center" }}>
                          {g.title}
                        </Text>
                        <Text style={{ color: theme.muted, fontSize: 9.5, textAlign: "center" }} numberOfLines={1}>
                          {g.desc}
                        </Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Choose Entry Fee */}
            <View style={{ gap: 8 }}>
              <Text style={{ color: theme.text, fontWeight: "900", fontSize: 13.5, textAlign: "right" }}>2) اختر قيمة الدخول بالنقاط:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {ENTRY_FEES.map((fee) => {
                  const active = selectedFee === fee;
                  return (
                    <TouchableOpacity
                      key={fee}
                      onPress={() => setSelectedFee(fee)}
                      style={[
                        styles.feePill,
                        {
                          backgroundColor: active ? theme.primarySoft : theme.surface,
                          borderColor: active ? theme.primary : theme.border,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? theme.primary : theme.text, fontWeight: "900", fontSize: 13 }}>
                        🪙 {fee}
                      </Text>
                      <Text style={{ color: "#34D399", fontSize: 10, fontWeight: "800" }}>
                        ربح {Math.round(fee * 1.8)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Create Room Button */}
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" }}>
                <TouchableOpacity
                  onPress={() => setIsPrivate((v) => !v)}
                  style={{ flexDirection: "row-reverse", alignItems: "center", gap: 6 }}
                >
                  <Ionicons name={isPrivate ? "lock-closed" : "globe-outline"} size={16} color={theme.primary} />
                  <Text style={{ color: theme.text, fontSize: 12, fontWeight: "800" }}>
                    {isPrivate ? "غرفة خاصة لصديقك (بالكود فقط)" : "غرفة عامة (يظهر لكل اللاعبين)"}
                  </Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity activeOpacity={0.9} onPress={handleCreateMatch} disabled={loading}>
                <LinearGradient colors={theme.btnGrad} style={styles.bigBtn}>
                  {loading ? (
                    <ActivityIndicator color={theme.btnText} />
                  ) : (
                    <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 14.5 }}>
                      ⚔️ إنشاء تحدي 1v1 الآن (دخول {selectedFee} 🪙 ← ربح {winnerPayout} 🪙)
                    </Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>

            {/* Join by Room Code */}
            <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, gap: 8 }]}>
              <Text style={{ color: theme.text, fontWeight: "900", fontSize: 13, textAlign: "right" }}>
                🔑 لديك كود تحدي من صديق؟
              </Text>
              <View style={{ flexDirection: "row-reverse", gap: 8 }}>
                <TextInput
                  style={[styles.codeInput, { backgroundColor: theme.surface2, color: theme.text, borderColor: theme.border }]}
                  placeholder="أدخل الكود (4 أرقام)"
                  placeholderTextColor={theme.muted}
                  keyboardType="numeric"
                  maxLength={4}
                  value={joinCode}
                  onChangeText={setJoinCode}
                />
                <TouchableOpacity
                  onPress={() => joinCode.length === 4 && handleJoinMatch({ roomCode: joinCode })}
                  style={[styles.joinBtn, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}
                >
                  <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 13 }}>انضمام ⚔️</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Open Public 1v1 Rooms */}
            <View style={{ gap: 8 }}>
              <Text style={{ color: theme.text, fontWeight: "900", fontSize: 13.5, textAlign: "right" }}>
                🔥 تحديات مفتوحة الآن (اضغط للعب ضد شخص حقيقي):
              </Text>
              {openMatches.length === 0 ? (
                <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, alignItems: "center" }]}>
                  <Text style={{ color: theme.muted, fontSize: 12.5, textAlign: "center" }}>
                    لا توجد غرف مفتوحة حالياً — أنشئ أول تحدي 1v1 أو أرسل الكود لصديقك!
                  </Text>
                </View>
              ) : (
                openMatches.map((m) => {
                  const g = GAMES.find((x) => x.id === m.gameType);
                  return (
                    <View key={m.id} style={[styles.matchRow, { backgroundColor: theme.surface, borderColor: theme.borderGlow }]}>
                      <TouchableOpacity
                        onPress={() => handleJoinMatch({ matchId: m.id })}
                        style={{ backgroundColor: theme.primarySoft, borderColor: theme.primary, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12 }}
                      >
                        <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 12 }}>تحدّى ⚔️</Text>
                      </TouchableOpacity>
                      <View style={{ flex: 1, alignItems: "flex-end" }}>
                        <Text style={{ color: theme.text, fontWeight: "900", fontSize: 13 }}>
                          {g?.emoji} {g?.title} · {m.hostName}
                        </Text>
                        <Text style={{ color: "#34D399", fontWeight: "800", fontSize: 11.5 }}>
                          دخول {m.entryFee} 🪙 ← ربح {m.winnerPayout} 🪙
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}
            </View>

            {/* My Active / Recent Matches */}
            {myMatches.length > 0 && (
              <View style={{ gap: 8 }}>
                <Text style={{ color: theme.muted, fontWeight: "900", fontSize: 12.5, textAlign: "right" }}>
                  📜 مبارياتك الحالية والسابقة:
                </Text>
                {myMatches.slice(0, 5).map((m) => {
                  const g = GAMES.find((x) => x.id === m.gameType);
                  return (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => setActiveMatch(m)}
                      style={[styles.matchRow, { backgroundColor: theme.surface2, borderColor: theme.border }]}
                    >
                      <Text style={{ color: m.status === "PLAYING" ? "#34D399" : m.status === "WAITING" ? "#F59E0B" : theme.muted, fontWeight: "900", fontSize: 11.5 }}>
                        {m.status === "PLAYING" ? "🟢 جارية" : m.status === "WAITING" ? `⏳ #${m.roomCode}` : m.winnerId === currentUser?.id ? "🏆 فوز" : m.winnerId === "DRAW" ? "🤝 تعادل" : "انتهت"}
                      </Text>
                      <View style={{ flex: 1, alignItems: "flex-end" }}>
                        <Text style={{ color: theme.text, fontWeight: "800", fontSize: 12.5 }}>
                          {g?.emoji} {g?.title} ({m.entryFee} 🪙)
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Top 10 Algeria Champions Leaderboard */}
            {leaders.length > 0 && (
              <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderGlow, gap: 8 }]}>
                <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 13.5, textAlign: "right" }}>
                  🏆 أبطال ساحة SHAHINAZ (Top 10 العالمي 🌍)
                </Text>
                {leaders.map((l, idx) => (
                  <View
                    key={l.userId}
                    style={[
                      styles.rowBetween,
                      {
                        backgroundColor: idx === 0 ? "rgba(245,198,92,0.14)" : theme.surface2,
                        paddingHorizontal: 10,
                        paddingVertical: 8,
                        borderRadius: 12,
                      },
                    ]}
                  >
                    <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 11.5 }}>
                      🏆 {l.wins} فوز · 🪙 {l.points.toLocaleString("fr-DZ")}
                    </Text>
                    <Text style={{ color: theme.text, fontWeight: "900", fontSize: 12.5 }}>
                      {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`} {l.name}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  iconBtn: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  card: { borderRadius: 18, borderWidth: 1, padding: 14 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  codeBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  potStrip: { marginTop: 10, padding: 10, borderRadius: 12, borderWidth: 1, alignItems: "center", gap: 2 },
  vsRow: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", marginTop: 12 },
  playerBox: { flex: 1, alignItems: "center" },
  gameCard: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 10, alignItems: "center", gap: 4 },
  feePill: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, borderWidth: 1, alignItems: "center", gap: 2 },
  bigBtn: { paddingVertical: 14, borderRadius: 15, flexDirection: "row-reverse", alignItems: "center", justifyContent: "center", gap: 8 },
  codeInput: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, textAlign: "center", fontWeight: "800" },
  joinBtn: { paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  matchRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, borderWidth: 1 },
  xoGrid: { width: 258, flexDirection: "row", flexWrap: "wrap", gap: 9, justifyContent: "center" },
  xoCell: { width: 80, height: 80, borderRadius: 16, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  rpsBtn: { flex: 1, borderRadius: 16, borderWidth: 1, paddingVertical: 16, alignItems: "center" },
  quizOpt: { padding: 13, borderRadius: 13, borderWidth: 1 },
});
