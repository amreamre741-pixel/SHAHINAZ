import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import ClubCrest from "./ClubCrest";
import { createClubsForLeague, LEAGUES } from "../data/leagues";
import { getClubOvr } from "../engine/gameEngine";
import { formatPlayerName } from "../utils/playerNames";
import type { CareerState, LeagueId, MythicTraitId } from "../types/game";
import {
  claimClubInWorld,
  createOnlineWorld,
  downloadCloudSave,
  getAdminStats,
  getStoredAuth,
  getWorldDetails,
  launchFlashAuction,
  listWorlds,
  loginGcp,
  logoutGcp,
  placeAuctionBid,
  refreshMe,
  registerGcp,
  sendWorldChat,
  tickWorldRound,
  updateOnlineClubTactics,
  upgradeOnlineClubOvr,
  uploadCloudSave,
  type AdminStatsResponse,
  type OnlineWorldSummary,
  type StoredAuth,
  type WorldDetailsResponse,
} from "../services/onlineApi";

interface OnlineWorldsModalProps {
  visible: boolean;
  career: CareerState | null;
  onUpdateCareer: (next: CareerState) => void;
  onAuthChange?: (auth: StoredAuth | null) => void;
  onOpenDevCenter?: () => void;
  onClose: () => void;
}

type ModalTab = "worlds" | "cloud" | "dev";
type WorldSubTab = "matches" | "myClub" | "standings" | "claim" | "auctions" | "chat";

const ONLINE_FORMATIONS = ["4-3-3", "4-2-3-1", "3-5-2", "4-4-2", "5-3-2"];
const ONLINE_STYLES = ["هجومي", "استحواذ", "متوازن", "مرتدات", "دفاعي"];

const MYTHIC_TRAITS: { id: MythicTraitId; label: string; emoji: string }[] = [
  { id: "goat_pulga", label: "البرغوث (ميسي)", emoji: "🐐" },
  { id: "goat_cr7", label: "الدون (رونالدو)", emoji: "⚡" },
  { id: "goat_maestro", label: "المايسترو (زيدان)", emoji: "🎩" },
  { id: "goat_vieira", label: "المحرك (فييرا)", emoji: "🦁" },
  { id: "goat_maldini", label: "الجدار (مالديني)", emoji: "🛡️" },
  { id: "goat_carlos", label: "المدفع (ر. كارلوس)", emoji: "🚀" },
  { id: "goat_buffon", label: "العنكبوت (بوفون)", emoji: "🧤" },
];

const WorldCountdownText = React.memo(function WorldCountdownText({
  visible,
  nextRoundAt,
  status,
  onElapsed,
  style,
}: {
  visible: boolean;
  nextRoundAt?: string;
  status?: string;
  onElapsed?: () => void;
  style?: any;
}) {
  const [txt, setTxt] = useState("--:--:--");
  const autoKeyRef = useRef<string | null>(null);
  const onElapsedRef = useRef(onElapsed);
  onElapsedRef.current = onElapsed;

  useEffect(() => {
    if (!visible) return;
    if (status === "finished") {
      setTxt("🏆 انتهت البطولة");
      return;
    }
    if (!nextRoundAt) {
      setTxt("--:--:--");
      return;
    }
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const update = () => {
      const diffMs = Math.max(0, new Date(nextRoundAt).getTime() - Date.now());
      if (diffMs === 0) {
        setTxt("جاري انطلاق الجولة...");
        if (onElapsedRef.current && autoKeyRef.current !== nextRoundAt) {
          autoKeyRef.current = nextRoundAt;
          refreshTimer = setTimeout(() => onElapsedRef.current?.(), 2000);
        }
        return;
      }
      const totalSec = Math.floor(diffMs / 1000);
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      const pad = (n: number) => String(n).padStart(2, "0");
      setTxt(`${pad(h)}:${pad(m)}:${pad(s)}`);
    };
    update();
    const iv = setInterval(update, 1000);
    return () => {
      clearInterval(iv);
      if (refreshTimer) clearTimeout(refreshTimer);
    };
  }, [visible, nextRoundAt, status]);

  return <Text style={style}>{txt}</Text>;
});

export default function OnlineWorldsModal({
  visible,
  career,
  onUpdateCareer,
  onAuthChange,
  onOpenDevCenter,
  onClose,
}: OnlineWorldsModalProps) {
  const [auth, setAuth] = useState<StoredAuth | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [slowWake, setSlowWake] = useState(false);

  const [tab, setTab] = useState<ModalTab>("worlds");
  const [worlds, setWorlds] = useState<OnlineWorldSummary[]>([]);
  const [activeWorldId, setActiveWorldId] = useState<string | null>(null);
  const [worldDetails, setWorldDetails] = useState<WorldDetailsResponse | null>(null);
  const [worldSubTab, setWorldSubTab] = useState<WorldSubTab>("matches");
  const [claimLeagueId, setClaimLeagueId] = useState<LeagueId>("la_liga");
  const [chatText, setChatText] = useState("");

  // Dev panel states
  const [adminStats, setAdminStats] = useState<AdminStatsResponse | null>(null);
  const [newWorldName, setNewWorldName] = useState("🌍 العالم الأسطوري #2 (تحدي النخبة)");
  const [newWorldMaxPlayers, setNewWorldMaxPlayers] = useState("100");
  const [newWorldMaxSeasons, setNewWorldMaxSeasons] = useState("30");
  const [newWorldSeasonDays, setNewWorldSeasonDays] = useState("3");
  const [devTargetPlayerId, setDevTargetPlayerId] = useState<string | null>(null);

  const userClub = useMemo(
    () => (career ? career.clubs.find((c) => c.id === career.userClubId) || null : null),
    [career]
  );

  const leagueClubs = useMemo(
    () => (visible && activeWorldId && worldSubTab === "claim" ? createClubsForLeague(claimLeagueId) : []),
    [visible, activeWorldId, worldSubTab, claimLeagueId]
  );

  useEffect(() => {
    if (!busy) {
      setSlowWake(false);
      return;
    }
    const timer = setTimeout(() => setSlowWake(true), 2500);
    return () => clearTimeout(timer);
  }, [busy]);

  useEffect(() => {
    if (!visible) return;
    loadWorldsList();
    (async () => {
      const stored = await getStoredAuth();
      if (stored) {
        setAuth(stored);
        onAuthChange?.(stored);
        refreshMe(stored.token)
          .then((u) => {
            const updated = { token: stored.token, user: u };
            setAuth(updated);
            onAuthChange?.(updated);
          })
          .catch(async (e: any) => {
            const msg = String(e?.message || "");
            if (msg.includes("حظر") || msg.includes("انتهت الجلسة")) {
              await logoutGcp();
              setAuth(null);
              onAuthChange?.(null);
              Alert.alert("تنبيه", msg);
            }
          });
      }
    })();
  }, [visible]);

  const loadWorldsList = async () => {
    try {
      setBusy(true);
      const list = await listWorlds();
      setWorlds(list);
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر تحميل السيرفرات");
    } finally {
      setBusy(false);
    }
  };

  const openWorld = async (worldId: string) => {
    try {
      setBusy(true);
      const details = await getWorldDetails(worldId, auth?.token);
      setActiveWorldId(worldId);
      setWorldDetails(details);
      setWorldSubTab("matches");
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر فتح السيرفر");
    } finally {
      setBusy(false);
    }
  };

  const refreshActiveWorld = async () => {
    if (!activeWorldId) return;
    try {
      const details = await getWorldDetails(activeWorldId, auth?.token);
      setWorldDetails(details);
    } catch {}
  };

  const handleAuthSubmit = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("تنبيه", "أدخل بريد Gmail وكلمة المرور");
      return;
    }
    try {
      setBusy(true);
      const next =
        authMode === "register"
          ? await registerGcp(email.trim(), password, displayName.trim() || email.split("@")[0])
          : await loginGcp(email.trim(), password);
      setAuth(next);
      onAuthChange?.(next);
      setPassword("");
      Alert.alert(
        next.user.isDev ? "👑 مرحباً أيها المطور!" : "✅ تم تسجيل الدخول",
        next.user.isDev
          ? `أهلاً بك ${next.user.displayName}! تم تفعيل صلاحيات المطور الحصرية (🛠️ لوحة المطور).`
          : `أهلاً بك ${next.user.displayName} في العوالم الأونلاين!`
      );
      loadWorldsList();
    } catch (e: any) {
      Alert.alert("خطأ", e?.message || "تعذر تسجيل الدخول");
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await logoutGcp();
    setAuth(null);
    onAuthChange?.(null);
    setTab("worlds");
    setAdminStats(null);
  };

  const handleClaimClub = async (club: ReturnType<typeof createClubsForLeague>[number]) => {
    if (!auth || !activeWorldId) return;
    try {
      setBusy(true);
      const msg = await claimClubInWorld(auth.token, activeWorldId, {
        clubId: club.id,
        clubNameAr: club.nameAr,
        leagueId: claimLeagueId,
        budgetM: club.budgetM,
        ovr: getClubOvr(club),
      });
      Alert.alert("🎉 تم حجز النادي!", msg);
      await refreshActiveWorld();
      loadWorldsList();
      setWorldSubTab("matches");
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر حجز النادي");
    } finally {
      setBusy(false);
    }
  };

  const handleBid = async (auctionId: string, nextBidM: number) => {
    if (!auth || !activeWorldId) return;
    try {
      setBusy(true);
      const msg = await placeAuctionBid(auth.token, activeWorldId, auctionId, nextBidM);
      Alert.alert("🔨 مزايدة ناجحة", msg);
      await refreshActiveWorld();
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذرت المزايدة");
    } finally {
      setBusy(false);
    }
  };

  const handleSendChat = async () => {
    if (!auth || !activeWorldId || !chatText.trim()) return;
    try {
      setBusy(true);
      await sendWorldChat(auth.token, activeWorldId, chatText.trim());
      setChatText("");
      await refreshActiveWorld();
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر إرسال الرسالة");
    } finally {
      setBusy(false);
    }
  };

  const handleCloudUpload = async () => {
    if (!auth || !career) {
      Alert.alert("تنبيه", "ابدأ مسيرة أولاً لتتمكن من حفظها على السحابة.");
      return;
    }
    try {
      setBusy(true);
      const msg = await uploadCloudSave(auth.token, career);
      Alert.alert("☁️ تم الحفظ", msg);
    } catch (e: any) {
      Alert.alert("خطأ", e?.message || "تعذر الحفظ السحابي");
    } finally {
      setBusy(false);
    }
  };

  const handleCloudDownload = async () => {
    if (!auth) return;
    try {
      setBusy(true);
      const res = await downloadCloudSave(auth.token);
      if (!res) {
        Alert.alert("☁️ السحابة", "لا توجد مسيرة محفوظة على هذا الحساب بعد.");
        return;
      }
      onUpdateCareer(res.career);
      Alert.alert(
        "📥 تمت الاستعادة!",
        `تمت استعادة مسيرة ${res.clubName || "ناديك"} (موسم ${res.season} · 🏆 ${res.trophies}).`
      );
    } catch (e: any) {
      Alert.alert("خطأ", e?.message || "تعذر تحميل المسيرة");
    } finally {
      setBusy(false);
    }
  };

  // ==================== EXCLUSIVE DEV ACTIONS ====================
  const loadDevStats = async () => {
    if (!auth?.user.isDev) return;
    try {
      setBusy(true);
      const st = await getAdminStats(auth.token);
      setAdminStats(st);
    } catch (e: any) {
      Alert.alert("خطأ", e?.message || "تعذر تحميل الإحصائيات");
    } finally {
      setBusy(false);
    }
  };

  const devInjectMoney = () => {
    if (!career || !userClub || !auth?.user.isDev) return;
    const next: CareerState = {
      ...career,
      clubs: career.clubs.map((c) =>
        c.id === career.userClubId ? { ...c, budgetM: Math.round((c.budgetM + 500) * 10) / 10 } : c
      ),
    };
    onUpdateCareer(next);
    Alert.alert("🛠️ صلاحية المطور", "تم ضخ +€500M في خزينة النادي فوراً! 💰");
  };

  const devMaxFacilities = () => {
    if (!career || !userClub || !auth?.user.isDev) return;
    const next: CareerState = {
      ...career,
      clubs: career.clubs.map((c) =>
        c.id === career.userClubId
          ? {
              ...c,
              stadiumCapacity: Math.max(c.stadiumCapacity, 115000),
              facilities: { stadium: 15, training: 15, youth: 15, medical: 15, marketing: 15 },
            }
          : c
      ),
    };
    onUpdateCareer(next);
    Alert.alert("🛠️ صلاحية المطور", "تمت ترقية جميع المنشآت إلى المستوى 15 الأسطوري! 🏟️");
  };

  const devHealAndBoostSquad = () => {
    if (!career || !userClub || !auth?.user.isDev) return;
    const next: CareerState = {
      ...career,
      clubs: career.clubs.map((c) =>
        c.id === career.userClubId
          ? {
              ...c,
              players: c.players.map((p) => ({ ...p, injuredDays: 0, fitness: 100, morale: 100 })),
            }
          : c
      ),
    };
    onUpdateCareer(next);
    Alert.alert("🛠️ صلاحية المطور", "تم شفاء جميع اللاعبين ورفع اللياقة والمعنويات إلى 100%! ⚡");
  };

  const devGrantMythicOr99 = (trait?: MythicTraitId, set99?: boolean) => {
    if (!career || !userClub || !auth?.user.isDev) return;
    const targetId = devTargetPlayerId || userClub.players[0]?.id;
    if (!targetId) return;
    const targetPlayer = userClub.players.find((p) => p.id === targetId);
    const next: CareerState = {
      ...career,
      clubs: career.clubs.map((c) =>
        c.id === career.userClubId
          ? {
              ...c,
              players: c.players.map((p) =>
                p.id === targetId
                  ? {
                      ...p,
                      ovr: set99 ? 99 : Math.max(p.ovr, 94),
                      potential: 99,
                      mythicTrait: trait ?? p.mythicTrait,
                      valueM: Math.max(p.valueM, 180),
                    }
                  : p
              ),
            }
          : c
      ),
    };
    onUpdateCareer(next);
    Alert.alert(
      "👑 تم التعديل الأسطوري!",
      `تم تحديث ${targetPlayer ? formatPlayerName(targetPlayer.name) : "اللاعب"}${
        set99 ? " إلى 99 OVR" : ""
      }${trait ? ` ومنحه الموهبة النادرة!` : ""}`
    );
  };

  const devCreateWorld = async () => {
    if (!auth?.user.isDev) return;
    try {
      setBusy(true);
      const res = await createOnlineWorld(auth.token, {
        name: newWorldName.trim() || "🌍 عالم جديد",
        maxPlayers: Number(newWorldMaxPlayers) || 100,
        maxSeasons: Number(newWorldMaxSeasons) || 30,
        seasonDays: Number(newWorldSeasonDays) || 3,
      });
      Alert.alert("🌍 تم الإنشاء!", res.message);
      await loadWorldsList();
    } catch (e: any) {
      Alert.alert("خطأ", e?.message || "تعذر إنشاء السيرفر");
    } finally {
      setBusy(false);
    }
  };

  const devTickWorld = async (worldId: string) => {
    if (!auth?.user.isDev) return;
    try {
      setBusy(true);
      const msg = await tickWorldRound(auth.token, worldId);
      Alert.alert("⏩ تسريع الجولة", msg);
      await loadWorldsList();
      if (activeWorldId === worldId) await refreshActiveWorld();
    } catch (e: any) {
      Alert.alert("خطأ", e?.message || "تعذر تسريع الجولة");
    } finally {
      setBusy(false);
    }
  };

  const devLaunchGoatAuction = async (
    worldId: string,
    playerName: string,
    position: string,
    mythicTrait: MythicTraitId,
    startBidM: number
  ) => {
    if (!auth?.user.isDev) return;
    try {
      setBusy(true);
      const msg = await launchFlashAuction(auth.token, worldId, {
        playerName,
        position,
        ovr: 96,
        age: 22,
        mythicTrait,
        startBidM,
        durationMin: 90,
      });
      Alert.alert("🔨👑 مزاد أسطوري!", msg);
      if (activeWorldId === worldId) await refreshActiveWorld();
    } catch (e: any) {
      Alert.alert("خطأ", e?.message || "تعذر إطلاق المزاد");
    } finally {
      setBusy(false);
    }
  };

  const myClaimedClub = useMemo(() => {
    if (!auth || !worldDetails) return null;
    return worldDetails.clubs.find((c) => c.user_id === auth.user.id) || null;
  }, [auth, worldDetails]);

  const claimedClubMap = useMemo(() => {
    const map = new Map<string, string>();
    if (!worldDetails) return map;
    for (const c of worldDetails.clubs) {
      if (!c.is_ai && c.user_id) map.set(c.club_id, c.owner_name);
    }
    return map;
  }, [worldDetails]);

  const matchSummary = useMemo(() => {
    const allFx = worldDetails?.fixtures || [];
    const myClubId = myClaimedClub?.club_id;
    const myNextMatch = myClubId
      ? allFx.find((f) => !f.played && (f.home_club_id === myClubId || f.away_club_id === myClubId)) || null
      : null;
    const myUpcoming = myClubId
      ? allFx
          .filter((f) => !f.played && (f.home_club_id === myClubId || f.away_club_id === myClubId))
          .slice(0, 6)
      : [];
    const myPlayed = myClubId
      ? allFx
          .filter((f) => f.played && (f.home_club_id === myClubId || f.away_club_id === myClubId))
          .reverse()
          .slice(0, 8)
      : [];
    const lastPlayedRound = allFx.reduce((mx, f) => (f.played && f.round > mx ? f.round : mx), 0);
    const roundMatches = lastPlayedRound > 0
      ? allFx.filter((f) => f.round === lastPlayedRound && f.played)
      : [];
    return { myNextMatch, myUpcoming, myPlayed, lastPlayedRound, roundMatches };
  }, [worldDetails?.fixtures, myClaimedClub?.club_id]);

  const handleSaveOnlineTactics = async (formation: string, playStyle: string) => {
    if (!auth || !activeWorldId) return;
    try {
      setBusy(true);
      const msg = await updateOnlineClubTactics(auth.token, activeWorldId, formation, playStyle);
      Alert.alert("📋 التكتيك", msg);
      await refreshActiveWorld();
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر حفظ التكتيك");
    } finally {
      setBusy(false);
    }
  };

  const handleUpgradeOnlineOvr = async (boost: 1 | 3) => {
    if (!auth || !activeWorldId) return;
    try {
      setBusy(true);
      const msg = await upgradeOnlineClubOvr(auth.token, activeWorldId, boost);
      Alert.alert("🚀 تطوير الفريق", msg);
      await refreshActiveWorld();
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر تطوير الفريق");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <LinearGradient colors={["#060A14", "#0C1426", "#070B14"]} style={styles.root}>
        {/* Top Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeBtnTxt}>✕ إغلاق</Text>
          </TouchableOpacity>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.headerTitle}>🌐 العوالم الأونلاين · v17.2</Text>
            {auth && (
              <Text style={styles.headerSub}>
                {auth.user.isDev ? "👑 المطور الرسمي · " : "👤 "}
                {auth.user.displayName} ({auth.user.email})
              </Text>
            )}
          </View>
        </View>

        {busy && (
          <View style={styles.busyBar}>
            <ActivityIndicator size="small" color="#F5C451" />
            <Text style={styles.busyTxt}>
              {slowWake
                ? "⏳ جاري إيقاظ السيرفر (أول دخول بعد الخمول)... لحظات فقط"
                : "جاري الاتصال بالسيرفر..."}
            </Text>
          </View>
        )}

        {/* Not Signed In -> Gmail Auth Screen */}
        {!auth ? (
          <ScrollView contentContainerStyle={styles.authWrap} keyboardShouldPersistTaps="handled">
            <View style={styles.authCard}>
              <Text style={styles.authEmoji}>🌐👑</Text>
              <Text style={styles.authTitle}>
                {authMode === "login" ? "تسجيل الدخول عبر Gmail" : "إنشاء حساب رئيس نادٍ جديد"}
              </Text>
              <Text style={styles.authDesc}>
                سجل دخولك للمنافسة في سيرفرات تضم 100 لاعب حقيقي، نادٍ حصري لكل لاعب، مزادات مباشرة، وحفظ سحابي لمسيرتك!
              </Text>

              {authMode === "register" && (
                <TextInput
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder="اسم الرئيس (مثال: عمرو)"
                  placeholderTextColor="#64748B"
                  style={styles.input}
                />
              )}

              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="بريد Gmail (example@gmail.com)"
                placeholderTextColor="#64748B"
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
              />

              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="كلمة المرور (4 أحرف على الأقل)"
                placeholderTextColor="#64748B"
                secureTextEntry
                style={styles.input}
              />

              <TouchableOpacity onPress={handleAuthSubmit} disabled={busy} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnTxt}>
                  {authMode === "login" ? "🔐 دخول للعوالم الأونلاين" : "✨ إنشاء الحساب والدخول"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setAuthMode(authMode === "login" ? "register" : "login")}
                style={styles.switchBtn}
              >
                <Text style={styles.switchBtnTxt}>
                  {authMode === "login"
                    ? "ليس لديك حساب بعد؟ أنشئ حساباً الآن"
                    : "لديك حساب بالفعل؟ سجل الدخول"}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        ) : (
          <View style={{ flex: 1 }}>
            {/* Main Modal Tabs */}
            <View style={styles.tabsRow}>
              <TouchableOpacity
                onPress={() => {
                  setTab("worlds");
                  setActiveWorldId(null);
                  loadWorldsList();
                }}
                style={[styles.tabBtn, tab === "worlds" && styles.tabBtnActive]}
              >
                <Text style={[styles.tabTxt, tab === "worlds" && styles.tabTxtActive]}>🌍 السيرفرات</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setTab("cloud")}
                style={[styles.tabBtn, tab === "cloud" && styles.tabBtnActive]}
              >
                <Text style={[styles.tabTxt, tab === "cloud" && styles.tabTxtActive]}>☁️ السحابة</Text>
              </TouchableOpacity>

              {auth.user.isDev && (
                <TouchableOpacity
                  onPress={() => {
                    if (onOpenDevCenter) {
                      onClose();
                      onOpenDevCenter();
                    } else {
                      setTab("dev");
                      loadDevStats();
                    }
                  }}
                  style={[styles.tabBtn, styles.devTabBtn, tab === "dev" && styles.devTabBtnActive]}
                >
                  <Text style={[styles.tabTxt, { color: "#FDE68A" }]}>👑 مركز المطور</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity onPress={handleLogout} style={styles.logoutChip}>
                <Text style={styles.logoutChipTxt}>خروج</Text>
              </TouchableOpacity>
            </View>

            {/* ==================== TAB 1: WORLDS ==================== */}
            {tab === "worlds" && !activeWorldId && (
              <ScrollView contentContainerStyle={styles.scroll}>
                <View style={styles.sectionHeader}>
                  <TouchableOpacity onPress={loadWorldsList} style={styles.refreshBtn}>
                    <Text style={styles.refreshBtnTxt}>🔄 تحديث</Text>
                  </TouchableOpacity>
                  <Text style={styles.sectionTitle}>🌍 السيرفرات المتاحة ({worlds.length})</Text>
                </View>

                {worlds.map((w) => (
                  <TouchableOpacity key={w.id} onPress={() => openWorld(w.id)} activeOpacity={0.9}>
                    <LinearGradient colors={["#13223A", "#0B1324"]} style={styles.worldCard}>
                      <View style={styles.worldTop}>
                        <View style={styles.worldPill}>
                          <Text style={styles.worldPillTxt}>
                            👥 {w.player_count}/{w.max_players}
                          </Text>
                        </View>
                        <Text style={styles.worldName}>{w.name}</Text>
                      </View>
                      <Text style={styles.worldMeta}>
                        🏆 الموسم {w.current_season}/{w.max_seasons} · الجولة {w.current_round}/38 · ⏱️ موسم كل {w.season_days} أيام
                      </Text>
                      <View style={styles.enterRow}>
                        <Text style={styles.enterTxt}>دخول السيرفر واختيار ناديك الحصري ◀</Text>
                      </View>
                    </LinearGradient>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {/* ==================== INSIDE AN ONLINE WORLD ==================== */}
            {tab === "worlds" && activeWorldId && worldDetails && (
              <View style={{ flex: 1 }}>
                <View style={styles.worldBanner}>
                  <TouchableOpacity
                    onPress={() => {
                      setActiveWorldId(null);
                      setWorldDetails(null);
                      loadWorldsList();
                    }}
                    style={styles.backChip}
                  >
                    <Text style={styles.backChipTxt}>← السيرفرات</Text>
                  </TouchableOpacity>
                  <View style={{ flex: 1, alignItems: "flex-end" }}>
                    <Text style={styles.worldBannerTitle}>{worldDetails.world.name}</Text>
                    <Text style={styles.worldBannerSub}>
                      موسم {worldDetails.world.current_season}/{worldDetails.world.max_seasons} · جولة {worldDetails.world.current_round}/38
                      {myClaimedClub ? ` · ناديك: ${myClaimedClub.club_name_ar} (€${myClaimedClub.budget_m}M)` : " · لم تحجز نادياً بعد"}
                    </Text>
                  </View>
                </View>

                {/* Live Countdown Strip */}
                <View style={styles.countdownStrip}>
                  <TouchableOpacity onPress={refreshActiveWorld} style={styles.refreshMiniBtn}>
                    <Text style={styles.refreshMiniTxt}>🔄 تحديث</Text>
                  </TouchableOpacity>
                  <Text style={styles.countdownTxt}>
                    ⏱️ الجولة القادمة ({worldDetails.world.current_round}/38) بعد:{" "}
                    <WorldCountdownText
                      visible={visible}
                      nextRoundAt={worldDetails.world.next_round_at}
                      status={worldDetails.world.status}
                      onElapsed={refreshActiveWorld}
                      style={{ color: "#FDE68A", fontWeight: "900" }}
                    />
                  </Text>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.subTabsScroll}
                >
                  {[
                    { id: "matches" as const, label: "⚽ المباريات" },
                    { id: "myClub" as const, label: "📋 ناديك" },
                    { id: "standings" as const, label: "🏆 الترتيب" },
                    { id: "claim" as const, label: myClaimedClub ? "✅ الأندية" : "✍️ احجز ناديك" },
                    { id: "auctions" as const, label: `🔨 المزادات (${worldDetails.auctions.length})` },
                    { id: "chat" as const, label: "💬 الأخبار" },
                  ].map((st) => (
                    <TouchableOpacity
                      key={st.id}
                      onPress={() => setWorldSubTab(st.id)}
                      style={[styles.subTabChip, worldSubTab === st.id && styles.subTabActive]}
                    >
                      <Text style={[styles.subTabTxt, worldSubTab === st.id && styles.subTabTxtActive]}>
                        {st.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <ScrollView contentContainerStyle={styles.scroll}>
                  {/* ==================== SUB-TAB: MATCHES & SCHEDULE ==================== */}
                  {worldSubTab === "matches" && (() => {
                    const { myNextMatch, myUpcoming, myPlayed, lastPlayedRound, roundMatches } = matchSummary;

                    return (
                      <View style={{ gap: 12 }}>
                        {/* Next Match Hero Card */}
                        {myNextMatch ? (
                          <LinearGradient colors={["#1B2A4A", "#0F172A"]} style={styles.nextMatchCard}>
                            <Text style={styles.nextMatchBadge}>
                              🔥 مباراتك القادمة · الجولة {myNextMatch.round}/38
                            </Text>
                            <View style={styles.matchVersusRow}>
                              <Text style={styles.matchTeamName}>{myNextMatch.away_club_name}</Text>
                              <View style={styles.vsPill}>
                                <Text style={styles.vsTxt}>VS</Text>
                              </View>
                              <Text style={styles.matchTeamName}>{myNextMatch.home_club_name}</Text>
                            </View>
                            <Text style={styles.nextMatchTimer}>
                              ⏱️ تنطلق تلقائياً بعد:{" "}
                              <WorldCountdownText
                                visible={visible}
                                nextRoundAt={worldDetails.world.next_round_at}
                                status={worldDetails.world.status}
                                style={{ color: "#FDE68A", fontWeight: "900" }}
                              />
                            </Text>
                            <View style={{ flexDirection: "row", gap: 8, justifyContent: "center", marginTop: 4 }}>
                              <TouchableOpacity
                                onPress={() => setWorldSubTab("myClub")}
                                style={styles.secondaryMiniBtn}
                              >
                                <Text style={styles.secondaryMiniTxt}>📋 تجهيز التكتيك</Text>
                              </TouchableOpacity>
                              {auth.user.isDev && (
                                <TouchableOpacity
                                  onPress={() => devTickWorld(worldDetails.world.id)}
                                  style={styles.playNowDevBtn}
                                >
                                  <Text style={styles.playNowDevTxt}>⏩ العب الجولة الآن (DEV)</Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          </LinearGradient>
                        ) : (
                          <View style={styles.emptyBox}>
                            <Text style={styles.emptyTxt}>
                              {myClaimedClub
                                ? "لا توجد مباريات متبقية في هذا الموسم — اضغط تحديث!"
                                : "احجز ناديك الحصري أولاً لتظهر مباراتك القادمة هنا!"}
                            </Text>
                            {!myClaimedClub && (
                              <TouchableOpacity onPress={() => setWorldSubTab("claim")} style={styles.primaryBtn}>
                                <Text style={styles.primaryBtnTxt}>✍️ اختر ناديك الآن</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        )}

                        {/* My Recent Played Matches */}
                        {myPlayed.length > 0 && (
                          <View style={{ gap: 6 }}>
                            <Text style={styles.sectionMiniTitle}>📜 نتائج مبارياتك الأخيرة</Text>
                            {myPlayed.map((fx) => (
                              <View key={fx.id} style={styles.fixtureCard}>
                                <View style={styles.fixtureRow}>
                                  <Text style={styles.fixtureTeam}>{fx.away_club_name}</Text>
                                  <View style={styles.scoreBadge}>
                                    <Text style={styles.scoreTxt}>
                                      {fx.away_goals} - {fx.home_goals}
                                    </Text>
                                  </View>
                                  <Text style={styles.fixtureTeam}>{fx.home_club_name}</Text>
                                </View>
                                <Text style={styles.fixtureSub}>
                                  جولة {fx.round} · {fx.summary || "انتهت المباراة"}
                                </Text>
                              </View>
                            ))}
                          </View>
                        )}

                        {/* My Upcoming Schedule */}
                        {myUpcoming.length > 0 && (
                          <View style={{ gap: 6 }}>
                            <Text style={styles.sectionMiniTitle}>📅 جدول مبارياتك القادمة</Text>
                            {myUpcoming.map((fx) => (
                              <View key={fx.id} style={styles.fixtureCard}>
                                <View style={styles.fixtureRow}>
                                  <Text style={styles.fixtureTeam}>{fx.away_club_name}</Text>
                                  <Text style={styles.roundTag}>جولة {fx.round}</Text>
                                  <Text style={styles.fixtureTeam}>{fx.home_club_name}</Text>
                                </View>
                              </View>
                            ))}
                          </View>
                        )}

                        {/* Last Round League Results */}
                        {roundMatches.length > 0 && (
                          <View style={{ gap: 6 }}>
                            <Text style={styles.sectionMiniTitle}>
                              🌍 نتائج الجولة {lastPlayedRound} في السيرفر
                            </Text>
                            {roundMatches.slice(0, 10).map((fx) => (
                              <View key={fx.id} style={styles.fixtureCard}>
                                <View style={styles.fixtureRow}>
                                  <Text style={styles.fixtureTeam}>{fx.away_club_name}</Text>
                                  <View style={styles.scoreBadge}>
                                    <Text style={styles.scoreTxt}>
                                      {fx.away_goals} - {fx.home_goals}
                                    </Text>
                                  </View>
                                  <Text style={styles.fixtureTeam}>{fx.home_club_name}</Text>
                                </View>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })()}

                  {/* ==================== SUB-TAB: MY ONLINE CLUB (TACTICS & UPGRADES) ==================== */}
                  {worldSubTab === "myClub" && (
                    <View style={{ gap: 12 }}>
                      {!myClaimedClub ? (
                        <View style={styles.emptyBox}>
                          <Text style={styles.emptyTxt}>لم تحجز نادياً في هذا السيرفر بعد!</Text>
                          <TouchableOpacity onPress={() => setWorldSubTab("claim")} style={styles.primaryBtn}>
                            <Text style={styles.primaryBtnTxt}>✍️ احجز ناديك الآن</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <>
                          <LinearGradient colors={["#1E293B", "#0F172A"]} style={styles.nextMatchCard}>
                            <Text style={styles.nextMatchBadge}>👑 ناديك الأونلاين الحصري</Text>
                            <Text style={[styles.matchTeamName, { fontSize: 20, marginVertical: 4 }]}>
                              {myClaimedClub.club_name_ar}
                            </Text>
                            <Text style={styles.nextMatchTimer}>
                              ⭐ القوة: {myClaimedClub.ovr} OVR · 💰 الميزانية: €{Math.round(myClaimedClub.budget_m)}M · 🏆 {myClaimedClub.trophies}
                            </Text>
                            <Text style={[styles.fixtureSub, { textAlign: "center", marginTop: 4 }]}>
                              الخطة الحالية: {myClaimedClub.formation || "4-3-3"} · الأسلوب: {myClaimedClub.play_style || "متوازن"}
                            </Text>
                          </LinearGradient>

                          <View style={styles.devSection}>
                            <Text style={styles.devSectionTitle}>📋 اختر خطة اللعب (Formation)</Text>
                            <View style={styles.traitsGrid}>
                              {ONLINE_FORMATIONS.map((fm) => {
                                const active = (myClaimedClub.formation || "4-3-3") === fm;
                                return (
                                  <TouchableOpacity
                                    key={fm}
                                    onPress={() =>
                                      handleSaveOnlineTactics(fm, myClaimedClub.play_style || "متوازن")
                                    }
                                    style={[styles.leagueChip, active && styles.leagueChipActive]}
                                  >
                                    <Text style={styles.leagueChipTxt}>{fm}</Text>
                                  </TouchableOpacity>
                                );
                              })}
                            </View>
                          </View>

                          <View style={styles.devSection}>
                            <Text style={styles.devSectionTitle}>⚔️ أسلوب اللعب التكتيكي</Text>
                            <Text style={styles.fixtureSub}>
                              هجومي يتفوق على دفاعي · مرتدات تتفوق على هجومي · استحواذ يتفوق على مرتدات · دفاعي يتفوق على استحواذ
                            </Text>
                            <View style={styles.traitsGrid}>
                              {ONLINE_STYLES.map((st) => {
                                const active = (myClaimedClub.play_style || "متوازن") === st;
                                return (
                                  <TouchableOpacity
                                    key={st}
                                    onPress={() =>
                                      handleSaveOnlineTactics(myClaimedClub.formation || "4-3-3", st)
                                    }
                                    style={[styles.leagueChip, active && styles.leagueChipActive]}
                                  >
                                    <Text style={styles.leagueChipTxt}>{st}</Text>
                                  </TouchableOpacity>
                                );
                              })}
                            </View>
                          </View>

                          <View style={styles.devSection}>
                            <Text style={styles.devSectionTitle}>💎 تطوير قوة الفريق بميزانيتك الأونلاين</Text>
                            <View style={{ flexDirection: "row", gap: 8 }}>
                              <TouchableOpacity
                                onPress={() => handleUpgradeOnlineOvr(1)}
                                style={[styles.primaryBtn, { flex: 1 }]}
                              >
                                <Text style={styles.primaryBtnTxt}>⬆️ +1 OVR (€25M)</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                onPress={() => handleUpgradeOnlineOvr(3)}
                                style={[styles.secondaryBtn, { flex: 1 }]}
                              >
                                <Text style={styles.secondaryBtnTxt}>🔥 +3 OVR (€60M)</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        </>
                      )}
                    </View>
                  )}

                  {worldSubTab === "standings" && (
                    <View style={{ gap: 8 }}>
                      {worldDetails.clubs.map((c, idx) => {
                        const isMe = c.user_id === auth.user.id;
                        return (
                          <View
                            key={c.id}
                            style={[styles.standingRow, isMe && styles.standingRowMe]}
                          >
                            <Text style={styles.standingPts}>{c.points} نق</Text>
                            <Text style={styles.standingStat}>
                              {c.played}ل · {c.won}ف · {c.gf - c.ga >= 0 ? `+${c.gf - c.ga}` : c.gf - c.ga}
                            </Text>
                            <View style={{ flex: 1, alignItems: "flex-end" }}>
                              <Text style={styles.standingClub}>
                                #{idx + 1} {c.club_name_ar} {isMe ? "(أنت)" : ""}
                              </Text>
                              <Text style={styles.standingOwner}>
                                {c.owner_is_dev ? "👑 " : c.is_ai ? "🤖 " : "👤 "}
                                {c.owner_name} · OVR {c.ovr} · €{Math.round(c.budget_m)}M
                              </Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}

                  {worldSubTab === "claim" && (
                    <View style={{ gap: 10 }}>
                      {myClaimedClub && (
                        <View style={styles.claimedBanner}>
                          <Text style={styles.claimedBannerTxt}>
                            ✅ أنت الرئيس الحصري لنادي {myClaimedClub.club_name_ar} في هذا العالم!
                          </Text>
                        </View>
                      )}
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                        {LEAGUES.map((lg) => (
                          <TouchableOpacity
                            key={lg.id}
                            onPress={() => setClaimLeagueId(lg.id)}
                            style={[styles.leagueChip, claimLeagueId === lg.id && styles.leagueChipActive]}
                          >
                            <Text style={styles.leagueChipTxt}>
                              {lg.flag} {lg.shortAr}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>

                      {leagueClubs.map((club) => {
                        const takenBy = claimedClubMap.get(club.id);
                        const ovr = getClubOvr(club);
                        return (
                          <View key={club.id} style={styles.clubPickRow}>
                            {takenBy ? (
                              <View style={styles.lockedBadge}>
                                <Text style={styles.lockedBadgeTxt}>🔒 {takenBy}</Text>
                              </View>
                            ) : (
                              <TouchableOpacity
                                disabled={!!myClaimedClub || busy}
                                onPress={() => handleClaimClub(club)}
                                style={[styles.claimBtn, !!myClaimedClub && { opacity: 0.4 }]}
                              >
                                <Text style={styles.claimBtnTxt}>✍️ حجز</Text>
                              </TouchableOpacity>
                            )}
                            <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 10 }}>
                              <Text style={styles.clubPickName}>{club.nameAr}</Text>
                              <Text style={styles.clubPickMeta}>
                                OVR {ovr} · 💰 €{club.budgetM}M
                              </Text>
                            </View>
                            <ClubCrest
                              clubId={club.id}
                              shortName={club.shortName}
                              primaryColor={club.primaryColor}
                              secondaryColor={club.secondaryColor}
                              accentColor={club.accentColor}
                              size={36}
                            />
                          </View>
                        );
                      })}
                    </View>
                  )}

                  {worldSubTab === "auctions" && (
                    <View style={{ gap: 10 }}>
                      {worldDetails.auctions.length === 0 ? (
                        <Text style={styles.emptyTxt}>لا توجد مزادات نشطة حالياً في هذا العالم.</Text>
                      ) : (
                        worldDetails.auctions.map((auc) => {
                          const nextMin = Math.round((Number(auc.current_bid_m) + 5) * 10) / 10;
                          const nextJump = Math.round((Number(auc.current_bid_m) + 15) * 10) / 10;
                          const minsLeft = Math.max(0, Math.ceil((new Date(auc.ends_at).getTime() - Date.now()) / 60000));
                          return (
                            <LinearGradient key={auc.id} colors={["#1C1838", "#0F172A"]} style={styles.auctionCard}>
                              <View style={styles.auctionTop}>
                                <View style={styles.ovrBadge}>
                                  <Text style={styles.ovrBadgeTxt}>{auc.ovr}</Text>
                                </View>
                                <View style={{ flex: 1, alignItems: "flex-end" }}>
                                  <Text style={styles.auctionPlayer}>
                                    {auc.mythic_trait ? "👑 " : ""}
                                    {auc.player_name}
                                  </Text>
                                  <Text style={styles.auctionMeta}>
                                    {auc.position} · العمر {auc.age} · ⏱️ متبقي {minsLeft} د · أعلى مزايد:{" "}
                                    {auc.highest_bidder_name || "لا يوجد بعد"}
                                  </Text>
                                </View>
                              </View>
                              <View style={styles.auctionFooter}>
                                <View style={{ flexDirection: "row", gap: 6 }}>
                                  <TouchableOpacity
                                    onPress={() => handleBid(auc.id, nextMin)}
                                    style={styles.bidBtn}
                                  >
                                    <Text style={styles.bidBtnTxt}>🔨 €{nextMin}M</Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    onPress={() => handleBid(auc.id, nextJump)}
                                    style={[styles.bidBtn, { backgroundColor: "#F59E0B" }]}
                                  >
                                    <Text style={styles.bidBtnTxt}>🔥 €{nextJump}M</Text>
                                  </TouchableOpacity>
                                </View>
                                <Text style={styles.auctionPrice}>€{auc.current_bid_m}M</Text>
                              </View>
                            </LinearGradient>
                          );
                        })
                      )}
                    </View>
                  )}

                  {worldSubTab === "chat" && (
                    <View style={{ gap: 10 }}>
                      <View style={styles.chatInputRow}>
                        <TouchableOpacity onPress={handleSendChat} style={styles.sendBtn}>
                          <Text style={styles.sendBtnTxt}>إرسال</Text>
                        </TouchableOpacity>
                        <TextInput
                          value={chatText}
                          onChangeText={setChatText}
                          placeholder="اكتب رسالة لجميع رؤساء الأندية..."
                          placeholderTextColor="#64748B"
                          style={[styles.input, { flex: 1, marginBottom: 0 }]}
                        />
                      </View>

                      {worldDetails.feed.map((f) => (
                        <View
                          key={f.id}
                          style={[
                            styles.feedItem,
                            f.kind === "admin" && styles.feedAdmin,
                            f.kind === "auction" && styles.feedAuction,
                          ]}
                        >
                          <Text style={styles.feedAuthor}>{f.author_name}</Text>
                          <Text style={styles.feedMsg}>{f.message}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </ScrollView>
              </View>
            )}

            {/* ==================== TAB 2: CLOUD SAVE ==================== */}
            {tab === "cloud" && (
              <ScrollView contentContainerStyle={styles.scroll}>
                <View style={styles.cloudCard}>
                  <Text style={styles.authEmoji}>☁️💾</Text>
                  <Text style={styles.cloudTitle}>الحفظ السحابي المرتبط بحساب Gmail</Text>
                  <Text style={styles.cloudDesc}>
                    احفظ مسيرتك الفردية على حسابك ({auth.user.email}) لتستعيدها على أي هاتف آخر في أي وقت.
                  </Text>
                  <TouchableOpacity onPress={handleCloudUpload} disabled={busy} style={styles.primaryBtn}>
                    <Text style={styles.primaryBtnTxt}>☁️ رفع وحفظ المسيرة الحالية</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleCloudDownload} disabled={busy} style={styles.secondaryBtn}>
                    <Text style={styles.secondaryBtnTxt}>📥 استعادة المسيرة من السحابة</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}

            {/* ==================== TAB 3: EXCLUSIVE DEVELOPER PANEL ==================== */}
            {tab === "dev" && auth.user.isDev && (
              <ScrollView contentContainerStyle={styles.scroll}>
                <LinearGradient colors={["#2A1C05", "#141B2D"]} style={styles.devHero}>
                  <Text style={styles.devTitle}>👑 لوحة المطور الحصرية</Text>
                  <Text style={styles.devSub}>
                    صلاحيات كاملة محمية على السيرفر لحساب amreamre741@gmail.com فقط
                  </Text>
                  {adminStats && (
                    <View style={styles.statsRow}>
                      <View style={styles.statBox}>
                        <Text style={styles.statVal}>{adminStats.users}</Text>
                        <Text style={styles.statLbl}>حساب مسجل</Text>
                      </View>
                      <View style={styles.statBox}>
                        <Text style={styles.statVal}>{adminStats.worlds}</Text>
                        <Text style={styles.statLbl}>سيرفر نشط</Text>
                      </View>
                      <View style={styles.statBox}>
                        <Text style={styles.statVal}>{adminStats.claimedClubs}</Text>
                        <Text style={styles.statLbl}>نادٍ محجوز</Text>
                      </View>
                    </View>
                  )}
                </LinearGradient>

                {/* Offline Career God Mode */}
                <View style={styles.devSection}>
                  <Text style={styles.devSectionTitle}>⚡ صلاحيات المطور في المسيرة الحالية</Text>
                  {!career || !userClub ? (
                    <Text style={styles.emptyTxt}>ابدأ أو افتح مسيرة أولاً لاستخدام أدوات المطور داخل النادي.</Text>
                  ) : (
                    <View style={{ gap: 8 }}>
                      <Text style={styles.devHint}>النادي الحالي: {userClub.nameAr} · €{userClub.budgetM}M</Text>
                      <View style={styles.devGrid}>
                        <TouchableOpacity onPress={devInjectMoney} style={styles.devActionBtn}>
                          <Text style={styles.devActionTxt}>💰 +€500M ميزانية</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={devMaxFacilities} style={styles.devActionBtn}>
                          <Text style={styles.devActionTxt}>🏟️ منشآت Lv 15</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={devHealAndBoostSquad} style={styles.devActionBtn}>
                          <Text style={styles.devActionTxt}>⚡ شفاء ولياقة 100%</Text>
                        </TouchableOpacity>
                      </View>

                      <Text style={styles.devSubLabel}>👑 منح موهبة أسطورية أو 99 OVR للاعب من تشكيلتك:</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                        {userClub.players.slice(0, 18).map((p) => {
                          const selected = (devTargetPlayerId || userClub.players[0]?.id) === p.id;
                          return (
                            <TouchableOpacity
                              key={p.id}
                              onPress={() => setDevTargetPlayerId(p.id)}
                              style={[styles.playerChip, selected && styles.playerChipActive]}
                            >
                              <Text style={styles.playerChipTxt}>
                                {formatPlayerName(p.name)} ({p.ovr})
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>

                      <TouchableOpacity
                        onPress={() => devGrantMythicOr99(undefined, true)}
                        style={[styles.primaryBtn, { marginTop: 4 }]}
                      >
                        <Text style={styles.primaryBtnTxt}>⭐ ترقية اللاعب المختار إلى 99 OVR فوراً</Text>
                      </TouchableOpacity>

                      <View style={styles.traitsGrid}>
                        {MYTHIC_TRAITS.map((tr) => (
                          <TouchableOpacity
                            key={tr.id}
                            onPress={() => devGrantMythicOr99(tr.id, false)}
                            style={styles.traitBtn}
                          >
                            <Text style={styles.traitBtnTxt}>
                              {tr.emoji} {tr.label}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  )}
                </View>

                {/* Online Worlds Admin */}
                <View style={styles.devSection}>
                  <Text style={styles.devSectionTitle}>🌍 إنشاء سيرفر أونلاين جديد</Text>
                  <TextInput
                    value={newWorldName}
                    onChangeText={setNewWorldName}
                    placeholder="اسم السيرفر"
                    placeholderTextColor="#64748B"
                    style={styles.input}
                  />
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    <TextInput
                      value={newWorldMaxPlayers}
                      onChangeText={setNewWorldMaxPlayers}
                      keyboardType="numeric"
                      placeholder="100 لاعب"
                      placeholderTextColor="#64748B"
                      style={[styles.input, { flex: 1 }]}
                    />
                    <TextInput
                      value={newWorldMaxSeasons}
                      onChangeText={setNewWorldMaxSeasons}
                      keyboardType="numeric"
                      placeholder="30 موسم"
                      placeholderTextColor="#64748B"
                      style={[styles.input, { flex: 1 }]}
                    />
                    <TextInput
                      value={newWorldSeasonDays}
                      onChangeText={setNewWorldSeasonDays}
                      keyboardType="numeric"
                      placeholder="3 أيام/موسم"
                      placeholderTextColor="#64748B"
                      style={[styles.input, { flex: 1 }]}
                    />
                  </View>
                  <TouchableOpacity onPress={devCreateWorld} disabled={busy} style={styles.primaryBtn}>
                    <Text style={styles.primaryBtnTxt}>🚀 فتح السيرفر الجديد الآن</Text>
                  </TouchableOpacity>
                </View>

                {/* Live Server Controls */}
                <View style={styles.devSection}>
                  <Text style={styles.devSectionTitle}>🎮 التحكم السريع بالسيرفرات والمزادات</Text>
                  {worlds.map((w) => (
                    <View key={w.id} style={styles.devWorldRow}>
                      <Text style={styles.devWorldName}>
                        {w.name} (موسم {w.current_season} · جولة {w.current_round})
                      </Text>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "flex-end" }}>
                        <TouchableOpacity
                          onPress={() => devTickWorld(w.id)}
                          style={styles.devMiniBtn}
                        >
                          <Text style={styles.devMiniBtnTxt}>⏩ تسريع جولة</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => devLaunchGoatAuction(w.id, "Lionel Messi (Prime)", "FWD", "goat_pulga", 150)}
                          style={[styles.devMiniBtn, { borderColor: "#F5C451" }]}
                        >
                          <Text style={styles.devMiniBtnTxt}>🔨👑 مزاد ميسي</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => devLaunchGoatAuction(w.id, "Cristiano Ronaldo (Prime)", "FWD", "goat_cr7", 150)}
                          style={[styles.devMiniBtn, { borderColor: "#F5C451" }]}
                        >
                          <Text style={styles.devMiniBtnTxt}>🔨⚡ مزاد رونالدو</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              </ScrollView>
            )}
          </View>
        )}
      </LinearGradient>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 44,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(245,196,81,0.22)",
  },
  headerTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 16 },
  headerSub: { color: "#94A3B8", fontWeight: "700", fontSize: 11, marginTop: 2 },
  closeBtn: {
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  closeBtnTxt: { color: "#E2E8F0", fontWeight: "900", fontSize: 12 },
  busyBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 6,
    backgroundColor: "rgba(245,196,81,0.12)",
  },
  busyTxt: { color: "#FDE68A", fontWeight: "800", fontSize: 12 },
  authWrap: { padding: 20, justifyContent: "center", flexGrow: 1 },
  authCard: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 20,
    padding: 20,
    borderWidth: 1.4,
    borderColor: "rgba(245,196,81,0.45)",
    gap: 10,
  },
  authEmoji: { fontSize: 38, textAlign: "center" },
  authTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 18, textAlign: "center" },
  authDesc: { color: "#CBD5E1", fontSize: 12.5, textAlign: "center", lineHeight: 19, marginBottom: 4 },
  input: {
    backgroundColor: "#090F1E",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.28)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: "#F8FAFC",
    fontSize: 13.5,
    textAlign: "right",
    marginBottom: 4,
  },
  primaryBtn: {
    backgroundColor: "#F5C451",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  primaryBtnTxt: { color: "#090B10", fontWeight: "900", fontSize: 13.5 },
  secondaryBtn: {
    backgroundColor: "rgba(56,189,248,0.16)",
    borderWidth: 1,
    borderColor: "#38BDF8",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  secondaryBtnTxt: { color: "#7DD3FC", fontWeight: "900", fontSize: 13.5 },
  switchBtn: { paddingVertical: 8, alignItems: "center" },
  switchBtnTxt: { color: "#93C5FD", fontWeight: "800", fontSize: 12.5 },
  tabsRow: {
    flexDirection: "row-reverse",
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
    alignItems: "center",
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: "rgba(15,23,42,0.85)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.2)",
    alignItems: "center",
  },
  tabBtnActive: {
    backgroundColor: "rgba(56,189,248,0.18)",
    borderColor: "#38BDF8",
  },
  devTabBtn: {
    borderColor: "rgba(245,196,81,0.5)",
    backgroundColor: "rgba(245,196,81,0.12)",
  },
  devTabBtnActive: {
    borderColor: "#F5C451",
    backgroundColor: "rgba(245,196,81,0.28)",
  },
  tabTxt: { color: "#CBD5E1", fontWeight: "900", fontSize: 12 },
  tabTxtActive: { color: "#FFFFFF" },
  logoutChip: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: "rgba(244,63,94,0.16)",
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.4)",
  },
  logoutChipTxt: { color: "#FDA4AF", fontWeight: "900", fontSize: 11 },
  scroll: { padding: 14, gap: 12, paddingBottom: 40 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { color: "#F8FAFC", fontWeight: "900", fontSize: 15 },
  refreshBtn: {
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  refreshBtnTxt: { color: "#CBD5E1", fontWeight: "800", fontSize: 11.5 },
  worldCard: {
    borderRadius: 16,
    padding: 15,
    borderWidth: 1.2,
    borderColor: "rgba(56,189,248,0.35)",
    gap: 8,
  },
  worldTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  worldName: { color: "#F8FAFC", fontWeight: "900", fontSize: 15, flex: 1, textAlign: "right" },
  worldPill: {
    backgroundColor: "rgba(52,211,153,0.16)",
    borderWidth: 1,
    borderColor: "#34D399",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    marginRight: 8,
  },
  worldPillTxt: { color: "#6EE7B7", fontWeight: "900", fontSize: 11 },
  worldMeta: { color: "#94A3B8", fontWeight: "700", fontSize: 12, textAlign: "right" },
  enterRow: { alignItems: "flex-start", marginTop: 2 },
  enterTxt: { color: "#F5C451", fontWeight: "900", fontSize: 12 },
  worldBanner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "rgba(15,23,42,0.92)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
    gap: 10,
  },
  backChip: {
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  backChipTxt: { color: "#E2E8F0", fontWeight: "800", fontSize: 11.5 },
  worldBannerTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 13.5 },
  worldBannerSub: { color: "#94A3B8", fontWeight: "700", fontSize: 11 },
  subTabsRow: { flexDirection: "row-reverse", paddingHorizontal: 12, paddingTop: 10, gap: 6 },
  subTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "rgba(15,23,42,0.75)",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  subTabActive: { backgroundColor: "rgba(245,196,81,0.18)", borderColor: "#F5C451" },
  subTabTxt: { color: "#94A3B8", fontWeight: "800", fontSize: 11 },
  subTabTxtActive: { color: "#FDE68A", fontWeight: "900" },
  emptyBox: {
    backgroundColor: "rgba(15,23,42,0.8)",
    borderRadius: 16,
    padding: 18,
    gap: 12,
    alignItems: "center",
  },
  emptyTxt: { color: "#94A3B8", fontWeight: "700", fontSize: 12.5, textAlign: "center" },
  standingRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(15,23,42,0.88)",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 10,
  },
  standingRowMe: { borderColor: "#F5C451", backgroundColor: "rgba(245,196,81,0.12)" },
  standingPts: { color: "#34D399", fontWeight: "900", fontSize: 13, minWidth: 44 },
  standingStat: { color: "#94A3B8", fontWeight: "700", fontSize: 11 },
  standingClub: { color: "#F8FAFC", fontWeight: "900", fontSize: 13.5 },
  standingOwner: { color: "#CBD5E1", fontWeight: "700", fontSize: 11 },
  claimedBanner: {
    backgroundColor: "rgba(52,211,153,0.14)",
    borderWidth: 1,
    borderColor: "#34D399",
    borderRadius: 12,
    padding: 10,
  },
  claimedBannerTxt: { color: "#6EE7B7", fontWeight: "900", fontSize: 12, textAlign: "center" },
  leagueChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  leagueChipActive: { borderColor: "#F5C451", backgroundColor: "rgba(245,196,81,0.2)" },
  leagueChipTxt: { color: "#F8FAFC", fontWeight: "800", fontSize: 11.5 },
  clubPickRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(15,23,42,0.88)",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  clubPickName: { color: "#F8FAFC", fontWeight: "900", fontSize: 13.5 },
  clubPickMeta: { color: "#94A3B8", fontWeight: "700", fontSize: 11 },
  claimBtn: {
    backgroundColor: "#10B981",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  claimBtnTxt: { color: "#052E16", fontWeight: "900", fontSize: 11.5 },
  lockedBadge: {
    backgroundColor: "rgba(244,63,94,0.16)",
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.4)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  lockedBadgeTxt: { color: "#FDA4AF", fontWeight: "800", fontSize: 11 },
  auctionCard: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.2,
    borderColor: "rgba(245,196,81,0.45)",
    gap: 10,
  },
  auctionTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  ovrBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#F5C451",
    alignItems: "center",
    justifyContent: "center",
  },
  ovrBadgeTxt: { color: "#090B10", fontWeight: "900", fontSize: 17 },
  auctionPlayer: { color: "#FDE68A", fontWeight: "900", fontSize: 15 },
  auctionMeta: { color: "#CBD5E1", fontWeight: "700", fontSize: 11.5, marginTop: 2 },
  auctionFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  auctionPrice: { color: "#34D399", fontWeight: "900", fontSize: 18 },
  bidBtn: {
    backgroundColor: "#38BDF8",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  bidBtnTxt: { color: "#090B10", fontWeight: "900", fontSize: 12 },
  chatInputRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  sendBtn: {
    backgroundColor: "#F5C451",
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },
  sendBtnTxt: { color: "#090B10", fontWeight: "900", fontSize: 12.5 },
  feedItem: {
    backgroundColor: "rgba(15,23,42,0.88)",
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  feedAdmin: { borderColor: "#F5C451", backgroundColor: "rgba(245,196,81,0.12)" },
  feedAuction: { borderColor: "#38BDF8", backgroundColor: "rgba(56,189,248,0.1)" },
  feedAuthor: { color: "#FDE68A", fontWeight: "900", fontSize: 11.5, textAlign: "right" },
  feedMsg: { color: "#E2E8F0", fontWeight: "700", fontSize: 12.5, textAlign: "right", marginTop: 3 },
  cloudCard: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 18,
    padding: 20,
    borderWidth: 1.2,
    borderColor: "rgba(56,189,248,0.4)",
    gap: 12,
  },
  cloudTitle: { color: "#F8FAFC", fontWeight: "900", fontSize: 16, textAlign: "center" },
  cloudDesc: { color: "#94A3B8", fontWeight: "700", fontSize: 12.5, textAlign: "center", lineHeight: 19 },
  devHero: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#F5C451",
    gap: 8,
  },
  devTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 17, textAlign: "center" },
  devSub: { color: "#CBD5E1", fontWeight: "700", fontSize: 11.5, textAlign: "center" },
  statsRow: { flexDirection: "row", gap: 8, marginTop: 6 },
  statBox: {
    flex: 1,
    backgroundColor: "rgba(7,11,20,0.7)",
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.3)",
  },
  statVal: { color: "#F5C451", fontWeight: "900", fontSize: 18 },
  statLbl: { color: "#94A3B8", fontWeight: "700", fontSize: 10.5, marginTop: 2 },
  devSection: {
    backgroundColor: "rgba(15,23,42,0.9)",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.28)",
    gap: 8,
  },
  devSectionTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 14, textAlign: "right" },
  devHint: { color: "#34D399", fontWeight: "800", fontSize: 12, textAlign: "right" },
  devSubLabel: { color: "#CBD5E1", fontWeight: "800", fontSize: 12, textAlign: "right", marginTop: 4 },
  devGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "flex-end" },
  devActionBtn: {
    backgroundColor: "rgba(245,196,81,0.16)",
    borderWidth: 1,
    borderColor: "#F5C451",
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  devActionTxt: { color: "#FDE68A", fontWeight: "900", fontSize: 11.5 },
  playerChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "#090F1E",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.25)",
  },
  playerChipActive: { borderColor: "#34D399", backgroundColor: "rgba(52,211,153,0.18)" },
  playerChipTxt: { color: "#F8FAFC", fontWeight: "800", fontSize: 11.5 },
  traitsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "flex-end", marginTop: 4 },
  traitBtn: {
    backgroundColor: "rgba(139,92,246,0.18)",
    borderWidth: 1,
    borderColor: "#A78BFA",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  traitBtnTxt: { color: "#EDE9FE", fontWeight: "800", fontSize: 11 },
  devWorldRow: {
    backgroundColor: "#090F1E",
    borderRadius: 12,
    padding: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  devWorldName: { color: "#F8FAFC", fontWeight: "900", fontSize: 12.5, textAlign: "right" },
  devMiniBtn: {
    backgroundColor: "rgba(56,189,248,0.14)",
    borderWidth: 1,
    borderColor: "#38BDF8",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  devMiniBtnTxt: { color: "#E0F2FE", fontWeight: "900", fontSize: 11 },
  countdownStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "rgba(245,196,81,0.12)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(245,196,81,0.28)",
  },
  refreshMiniBtn: {
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  refreshMiniTxt: { color: "#F8FAFC", fontWeight: "800", fontSize: 11 },
  countdownTxt: { color: "#E2E8F0", fontWeight: "800", fontSize: 12 },
  subTabsScroll: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 4,
    gap: 6,
    flexDirection: "row-reverse",
  },
  subTabChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "rgba(15,23,42,0.82)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  nextMatchCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "rgba(245,196,81,0.5)",
    alignItems: "center",
    gap: 8,
  },
  nextMatchBadge: { color: "#FDE68A", fontWeight: "900", fontSize: 12 },
  matchVersusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    gap: 8,
    marginVertical: 4,
  },
  matchTeamName: {
    flex: 1,
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 15.5,
    textAlign: "center",
  },
  vsPill: {
    backgroundColor: "#F5C451",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  vsTxt: { color: "#090B10", fontWeight: "900", fontSize: 12 },
  nextMatchTimer: { color: "#7DD3FC", fontWeight: "800", fontSize: 12.5 },
  secondaryMiniBtn: {
    backgroundColor: "rgba(56,189,248,0.16)",
    borderWidth: 1,
    borderColor: "#38BDF8",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  secondaryMiniTxt: { color: "#E0F2FE", fontWeight: "900", fontSize: 12 },
  playNowDevBtn: {
    backgroundColor: "#F5C451",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  playNowDevTxt: { color: "#090B10", fontWeight: "900", fontSize: 12 },
  sectionMiniTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 13.5, textAlign: "right", marginTop: 4 },
  fixtureCard: {
    backgroundColor: "rgba(15,23,42,0.88)",
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 4,
  },
  fixtureRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  fixtureTeam: { flex: 1, color: "#F8FAFC", fontWeight: "800", fontSize: 12.5, textAlign: "center" },
  scoreBadge: {
    backgroundColor: "rgba(52,211,153,0.18)",
    borderWidth: 1,
    borderColor: "#34D399",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  scoreTxt: { color: "#6EE7B7", fontWeight: "900", fontSize: 13 },
  roundTag: { color: "#94A3B8", fontWeight: "800", fontSize: 11 },
  fixtureSub: { color: "#94A3B8", fontWeight: "700", fontSize: 11, textAlign: "right" },
});
