import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import ClubCrest from "./ClubCrest";
import PitchView from "./PitchView";
import PlayerAvatar from "./PlayerAvatar";
import PlayerCardModal from "./PlayerCardModal";
import { createClubsForLeague, LEAGUES } from "../data/leagues";
import { autoPickStartingXI, getClubOvr } from "../engine/gameEngine";
import { formatPlayerName } from "../utils/playerNames";
import { getExactRole, getRoleLabel, ROLE_AR_LABELS, ROLE_COLORS } from "../utils/playerRoles";
import { formatWorldName, isEn, L, toggleEnglish, translateOnlineText, useLocale } from "../i18n";
import type { CareerState, LeagueId, MythicTraitId, Player, PlayerPosition, PlayerRole, TacticalFormation } from "../types/game";
import {
  buyListedPlayer,
  cancelPlayerListing,
  claimClubInWorld,
  createOnlineWorld,
  deleteMyAccount,
  downloadCloudSave,
  GCP_PRIVACY_URL,
  getAdminStats,
  getOnlineMarket,
  getStoredAuth,
  getWorldChallenges,
  getWorldChatMessages,
  getWorldDetails,
  getWorldLeaders,
  inspectOnlineClub,
  launchFlashAuction,
  listPlayerForSale,
  listWorlds,
  loginGcp,
  logoutGcp,
  placeAuctionBid,
  cancelAuctionBid,
  getPresidentProfile,
  PresidentProfile,
  getKnockoutCups,
  joinKnockoutCup,
  leaveKnockoutCup,
  KnockoutCupsResponse,
  KnockoutParticipant,
  KnockoutBracketMatch,
  OnlineFixture,
  OnlineMatchReport,
  getWorldAwards,
  WorldAwardsResponse,
  getWorldRecords,
  WorldRecordsResponse,
  healOnlinePlayer,
  quickSellOnlinePlayer,
  refreshMe,
  registerGcp,
  reportChatMessage,
  respondToTradeOffer,
  respondToWagerChallenge,
  saveOnlineSquad,
  scoutOnlinePlayer,
  sendTradeOffer,
  sendWagerChallenge,
  sendWorldChat,
  signFreeAgent,
  signOnlineSponsor,
  tickWorldRound,
  updateOnlineClubTactics,
  upgradeOnlineClubOvr,
  upgradeOnlineFacility,
  uploadCloudSave,
  type AdminStatsResponse,
  type HallOfFameEntry,
  type InspectOnlineClubResponse,
  type OnlineChallengesResponse,
  type OnlineFeedEntry,
  type OnlineLeadersResponse,
  type OnlineMarketResponse,
  type OnlineWorldSummary,
  type P2PListing,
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
type WorldSubTab = "matches" | "squad" | "leagues" | "auctions" | "chat" | "claim";

const ONLINE_BIG5_IDS: LeagueId[] = ["la_liga", "premier_league", "serie_a", "bundesliga", "ligue_1"];
const ONLINE_LEAGUE_TABS: { id: string; label: string }[] = [
  { id: "la_liga", label: "🇪🇸 الإسباني" },
  { id: "premier_league", label: "🏴󠁧󠁢󠁥󠁮󠁧󠁿 الإنجليزي" },
  { id: "serie_a", label: "🇮🇹 الإيطالي" },
  { id: "bundesliga", label: "🇩🇪 الألماني" },
  { id: "ligue_1", label: "🇫🇷 الفرنسي" },
  { id: "ucl", label: "⭐ دوري الأبطال" },
];
const LEAGUE_LABELS_AR: Record<string, string> = {
  la_liga: "🇪🇸 الدوري الإسباني",
  premier_league: "🏴󠁧󠁢󠁥󠁮󠁧󠁿 الدوري الإنجليزي",
  serie_a: "🇮🇹 الدوري الإيطالي",
  bundesliga: "🇩🇪 الدوري الألماني",
  ligue_1: "🇫🇷 الدوري الفرنسي",
  ucl: "⭐ دوري أبطال أوروبا",
};

function parseLeagueChampions(
  raw: string | null | undefined,
  english: boolean
): { league: string; club: string }[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return [];
    const mapLabel = (k: string): string => {
      const s = String(k).trim();
      if (s === "la_liga" || s.includes("الإسباني")) return english ? "🇪🇸 La Liga" : "🇪🇸 الدوري الإسباني";
      if (s === "premier_league" || s.includes("الإنجليزي")) return english ? "🏴󠁧󠁢󠁥󠁮󠁧󠁿 Premier League" : "🏴󠁧󠁢󠁥󠁮󠁧󠁿 الدوري الإنجليزي";
      if (s === "serie_a" || s.includes("الإيطالي")) return english ? "🇮🇹 Serie A" : "🇮🇹 الدوري الإيطالي";
      if (s === "bundesliga" || s.includes("الألماني")) return english ? "🇩🇪 Bundesliga" : "🇩🇪 الدوري الألماني";
      if (s === "ligue_1" || s.includes("الفرنسي")) return english ? "🇫🇷 Ligue 1" : "🇫🇷 الدوري الفرنسي";
      return `🏆 ${s}`;
    };
    return Object.entries(parsed)
      .filter(([, v]) => Boolean(v))
      .map(([k, v]) => ({ league: mapLabel(k), club: String(v) }));
  } catch {
    return [];
  }
}

const ONLINE_FORMATIONS: TacticalFormation[] = ["4-3-3", "4-2-3-1", "3-5-2", "4-4-2", "5-3-2"];
const ONLINE_STYLES = ["هجومي", "استحواذ", "متوازن", "مرتدات", "دفاعي"];
const ONLINE_ROLE_ORDER: PlayerRole[] = [
  "CF",
  "LW",
  "RW",
  "CAM",
  "CM",
  "CDM",
  "LB",
  "CB",
  "RB",
  "GK",
];

let _clubEnById: Map<string, string> | null = null;
let _clubEnByAr: Map<string, string> | null = null;
let _clubMetaById: Map<string, { id: string; shortName: string; primaryColor: string; secondaryColor: string; accentColor: string }> | null = null;

function ensureClubEnMaps() {
  if (_clubEnById && _clubEnByAr && _clubMetaById) return;
  _clubEnById = new Map();
  _clubEnByAr = new Map();
  _clubMetaById = new Map();
  for (const lg of LEAGUES) {
    for (const c of createClubsForLeague(lg.id)) {
      if (c.nameEn) {
        _clubEnById.set(c.id, c.nameEn);
        if (c.nameAr) _clubEnByAr.set(c.nameAr.trim(), c.nameEn);
      }
      _clubMetaById.set(c.id, {
        id: c.id,
        shortName: c.shortName,
        primaryColor: c.primaryColor,
        secondaryColor: c.secondaryColor,
        accentColor: c.accentColor,
      });
    }
  }
}

function renderClubCrest(clubId?: string | null, fallbackName?: string | null, size = 24) {
  ensureClubEnMaps();
  const meta = clubId ? _clubMetaById?.get(clubId) : undefined;
  const short = meta?.shortName || String(fallbackName || "FC").replace(/[^A-Za-z\u0600-\u06FF]/g, "").slice(0, 3).toUpperCase() || "FC";
  return (
    <ClubCrest
      clubId={meta?.id || clubId || "fc"}
      shortName={short}
      primaryColor={meta?.primaryColor || "#1E3A8A"}
      secondaryColor={meta?.secondaryColor || "#0F172A"}
      accentColor={meta?.accentColor || "#F5C451"}
      size={size}
    />
  );
}

function onlineClubName(nameAr?: string | null, clubId?: string | null): string {
  const fallback = String(nameAr || "").trim();
  if (!isEn()) return fallback;
  ensureClubEnMaps();
  if (clubId && _clubEnById?.has(clubId)) return _clubEnById.get(clubId)!;
  if (fallback && _clubEnByAr?.has(fallback)) return _clubEnByAr.get(fallback)!;
  return translateOnlineText(fallback);
}

function pickBestXI(players: Player[], formation: TacticalFormation): string[] {
  return autoPickStartingXI({ players } as any, formation);
}

const MYTHIC_TRAITS: { id: MythicTraitId; label: string; emoji: string }[] = [
  { id: "goat_pulga", label: "البرغوث (ميسي)", emoji: "🐐" },
  { id: "goat_joga", label: "ساحر المراوغة (Joga)", emoji: "🎭" },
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
      setTxt(L("🏆 انتهت البطولة", "🏆 World Finished"));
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
        setTxt(L("جاري انطلاق الجولة...", "Round starting..."));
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
  useLocale();
  const en = isEn();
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
  const [viewingLeague, setViewingLeague] = useState<string>("la_liga");
  const [claimLeagueId, setClaimLeagueId] = useState<LeagueId>("la_liga");
  const [chatText, setChatText] = useState("");
  const [onlineSquad, setOnlineSquad] = useState<Player[]>([]);
  const [onlineXI, setOnlineXI] = useState<string[]>([]);
  const [inspectPlayer, setInspectPlayer] = useState<Player | null>(null);
  const [marketSubTab, setMarketSubTab] = useState<"auctions" | "p2p" | "free">("auctions");
  const [signingFreeAgentId, setSigningFreeAgentId] = useState<string | null>(null);
  const [freeAgentPosFilter, setFreeAgentPosFilter] = useState<"ALL" | PlayerPosition>("ALL");
  const [scoutRole, setScoutRole] = useState<PlayerRole>("CF");
  const [scoutingTier, setScoutingTier] = useState<"standard" | "elite" | null>(null);
  const [marketData, setMarketData] = useState<OnlineMarketResponse | null>(null);
  const [sellModalPlayer, setSellModalPlayer] = useState<Player | null>(null);
  const [sellPriceInput, setSellPriceInput] = useState("");
  const [offerModalListing, setOfferModalListing] = useState<P2PListing | null>(null);
  const [offerCashInput, setOfferCashInput] = useState("0");
  const [offerSwapPlayerId, setOfferSwapPlayerId] = useState<string | null>(null);
  const [upgradingFacility, setUpgradingFacility] = useState<string | null>(null);
  const [signingSponsor, setSigningSponsor] = useState<string | null>(null);
  const [matchesSubTab, setMatchesSubTab] = useState<"official" | "challenges" | "leaders" | "knockout">("official");
  const [chatSubTab, setChatSubTab] = useState<"chat" | "news">("chat");
  const [liveChatMessages, setLiveChatMessages] = useState<OnlineFeedEntry[]>([]);
  const [leadersData, setLeadersData] = useState<OnlineLeadersResponse | null>(null);
  const [challengesData, setChallengesData] = useState<OnlineChallengesResponse | null>(null);
  const [knockoutData, setKnockoutData] = useState<KnockoutCupsResponse | null>(null);
  const [awardsModalOpen, setAwardsModalOpen] = useState(false);
  const [awardsData, setAwardsData] = useState<WorldAwardsResponse | null>(null);
  const [awardsSeasonTab, setAwardsSeasonTab] = useState<"live" | number>("live");
  const [seasonSummaryHof, setSeasonSummaryHof] = useState<HallOfFameEntry | null>(null);

  useEffect(() => {
    const latestHof = worldDetails?.hallOfFame?.[0];
    if (!visible || !activeWorldId || !latestHof) return;
    const seenKey = `gcp_seen_hof_${activeWorldId}_s${latestHof.season}`;
    let cancelled = false;
    AsyncStorage.getItem(seenKey)
      .then((seen) => {
        if (!cancelled && !seen) {
          setSeasonSummaryHof(latestHof);
          AsyncStorage.setItem(seenKey, "1").catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [visible, activeWorldId, worldDetails?.hallOfFame?.[0]?.id]);

  const handleOpenAwardsCeremony = async () => {
    if (!activeWorldId) return;
    setAwardsModalOpen(true);
    setAwardsSeasonTab("live");
    try {
      const data = await getWorldAwards(activeWorldId);
      setAwardsData(data);
    } catch (e: any) {
      Alert.alert(L("تنبيه", "Notice"), e?.message || L("تعذر تحميل حفل الجوائز", "Could not load awards ceremony"));
    }
  };
  const [recordsModalOpen, setRecordsModalOpen] = useState(false);
  const [recordsData, setRecordsData] = useState<WorldRecordsResponse | null>(null);
  const handleOpenRecordsBook = async () => {
    if (!activeWorldId) return;
    setRecordsModalOpen(true);
    try {
      const data = await getWorldRecords(activeWorldId);
      setRecordsData(data);
    } catch (e: any) {
      Alert.alert(L("تنبيه", "Notice"), e?.message || L("تعذر تحميل كتاب الأرقام القياسية", "Could not load server records book"));
    }
  };
  const [packReveal, setPackReveal] = useState<{ player: Player; subtitle: string } | null>(null);
  const packScale = useRef(new Animated.Value(0.4)).current;
  const packOpacity = useRef(new Animated.Value(0)).current;
  const triggerPackReveal = (player: Player, subtitle: string) => {
    packScale.setValue(0.35);
    packOpacity.setValue(0);
    setPackReveal({ player, subtitle });
    Animated.parallel([
      Animated.spring(packScale, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }),
      Animated.timing(packOpacity, { toValue: 1, duration: 260, useNativeDriver: true }),
    ]).start();
  };
  const [selectedMatchReport, setSelectedMatchReport] = useState<{
    fixture: OnlineFixture;
    report: OnlineMatchReport;
  } | null>(null);
  const [wagerStakeM, setWagerStakeM] = useState<number>(5);

  const refreshKnockout = async (worldIdOverride?: string) => {
    const wid = worldIdOverride || activeWorldId;
    if (!wid) return;
    try {
      const data = await getKnockoutCups(wid);
      setKnockoutData(data);
    } catch {}
  };

  const handleJoinKnockout = async () => {
    if (!auth || !activeWorldId) return;
    try {
      setBusy(true);
      const msg = await joinKnockoutCup(auth.token, activeWorldId);
      Alert.alert(L("🏆 كأس النخبة السريع", "🏆 Live Knockout Cup"), msg);
      await Promise.all([refreshKnockout(activeWorldId), refreshActiveWorld()]);
    } catch (e: any) {
      Alert.alert(L("تنبيه", "Notice"), e?.message || L("تعذر التسجيل في البطولة", "Could not join tournament"));
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveKnockout = async () => {
    if (!auth || !activeWorldId) return;
    try {
      setBusy(true);
      const msg = await leaveKnockoutCup(auth.token, activeWorldId);
      Alert.alert(L("↩️ انسحاب", "↩️ Withdrawn"), msg);
      await Promise.all([refreshKnockout(activeWorldId), refreshActiveWorld()]);
    } catch (e: any) {
      Alert.alert(L("تنبيه", "Notice"), e?.message || L("تعذر الانسحاب", "Could not withdraw"));
    } finally {
      setBusy(false);
    }
  };

  const openMatchReport = (fx: OnlineFixture) => {
    if (!fx.played) return;
    let parsed: OnlineMatchReport | null = null;
    if (fx.report_json) {
      try {
        parsed = JSON.parse(fx.report_json);
      } catch {}
    }
    if (!parsed) {
      const hg = Number(fx.home_goals || 0);
      const ag = Number(fx.away_goals || 0);
      const possH = Math.max(38, Math.min(62, 50 + (hg - ag) * 4));
      parsed = {
        possessionHome: possH,
        possessionAway: 100 - possH,
        shotsHome: Math.max(hg + 3, 7 + hg * 2),
        shotsAway: Math.max(ag + 3, 7 + ag * 2),
        shotsOnTargetHome: hg + 2,
        shotsOnTargetAway: ag + 2,
        events: [],
        motm: {
          name: hg >= ag ? onlineClubName(fx.home_club_name, fx.home_club_id) : onlineClubName(fx.away_club_name, fx.away_club_id),
          clubName: hg >= ag ? fx.home_club_name : fx.away_club_name,
          rating: Math.min(9.5, 7.6 + Math.max(hg, ag) * 0.4),
          goals: Math.max(hg, ag),
          assists: 0,
        },
        homeRatings: [],
        awayRatings: [],
      };
    }
    setSelectedMatchReport({ fixture: fx, report: parsed });
  };
  const [inspectedClub, setInspectedClub] = useState<InspectOnlineClubResponse | null>(null);
  const [presidentProfile, setPresidentProfile] = useState<PresidentProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [outbidAlert, setOutbidAlert] = useState<{ key: string; playerName: string; newBidM: number } | null>(null);
  const [newLegendAlert, setNewLegendAlert] = useState<{ key: string; playerName: string; ovr: number } | null>(null);
  const [dismissedAlerts, setDismissedAlerts] = useState<Record<string, boolean>>({});
  const prevTopBidsRef = useRef<Record<string, { bidderId?: string | null; bidM: number; playerName: string }>>({});
  const prevAuctionIdsRef = useRef<Set<string> | null>(null);
  const syncedSquadClubRef = useRef<string | null>(null);

  const handleOpenPresidentProfile = async (targetId: string) => {
    if (!auth || !activeWorldId || !targetId) return;
    try {
      setProfileLoading(true);
      const prof = await getPresidentProfile(auth.token, activeWorldId, targetId);
      setPresidentProfile(prof);
    } catch (e: any) {
      Alert.alert(L("تنبيه", "Notice"), e?.message || L("تعذر تحميل ملف الرئيس", "Could not load president profile"));
    } finally {
      setProfileLoading(false);
    }
  };

  useEffect(() => {
    if (!activeWorldId || !worldDetails?.auctions) {
      prevTopBidsRef.current = {};
      prevAuctionIdsRef.current = null;
      setOutbidAlert(null);
      setNewLegendAlert(null);
      return;
    }
    const myUid = auth?.user?.id;
    const prevBids = prevTopBidsRef.current;
    const nextBids: Record<string, { bidderId?: string | null; bidM: number; playerName: string }> = {};
    const prevIds = prevAuctionIdsRef.current;
    const nextIds = new Set<string>();

    for (const auc of worldDetails.auctions) {
      const cleanName = auc.player_name.replace(/\s*\([^)]*\)\s*/g, "").trim();
      nextIds.add(auc.id);
      nextBids[auc.id] = { bidderId: auc.highest_bidder_id, bidM: Number(auc.current_bid_m || 0), playerName: cleanName };

      const before = prevBids[auc.id];
      if (myUid && before && before.bidderId === myUid && auc.highest_bidder_id && auc.highest_bidder_id !== myUid) {
        setOutbidAlert({
          key: `outbid_${auc.id}_${auc.current_bid_m}`,
          playerName: cleanName,
          newBidM: Number(auc.current_bid_m || 0),
        });
      }
      if (prevIds && !prevIds.has(auc.id) && auc.mythic_trait) {
        setNewLegendAlert({
          key: `legend_${auc.id}`,
          playerName: cleanName,
          ovr: Number(auc.ovr || 90),
        });
      }
    }
    prevTopBidsRef.current = nextBids;
    prevAuctionIdsRef.current = nextIds;
  }, [activeWorldId, worldDetails?.auctions, auth?.user?.id]);

  const liveAlerts = useMemo(() => {
    const items: {
      key: string;
      text: string;
      cta: string;
      bg: string;
      border: string;
      textColor: string;
      onPress: () => void;
    }[] = [];

    if (outbidAlert && !dismissedAlerts[outbidAlert.key]) {
      items.push({
        key: outbidAlert.key,
        text: en
          ? `⚠️ Outbid on ${outbidAlert.playerName}! Now €${outbidAlert.newBidM}M`
          : `⚠️ تم تجاوز عرضك على ${outbidAlert.playerName}! أصبح €${outbidAlert.newBidM}M`,
        cta: L("🔨 زايد", "🔨 Bid"),
        bg: "rgba(225,29,72,0.22)",
        border: "rgba(251,113,133,0.65)",
        textColor: "#FDA4AF",
        onPress: () => {
          setWorldSubTab("auctions");
          setMarketSubTab("auctions");
        },
      });
    }

    const incomingChallenges = challengesData?.incoming?.length ?? 0;
    const chKey = `challenges_${incomingChallenges}`;
    if (incomingChallenges > 0 && !dismissedAlerts[chKey]) {
      items.push({
        key: chKey,
        text: en
          ? `⚔️ ${incomingChallenges} wager challenge${incomingChallenges > 1 ? "s" : ""} waiting for your reply!`
          : `⚔️ لديك ${incomingChallenges} تحدٍ برهان بانتظار ردّك!`,
        cta: L("عرض", "View"),
        bg: "rgba(245,158,11,0.2)",
        border: "rgba(251,191,36,0.6)",
        textColor: "#FDE68A",
        onPress: () => {
          setWorldSubTab("matches");
          setMatchesSubTab("challenges");
        },
      });
    }

    const incomingOffers = marketData?.incomingOffers?.length ?? 0;
    const offKey = `offers_${incomingOffers}`;
    if (incomingOffers > 0 && !dismissedAlerts[offKey]) {
      items.push({
        key: offKey,
        text: en
          ? `📩 ${incomingOffers} incoming transfer/swap offer${incomingOffers > 1 ? "s" : ""} on your players!`
          : `📩 لديك ${incomingOffers} عرض شراء/تبادل وارد على لاعبيك!`,
        cta: L("السوق", "Market"),
        bg: "rgba(14,165,233,0.2)",
        border: "rgba(56,189,248,0.6)",
        textColor: "#BAE6FD",
        onPress: () => {
          setWorldSubTab("auctions");
          setMarketSubTab("p2p");
        },
      });
    }

    if (newLegendAlert && !dismissedAlerts[newLegendAlert.key]) {
      items.push({
        key: newLegendAlert.key,
        text: en
          ? `👑 New Mythic Legend dropped: ${newLegendAlert.playerName} (${newLegendAlert.ovr} OVR)!`
          : `👑 أسطورة جديدة نزلت في المزاد: ${newLegendAlert.playerName} (${newLegendAlert.ovr} OVR)!`,
        cta: L("المزاد", "Auction"),
        bg: "rgba(168,85,247,0.22)",
        border: "rgba(192,132,252,0.65)",
        textColor: "#E9D5FF",
        onPress: () => {
          setWorldSubTab("auctions");
          setMarketSubTab("auctions");
        },
      });
    } else if (worldDetails?.auctions?.length) {
      const endingSoon = worldDetails.auctions.find((a) => {
        const mins = (new Date(a.ends_at).getTime() - Date.now()) / 60000;
        return mins > 0 && mins <= 15 && a.highest_bidder_id !== auth?.user?.id;
      });
      if (endingSoon) {
        const soonKey = `soon_${endingSoon.id}`;
        if (!dismissedAlerts[soonKey]) {
          const cleanName = endingSoon.player_name.replace(/\s*\([^)]*\)\s*/g, "").trim();
          const minsLeft = Math.max(1, Math.ceil((new Date(endingSoon.ends_at).getTime() - Date.now()) / 60000));
          items.push({
            key: soonKey,
            text: en
              ? `⏳ ${cleanName} auction ends in ${minsLeft}m (€${endingSoon.current_bid_m}M)!`
              : `⏳ مزاد ${cleanName} ينتهي خلال ${minsLeft} د (€${endingSoon.current_bid_m}M)!`,
            cta: L("المزاد", "Auction"),
            bg: "rgba(168,85,247,0.2)",
            border: "rgba(192,132,252,0.55)",
            textColor: "#E9D5FF",
            onPress: () => {
              setWorldSubTab("auctions");
              setMarketSubTab("auctions");
            },
          });
        }
      }
    }

    return items;
  }, [outbidAlert, newLegendAlert, challengesData?.incoming?.length, marketData?.incomingOffers?.length, worldDetails?.auctions, dismissedAlerts, en, auth?.user?.id]);

  // Dev panel states
  const [adminStats, setAdminStats] = useState<AdminStatsResponse | null>(null);
  const [newWorldName, setNewWorldName] = useState("🇪🇺 العالم الأوروبي #2 (الدوريات الـ 5 + الأبطال)");
  const [newWorldMaxPlayers, setNewWorldMaxPlayers] = useState("96");
  const [newWorldMaxSeasons, setNewWorldMaxSeasons] = useState("15");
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
      const targetLg = details.activeLeague || details.myClub?.league_id || "la_liga";
      setViewingLeague(targetLg);
      setWorldSubTab(details.myClub ? "matches" : "claim");
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر فتح السيرفر");
    } finally {
      setBusy(false);
    }
  };

  const refreshActiveWorld = async (overrideLeague?: string) => {
    if (!activeWorldId) return;
    const lg = overrideLeague ?? (viewingLeague === "ucl" ? worldDetails?.activeLeague || "la_liga" : viewingLeague);
    try {
      const details = await getWorldDetails(activeWorldId, auth?.token, lg);
      setWorldDetails(details);
    } catch {}
  };

  const switchViewingLeague = async (nextLg: string) => {
    setViewingLeague(nextLg);
    if (nextLg === "ucl" || !activeWorldId) return;
    try {
      setBusy(true);
      const details = await getWorldDetails(activeWorldId, auth?.token, nextLg);
      setWorldDetails(details);
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر تحميل جدول الدوري");
    } finally {
      setBusy(false);
    }
  };

  const handleAuthSubmit = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert(L("تنبيه", "Notice"), L("أدخل بريد Gmail وكلمة المرور", "Please enter your email and password."));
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
        next.user.isDev ? L("👑 مرحباً أيها المطور!", "👑 Welcome, Developer!") : L("✅ تم تسجيل الدخول", "✅ Signed In"),
        next.user.isDev
          ? L(
              `أهلاً بك ${next.user.displayName}! تم تفعيل صلاحيات المطور الحصرية (🛠️ لوحة المطور).`,
              `Welcome ${next.user.displayName}! Exclusive Developer Center permissions enabled.`
            )
          : L(
              `أهلاً بك ${next.user.displayName} في العوالم الأونلاين!`,
              `Welcome ${next.user.displayName} to European Online Worlds!`
            )
      );
      loadWorldsList();
    } catch (e: any) {
      Alert.alert(L("خطأ", "Error"), e?.message || L("تعذر تسجيل الدخول", "Sign-in failed"));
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

  const handleDeleteAccount = () => {
    if (!auth) return;
    Alert.alert(
      L("🗑️ حذف الحساب نهائياً", "🗑️ Delete Account Permanently"),
      L(
        "هل أنت متأكد تماماً؟ سيتم حذف بريدك الإلكتروني وحفظك السحابي وناديك الأونلاين بشكل نهائي ولا يمكن التراجع!",
        "Are you sure? Your email, cloud save, and online club will be permanently deleted and cannot be undone!"
      ),
      [
        { text: L("إلغاء", "Cancel"), style: "cancel" },
        {
          text: L("حذف نهائي", "Delete Permanently"),
          style: "destructive",
          onPress: async () => {
            try {
              setBusy(true);
              const msg = await deleteMyAccount(auth.token);
              setAuth(null);
              onAuthChange?.(null);
              setActiveWorldId(null);
              setTab("worlds");
              Alert.alert(L("✅ تم الحذف", "✅ Account Deleted"), en ? "Your account has been permanently deleted." : msg);
            } catch (e: any) {
              Alert.alert(L("خطأ", "Error"), e?.message || L("تعذر حذف الحساب", "Could not delete account"));
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  const handleReportChat = (entry: OnlineFeedEntry) => {
    if (!auth || !activeWorldId) return;
    Alert.alert(
      L("🚩 إبلاغ عن رسالة", "🚩 Report Message"),
      L(
        `هل تريد الإبلاغ عن رسالة "${entry.author_name}" لمخالفتها قواعد الاحترام؟`,
        `Report message from "${entry.author_name}" for violating community guidelines?`
      ),
      [
        { text: L("إلغاء", "Cancel"), style: "cancel" },
        {
          text: L("🚩 إرسال البلاغ", "🚩 Submit Report"),
          style: "destructive",
          onPress: async () => {
            try {
              const msg = await reportChatMessage(
                auth.token,
                activeWorldId,
                entry.id,
                entry.author_name,
                entry.message
              );
              Alert.alert(L("شكراً لك", "Thank You"), en ? "Your report has been sent to moderation." : msg);
            } catch (e: any) {
              Alert.alert(L("تنبيه", "Notice"), e?.message || L("تعذر إرسال البلاغ", "Could not submit report"));
            }
          },
        },
      ]
    );
  };

  const handleClaimClub = async (club: ReturnType<typeof createClubsForLeague>[number]) => {
    if (!auth || !activeWorldId) return;
    try {
      setBusy(true);
      const initialXI = pickBestXI(club.players, "4-3-3");
      const msg = await claimClubInWorld(auth.token, activeWorldId, {
        clubId: club.id,
        clubNameAr: club.nameAr,
        leagueId: claimLeagueId,
        budgetM: club.budgetM,
        ovr: getClubOvr(club),
        squadJson: JSON.stringify(club.players),
        startingXiJson: JSON.stringify(initialXI),
      });
      Alert.alert(L("🎉 تم حجز النادي!", "🎉 Club Claimed!"), en ? `You are now President of ${club.nameEn || club.nameAr}!` : msg);
      setViewingLeague(claimLeagueId);
      await refreshActiveWorld(claimLeagueId);
      loadWorldsList();
      setWorldSubTab("matches");
    } catch (e: any) {
      Alert.alert(L("تنبيه", "Notice"), e?.message || L("تعذر حجز النادي", "Could not claim club"));
    } finally {
      setBusy(false);
    }
  };

  const handleBid = async (auctionId: string, nextBidM: number) => {
    if (!auth || !activeWorldId) return;
    try {
      setBusy(true);
      const msg = await placeAuctionBid(auth.token, activeWorldId, auctionId, nextBidM);
      Alert.alert(L("🔨 مزايدة ناجحة", "🔨 Bid Placed!"), en ? `Your €${nextBidM}M bid is now the highest bid!` : msg);
      await refreshActiveWorld();
    } catch (e: any) {
      Alert.alert(L("تنبيه", "Notice"), e?.message || L("تعذرت المزايدة", "Bid failed"));
    } finally {
      setBusy(false);
    }
  };

  const handleCancelBid = (auctionId: string, playerName: string, currentBidM: number) => {
    if (!auth || !activeWorldId) return;
    Alert.alert(
      L("↩️ إلغاء المزايدة", "↩️ Cancel Bid"),
      L(
        `هل تريد إلغاء مزايدتك الحالية (€${currentBidM}M) على ${playerName} والانسحاب من الصفقة؟`,
        `Withdraw your current €${currentBidM}M bid on ${playerName}?`
      ),
      [
        { text: L("تراجع", "Keep Bid"), style: "cancel" },
        {
          text: L("❌ نعم، إلغاء المزايدة", "❌ Yes, Cancel Bid"),
          style: "destructive",
          onPress: async () => {
            try {
              setBusy(true);
              const msg = await cancelAuctionBid(auth.token, activeWorldId, auctionId);
              Alert.alert(
                L("✅ تم إلغاء المزايدة", "✅ Bid Cancelled"),
                en ? `Your €${currentBidM}M bid on ${playerName} has been withdrawn.` : msg
              );
              await refreshActiveWorld();
            } catch (e: any) {
              Alert.alert(L("تنبيه", "Notice"), e?.message || L("تعذر إلغاء المزايدة", "Could not cancel bid"));
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  const refreshLiveChat = async (worldIdOverride?: string) => {
    const wid = worldIdOverride || activeWorldId;
    if (!wid) return;
    try {
      const msgs = await getWorldChatMessages(wid);
      setLiveChatMessages(msgs);
    } catch {}
  };

  useEffect(() => {
    if (!visible || !activeWorldId) {
      setLiveChatMessages([]);
      return;
    }
    refreshLiveChat(activeWorldId);
    if (worldSubTab !== "chat") return;
    const iv = setInterval(() => {
      refreshLiveChat(activeWorldId);
    }, 4000);
    return () => clearInterval(iv);
  }, [visible, activeWorldId, worldSubTab]);

  const handleSendChat = async () => {
    if (!auth || !activeWorldId || !chatText.trim()) return;
    try {
      setBusy(true);
      await sendWorldChat(auth.token, activeWorldId, chatText.trim());
      setChatText("");
      await Promise.all([refreshLiveChat(activeWorldId), refreshActiveWorld()]);
    } catch (e: any) {
      Alert.alert(L("تنبيه", "Notice"), e?.message || L("تعذر إرسال الرسالة", "Could not send message"));
    } finally {
      setBusy(false);
    }
  };

  const handleCloudUpload = async () => {
    if (!auth || !career) {
      Alert.alert(L("تنبيه", "Notice"), L("ابدأ مسيرة أولاً لتتمكن من حفظها على السحابة.", "Start a career first to save it to the cloud."));
      return;
    }
    try {
      setBusy(true);
      const msg = await uploadCloudSave(auth.token, career);
      Alert.alert(L("☁️ تم الحفظ", "☁️ Saved"), en ? "Your career has been uploaded to the cloud!" : msg);
    } catch (e: any) {
      Alert.alert(L("خطأ", "Error"), e?.message || L("تعذر الحفظ السحابي", "Cloud save failed"));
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
        Alert.alert(L("☁️ السحابة", "☁️ Cloud"), L("لا توجد مسيرة محفوظة على هذا الحساب بعد.", "No cloud career saved on this account yet."));
        return;
      }
      onUpdateCareer(res.career);
      Alert.alert(
        L("📥 تمت الاستعادة!", "📥 Career Restored!"),
        en
          ? `Restored ${onlineClubName(res.clubName)} (Season ${res.season} · 🏆 ${res.trophies}).`
          : `تمت استعادة مسيرة ${res.clubName || "ناديك"} (موسم ${res.season} · 🏆 ${res.trophies}).`
      );
    } catch (e: any) {
      Alert.alert(L("خطأ", "Error"), e?.message || L("تعذر تحميل المسيرة", "Could not restore career"));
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
        maxSeasons: Number(newWorldMaxSeasons) || 15,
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
    return worldDetails.myClub || worldDetails.clubs.find((c) => c.user_id === auth.user.id) || null;
  }, [auth, worldDetails]);

  const myClubTemplate = useMemo(() => {
    if (!myClaimedClub) return null;
    const lg = ONLINE_BIG5_IDS.includes(myClaimedClub.league_id as LeagueId)
      ? (myClaimedClub.league_id as LeagueId)
      : "la_liga";
    const list = createClubsForLeague(lg);
    return list.find((c) => c.id === myClaimedClub.club_id) || null;
  }, [myClaimedClub?.club_id, myClaimedClub?.league_id]);

  // Hydrate real players for user's online club (from server squad_json or local real catalog -> auto-sync once)
  useEffect(() => {
    if (!myClaimedClub) {
      setOnlineSquad([]);
      setOnlineXI([]);
      return;
    }
    const fm = (ONLINE_FORMATIONS.includes(myClaimedClub.formation as TacticalFormation)
      ? myClaimedClub.formation
      : "4-3-3") as TacticalFormation;

    let players: Player[] = [];
    let needsSync = false;
    if (myClaimedClub.squad_json) {
      try {
        const parsed = JSON.parse(myClaimedClub.squad_json);
        if (Array.isArray(parsed) && parsed.length > 0) players = parsed;
      } catch {}
    }
    if (players.length === 0 && myClubTemplate) {
      players = myClubTemplate.players;
      needsSync = true;
    }

    let xi: string[] = [];
    if (myClaimedClub.starting_xi_json) {
      try {
        const parsed = JSON.parse(myClaimedClub.starting_xi_json);
        if (Array.isArray(parsed) && parsed.length >= 11) xi = parsed;
      } catch {}
    }
    if (xi.length < 11 && players.length > 0) {
      xi = pickBestXI(players, fm);
      needsSync = true;
    }

    setOnlineSquad(players);
    setOnlineXI(xi);

    const syncKey = `${activeWorldId}_${myClaimedClub.id}`;
    if (needsSync && players.length > 0 && auth && activeWorldId && syncedSquadClubRef.current !== syncKey) {
      syncedSquadClubRef.current = syncKey;
      saveOnlineSquad(auth.token, activeWorldId, {
        squadJson: JSON.stringify(players),
        startingXiJson: JSON.stringify(xi),
      }).catch(() => {});
    }
  }, [myClaimedClub?.id, myClaimedClub?.squad_json, myClaimedClub?.starting_xi_json, myClubTemplate]);

  const claimedClubMap = useMemo(() => {
    const map = new Map<string, string>();
    if (!worldDetails) return map;
    if (worldDetails.allClaimed && worldDetails.allClaimed.length > 0) {
      for (const c of worldDetails.allClaimed) {
        map.set(c.club_id, c.owner_name);
      }
      return map;
    }
    for (const c of worldDetails.clubs) {
      if (!c.is_ai && c.user_id) map.set(c.club_id, c.owner_name);
    }
    return map;
  }, [worldDetails]);

  const matchSummary = useMemo(() => {
    const leagueFx = worldDetails?.fixtures || [];
    const uclFx = worldDetails?.uclFixtures || [];
    const combinedFx = [...leagueFx, ...uclFx].sort((a, b) => a.round - b.round);
    const myClubId = myClaimedClub?.club_id;
    const myNextMatch = myClubId
      ? combinedFx.find((f) => !f.played && (f.home_club_id === myClubId || f.away_club_id === myClubId)) || null
      : null;
    const myUpcoming = myClubId
      ? combinedFx
          .filter((f) => !f.played && (f.home_club_id === myClubId || f.away_club_id === myClubId))
          .slice(0, 8)
      : [];
    const myPlayed = myClubId
      ? combinedFx
          .filter((f) => f.played && (f.home_club_id === myClubId || f.away_club_id === myClubId))
          .reverse()
          .slice(0, 10)
      : [];
    const lastPlayedRound = leagueFx.reduce((mx, f) => (f.played && f.round > mx ? f.round : mx), 0);
    const roundMatches =
      lastPlayedRound > 0 ? leagueFx.filter((f) => f.round === lastPlayedRound && f.played) : [];
    return { myNextMatch, myUpcoming, myPlayed, lastPlayedRound, roundMatches };
  }, [worldDetails?.fixtures, worldDetails?.uclFixtures, myClaimedClub?.club_id]);

  const handleSaveOnlineTactics = async (formation: TacticalFormation, playStyle: string) => {
    if (!auth || !activeWorldId) return;
    try {
      setBusy(true);
      const nextXI = onlineSquad.length > 0 ? pickBestXI(onlineSquad, formation) : onlineXI;
      if (nextXI.length >= 11) setOnlineXI(nextXI);
      const msg = await saveOnlineSquad(auth.token, activeWorldId, {
        formation,
        playStyle,
        startingXiJson: nextXI.length >= 11 ? JSON.stringify(nextXI) : undefined,
      });
      Alert.alert("📋 التكتيك", `${msg} (${formation} · ${playStyle})`);
      await refreshActiveWorld();
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر حفظ التكتيك");
    } finally {
      setBusy(false);
    }
  };

  const handleSwapOnlineStarter = async (outPlayerId: string, inPlayerId: string) => {
    if (!auth || !activeWorldId) return;
    const nextXI = onlineXI.map((id) => (id === outPlayerId ? inPlayerId : id));
    setOnlineXI(nextXI);
    try {
      await saveOnlineSquad(auth.token, activeWorldId, {
        startingXiJson: JSON.stringify(nextXI),
      });
    } catch {}
  };

  const handleAutoPickOnlineXI = async () => {
    if (!auth || !activeWorldId || onlineSquad.length === 0) return;
    const fm = (ONLINE_FORMATIONS.includes(myClaimedClub?.formation as TacticalFormation)
      ? myClaimedClub?.formation
      : "4-3-3") as TacticalFormation;
    const nextXI = pickBestXI(onlineSquad, fm);
    setOnlineXI(nextXI);
    try {
      await saveOnlineSquad(auth.token, activeWorldId, {
        startingXiJson: JSON.stringify(nextXI),
      });
      Alert.alert("⚡ التشكيلة المثالية", "تم اختيار أقوى 11 لاعباً وحفظهم في السيرفر!");
    } catch {}
  };

  const getMinPlayerValueM = (p: Player): number => {
    const val = Number(p.valueM || 0);
    if (val > 0) return Math.round(val * 10) / 10;
    return Math.max(4, Math.round(Math.pow(Math.max(1, Number(p.ovr || 75) - 65), 1.45) * 0.8));
  };

  const refreshMarket = async () => {
    if (!auth || !activeWorldId) return;
    try {
      const data = await getOnlineMarket(auth.token, activeWorldId);
      setMarketData(data);
    } catch {}
  };

  useEffect(() => {
    if (visible && auth && activeWorldId && worldSubTab === "auctions") {
      refreshMarket();
    }
  }, [visible, auth, activeWorldId, worldSubTab]);

  const handleUpgradeFacility = async (facility: "stadium" | "marketing" | "training" | "medical") => {
    if (!auth || !activeWorldId) return;
    try {
      setUpgradingFacility(facility);
      const res = await upgradeOnlineFacility(auth.token, activeWorldId, facility);
      Alert.alert(L("🏟️ تطوير ناجح", "🏟️ Upgrade Complete"), res.message);
      await refreshActiveWorld();
    } catch (e: any) {
      Alert.alert(L("تنبيه", "Notice"), e?.message || L("تعذر تطوير المنشأة", "Could not upgrade facility"));
    } finally {
      setUpgradingFacility(null);
    }
  };

  const handleHealOnlinePlayer = (playerId: string, playerName: string, roundsOut: number) => {
    if (!auth || !activeWorldId) return;
    const medLvl = Math.max(1, Number(myClaimedClub?.medical_level || 1));
    const costM = Math.max(2, roundsOut * 3 - (medLvl >= 4 ? 1 : 0));
    Alert.alert(
      L("💉 علاج طبي عاجل", "💉 Instant Medical Recovery"),
      L(
        `هل تريد علاج ${playerName} فوراً وإعادته للملعب بتكلفة €${costM}M؟`,
        `Heal ${playerName} immediately for €${costM}M?`
      ),
      [
        { text: L("إلغاء", "Cancel"), style: "cancel" },
        {
          text: L(`💉 علاج (€${costM}M)`, `💉 Heal (€${costM}M)`),
          onPress: async () => {
            try {
              const res = await healOnlinePlayer(auth.token, activeWorldId, playerId);
              Alert.alert(L("💉 تم الشفاء!", "💉 Healed!"), res.message);
              await refreshActiveWorld();
            } catch (e: any) {
              Alert.alert(L("تنبيه", "Notice"), e?.message || L("تعذر علاج اللاعب", "Could not heal player"));
            }
          },
        },
      ]
    );
  };

  const handleSignSponsor = async (sponsorId: "safe" | "ambitious" | "champions") => {
    if (!auth || !activeWorldId) return;
    try {
      setSigningSponsor(sponsorId);
      const res = await signOnlineSponsor(auth.token, activeWorldId, sponsorId);
      Alert.alert("🏢 عقد الرعاية", res.message);
      await refreshActiveWorld();
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر توقيع عقد الرعاية");
    } finally {
      setSigningSponsor(null);
    }
  };

  const handleSignFreeAgent = async (freeAgentId: string) => {
    if (!auth || !activeWorldId) return;
    try {
      setSigningFreeAgentId(freeAgentId);
      const msg = await signFreeAgent(auth.token, activeWorldId, freeAgentId);
      Alert.alert("🆓 تعاقد حر ناجح", msg);
      await Promise.all([refreshMarket(), refreshActiveWorld()]);
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر التعاقد مع اللاعب الحر");
    } finally {
      setSigningFreeAgentId(null);
    }
  };

  const handleScoutPlayer = async (tier: "standard" | "elite") => {
    if (!auth || !activeWorldId) return;
    try {
      setScoutingTier(tier);
      const res = await scoutOnlinePlayer(auth.token, activeWorldId, scoutRole, tier);
      if (res.player) {
        triggerPackReveal(res.player, res.message);
      } else {
        Alert.alert(L("🕵️ صفقة الكشّاف", "🕵️ Scout Signing"), res.message);
      }
      await refreshActiveWorld();
    } catch (e: any) {
      Alert.alert(L("تنبيه", "Notice"), e?.message || L("تعذر إرسال الكشّاف", "Could not scout player"));
    } finally {
      setScoutingTier(null);
    }
  };

  const handleSubmitListPlayer = async () => {
    if (!auth || !activeWorldId || !sellModalPlayer) return;
    const minVal = getMinPlayerValueM(sellModalPlayer);
    const price = Math.round(Number(sellPriceInput || 0) * 10) / 10;
    if (!Number.isFinite(price) || price < minVal) {
      Alert.alert("تنبيه", `ممنوع بيع اللاعب تحت سعره الحقيقي (€${minVal}M)! يمكنك البيع بنفس السعر أو أعلى.`);
      return;
    }
    try {
      setBusy(true);
      const msg = await listPlayerForSale(auth.token, activeWorldId, sellModalPlayer.id, price);
      setSellModalPlayer(null);
      Alert.alert("📢 تم العرض في السوق", msg);
      await refreshMarket();
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر عرض اللاعب للبيع");
    } finally {
      setBusy(false);
    }
  };

  const handleCancelListing = async (listingId: string) => {
    if (!auth || !activeWorldId) return;
    try {
      setBusy(true);
      const msg = await cancelPlayerListing(auth.token, activeWorldId, listingId);
      Alert.alert("✅ تم", msg);
      await refreshMarket();
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر سحب العرض");
    } finally {
      setBusy(false);
    }
  };

  const handleBuyListing = async (listing: P2PListing) => {
    if (!auth || !activeWorldId) return;
    try {
      setBusy(true);
      const msg = await buyListedPlayer(auth.token, activeWorldId, listing.id);
      let boughtPl: Player | null = null;
      try {
        boughtPl = JSON.parse(listing.player_json);
      } catch {}
      if (boughtPl) {
        triggerPackReveal(boughtPl, msg);
      } else {
        Alert.alert(L("🤝 صفقة رسمية", "🤝 Official Transfer"), msg);
      }
      await Promise.all([refreshActiveWorld(), refreshMarket()]);
    } catch (e: any) {
      Alert.alert(L("تنبيه", "Notice"), e?.message || L("تعذر شراء اللاعب", "Could not buy player"));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitTradeOffer = async () => {
    if (!auth || !activeWorldId || !offerModalListing) return;
    const cashM = Math.max(0, Math.round(Number(offerCashInput || 0) * 10) / 10);
    const swapPl = offerSwapPlayerId ? onlineSquad.find((p) => p.id === offerSwapPlayerId) || null : null;
    const swapVal = swapPl ? getMinPlayerValueM(swapPl) : 0;
    const totalVal = Math.round((cashM + swapVal) * 10) / 10;
    if (totalVal < Number(offerModalListing.min_value_m)) {
      Alert.alert(
        "تنبيه",
        `قيمة عرضك (€${totalVal}M) أقل من السعر الحقيقي للاعب (€${offerModalListing.min_value_m}M)! زد المال أو اختر لاعباً أعلى قيمة.`
      );
      return;
    }
    try {
      setBusy(true);
      const msg = await sendTradeOffer(auth.token, activeWorldId, {
        listingId: offerModalListing.id,
        cashM,
        offeredPlayerId: offerSwapPlayerId,
      });
      setOfferModalListing(null);
      setOfferSwapPlayerId(null);
      setOfferCashInput("0");
      Alert.alert("📩 تم إرسال العرض", msg);
      await refreshMarket();
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر إرسال العرض");
    } finally {
      setBusy(false);
    }
  };

  const handleRespondOffer = async (offerId: string, action: "accept" | "reject") => {
    if (!auth || !activeWorldId) return;
    try {
      setBusy(true);
      const msg = await respondToTradeOffer(auth.token, activeWorldId, offerId, action);
      Alert.alert(action === "accept" ? "🎉 صفقة ناجحة" : "تم", msg);
      await Promise.all([refreshActiveWorld(), refreshMarket()]);
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر معالجة العرض");
    } finally {
      setBusy(false);
    }
  };

  const refreshLeaders = async () => {
    if (!activeWorldId) return;
    try {
      const data = await getWorldLeaders(activeWorldId);
      setLeadersData(data);
    } catch {}
  };

  const refreshChallenges = async () => {
    if (!auth || !activeWorldId) return;
    try {
      const data = await getWorldChallenges(auth.token, activeWorldId);
      setChallengesData(data);
    } catch {}
  };

  useEffect(() => {
    if (!visible || !activeWorldId) return;
    if (worldSubTab === "matches" && matchesSubTab === "leaders") refreshLeaders();
    if (worldSubTab === "matches" && matchesSubTab === "challenges" && auth) refreshChallenges();
  }, [visible, activeWorldId, worldSubTab, matchesSubTab, auth]);

  const handleQuickSellPlayer = async () => {
    if (!auth || !activeWorldId || !sellModalPlayer) return;
    try {
      setBusy(true);
      const res = await quickSellOnlinePlayer(auth.token, activeWorldId, sellModalPlayer.id);
      setSellModalPlayer(null);
      try {
        const parsed = JSON.parse(res.squadJson);
        if (Array.isArray(parsed)) setOnlineSquad(parsed);
      } catch {}
      Alert.alert("💰 تم البيع الفوري", res.message);
      await Promise.all([refreshActiveWorld(), refreshMarket()]);
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر بيع اللاعب");
    } finally {
      setBusy(false);
    }
  };

  const handleInspectClub = async (clubRowId: string) => {
    if (!activeWorldId) return;
    try {
      setBusy(true);
      const res = await inspectOnlineClub(activeWorldId, clubRowId);
      setInspectedClub(res);
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر فتح تفاصيل النادي");
    } finally {
      setBusy(false);
    }
  };

  const handleSendChallenge = async (targetClubRowId: string, stakeM: number) => {
    if (!auth || !activeWorldId) return;
    try {
      setBusy(true);
      const msg = await sendWagerChallenge(auth.token, activeWorldId, targetClubRowId, stakeM);
      Alert.alert("⚔️ تم إرسال التحدي", msg);
      await refreshChallenges();
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر إرسال التحدي");
    } finally {
      setBusy(false);
    }
  };

  const handleRespondChallenge = async (challengeId: string, action: "accept" | "reject") => {
    if (!auth || !activeWorldId) return;
    try {
      setBusy(true);
      const msg = await respondToWagerChallenge(auth.token, activeWorldId, challengeId, action);
      Alert.alert(action === "accept" ? "⚔️ نتيجة التحدي!" : "تم", msg);
      await Promise.all([refreshActiveWorld(), refreshChallenges()]);
    } catch (e: any) {
      Alert.alert("تنبيه", e?.message || "تعذر معالجة التحدي");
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
        {/* Top Header — Compact Luxury Club HQ when inside a world, standard header on Worlds/Auth */}
        {auth && tab === "worlds" && activeWorldId && worldDetails ? (
          <View
            style={{
              paddingHorizontal: 12,
              paddingTop: 10,
              paddingBottom: 8,
              borderBottomWidth: 1,
              borderBottomColor: "rgba(245,196,81,0.18)",
              backgroundColor: "rgba(10,16,32,0.92)",
              gap: 6,
            }}
          >
            {/* Row 1: Quick controls + Club Crest + Club Name + Budget */}
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <TouchableOpacity
                  onPress={onClose}
                  style={{
                    backgroundColor: "rgba(255,255,255,0.08)",
                    borderRadius: 9,
                    paddingHorizontal: 8,
                    paddingVertical: 5,
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.12)",
                  }}
                >
                  <Text style={{ color: "#E2E8F0", fontWeight: "900", fontSize: 11.5 }}>✕</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setActiveWorldId(null);
                    setWorldDetails(null);
                    loadWorldsList();
                  }}
                  style={{
                    backgroundColor: "rgba(56,189,248,0.14)",
                    borderRadius: 9,
                    paddingHorizontal: 8,
                    paddingVertical: 5,
                    borderWidth: 1,
                    borderColor: "rgba(56,189,248,0.35)",
                  }}
                >
                  <Text style={{ color: "#7DD3FC", fontWeight: "900", fontSize: 11 }}>🌍</Text>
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
                    style={{
                      backgroundColor: "rgba(245,196,81,0.18)",
                      borderRadius: 9,
                      paddingHorizontal: 8,
                      paddingVertical: 5,
                      borderWidth: 1,
                      borderColor: "rgba(245,196,81,0.55)",
                    }}
                  >
                    <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 11 }}>👑</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => toggleEnglish()}
                  style={{
                    backgroundColor: "rgba(56,189,248,0.14)",
                    borderWidth: 1,
                    borderColor: "rgba(56,189,248,0.35)",
                    borderRadius: 9,
                    paddingHorizontal: 7,
                    paddingVertical: 5,
                  }}
                >
                  <Text style={{ color: "#7DD3FC", fontWeight: "900", fontSize: 10.5 }}>
                    {en ? "ع" : "EN"}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 7 }}>
                <View style={{ alignItems: "flex-end", flex: 1 }}>
                  <Text style={{ color: "#F8FAFC", fontWeight: "900", fontSize: 13.5 }} numberOfLines={1}>
                    {myClaimedClub
                      ? onlineClubName(myClaimedClub.club_name_ar, myClaimedClub.club_id)
                      : formatWorldName(worldDetails.world.name)}
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    {myClaimedClub && (
                      <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 11 }}>
                        {"\u2066"}€{Math.round(myClaimedClub.budget_m)}M{"\u2069"}
                      </Text>
                    )}
                    <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 10.5 }} numberOfLines={1}>
                      {en
                        ? `S${worldDetails.world.current_season}/${worldDetails.world.max_seasons} · R${worldDetails.world.current_round}/38`
                        : `م${worldDetails.world.current_season}/${worldDetails.world.max_seasons} · ج${worldDetails.world.current_round}/38`}
                    </Text>
                  </View>
                </View>
                {myClaimedClub && renderClubCrest(myClaimedClub.club_id, myClaimedClub.club_name_ar, 30)}
              </View>
            </View>

            {/* Row 2: Slim Live Countdown + Refresh Pill */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                backgroundColor: "rgba(15,23,42,0.72)",
                borderRadius: 10,
                paddingHorizontal: 9,
                paddingVertical: 5,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.07)",
              }}
            >
              <TouchableOpacity
                onPress={() => {
                  refreshActiveWorld();
                  refreshLiveChat();
                }}
                style={{
                  backgroundColor: "rgba(56,189,248,0.14)",
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 7,
                  borderWidth: 1,
                  borderColor: "rgba(56,189,248,0.35)",
                }}
              >
                <Text style={{ color: "#7DD3FC", fontWeight: "900", fontSize: 10.5 }}>
                  {L("🔄 تحديث", "🔄 Sync")}
                </Text>
              </TouchableOpacity>
              <Text style={{ color: "#CBD5E1", fontWeight: "800", fontSize: 11 }}>
                {en
                  ? `⏱️ Round ${worldDetails.world.current_round}/38 in: `
                  : `⏱️ الجولة ${worldDetails.world.current_round}/38 بعد: `}
                <WorldCountdownText
                  visible={visible}
                  nextRoundAt={worldDetails.world.next_round_at}
                  status={worldDetails.world.status}
                  onElapsed={() => refreshActiveWorld()}
                  style={{ color: "#FDE68A", fontWeight: "900" }}
                />
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.header}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Text style={styles.closeBtnTxt}>{L("✕ إغلاق", "✕ Close")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => toggleEnglish()}
                style={{
                  backgroundColor: "rgba(56,189,248,0.16)",
                  borderWidth: 1,
                  borderColor: "rgba(56,189,248,0.45)",
                  borderRadius: 10,
                  paddingHorizontal: 9,
                  paddingVertical: 6,
                }}
              >
                <Text style={{ color: "#7DD3FC", fontWeight: "900", fontSize: 11 }}>
                  {en ? "عربي" : "EN"}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={{ flex: 1, alignItems: "flex-end", marginLeft: 10 }}>
              <Text style={styles.headerTitle} numberOfLines={1}>{L("🌐 العوالم الأوروبية · v24.0", "🌐 European Worlds · v24.0")}</Text>
              {auth && (
                <Text style={styles.headerSub} numberOfLines={1} ellipsizeMode="tail">
                  {auth.user.isDev ? L("👑 المطور · ", "👑 Dev · ") : "👤 "}
                  {auth.user.displayName}
                </Text>
              )}
            </View>
          </View>
        )}

        {busy && (
          <View style={styles.busyBar}>
            <ActivityIndicator size="small" color="#F5C451" />
            <Text style={styles.busyTxt}>
              {slowWake
                ? L("⏳ جاري إيقاظ السيرفر (أول دخول بعد الخمول)... لحظات فقط", "⏳ Waking up server (cold start)... just a moment")
                : L("جاري الاتصال بالسيرفر...", "Connecting to server...")}
            </Text>
          </View>
        )}

        {/* Not Signed In -> Gmail Auth Screen */}
        {!auth ? (
          <ScrollView contentContainerStyle={styles.authWrap} keyboardShouldPersistTaps="handled">
            <View style={styles.authCard}>
              <Text style={styles.authEmoji}>🌐👑</Text>
              <Text style={styles.authTitle}>
                {authMode === "login"
                  ? L("تسجيل الدخول عبر Gmail", "Sign In with Email")
                  : L("إنشاء حساب رئيس نادٍ جديد", "Create Club President Account")}
              </Text>
              <Text style={styles.authDesc}>
                {L(
                  "سجل دخولك للمنافسة في سيرفرات تضم 100 لاعب حقيقي، نادٍ حصري لكل لاعب، مزادات مباشرة، وحفظ سحابي لمسيرتك!",
                  "Sign in to compete in 100-player servers, claim an exclusive club, bid in live legend auctions, and cloud-save your career!"
                )}
              </Text>

              {authMode === "register" && (
                <TextInput
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder={L("اسم الرئيس (مثال: عمرو)", "President Name (e.g. Alex)")}
                  placeholderTextColor="#64748B"
                  style={[styles.input, en && { textAlign: "left" }]}
                />
              )}

              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder={L("بريد Gmail (example@gmail.com)", "Email (example@gmail.com)")}
                placeholderTextColor="#64748B"
                autoCapitalize="none"
                keyboardType="email-address"
                style={[styles.input, en && { textAlign: "left" }]}
              />

              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder={L("كلمة المرور (4 أحرف على الأقل)", "Password (at least 4 characters)")}
                placeholderTextColor="#64748B"
                secureTextEntry
                style={[styles.input, en && { textAlign: "left" }]}
              />

              <TouchableOpacity onPress={handleAuthSubmit} disabled={busy} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnTxt}>
                  {authMode === "login"
                    ? L("🔐 دخول للعوالم الأونلاين", "🔐 Enter Online Worlds")
                    : L("✨ إنشاء الحساب والدخول", "✨ Create Account & Enter")}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setAuthMode(authMode === "login" ? "register" : "login")}
                style={styles.switchBtn}
              >
                <Text style={styles.switchBtnTxt}>
                  {authMode === "login"
                    ? L("ليس لديك حساب بعد؟ أنشئ حساباً الآن", "Don't have an account? Create one now")
                    : L("لديك حساب بالفعل؟ سجل الدخول", "Already have an account? Sign in")}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        ) : (
          <View style={{ flex: 1 }}>
            {/* Main Modal Tabs (shown on Worlds List / Cloud / Dev; hidden inside an active world to maximize screen space) */}
            {!(tab === "worlds" && activeWorldId && worldDetails) && (
            <View style={styles.tabsRow}>
              <TouchableOpacity
                onPress={() => {
                  setTab("worlds");
                  setActiveWorldId(null);
                  loadWorldsList();
                }}
                style={[styles.tabBtn, tab === "worlds" && styles.tabBtnActive]}
              >
                <Text style={[styles.tabTxt, tab === "worlds" && styles.tabTxtActive]}>
                  {L("🌍 السيرفرات", "🌍 Worlds")}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setTab("cloud")}
                style={[styles.tabBtn, tab === "cloud" && styles.tabBtnActive]}
              >
                <Text style={[styles.tabTxt, tab === "cloud" && styles.tabTxtActive]}>
                  {L("☁️ السحابة", "☁️ Cloud")}
                </Text>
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
                  <Text style={[styles.tabTxt, { color: "#FDE68A" }]}>
                    {L("👑 مركز المطور", "👑 Dev Center")}
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity onPress={handleLogout} style={styles.logoutChip}>
                <Text style={styles.logoutChipTxt}>{L("خروج", "Logout")}</Text>
              </TouchableOpacity>
            </View>
            )}

            {/* ==================== TAB 1: WORLDS ==================== */}
            {tab === "worlds" && !activeWorldId && (
              <ScrollView contentContainerStyle={styles.scroll}>
                <View style={styles.sectionHeader}>
                  <TouchableOpacity onPress={loadWorldsList} style={styles.refreshBtn}>
                    <Text style={styles.refreshBtnTxt}>{L("🔄 تحديث", "🔄 Refresh")}</Text>
                  </TouchableOpacity>
                  <Text style={styles.sectionTitle}>
                    {L(`🌍 السيرفرات المتاحة (${worlds.length})`, `🌍 Available Worlds (${worlds.length})`)}
                  </Text>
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
                        <Text style={styles.worldName}>{formatWorldName(w.name)}</Text>
                      </View>
                      <Text style={styles.worldMeta}>
                        {en
                          ? `🏆 Season ${w.current_season}/${w.max_seasons} · Round ${w.current_round}/38 · ⏱️ ${w.season_days}d/season`
                          : `🏆 الموسم ${w.current_season}/${w.max_seasons} · الجولة ${w.current_round}/38 · ⏱️ موسم كل ${w.season_days} أيام`}
                      </Text>
                      <View style={styles.enterRow}>
                        <Text style={styles.enterTxt}>
                          {L("دخول السيرفر وإدارة ناديك ◀", "Enter World & Manage Your Club ▶")}
                        </Text>
                      </View>
                    </LinearGradient>
                  </TouchableOpacity>
                ))}

                {/* Google Play Store Compliance: Privacy Policy & Permanent Account Deletion */}
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    marginTop: 12,
                    paddingTop: 12,
                    borderTopWidth: 1,
                    borderTopColor: "rgba(255,255,255,0.08)",
                  }}
                >
                  {!auth.user.isDev && (
                    <TouchableOpacity
                      onPress={handleDeleteAccount}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 10,
                        backgroundColor: "rgba(244,63,94,0.14)",
                        borderWidth: 1,
                        borderColor: "rgba(244,63,94,0.45)",
                      }}
                    >
                      <Text style={{ color: "#FDA4AF", fontWeight: "800", fontSize: 11.5 }}>
                        {L("🗑️ حذف الحساب نهائياً", "🗑️ Delete Account")}
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={() => Linking.openURL(GCP_PRIVACY_URL).catch(() => {})}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 10,
                      backgroundColor: "rgba(56,189,248,0.12)",
                      borderWidth: 1,
                      borderColor: "rgba(56,189,248,0.35)",
                      marginLeft: "auto",
                    }}
                  >
                    <Text style={{ color: "#7DD3FC", fontWeight: "800", fontSize: 11.5 }}>
                      {L("📜 سياسة الخصوصية", "📜 Privacy Policy")}
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}

            {/* ==================== INSIDE AN ONLINE WORLD (v24.0) ==================== */}
            {tab === "worlds" && activeWorldId && worldDetails && (
              <View style={{ flex: 1 }}>
                {/* Live Smart Alerts Bar (Outbid / Incoming Challenges / Market Offers / Legend Drops) */}
                {liveAlerts.length > 0 && (
                  <View style={{ paddingHorizontal: 10, paddingTop: 6, gap: 5 }}>
                    {liveAlerts.slice(0, 2).map((al) => (
                      <View
                        key={al.key}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 8,
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                          borderRadius: 10,
                          backgroundColor: al.bg,
                          borderWidth: 1,
                          borderColor: al.border,
                        }}
                      >
                        <TouchableOpacity
                          onPress={() => setDismissedAlerts((prev) => ({ ...prev, [al.key]: true }))}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                          style={{ paddingHorizontal: 4 }}
                        >
                          <Text style={{ color: "#94A3B8", fontSize: 12, fontWeight: "900" }}>✕</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={al.onPress}
                          style={{
                            paddingHorizontal: 9,
                            paddingVertical: 4,
                            borderRadius: 8,
                            backgroundColor: "rgba(255,255,255,0.14)",
                          }}
                        >
                          <Text style={{ color: "#FFF", fontSize: 11, fontWeight: "900" }}>{al.cta}</Text>
                        </TouchableOpacity>
                        <Text
                          numberOfLines={1}
                          style={{
                            flex: 1,
                            color: al.textColor,
                            fontSize: 11.5,
                            fontWeight: "800",
                            textAlign: en ? "left" : "right",
                          }}
                        >
                          {al.text}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* Main Scrollable Content Area */}
                <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.scroll, { paddingBottom: 24 }]}>
                  {/* ==================== SUB-TAB 1: MATCHES & SCHEDULE ==================== */}
                  {worldSubTab === "matches" && (() => {
                    const { myNextMatch, myUpcoming, myPlayed, lastPlayedRound, roundMatches } = matchSummary;
                    const compLabel = (comp?: string, lg?: string) => {
                      if (comp === "ucl_r16") return L("⭐ دوري الأبطال · دور الـ 16", "⭐ UCL · Round of 16");
                      if (comp === "ucl_qf") return L("⭐ دوري الأبطال · ربع النهائي", "⭐ UCL · Quarter-Final");
                      if (comp === "ucl_sf") return L("⭐ دوري الأبطال · نصف النهائي", "⭐ UCL · Semi-Final");
                      if (comp === "ucl_final") return L("🏆 نهائي دوري أبطال أوروبا", "🏆 Champions League Final");
                      return en ? (lg ? lg.replace("_", " ").toUpperCase() : "⚽ European League") : (LEAGUE_LABELS_AR[lg || ""] || "⚽ الدوري الأوروبي");
                    };

                    return (
                      <View style={{ gap: 12 }}>
                        {/* 4-Tab Switcher: Official Matches | Live Knockout Cup | Prize Challenges | Server Leaders */}
                        <View style={styles.marketSubRow}>
                          <TouchableOpacity
                            onPress={() => {
                              setMatchesSubTab("leaders");
                              refreshLeaders();
                            }}
                            style={[styles.marketSubBtn, matchesSubTab === "leaders" && styles.marketSubBtnActive]}
                          >
                            <Text style={[styles.marketSubTxt, matchesSubTab === "leaders" && styles.marketSubTxtActive]}>
                              {L("🏆 المتصدرون", "🏆 Leaders")}
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => {
                              setMatchesSubTab("knockout");
                              refreshKnockout();
                            }}
                            style={[styles.marketSubBtn, matchesSubTab === "knockout" && styles.marketSubBtnActive]}
                          >
                            <Text style={[styles.marketSubTxt, matchesSubTab === "knockout" && styles.marketSubTxtActive]}>
                              {L("🥇 الكأس السريع", "🥇 Knockout")}
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => {
                              setMatchesSubTab("challenges");
                              refreshChallenges();
                            }}
                            style={[styles.marketSubBtn, matchesSubTab === "challenges" && styles.marketSubBtnActive]}
                          >
                            <Text style={[styles.marketSubTxt, matchesSubTab === "challenges" && styles.marketSubTxtActive]}>
                              {L("⚔️ التحديات", "⚔️ Wagers")}{(challengesData?.incoming.length ?? 0) > 0 ? ` (${challengesData?.incoming.length})` : ""}
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => setMatchesSubTab("official")}
                            style={[styles.marketSubBtn, matchesSubTab === "official" && styles.marketSubBtnActive]}
                          >
                            <Text style={[styles.marketSubTxt, matchesSubTab === "official" && styles.marketSubTxtActive]}>
                              {L("⚽ المباريات", "⚽ Matches")}
                            </Text>
                          </TouchableOpacity>
                        </View>

                        {matchesSubTab === "knockout" && (() => {
                          const cup = knockoutData?.activeCup;
                          let participants: KnockoutParticipant[] = [];
                          try {
                            const p = cup?.participants_json ? JSON.parse(cup.participants_json) : [];
                            if (Array.isArray(p)) participants = p;
                          } catch {}
                          const isJoined = Boolean(auth?.user?.id && participants.some((p) => p.userId === auth.user.id));
                          const entryFee = Number(cup?.entry_fee_m || 15);
                          const maxP = Number(cup?.max_players || 4);
                          const totalPrize = entryFee * maxP;
                          return (
                            <View style={{ gap: 10 }}>
                              <LinearGradient
                                colors={["#2A1742", "#0F172A"]}
                                style={[styles.devSection, { borderColor: "rgba(245,196,81,0.55)", borderWidth: 1.4 }]}
                              >
                                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                                  <TouchableOpacity onPress={() => refreshKnockout()} style={styles.refreshMiniBtn}>
                                    <Text style={styles.refreshMiniTxt}>{L("🔄 تحديث", "🔄 Refresh")}</Text>
                                  </TouchableOpacity>
                                  <Text style={[styles.devSectionTitle, { color: "#FDE68A" }]}>
                                    {L(
                                      `🥇 كأس النخبة السريع #${cup?.cup_number ?? 1} (للبشر فقط!)`,
                                      `🥇 Live Knockout Cup #${cup?.cup_number ?? 1} (Humans Only!)`
                                    )}
                                  </Text>
                                </View>
                                <Text style={[styles.rosterMeta, { textAlign: en ? "left" : "right", color: "#E2E8F0" }]}>
                                  {en
                                    ? `4 real presidents · €${entryFee}M entry · Winner takes ALL €${totalPrize}M + Knockout Trophy Badge! Starts immediately when 4 join.`
                                    : `4 رؤساء حقيقيين بدون AI · رسوم الدخول €${entryFee}M · البطل يحصد الصندوق بالكامل €${totalPrize}M + شارة بطل الكأس السريع! تنطلق القرعة فوراً عند اكتمال 4 رؤساء.`}
                                </Text>

                                <View style={{ flexDirection: "row", gap: 6, marginVertical: 4 }}>
                                  <View style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.75)", borderRadius: 10, padding: 8, alignItems: "center" }}>
                                    <Text style={{ color: "#34D399", fontSize: 15, fontWeight: "900" }}>€{totalPrize}M</Text>
                                    <Text style={{ color: "#94A3B8", fontSize: 10, fontWeight: "700" }}>{L("💰 جائزة البطل", "💰 Winner Prize")}</Text>
                                  </View>
                                  <View style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.75)", borderRadius: 10, padding: 8, alignItems: "center" }}>
                                    <Text style={{ color: "#F5C451", fontSize: 15, fontWeight: "900" }}>{participants.length}/{maxP}</Text>
                                    <Text style={{ color: "#94A3B8", fontSize: 10, fontWeight: "700" }}>{L("👥 المسجلون", "👥 Registered")}</Text>
                                  </View>
                                  <View style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.75)", borderRadius: 10, padding: 8, alignItems: "center" }}>
                                    <Text style={{ color: "#38BDF8", fontSize: 15, fontWeight: "900" }}>€{entryFee}M</Text>
                                    <Text style={{ color: "#94A3B8", fontSize: 10, fontWeight: "700" }}>{L("🎟️ رسوم الدخول", "🎟️ Entry Fee")}</Text>
                                  </View>
                                </View>

                                {participants.length > 0 && (
                                  <View style={{ gap: 5 }}>
                                    {participants.map((p, idx) => (
                                      <View
                                        key={p.userId}
                                        style={{
                                          flexDirection: "row",
                                          justifyContent: "space-between",
                                          alignItems: "center",
                                          backgroundColor: "rgba(15,23,42,0.65)",
                                          borderRadius: 8,
                                          paddingHorizontal: 10,
                                          paddingVertical: 6,
                                          borderWidth: 1,
                                          borderColor: "rgba(255,255,255,0.08)",
                                        }}
                                      >
                                        <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 12 }}>{p.ovr} OVR</Text>
                                        <Text style={{ color: "#F8FAFC", fontWeight: "800", fontSize: 12 }}>
                                          #{idx + 1} 🏟️ {onlineClubName(p.clubNameAr, p.clubId)} ({p.ownerName})
                                        </Text>
                                      </View>
                                    ))}
                                  </View>
                                )}

                                {isJoined ? (
                                  <TouchableOpacity
                                    onPress={handleLeaveKnockout}
                                    style={[styles.primaryBtn, { backgroundColor: "#E11D48", marginTop: 4 }]}
                                  >
                                    <Text style={[styles.primaryBtnTxt, { color: "#FFF" }]}>
                                      {L(`↩️ انسحاب واسترداد \u2066€${entryFee}M\u2069`, `↩️ Withdraw & Refund €${entryFee}M`)}
                                    </Text>
                                  </TouchableOpacity>
                                ) : (
                                  <TouchableOpacity
                                    onPress={handleJoinKnockout}
                                    style={[styles.primaryBtn, { backgroundColor: "#F5C451", marginTop: 4 }]}
                                  >
                                    <Text style={[styles.primaryBtnTxt, { color: "#090B10" }]}>
                                      {L(`🎟️ سجّل ناديك الآن (\u2066-€${entryFee}M\u2069)`, `🎟️ Enter Tournament (-€${entryFee}M)`)}
                                    </Text>
                                  </TouchableOpacity>
                                )}
                              </LinearGradient>

                              {/* Completed Knockout Cups History */}
                              <View style={styles.devSection}>
                                <Text style={styles.devSectionTitle}>
                                  {L(
                                    `🏆 سجل أبطال الكأس السريع (${knockoutData?.history.length ?? 0})`,
                                    `🏆 Knockout Cup Champions (${knockoutData?.history.length ?? 0})`
                                  )}
                                </Text>
                                {!knockoutData || knockoutData.history.length === 0 ? (
                                  <Text style={styles.emptyTxt}>
                                    {L(
                                      "لم تُختتم أي نسخة بعد — كن أول بطل لكأس النخبة السريع! 🥇",
                                      "No completed cups yet — be the first Knockout Cup champion! 🥇"
                                    )}
                                  </Text>
                                ) : (
                                  knockoutData.history.map((hc) => {
                                    let br: KnockoutBracketMatch[] = [];
                                    try {
                                      const parsed = JSON.parse(hc.bracket_json || "[]");
                                      if (Array.isArray(parsed)) br = parsed;
                                    } catch {}
                                    return (
                                      <View
                                        key={hc.id}
                                        style={{
                                          backgroundColor: "rgba(15,23,42,0.75)",
                                          borderRadius: 10,
                                          padding: 10,
                                          borderWidth: 1,
                                          borderColor: "rgba(245,196,81,0.35)",
                                          gap: 5,
                                        }}
                                      >
                                        <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 12.5, textAlign: "right" }}>
                                          🏆 {L(`النسخة #${hc.cup_number}`, `Edition #${hc.cup_number}`)} · {L("البطل:", "Winner:")}{" "}
                                          {onlineClubName(hc.champion_club_name || "")} ({hc.champion_owner_name}) · +€{hc.prize_pool_m}M
                                        </Text>
                                        {br.map((m, i) => (
                                          <Text key={i} style={{ color: "#CBD5E1", fontSize: 11, textAlign: "right" }}>
                                            {m.stage}: {onlineClubName(m.homeClub)} {m.homeGoals}-{m.awayGoals} {onlineClubName(m.awayClub)}
                                            {m.note || ""}
                                          </Text>
                                        ))}
                                      </View>
                                    );
                                  })
                                )}
                              </View>
                            </View>
                          );
                        })()}

                        {matchesSubTab === "official" && (
                          <>
                        {myNextMatch ? (() => {
                          const isUclMatch = Boolean(myNextMatch.competition?.startsWith("ucl_"));
                          const homeObj = worldDetails.clubs.find((c) => c.club_id === myNextMatch.home_club_id);
                          const awayObj = worldDetails.clubs.find((c) => c.club_id === myNextMatch.away_club_id);
                          return (
                          <LinearGradient
                            colors={
                              isUclMatch
                                ? ["#1E3A8A", "#0F172A", "#070B18"]
                                : ["#1E293B", "#0F172A", "#090E1A"]
                            }
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={[
                              styles.nextMatchCard,
                              {
                                borderWidth: 1.4,
                                borderColor: isUclMatch ? "rgba(96,165,250,0.65)" : "rgba(245,196,81,0.45)",
                                paddingVertical: 14,
                              },
                            ]}
                          >
                            <View
                              style={{
                                alignSelf: "center",
                                backgroundColor: isUclMatch ? "rgba(59,130,246,0.22)" : "rgba(245,196,81,0.16)",
                                borderWidth: 1,
                                borderColor: isUclMatch ? "rgba(96,165,250,0.55)" : "rgba(245,196,81,0.45)",
                                paddingHorizontal: 12,
                                paddingVertical: 4,
                                borderRadius: 20,
                                marginBottom: 6,
                              }}
                            >
                              <Text style={[styles.nextMatchBadge, { color: isUclMatch ? "#93C5FD" : "#FDE68A" }]}>
                                {compLabel(myNextMatch.competition, myNextMatch.league_id)} · {L(`الجولة ${myNextMatch.round}/38`, `Round ${myNextMatch.round}/38`)}
                              </Text>
                            </View>
                            <View style={[styles.matchVersusRow, { alignItems: "center", paddingHorizontal: 4 }]}>
                              <View style={{ flex: 1, alignItems: "center", gap: 5 }}>
                                {renderClubCrest(myNextMatch.away_club_id, myNextMatch.away_club_name, 44)}
                                <Text style={[styles.matchTeamName, { fontSize: 13.5, textAlign: "center" }]} numberOfLines={1}>
                                  {onlineClubName(myNextMatch.away_club_name, myNextMatch.away_club_id)}
                                </Text>
                                {awayObj && (
                                  <View style={{ backgroundColor: "rgba(255,255,255,0.08)", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 }}>
                                    <Text style={{ color: "#CBD5E1", fontSize: 10, fontWeight: "800" }}>OVR {awayObj.ovr}</Text>
                                  </View>
                                )}
                              </View>
                              <View style={{ alignItems: "center", gap: 4, marginHorizontal: 6 }}>
                                <View style={[styles.vsPill, { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12 }]}>
                                  <Text style={styles.vsTxt}>VS</Text>
                                </View>
                                <View style={{ backgroundColor: "rgba(0,0,0,0.4)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: "rgba(245,196,81,0.3)" }}>
                                  <WorldCountdownText
                                    visible={visible}
                                    nextRoundAt={worldDetails.world.next_round_at}
                                    status={worldDetails.world.status}
                                    style={{ color: "#FDE68A", fontWeight: "900", fontSize: 11 }}
                                  />
                                </View>
                              </View>
                              <View style={{ flex: 1, alignItems: "center", gap: 5 }}>
                                {renderClubCrest(myNextMatch.home_club_id, myNextMatch.home_club_name, 44)}
                                <Text style={[styles.matchTeamName, { fontSize: 13.5, textAlign: "center" }]} numberOfLines={1}>
                                  {onlineClubName(myNextMatch.home_club_name, myNextMatch.home_club_id)}
                                </Text>
                                {homeObj && (
                                  <View style={{ backgroundColor: "rgba(255,255,255,0.08)", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 }}>
                                    <Text style={{ color: "#CBD5E1", fontSize: 10, fontWeight: "800" }}>OVR {homeObj.ovr}</Text>
                                  </View>
                                )}
                              </View>
                            </View>
                            <View style={{ flexDirection: "row", gap: 8, justifyContent: "center", marginTop: 8 }}>
                              <TouchableOpacity
                                onPress={() => setWorldSubTab("squad")}
                                style={styles.secondaryMiniBtn}
                              >
                                <Text style={styles.secondaryMiniTxt}>{L("👥 التشكيلة والملعب", "👥 Squad & Pitch")}</Text>
                              </TouchableOpacity>
                              {auth.user.isDev && (
                                <TouchableOpacity
                                  onPress={() => devTickWorld(worldDetails.world.id)}
                                  style={styles.playNowDevBtn}
                                >
                                  <Text style={styles.playNowDevTxt}>{L("⏩ العب الجولة الآن", "⏩ Play Round Now")}</Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          </LinearGradient>
                          );
                        })() : (
                          <View style={styles.emptyBox}>
                            <Text style={styles.emptyTxt}>
                              {myClaimedClub
                                ? L("لا توجد مباريات متبقية في هذا الموسم — اضغط تحديث!", "No remaining matches this season — tap Refresh!")
                                : L("احجز ناديك الأوروبي الحصري أولاً لتظهر مباراتك وتشكيلتك هنا!", "Claim your exclusive European club first to see your matches & squad!")}
                            </Text>
                            {!myClaimedClub && (
                              <TouchableOpacity onPress={() => setWorldSubTab("claim")} style={styles.primaryBtn}>
                                <Text style={styles.primaryBtnTxt}>{L("✍️ اختر ناديك الأوروبي الآن", "✍️ Claim Your Club Now")}</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        )}

                        {myPlayed.length > 0 && (
                          <View style={{ gap: 6 }}>
                            <Text style={styles.sectionMiniTitle}>
                              {L("📜 نتائج مبارياتك الأخيرة (اضغط للتقرير والتقييمات 📊)", "📜 Your Recent Results (Tap for Match Report 📊)")}
                            </Text>
                            {myPlayed.map((fx) => {
                              const isUcl = fx.competition?.startsWith("ucl_");
                              return (
                                <TouchableOpacity
                                  key={fx.id}
                                  activeOpacity={0.8}
                                  onPress={() => openMatchReport(fx)}
                                  style={[styles.fixtureCard, isUcl && { borderColor: "rgba(96,165,250,0.45)" }]}
                                >
                                  <View style={styles.fixtureRow}>
                                    <View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
                                      <Text style={[styles.fixtureTeam, { flex: 0 }]} numberOfLines={1}>
                                        {onlineClubName(fx.away_club_name, fx.away_club_id)}
                                      </Text>
                                      {renderClubCrest(fx.away_club_id, fx.away_club_name, 20)}
                                    </View>
                                    <View style={styles.scoreBadge}>
                                      <Text style={styles.scoreTxt}>
                                        {fx.away_goals} - {fx.home_goals}
                                      </Text>
                                    </View>
                                    <View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "flex-start", gap: 6 }}>
                                      {renderClubCrest(fx.home_club_id, fx.home_club_name, 20)}
                                      <Text style={[styles.fixtureTeam, { flex: 0 }]} numberOfLines={1}>
                                        {onlineClubName(fx.home_club_name, fx.home_club_id)}
                                      </Text>
                                    </View>
                                  </View>
                                  <Text style={styles.fixtureSub}>
                                    {isUcl ? `${compLabel(fx.competition)} · ` : ""}{L(`جولة ${fx.round}`, `R${fx.round}`)} · {fx.summary || L("انتهت المباراة", "Full Time")}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        )}

                        {myUpcoming.length > 0 && (
                          <View style={{ gap: 6 }}>
                            <Text style={styles.sectionMiniTitle}>{L("📅 جدول مبارياتك القادمة", "📅 Upcoming Fixtures")}</Text>
                            {myUpcoming.map((fx) => {
                              const isUcl = fx.competition?.startsWith("ucl_");
                              return (
                                <View
                                  key={fx.id}
                                  style={[styles.fixtureCard, isUcl && { borderColor: "rgba(96,165,250,0.45)" }]}
                                >
                                  <View style={styles.fixtureRow}>
                                    <Text style={styles.fixtureTeam}>{onlineClubName(fx.away_club_name, fx.away_club_id)}</Text>
                                    <Text style={[styles.roundTag, isUcl && { color: "#93C5FD" }]}>
                                      {isUcl ? L("⭐ أبطال · ", "⭐ UCL · ") : ""}{L(`جولة ${fx.round}`, `R${fx.round}`)}
                                    </Text>
                                    <Text style={styles.fixtureTeam}>{onlineClubName(fx.home_club_name, fx.home_club_id)}</Text>
                                  </View>
                                </View>
                              );
                            })}
                          </View>
                        )}

                        {roundMatches.length > 0 && (
                          <View style={{ gap: 6 }}>
                            <Text style={styles.sectionMiniTitle}>
                              {en
                                ? `${(worldDetails.activeLeague || "la_liga").replace("_", " ").toUpperCase()} · Round ${lastPlayedRound} Results`
                                : `${LEAGUE_LABELS_AR[worldDetails.activeLeague || "la_liga"]} · نتائج الجولة ${lastPlayedRound}`}
                            </Text>
                            {roundMatches.slice(0, 10).map((fx) => (
                              <TouchableOpacity
                                key={fx.id}
                                activeOpacity={0.8}
                                onPress={() => openMatchReport(fx)}
                                style={styles.fixtureCard}
                              >
                                <View style={styles.fixtureRow}>
                                  <Text style={styles.fixtureTeam}>{onlineClubName(fx.away_club_name, fx.away_club_id)}</Text>
                                  <View style={styles.scoreBadge}>
                                    <Text style={styles.scoreTxt}>
                                      {fx.away_goals} - {fx.home_goals}
                                    </Text>
                                  </View>
                                  <Text style={styles.fixtureTeam}>{onlineClubName(fx.home_club_name, fx.home_club_id)}</Text>
                                </View>
                              </TouchableOpacity>
                            ))}
                          </View>
                        )}
                        {(worldDetails.pcupFixtures?.length ?? 0) > 0 && (
                          <View style={{ gap: 6, marginTop: 4 }}>
                            <Text style={[styles.sectionMiniTitle, { color: "#F5C451" }]}>
                              {L(
                                "⚔️🏆 كأس الرؤساء الحقيقيين (خروج مغلوب · +€25M للبطل)",
                                "⚔️🏆 Presidents Cup (Knockout · +€25M Winner Prize)"
                              )}
                            </Text>
                            {(worldDetails.pcupFixtures || []).map((fx) => {
                              const stageLbl =
                                fx.competition === "pcup_final"
                                  ? L("🏆 النهائي (جولة 34)", "🏆 Final (Round 34)")
                                  : fx.competition === "pcup_sf"
                                  ? L("⚔️ نصف النهائي (جولة 24)", "⚔️ Semi-Final (Round 24)")
                                  : L("🔥 ربع النهائي (جولة 12)", "🔥 Quarter-Final (Round 12)");
                              return (
                                <View key={fx.id} style={[styles.fixtureCard, { borderColor: "rgba(245,196,81,0.4)" }]}>
                                  <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 10.5, textAlign: "center", marginBottom: 4 }}>
                                    {stageLbl}
                                  </Text>
                                  <View style={styles.fixtureRow}>
                                    <Text style={styles.fixtureTeam}>{onlineClubName(fx.away_club_name, fx.away_club_id)}</Text>
                                    <View style={[styles.scoreBadge, { backgroundColor: fx.played ? "rgba(245,196,81,0.22)" : "rgba(56,189,248,0.16)" }]}>
                                      <Text style={styles.scoreTxt}>
                                        {fx.played ? `${fx.away_goals} - ${fx.home_goals}` : "VS"}
                                      </Text>
                                    </View>
                                    <Text style={styles.fixtureTeam}>{onlineClubName(fx.home_club_name, fx.home_club_id)}</Text>
                                  </View>
                                  {fx.summary ? (
                                    <Text style={[styles.rosterMeta, { textAlign: "center", marginTop: 3 }]}>{fx.summary}</Text>
                                  ) : null}
                                </View>
                              );
                            })}
                          </View>
                        )}
                          </>
                        )}

                        {matchesSubTab === "challenges" && (
                          <View style={{ gap: 10 }}>
                            <View style={styles.claimedBanner}>
                              <Text style={styles.claimedBannerTxt}>
                                {L(
                                  "⚔️ التحديات الودية بجائزة الفورية (بدون سقف يومي!): اختر قيمة الجائزة وتحدّ أي رئيس حقيقي في السيرفر فوراً!",
                                  "⚔️ Instant Friendly Prize Challenges (Unlimited!): Pick a prize pool and challenge any real President in the server!"
                                )}
                              </Text>
                            </View>

                            {/* Stake Selector: 5, 15, 30, 50, 100, 500 €M */}
                            <View style={styles.devSection}>
                              <Text style={styles.devSectionTitle}>
                                {L("💰 اختر قيمة الجائزة (\u2066€M\u2069)", "💰 Choose Prize Pool (€M)")}
                              </Text>
                              <View style={{ flexDirection: en ? "row" : "row-reverse", flexWrap: "wrap", gap: 6 }}>
                                {[5, 15, 30, 50, 100, 500].map((st) => {
                                  const active = wagerStakeM === st;
                                  return (
                                    <TouchableOpacity
                                      key={st}
                                      onPress={() => setWagerStakeM(st)}
                                      style={[styles.stakeChip, active && styles.stakeChipActive]}
                                    >
                                      <Text style={[styles.stakeChipTxt, active && { color: "#090B10" }]}>
                                        €{st}M
                                      </Text>
                                    </TouchableOpacity>
                                  );
                                })}
                              </View>
                            </View>

                            {/* Incoming Wager Challenges */}
                            {(challengesData?.incoming.length ?? 0) > 0 && (
                              <View style={styles.devSection}>
                                <Text style={styles.devSectionTitle}>
                                  {L(`🔥 تحديات واردة إليك (${challengesData!.incoming.length})`, `🔥 Incoming Challenges (${challengesData!.incoming.length})`)}
                                </Text>
                                {challengesData!.incoming.map((chg) => (
                                  <View key={chg.id} style={styles.offerCard}>
                                    <Text style={styles.offerTitle}>
                                      {L(`⚔️ تحدي من ${onlineClubName(chg.from_club_name)} (${chg.from_owner_name})`, `⚔️ Challenge from ${onlineClubName(chg.from_club_name)} (${chg.from_owner_name})`)}
                                    </Text>
                                    <Text style={styles.offerMeta}>
                                      {en
                                        ? `Prize Pool: 💰 €${chg.stake_m}M (Winner takes €${chg.stake_m}M instantly!)`
                                        : `قيمة الجائزة: 💰 \u2066€${chg.stake_m}M\u2069 (الفائز يأخذ \u2066€${chg.stake_m}M\u2069 فوراً!)`}
                                    </Text>
                                    <View style={{ flexDirection: en ? "row" : "row-reverse", gap: 8, marginTop: 6 }}>
                                      <TouchableOpacity
                                        onPress={() => handleRespondChallenge(chg.id, "accept")}
                                        style={styles.acceptOfferBtn}
                                      >
                                        <Text style={styles.acceptOfferTxt}>{L("⚔️ قبول واللعب الآن", "⚔️ Accept & Play")}</Text>
                                      </TouchableOpacity>
                                      <TouchableOpacity
                                        onPress={() => handleRespondChallenge(chg.id, "reject")}
                                        style={styles.rejectOfferBtn}
                                      >
                                        <Text style={styles.rejectOfferTxt}>{L("❌ رفض", "❌ Decline")}</Text>
                                      </TouchableOpacity>
                                    </View>
                                  </View>
                                ))}
                              </View>
                            )}

                            {/* Rivals List to Challenge */}
                            <View style={styles.devSection}>
                              <Text style={styles.devSectionTitle}>
                                {L(`👥 الرؤساء المتاحون للتحدي (${challengesData?.rivals.length ?? 0})`, `👥 Presidents Available to Challenge (${challengesData?.rivals.length ?? 0})`)}
                              </Text>
                              {(challengesData?.rivals.length ?? 0) === 0 ? (
                                <Text style={styles.emptyTxt}>
                                  {L("لا يوجد رؤساء آخرون في السيرفر حالياً.", "No other presidents in this world yet.")}
                                </Text>
                              ) : (
                                challengesData!.rivals.map((rv) => (
                                  <View key={rv.id} style={styles.facilityRow}>
                                    <TouchableOpacity
                                      onPress={() => handleSendChallenge(rv.id, wagerStakeM)}
                                      style={styles.facUpgradeBtn}
                                    >
                                      <Text style={styles.facUpgradeTxt}>{L(`⚔️ تحدّي \u2066€${wagerStakeM}M\u2069`, `⚔️ Challenge €${wagerStakeM}M`)}</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                      onPress={() => handleInspectClub(rv.id)}
                                      style={{ flex: 1, alignItems: "flex-end", marginLeft: 8 }}
                                    >
                                      <Text style={styles.rosterName}>
                                        {rv.owner_is_dev ? "👑 " : "👤 "}
                                        {onlineClubName(rv.club_name_ar, rv.club_id)} 🔍
                                      </Text>
                                      <Text style={styles.rosterMeta}>
                                        {"\u2066"}{translateOnlineText(rv.owner_name)}{"\u2069"} · {"\u2066"}OVR {rv.ovr}{"\u2069"} · {L("ميزانية", "Budget")} {"\u2066"}€{Math.round(rv.budget_m)}M{"\u2069"}
                                      </Text>
                                    </TouchableOpacity>
                                  </View>
                                ))
                              )}
                            </View>

                            {/* Recent Completed Wager Matches */}
                            {(challengesData?.recent.length ?? 0) > 0 && (
                              <View style={styles.devSection}>
                                <Text style={styles.devSectionTitle}>
                                  {L("📜 آخر نتائج التحديات الودية بجائزة", "📜 Recent Challenge Results")}
                                </Text>
                                {challengesData!.recent.map((r) => (
                                  <View key={r.id} style={styles.feedItem}>
                                    <Text style={styles.feedMsg}>{r.summary}</Text>
                                  </View>
                                ))}
                              </View>
                            )}
                          </View>
                        )}

                        {matchesSubTab === "leaders" && (
                          <View style={{ gap: 10 }}>
                            <TouchableOpacity activeOpacity={0.85} onPress={handleOpenAwardsCeremony}>
                              <LinearGradient
                                colors={["#451A03", "#78350F", "#1E1B4B"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={{
                                  borderRadius: 14,
                                  padding: 12,
                                  borderWidth: 1.5,
                                  borderColor: "#F5C451",
                                  flexDirection: "row",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                }}
                              >
                                <View
                                  style={{
                                    backgroundColor: "#F5C451",
                                    paddingHorizontal: 10,
                                    paddingVertical: 6,
                                    borderRadius: 9,
                                  }}
                                >
                                  <Text style={{ color: "#090B10", fontWeight: "900", fontSize: 11.5 }}>
                                    {L("فتح الحفل ✨", "Open Gala ✨")}
                                  </Text>
                                </View>
                                <View style={{ flex: 1, alignItems: "flex-end", marginLeft: 10 }}>
                                  <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 13.5 }}>
                                    {L("🏆 حفل جوائز نهاية الموسم الكبرى", "🏆 Season Awards Ceremony Gala")}
                                  </Text>
                                  <Text style={{ color: "#FEF3C7", fontSize: 11, fontWeight: "700" }}>
                                    {L(
                                      "الكرة الذهبية · أفضل رئيس · الحذاء الذهبي · القفاز الذهبي · المفاجأة",
                                      "Ballon d'Or · Best President · Golden Boot · Golden Glove · Surprise"
                                    )}
                                  </Text>
                                </View>
                              </LinearGradient>
                            </TouchableOpacity>

                            <TouchableOpacity activeOpacity={0.85} onPress={handleOpenRecordsBook}>
                              <LinearGradient
                                colors={["#1E1B4B", "#312E81", "#0F172A"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={{
                                  borderRadius: 14,
                                  padding: 12,
                                  borderWidth: 1.5,
                                  borderColor: "#A78BFA",
                                  flexDirection: "row",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                }}
                              >
                                <View
                                  style={{
                                    backgroundColor: "#A78BFA",
                                    paddingHorizontal: 10,
                                    paddingVertical: 6,
                                    borderRadius: 9,
                                  }}
                                >
                                  <Text style={{ color: "#090B10", fontWeight: "900", fontSize: 11.5 }}>
                                    {L("فتح الكتاب 📖", "Open Book 📖")}
                                  </Text>
                                </View>
                                <View style={{ flex: 1, alignItems: "flex-end", marginLeft: 10 }}>
                                  <Text style={{ color: "#E9D5FF", fontWeight: "900", fontSize: 13.5 }}>
                                    {L("📖 كتاب الأرقام القياسية العالمية", "📖 Server World Records Book")}
                                  </Text>
                                  <Text style={{ color: "#C4B5FD", fontSize: 11, fontWeight: "700" }}>
                                    {L(
                                      "أكبر فوز · أغلى صفقة · أطول سلسلة · مكافأة \u2066+€15M\u2069 لكسر أي رقم!",
                                      "Biggest Win · Richest Signing · Win Streak · +€15M Record Bonus!"
                                    )}
                                  </Text>
                                </View>
                              </LinearGradient>
                            </TouchableOpacity>

                            {/* Best Presidents */}
                            <View style={styles.devSection}>
                              <Text style={styles.devSectionTitle}>{L("👑 أفضل الرؤساء في السيرفر", "👑 Top Presidents")}</Text>
                              {!leadersData || leadersData.topPresidents.length === 0 ? (
                                <Text style={styles.emptyTxt}>{L("لا يوجد رؤساء بعد.", "No presidents yet.")}</Text>
                              ) : (
                                leadersData.topPresidents.map((pr, idx) => (
                                  <TouchableOpacity
                                    key={pr.clubRowId}
                                    activeOpacity={0.8}
                                    onPress={() => handleOpenPresidentProfile(pr.clubRowId)}
                                    style={styles.leaderRow}
                                  >
                                    <View style={styles.rosterOvrBox}>
                                      <Text style={styles.rosterOvrTxt}>#{idx + 1}</Text>
                                    </View>
                                    <View style={{ flex: 1, alignItems: "flex-end", marginLeft: 8 }}>
                                      <Text style={styles.rosterName}>
                                        {pr.owner_is_dev ? "👑 " : ""}
                                        {translateOnlineText(pr.owner_name)} · {onlineClubName(pr.club_name_ar)} 🔍
                                      </Text>
                                      <Text style={styles.rosterMeta}>
                                        {"\u2066"}OVR {pr.ovr}{"\u2069"} · {"\u2067"}{pr.points} {L("نق", "pts")}{"\u2069"} · {"\u2067"}{L("فوز", "Win")} {pr.winRate}%{"\u2069"} · {"\u2066"}🏆 {pr.trophies}{"\u2069"} · {"\u2066"}⭐ {pr.ucl_trophies}{"\u2069"}
                                      </Text>
                                      {pr.badges.length > 0 && (
                                        <Text style={styles.badgeLine}>{pr.badges.join(" · ")}</Text>
                                      )}
                                    </View>
                                  </TouchableOpacity>
                                ))
                              )}
                            </View>

                            {/* Top Scorers */}
                            <View style={styles.devSection}>
                              <Text style={styles.devSectionTitle}>{L("⚽ هدافو السيرفر (الكل)", "⚽ Server Top Scorers")}</Text>
                              {!leadersData || leadersData.topScorers.length === 0 ? (
                                <Text style={styles.emptyTxt}>{L("لم تُسجل أهداف بعد في هذا الموسم.", "No goals scored this season yet.")}</Text>
                              ) : (
                                leadersData.topScorers.map((pl, idx) => (
                                  <View key={`sc_${pl.id}_${idx}`} style={styles.leaderRow}>
                                    <View style={[styles.rosterOvrBox, { backgroundColor: "rgba(244,63,94,0.22)" }]}>
                                      <Text style={[styles.rosterOvrTxt, { color: "#FDA4AF" }]}>⚽ {pl.goals}</Text>
                                    </View>
                                    <View style={{ flex: 1, alignItems: "flex-end", marginLeft: 8 }}>
                                      <Text style={styles.rosterName}>
                                        #{idx + 1} {pl.mythicTrait ? "👑 " : ""}
                                        {formatPlayerName(pl.name)} ({pl.ovr})
                                      </Text>
                                      <Text style={styles.rosterMeta}>
                                        {onlineClubName(pl.club_name_ar)} · {L("الرئيس:", "President:")} {translateOnlineText(pl.owner_name)}
                                      </Text>
                                    </View>
                                  </View>
                                ))
                              )}
                            </View>

                            {/* Top Assisters */}
                            <View style={styles.devSection}>
                              <Text style={styles.devSectionTitle}>{L("🎯 أفضل صنّاع الأهداف في السيرفر", "🎯 Server Top Assisters")}</Text>
                              {!leadersData || leadersData.topAssisters.length === 0 ? (
                                <Text style={styles.emptyTxt}>
                                  {L("لم تُسجل تمريرات حاسمة بعد — ستظهر مع الجولات القادمة!", "No assists recorded yet — check back after upcoming rounds!")}
                                </Text>
                              ) : (
                                leadersData.topAssisters.map((pl, idx) => (
                                  <View key={`as_${pl.id}_${idx}`} style={styles.leaderRow}>
                                    <View style={[styles.rosterOvrBox, { backgroundColor: "rgba(56,189,248,0.22)" }]}>
                                      <Text style={[styles.rosterOvrTxt, { color: "#7DD3FC" }]}>🎯 {pl.assists}</Text>
                                    </View>
                                    <View style={{ flex: 1, alignItems: "flex-end", marginLeft: 8 }}>
                                      <Text style={styles.rosterName}>
                                        #{idx + 1} {pl.mythicTrait ? "👑 " : ""}
                                        {formatPlayerName(pl.name)} ({pl.ovr})
                                      </Text>
                                      <Text style={styles.rosterMeta}>
                                        {onlineClubName(pl.club_name_ar)} · {L("الرئيس:", "President:")} {translateOnlineText(pl.owner_name)}
                                      </Text>
                                    </View>
                                  </View>
                                ))
                              )}
                            </View>

                            {/* Hall of Fame & Ballon d'Or History (قاعة الخالدين والكرة الذهبية) */}
                            <View style={styles.devSection}>
                              <Text style={styles.devSectionTitle}>
                                {L(
                                  `🏛️ قاعة الخالدين وحفل الكرة الذهبية (${worldDetails.hallOfFame?.length ?? 0} موسم)`,
                                  `🏛️ Hall of Fame & Ballon d'Or (${worldDetails.hallOfFame?.length ?? 0} Seasons)`
                                )}
                              </Text>
                              {(worldDetails.hallOfFame?.length ?? 0) === 0 ? (
                                <Text style={styles.emptyTxt}>
                                  {L(
                                    "تُحفظ هنا نتائج الكرة الذهبية وأبطال كل موسم تلقائياً عند نهاية الجولة 38! 🟡🏆",
                                    "Ballon d'Or winners & season champions are archived here automatically at the end of Round 38! 🟡🏆"
                                  )}
                                </Text>
                              ) : (
                                (worldDetails.hallOfFame || []).map((hof) => {
                                  const leagueChamps = parseLeagueChampions(hof.league_champions_json, en);
                                  return (
                                    <TouchableOpacity
                                      key={hof.id}
                                      activeOpacity={0.85}
                                      onPress={() => setSeasonSummaryHof(hof)}
                                      style={[
                                        styles.facilityRow,
                                        {
                                          flexDirection: "column",
                                          alignItems: en ? "flex-start" : "flex-end",
                                          borderColor: "rgba(245,196,81,0.45)",
                                          gap: 5,
                                        },
                                      ]}
                                    >
                                      <View
                                        style={{
                                          width: "100%",
                                          flexDirection: en ? "row" : "row-reverse",
                                          justifyContent: "space-between",
                                          alignItems: "center",
                                        }}
                                      >
                                        <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 13.5 }}>
                                          {L(`🏛️ أبطال الموسم #${hof.season}`, `🏛️ Season #${hof.season} Champions`)}
                                        </Text>
                                        <Text style={{ color: "#38BDF8", fontWeight: "800", fontSize: 10.5 }}>
                                          {L("عرض البطاقة 🏆", "View Card 🏆")}
                                        </Text>
                                      </View>

                                      {hof.ucl_champion_club && (
                                        <View
                                          style={{
                                            width: "100%",
                                            backgroundColor: "rgba(37,99,235,0.22)",
                                            borderWidth: 1,
                                            borderColor: "rgba(96,165,250,0.45)",
                                            borderRadius: 10,
                                            paddingHorizontal: 10,
                                            paddingVertical: 6,
                                            flexDirection: en ? "row" : "row-reverse",
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                          }}
                                        >
                                          <Text style={{ color: "#93C5FD", fontWeight: "800", fontSize: 11.5 }}>
                                            {L("⭐ بطل دوري الأبطال", "⭐ UCL Champion")}
                                          </Text>
                                          <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: 12.5 }}>
                                            {onlineClubName(hof.ucl_champion_club)}
                                          </Text>
                                        </View>
                                      )}

                                      {leagueChamps.length > 0 && (
                                        <View style={{ width: "100%", gap: 3, marginTop: 2 }}>
                                          {leagueChamps.map((lc) => (
                                            <View
                                              key={lc.league}
                                              style={{
                                                flexDirection: en ? "row" : "row-reverse",
                                                justifyContent: "space-between",
                                                alignItems: "center",
                                                backgroundColor: "rgba(255,255,255,0.03)",
                                                borderRadius: 8,
                                                paddingHorizontal: 9,
                                                paddingVertical: 4,
                                              }}
                                            >
                                              <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 11 }}>
                                                {lc.league}
                                              </Text>
                                              <Text style={{ color: "#F8FAFC", fontWeight: "900", fontSize: 11.5 }}>
                                                🏆 {onlineClubName(lc.club)}
                                              </Text>
                                            </View>
                                          ))}
                                        </View>
                                      )}

                                      {hof.presidents_cup_winner && (
                                        <Text style={[styles.rosterMeta, { color: "#7DD3FC" }]}>
                                          {L("⚔️ بطل كأس الرؤساء:", "⚔️ Presidents Cup:")} {onlineClubName(hof.presidents_cup_winner)}
                                        </Text>
                                      )}
                                      {hof.ballon_dor_player && (
                                        <Text style={[styles.rosterName, { color: "#FDE68A", fontSize: 11.5 }]}>
                                          {L("🟡 الكرة الذهبية:", "🟡 Ballon d'Or:")} {formatPlayerName(hof.ballon_dor_player)} ({onlineClubName(hof.ballon_dor_club || "")} · ⚽{hof.ballon_dor_goals ?? 0} 🎯{hof.ballon_dor_assists ?? 0})
                                        </Text>
                                      )}
                                    </TouchableOpacity>
                                  );
                                })
                              )}
                            </View>
                          </View>
                        )}
                      </View>
                    );
                  })()}

                  {/* ==================== SUB-TAB 2: SQUAD & INTERACTIVE PITCH ==================== */}
                  {worldSubTab === "squad" && (
                    <View style={{ gap: 12 }}>
                      {!myClaimedClub ? (
                        <View style={styles.emptyBox}>
                          <Text style={styles.emptyTxt}>
                            {L("لم تحجز نادياً أوروبياً في هذا السيرفر بعد!", "You haven't claimed a club in this world yet!")}
                          </Text>
                          <TouchableOpacity onPress={() => setWorldSubTab("claim")} style={styles.primaryBtn}>
                            <Text style={styles.primaryBtnTxt}>{L("✍️ اختر ناديك الآن", "✍️ Claim Your Club Now")}</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <>
                          {/* Club Identity Header Card */}
                          <LinearGradient colors={["#1E293B", "#0F172A"]} style={[styles.clubHeroCard, { flexDirection: "column", alignItems: "stretch", gap: 10 }]}>
                            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                              <View style={{ flex: 1, alignItems: en ? "flex-start" : "flex-end", gap: 2 }}>
                                <Text style={styles.nextMatchBadge}>
                                  {en ? (myClaimedClub.league_id || "europe").replace("_", " ").toUpperCase() : (LEAGUE_LABELS_AR[myClaimedClub.league_id] || "🇪🇺 ناديك الأوروبي")}
                                </Text>
                                <Text style={[styles.matchTeamName, { textAlign: en ? "left" : "right", fontSize: 19 }]}>
                                  {onlineClubName(myClaimedClub.club_name_ar, myClaimedClub.club_id)}
                                </Text>
                              </View>
                              {myClubTemplate && (
                                <ClubCrest
                                  clubId={myClubTemplate.id}
                                  shortName={myClubTemplate.shortName}
                                  primaryColor={myClubTemplate.primaryColor}
                                  secondaryColor={myClubTemplate.secondaryColor}
                                  accentColor={myClubTemplate.accentColor}
                                  size={48}
                                />
                              )}
                            </View>
                            <View style={{ flexDirection: "row", gap: 6 }}>
                              <View style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.8)", borderRadius: 10, paddingVertical: 6, alignItems: "center", borderWidth: 1, borderColor: "rgba(245,196,81,0.3)" }}>
                                <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 13 }}>⭐ {myClaimedClub.ovr}</Text>
                                <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 9.5 }}>{L("القوة", "OVR")}</Text>
                              </View>
                              <View style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.8)", borderRadius: 10, paddingVertical: 6, alignItems: "center", borderWidth: 1, borderColor: "rgba(52,211,153,0.3)" }}>
                                <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 13 }}>€{Math.round(myClaimedClub.budget_m)}M</Text>
                                <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 9.5 }}>{L("الميزانية", "Budget")}</Text>
                              </View>
                              <View style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.8)", borderRadius: 10, paddingVertical: 6, alignItems: "center", borderWidth: 1, borderColor: "rgba(251,191,36,0.28)" }}>
                                <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 13 }}>🏆 {myClaimedClub.trophies}</Text>
                                <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 9.5 }}>{L("الدوري", "League")}</Text>
                              </View>
                              <View style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.8)", borderRadius: 10, paddingVertical: 6, alignItems: "center", borderWidth: 1, borderColor: "rgba(96,165,250,0.3)" }}>
                                <Text style={{ color: "#93C5FD", fontWeight: "900", fontSize: 13 }}>⭐ {myClaimedClub.ucl_trophies || 0}</Text>
                                <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 9.5 }}>{L("الأبطال", "UCL")}</Text>
                              </View>
                            </View>
                          </LinearGradient>

                          {/* Interactive 2D Pitch Formation */}
                          {onlineSquad.length > 0 && (
                            <PitchView
                              formation={
                                (ONLINE_FORMATIONS.includes(myClaimedClub.formation as TacticalFormation)
                                  ? myClaimedClub.formation
                                  : "4-3-3") as TacticalFormation
                              }
                              allPlayers={onlineSquad}
                              startingXIIds={onlineXI}
                              jerseyColor={myClubTemplate?.primaryColor || "#1D4ED8"}
                              jerseyAccent={myClubTemplate?.accentColor || "#F5C451"}
                              onSwapStarter={handleSwapOnlineStarter}
                              onAutoPick={handleAutoPickOnlineXI}
                            />
                          )}

                          {/* Formation & Play Style Controls */}
                          <View style={styles.devSection}>
                            <Text style={styles.devSectionTitle}>
                              {L("📋 الخطة التكتيكية (Formation)", "📋 Tactical Formation")}
                            </Text>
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
                            <Text style={[styles.devSectionTitle, { marginTop: 8 }]}>
                              {L("⚔️ أسلوب اللعب", "⚔️ Play Style")}
                            </Text>
                            <View style={styles.traitsGrid}>
                              {ONLINE_STYLES.map((st) => {
                                const active = (myClaimedClub.play_style || "متوازن") === st;
                                const styleEnMap: Record<string, string> = {
                                  "هجومي كاسح": "All-Out Attack",
                                  "تيكي تاكا": "Tiki-Taka",
                                  "متوازن": "Balanced",
                                  "مرتدات سريعة": "Counter-Attack",
                                  "دفاع صلب": "Park the Bus",
                                };
                                return (
                                  <TouchableOpacity
                                    key={st}
                                    onPress={() =>
                                      handleSaveOnlineTactics(
                                        (ONLINE_FORMATIONS.includes(myClaimedClub.formation as TacticalFormation)
                                          ? myClaimedClub.formation
                                          : "4-3-3") as TacticalFormation,
                                        st
                                      )
                                    }
                                    style={[styles.leagueChip, active && styles.leagueChipActive]}
                                  >
                                    <Text style={styles.leagueChipTxt}>{en ? (styleEnMap[st] || st) : st}</Text>
                                  </TouchableOpacity>
                                );
                              })}
                            </View>
                          </View>

                          {/* Online Club Financial Report (Wages, Maintenance, Debt Warning & Last Round Net) */}
                          {(() => {
                            const budgetVal = Math.round(Number(myClaimedClub.budget_m || 0) * 10) / 10;
                            const isInDebt = budgetVal < 0;
                            const debtRounds = Number(myClaimedClub.debt_rounds || 0);
                            const wagesM = Number(myClaimedClub.round_wages_m ?? 0);
                            const maintM = Number(myClaimedClub.round_maintenance_m ?? 0);
                            const lastFin = myClaimedClub.last_round_finance_parsed;

                            return (
                              <>
                                <View style={styles.devSection}>
                                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                                    {myClaimedClub.president_rank && (
                                      <View
                                        style={{
                                          backgroundColor: "rgba(245,196,81,0.16)",
                                          borderWidth: 1,
                                          borderColor: myClaimedClub.president_rank.color,
                                          borderRadius: 999,
                                          paddingHorizontal: 10,
                                          paddingVertical: 3,
                                        }}
                                      >
                                        <Text style={{ color: myClaimedClub.president_rank.color, fontWeight: "900", fontSize: 10.5 }}>
                                          {myClaimedClub.president_rank.emoji} {translateOnlineText(myClaimedClub.president_rank.title)}
                                        </Text>
                                      </View>
                                    )}
                                    <Text style={styles.devSectionTitle}>
                                      {L("📊 التقرير المالي للنادي", "📊 Club Financial Report")}
                                    </Text>
                                  </View>
                                  {isInDebt && (
                                    <View
                                      style={{
                                        backgroundColor: "rgba(244,63,94,0.18)",
                                        borderWidth: 1,
                                        borderColor: "#F43F5E",
                                        borderRadius: 10,
                                        padding: 8,
                                      }}
                                    >
                                      <Text style={{ color: "#FDA4AF", fontWeight: "900", fontSize: 11.5, textAlign: en ? "left" : "right" }}>
                                        {en
                                          ? `🚨 Bankruptcy Warning! Negative balance (€${budgetVal}M) · Debt rounds: ${debtRounds}/3`
                                          : `🚨 تحذير إفلاس! رصيدك سالب (€${budgetVal}M) · جولات الدين: ${debtRounds}/3`}
                                      </Text>
                                      <Text style={{ color: "#FECDD3", fontWeight: "700", fontSize: 10.5, textAlign: en ? "left" : "right", marginTop: 2 }}>
                                        {L(
                                          "ممنوع الشراء والمزادات والتطوير! بعد 3 جولات في الدين سيبيع البنك المركزي أغلى نجم لديك تلقائياً.",
                                          "Transfers, auctions & upgrades frozen! After 3 debt rounds, the Central Bank auto-sells your top star."
                                        )}
                                      </Text>
                                    </View>
                                  )}

                                  <View style={{ flexDirection: "row", gap: 6 }}>
                                    <View
                                      style={{
                                        flex: 1,
                                        backgroundColor: "rgba(15,23,42,0.85)",
                                        borderRadius: 10,
                                        padding: 8,
                                        alignItems: "center",
                                        borderWidth: 1,
                                        borderColor: isInDebt ? "#F43F5E" : "rgba(245,196,81,0.35)",
                                      }}
                                    >
                                      <Text style={{ color: isInDebt ? "#FB7185" : "#F5C451", fontWeight: "900", fontSize: 14 }}>
                                        €{budgetVal}M
                                      </Text>
                                      <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 10 }}>{L("الميزانية", "Budget")}</Text>
                                    </View>
                                    <View
                                      style={{
                                        flex: 1,
                                        backgroundColor: "rgba(15,23,42,0.85)",
                                        borderRadius: 10,
                                        padding: 8,
                                        alignItems: "center",
                                        borderWidth: 1,
                                        borderColor: "rgba(244,63,94,0.35)",
                                      }}
                                    >
                                      <Text style={{ color: "#FB7185", fontWeight: "900", fontSize: 14 }}>
                                        -€{wagesM}M
                                      </Text>
                                      <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 10 }}>{L("رواتب/جولة", "Wages/Rd")}</Text>
                                    </View>
                                    <View
                                      style={{
                                        flex: 1,
                                        backgroundColor: "rgba(15,23,42,0.85)",
                                        borderRadius: 10,
                                        padding: 8,
                                        alignItems: "center",
                                        borderWidth: 1,
                                        borderColor: "rgba(251,146,60,0.35)",
                                      }}
                                    >
                                      <Text style={{ color: "#FDBA74", fontWeight: "900", fontSize: 14 }}>
                                        -€{maintM}M
                                      </Text>
                                      <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 10 }}>{L("صيانة/جولة", "Maint/Rd")}</Text>
                                    </View>
                                  </View>

                                  {lastFin && (
                                    <Text style={[styles.rosterMeta, { textAlign: en ? "left" : "right", color: lastFin.netM >= 0 ? "#34D399" : "#FB7185" }]}>
                                      {en
                                        ? `📈 Last Round (#${lastFin.round}): Income +€${lastFin.incomeM}M · Wages -€${lastFin.wagesM}M · Maint -€${lastFin.maintenanceM}M · Net: ${lastFin.netM >= 0 ? `+€${lastFin.netM}M` : `-€${Math.abs(lastFin.netM)}M`}`
                                        : `📈 آخر جولة (#${lastFin.round}): دخل +€${lastFin.incomeM}M · رواتب -€${lastFin.wagesM}M · صيانة -€${lastFin.maintenanceM}M · الصافي: ${lastFin.netM >= 0 ? `+€${lastFin.netM}M` : `-€${Math.abs(lastFin.netM)}M`}`}
                                    </Text>
                                  )}
                                  <Text style={[styles.rosterMeta, { textAlign: en ? "left" : "right" }]}>
                                    {L(
                                      "⚖️ قواعد الاقتصاد: عمولة الاتحاد 10% على الانتقالات · رسوم التحديات 5% · ضريبة اللعب المالي النظيف 15% على ما يزيد عن €250M نهاية الموسم.",
                                      "⚖️ Economy Rules: 10% transfer fee · 5% challenge fee · 15% FFP luxury tax on balance above €250M at season end."
                                    )}
                                  </Text>
                                </View>
                              </>
                            );
                          })()}

                          {/* Online Club Facilities (Stadium, Marketing, Training Lv 1..5) */}
                          <View style={styles.devSection}>
                            <Text style={styles.devSectionTitle}>
                              {L("🏟️ منشآت النادي الأونلاين (المستوى 1 → 5)", "🏟️ Club Facilities (Lv 1 → 5)")}
                            </Text>
                            <Text style={styles.naturalGrowNote}>
                              {L(
                                "⚡ التطوير بالمال مُلغى — يتطور اللاعبون تلقائياً حسب المشاركة والعمر ومركز التدريب! (صيانة \u2066€0.2M\u2069/جولة لكل مستوى تطوير)",
                                "⚡ Pay-to-upgrade OVR disabled — players grow naturally by playtime, age & Training Center! (€0.2M/rd maintenance per upgrade)"
                              )}
                            </Text>
                            {([
                              {
                                key: "stadium" as const,
                                label: L("🏟️ الملعب", "🏟️ Stadium"),
                                desc: L("دخل تذاكر إضافي \u2066+€1.25M\u2069 لكل مستوى (حتى \u2066€6M\u2069 على أرضك)", "+€1.25M matchday ticket income per level (up to €6M at home)"),
                                lvl: Math.max(1, Number(myClaimedClub.stadium_level || 1)),
                              },
                              {
                                key: "marketing" as const,
                                label: L("📣 التسويق التجاري وحقوق البث", "📣 Commercial & Broadcast"),
                                desc: L("دخل تجاري ثابت \u2066+€1.0M\u2069 لكل مستوى (حتى \u2066€5M\u2069 كل جولة)", "+€1.0M steady commercial income per level (up to €5M/round)"),
                                lvl: Math.max(1, Number(myClaimedClub.marketing_level || 1)),
                              },
                              {
                                key: "training" as const,
                                label: L("🏋️ مركز التدريب", "🏋️ Training Center"),
                                desc: L("يسرّع التطور الطبيعي للشباب المشاركين كأساسيين", "Accelerates natural growth for young starting XI players"),
                                lvl: Math.max(1, Number(myClaimedClub.training_level || 1)),
                              },
                              {
                                key: "medical" as const,
                                label: L("🏥 المركز الطبي", "🏥 Medical Center"),
                                desc: L("يقلّل خطر الإصابات حتى \u2066-50%\u2069 ويسرّع شفاء المصابين تلقائياً", "Reduces injury risk up to -50% & speeds up player recovery"),
                                lvl: Math.max(1, Number(myClaimedClub.medical_level || 1)),
                              },
                            ]).map((fac) => {
                              const isMax = fac.lvl >= 5;
                              const costM = fac.lvl * 25;
                              const canAfford = !isMax && Number(myClaimedClub.budget_m) >= costM && Number(myClaimedClub.budget_m) >= 0;
                              const isUp = upgradingFacility === fac.key;
                              return (
                                <View key={fac.key} style={styles.facilityRow}>
                                  <TouchableOpacity
                                    disabled={!canAfford || isUp}
                                    onPress={() => handleUpgradeFacility(fac.key)}
                                    style={[
                                      styles.facUpgradeBtn,
                                      (!canAfford || isMax) && { opacity: 0.4 },
                                    ]}
                                  >
                                    <Text style={styles.facUpgradeTxt}>
                                      {isMax ? "MAX ★" : isUp ? "..." : L(`تطوير \u2066€${costM}M\u2069`, `Upgrade €${costM}M`)}
                                    </Text>
                                  </TouchableOpacity>
                                  <View style={{ flex: 1, alignItems: "flex-end", marginLeft: 8 }}>
                                    <Text style={styles.rosterName}>
                                      {fac.label} · Lv {fac.lvl}/5
                                    </Text>
                                    <Text style={styles.rosterMeta}>{fac.desc}</Text>
                                  </View>
                                </View>
                              );
                            })}
                          </View>

                          {/* Targeted Position Scout (Recruit exact missing role, max 2/season) */}
                          {(() => {
                            const curSeasonNum = Number(worldDetails?.world?.current_season || 1);
                            const usedCount =
                              Number(myClaimedClub.scout_season || 0) === curSeasonNum
                                ? Number(myClaimedClub.scout_uses_season || 0)
                                : 0;
                            const remaining = Math.max(0, 2 - usedCount);
                            const inDebt = Number(myClaimedClub.budget_m || 0) < 0;
                            const canStd = remaining > 0 && !inDebt && Number(myClaimedClub.budget_m || 0) >= 15 && !scoutingTier;
                            const canElite = remaining > 0 && !inDebt && Number(myClaimedClub.budget_m || 0) >= 40 && !scoutingTier;
                            return (
                              <View style={styles.devSection}>
                                <Text style={styles.devSectionTitle}>
                                  {en
                                    ? `🕵️ Position Scout — Recruit Missing Role (${remaining}/2 left this season)`
                                    : `🕵️ كشّاف المركز — استقدم لاعباً في مركزك الناقص (${remaining}/2 متبقي هذا الموسم)`}
                                </Text>
                                <Text style={styles.naturalGrowNote}>
                                  {L(
                                    "اختر المركز الذي ينقص فريقك (مثلاً CF أو GK) وسيجلب لك الكشّاف لاعباً فورياً بدون مواهب نادرة:",
                                    "Pick the exact role your squad needs (e.g. CF or GK) to sign an instant player (no mythic traits):"
                                  )}
                                </Text>
                                <View style={{ flexDirection: en ? "row" : "row-reverse", flexWrap: "wrap", gap: 6 }}>
                                  {(["CF", "LW", "RW", "CAM", "CM", "CDM", "LB", "CB", "RB", "GK"] as PlayerRole[]).map((rl) => (
                                    <TouchableOpacity
                                      key={rl}
                                      onPress={() => setScoutRole(rl)}
                                      style={[
                                        styles.leagueChip,
                                        scoutRole === rl && styles.leagueChipActive,
                                      ]}
                                    >
                                      <Text style={styles.leagueChipTxt}>{rl}</Text>
                                    </TouchableOpacity>
                                  ))}
                                </View>
                                <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
                                  <TouchableOpacity
                                    disabled={!canStd}
                                    onPress={() => handleScoutPlayer("standard")}
                                    style={[
                                      styles.facUpgradeBtn,
                                      { flex: 1, paddingVertical: 10, alignItems: "center", backgroundColor: "#38BDF8" },
                                      !canStd && { opacity: 0.4 },
                                    ]}
                                  >
                                    <Text style={styles.facUpgradeTxt}>
                                      {scoutingTier === "standard" ? "..." : L(`🔍 كشّاف عادي (${scoutRole}) · €15M`, `🔍 Standard Scout (${scoutRole}) · €15M`)}
                                    </Text>
                                    <Text style={{ color: "#082F49", fontSize: 9.5, fontWeight: "800" }}>
                                      {L("77–81 OVR · شاب (18–23)", "77–81 OVR · Youth (18–23)")}
                                    </Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    disabled={!canElite}
                                    onPress={() => handleScoutPlayer("elite")}
                                    style={[
                                      styles.facUpgradeBtn,
                                      { flex: 1, paddingVertical: 10, alignItems: "center", backgroundColor: "#F5C451" },
                                      !canElite && { opacity: 0.4 },
                                    ]}
                                  >
                                    <Text style={styles.facUpgradeTxt}>
                                      {scoutingTier === "elite" ? "..." : L(`🌟 كشّاف نخبوي (${scoutRole}) · €40M`, `🌟 Elite Scout (${scoutRole}) · €40M`)}
                                    </Text>
                                    <Text style={{ color: "#422006", fontSize: 9.5, fontWeight: "800" }}>
                                      {L("82–87 OVR · نجم جاهز", "82–87 OVR · Ready Star")}
                                    </Text>
                                  </TouchableOpacity>
                                </View>
                              </View>
                            );
                          })()}

                          {/* Full Real Squad Roster Grouped by Role Order (CF -> Wingers -> Midfield -> Defense -> GK) */}
                          <View style={styles.devSection}>
                            <Text style={styles.devSectionTitle}>
                              {en
                                ? `👥 Squad Roster by Role (${onlineSquad.length} players) · Tap any player for Card`
                                : `👥 قائمة لاعبيك المرتبة حسب المراكز (${onlineSquad.length} لاعب) · اضغط على أي لاعب لعرض بطاقته`}
                            </Text>
                            {(() => {
                              const xiSet = new Set(onlineXI);
                              const grouped = ONLINE_ROLE_ORDER.map((role) => ({
                                role,
                                players: onlineSquad
                                  .filter((p) => getExactRole(p) === role)
                                  .sort((a, b) => {
                                    const aS = xiSet.has(a.id) ? 1 : 0;
                                    const bS = xiSet.has(b.id) ? 1 : 0;
                                    if (aS !== bS) return bS - aS;
                                    return b.ovr - a.ovr;
                                  }),
                              })).filter((g) => g.players.length > 0);

                              return grouped.map((group) => {
                                const roleColor = ROLE_COLORS[group.role] || "#38BDF8";
                                return (
                                  <View key={group.role} style={{ gap: 6, marginTop: 6 }}>
                                    <View style={styles.roleGroupHeader}>
                                      <Text style={styles.roleGroupCount}>{group.players.length}</Text>
                                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                                        <Text style={styles.roleGroupTitle}>
                                          {getRoleLabel(group.role)}
                                        </Text>
                                        <View style={[styles.rolePill, { backgroundColor: roleColor, minWidth: 32, paddingVertical: 2 }]}>
                                          <Text style={[styles.rolePillTxt, { fontSize: 9.5 }]}>{group.role}</Text>
                                        </View>
                                      </View>
                                    </View>
                                    {group.players.map((p) => {
                                      const isStarter = xiSet.has(p.id);
                                      const isMythic = Boolean(p.mythicTrait);
                                      const minVal = getMinPlayerValueM(p);
                                      const injRounds = Math.max(0, Number(p.injuredDays || 0));
                                      const isInjured = injRounds > 0;
                                      return (
                                        <TouchableOpacity
                                          key={p.id}
                                          activeOpacity={0.82}
                                          onPress={() => setInspectPlayer(p)}
                                          style={[
                                            styles.rosterRow,
                                            isMythic && {
                                              backgroundColor: "rgba(88,28,135,0.34)",
                                              borderColor: "rgba(245,196,81,0.68)",
                                              borderWidth: 1.4,
                                            },
                                            isInjured && {
                                              borderColor: "rgba(244,63,94,0.75)",
                                              borderWidth: 1.4,
                                            },
                                          ]}
                                        >
                                          <View style={{ gap: 4 }}>
                                            <TouchableOpacity
                                              onPress={(e) => {
                                                e.stopPropagation();
                                                setSellModalPlayer(p);
                                                setSellPriceInput(String(minVal));
                                              }}
                                              style={styles.sellListBtn}
                                            >
                                              <Text style={styles.sellListBtnTxt}>{L("💰 بيع", "💰 Sell")}</Text>
                                            </TouchableOpacity>
                                            {isInjured && (
                                              <TouchableOpacity
                                                onPress={(e) => {
                                                  e.stopPropagation();
                                                  handleHealOnlinePlayer(p.id, formatPlayerName(p.name), injRounds);
                                                }}
                                                style={[
                                                  styles.sellListBtn,
                                                  { backgroundColor: "rgba(16,185,129,0.22)", borderColor: "#34D399" },
                                                ]}
                                              >
                                                <Text style={[styles.sellListBtnTxt, { color: "#6EE7B7" }]}>
                                                  {L("💉 علاج", "💉 Heal")}
                                                </Text>
                                              </TouchableOpacity>
                                            )}
                                          </View>
                                          <View
                                            style={[
                                              styles.rosterOvrBox,
                                              isMythic && {
                                                backgroundColor: "rgba(245,196,81,0.25)",
                                                borderColor: "#F5C451",
                                              },
                                            ]}
                                          >
                                            <Text style={[styles.rosterOvrTxt, isMythic && { color: "#FDE68A" }]}>{p.ovr}</Text>
                                          </View>
                                          <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 6 }}>
                                            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                                              <Text style={[styles.rosterName, isMythic && { color: "#FDE68A" }]} numberOfLines={1}>
                                                {isMythic ? "👑 " : ""}
                                                {formatPlayerName(p.name)}
                                              </Text>
                                              <View style={[styles.rolePill, { backgroundColor: roleColor, minWidth: 28, paddingVertical: 2 }]}>
                                                <Text style={[styles.rolePillTxt, { fontSize: 9.5 }]}>{group.role}</Text>
                                              </View>
                                            </View>
                                            <Text style={styles.rosterMeta}>
                                              {isStarter ? L("⭐ أساسي", "⭐ Starter") : L("بديل", "Sub")} · {L(`عمر ${p.age}`, `Age ${p.age}`)} · {L("قيمة", "Val")} {"\u2066"}€{minVal}M{"\u2069"}
                                              {(p.goals || 0) > 0 ? ` · \u2066⚽ ${p.goals}\u2069` : ""}
                                              {(p.assists || 0) > 0 ? ` · \u2066🎯 ${p.assists}\u2069` : ""}
                                            </Text>
                                            {isInjured && (
                                              <Text style={{ color: "#FDA4AF", fontSize: 10.5, fontWeight: "800", marginTop: 2 }}>
                                                {L(
                                                  `🏥 مصاب (باقي ${injRounds} ${injRounds <= 2 ? "جولة" : "جولات"}) — يُعوَّض تلقائياً`,
                                                  `🏥 Injured (${injRounds}r left) — auto-subbed`
                                                )}
                                              </Text>
                                            )}
                                          </View>
                                          <PlayerAvatar
                                            name={p.name}
                                            nationality={p.nationality}
                                            ovr={p.ovr}
                                            jerseyColor={myClubTemplate?.primaryColor || "#1D4ED8"}
                                            jerseyAccent={myClubTemplate?.accentColor || "#F5C451"}
                                            size={42}
                                          />
                                        </TouchableOpacity>
                                      );
                                    })}
                                  </View>
                                );
                              });
                            })()}
                          </View>
                        </>
                      )}
                    </View>
                  )}

                  {/* ==================== SUB-TAB 3: EUROPEAN LEAGUES & UEFA CHAMPIONS LEAGUE ==================== */}
                  {worldSubTab === "leagues" && (
                    <View style={{ gap: 10 }}>
                      {/* Fixed-height European Leagues + UCL Pill Switcher */}
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={{ flexGrow: 0, flexShrink: 0 }}
                        contentContainerStyle={{ gap: 6, flexDirection: en ? "row" : "row-reverse", paddingVertical: 2 }}
                      >
                        {ONLINE_LEAGUE_TABS.map((lt) => {
                          const active = viewingLeague === lt.id;
                          const isUcl = lt.id === "ucl";
                          const enTabMap: Record<string, string> = {
                            ucl: "⭐ Champions League",
                            la_liga: "🇪🇸 La Liga",
                            premier_league: "🏴󠁧󠁢󠁥󠁮󠁧󠁿 Premier League",
                            serie_a: "🇮🇹 Serie A",
                            bundesliga: "🇩🇪 Bundesliga",
                            ligue_1: "🇫🇷 Ligue 1",
                          };
                          return (
                            <TouchableOpacity
                              key={lt.id}
                              onPress={() => switchViewingLeague(lt.id)}
                              style={[
                                styles.leagueChip,
                                isUcl && { borderColor: "#60A5FA" },
                                active && (isUcl ? styles.uclChipActive : styles.leagueChipActive),
                              ]}
                            >
                              <Text style={[styles.leagueChipTxt, active && { color: "#FFFFFF" }]}>
                                {en ? (enTabMap[lt.id] || lt.label) : lt.label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>

                      {/* Defending Champion / Previous Season Champions Banner */}
                      {worldDetails.hallOfFame && worldDetails.hallOfFame.length > 0 && (() => {
                        const latestHof = worldDetails.hallOfFame[0];
                        const parsedChamps = parseLeagueChampions(latestHof.league_champions_json, en);
                        const matchKeyMap: Record<string, string> = {
                          la_liga: en ? "La Liga" : "الإسباني",
                          premier_league: en ? "Premier League" : "الإنجليزي",
                          serie_a: en ? "Serie A" : "الإيطالي",
                          bundesliga: en ? "Bundesliga" : "الألماني",
                          ligue_1: en ? "Ligue 1" : "الفرنسي",
                        };
                        const defendingChamp =
                          viewingLeague === "ucl"
                            ? latestHof.ucl_champion_club
                            : parsedChamps.find((c) => c.league.includes(matchKeyMap[viewingLeague] || "___"))?.club;
                        return (
                          <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => setSeasonSummaryHof(latestHof)}
                            style={{
                              backgroundColor: "rgba(245,196,81,0.11)",
                              borderWidth: 1,
                              borderColor: "rgba(245,196,81,0.42)",
                              borderRadius: 12,
                              paddingHorizontal: 11,
                              paddingVertical: 8,
                              flexDirection: en ? "row" : "row-reverse",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 8,
                            }}
                          >
                            <View style={{ flex: 1, alignItems: en ? "flex-start" : "flex-end" }}>
                              <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 11 }}>
                                {L(
                                  `🏆 حامل اللقب (الموسم #${latestHof.season})`,
                                  `🏆 Defending Champion (Season #${latestHof.season})`
                                )}
                              </Text>
                              <Text style={{ color: "#F8FAFC", fontWeight: "900", fontSize: 12.5, marginTop: 1 }} numberOfLines={1}>
                                {defendingChamp
                                  ? onlineClubName(defendingChamp)
                                  : L("عرض أبطال الموسم السابق", "View Previous Season Champions")}
                              </Text>
                            </View>
                            <View
                              style={{
                                backgroundColor: "rgba(245,196,81,0.22)",
                                borderRadius: 9,
                                paddingHorizontal: 9,
                                paddingVertical: 5,
                              }}
                            >
                              <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 10.5 }}>
                                {L("كل الأبطال 🏛️", "All Winners 🏛️")}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        );
                      })()}

                      {/* UEFA CHAMPIONS LEAGUE — REAL 36-CLUB SWISS FORMAT + KNOCKOUT BRACKET */}
                      {viewingLeague === "ucl" ? (() => {
                        const uclList = worldDetails.uclFixtures || [];
                        const uclTable = worldDetails.uclStandings || [];
                        const isSwiss = uclTable.length > 0;
                        const stages: { key: string; title: string; round: number }[] = isSwiss
                          ? [
                              { key: "ucl_final", title: L("🏆 النهائي الكبير (جولة 37)", "🏆 Grand Final (Round 37)"), round: 37 },
                              { key: "ucl_sf", title: L("🔥 نصف النهائي (جولة 35)", "🔥 Semi-Finals (Round 35)"), round: 35 },
                              { key: "ucl_qf", title: L("⚡ ربع النهائي (جولة 33)", "⚡ Quarter-Finals (Round 33)"), round: 33 },
                              { key: "ucl_r16", title: L("⭐ دور الـ 16 (جولة 30)", "⭐ Round of 16 (Round 30)"), round: 30 },
                              { key: "ucl_po", title: L("⚔️ الملحق الإقصائي 9–24 (جولة 27)", "⚔️ Knockout Play-offs 9–24 (Round 27)"), round: 27 },
                            ]
                          : [
                              { key: "ucl_final", title: L("🏆 النهائي الكبير (جولة 36)", "🏆 Grand Final (Round 36)"), round: 36 },
                              { key: "ucl_sf", title: L("🔥 نصف النهائي (جولة 28)", "🔥 Semi-Finals (Round 28)"), round: 28 },
                              { key: "ucl_qf", title: L("⚡ ربع النهائي (جولة 20)", "⚡ Quarter-Finals (Round 20)"), round: 20 },
                              { key: "ucl_r16", title: L("⭐ دور الـ 16 (جولة 10)", "⭐ Round of 16 (Round 10)"), round: 10 },
                            ];
                        return (
                          <View style={{ gap: 10 }}>
                            <LinearGradient colors={["#172554", "#090E1D"]} style={styles.uclHero}>
                              <Text style={styles.uclHeroTitle}>
                                {L(
                                  `⭐ دوري أبطال أوروبا${isSwiss ? " (36 نادياً)" : ""} · موسم #${worldDetails.world.current_season}`,
                                  `⭐ UEFA Champions League${isSwiss ? " (36 Clubs)" : ""} · Season #${worldDetails.world.current_season}`
                                )}
                              </Text>
                              <Text style={styles.uclHeroSub}>
                                {isSwiss
                                  ? L(
                                      "النظام الحقيقي: Top 4 من الدوريات الـ 5 الكبرى (20) + 16 عملاقاً أوروبياً · 8 جولات دوري موحّد ← الملحق (9–24) ← الإقصائيات!",
                                      "Real Format: Top 4 from Big-5 Leagues (20) + 16 European Giants · 8-Matchday League Phase → Play-offs (9–24) → Knockouts!"
                                    )
                                  : L(
                                      "أقوى 16 نادياً من الدوريات الأوروبية الخمس الكبرى يتنافسون على الكأس ذات الأذنين (\u2066€40M\u2069 للبطل) — النظام الجديد (36 نادياً) ينطلق تلقائياً من الموسم القادم!",
                                      "Top 16 clubs battle for the trophy (€40M champion prize) — New 36-club Swiss format starts automatically next season!"
                                    )}
                              </Text>
                            </LinearGradient>

                            {isSwiss && (
                              <View style={{ gap: 6 }}>
                                <View style={styles.sectionHeader}>
                                  <Text style={styles.fixtureSub}>
                                    {L("🟢 1–8 دور الـ16 · 🟡 9–24 ملحق · 🔴 25–36 خروج", "🟢 1–8 R16 · 🟡 9–24 Play-offs · 🔴 25–36 Out")}
                                  </Text>
                                  <Text style={styles.uclStageTitle}>
                                    {L("📊 الدوري الموحّد (36 نادياً · 8 جولات)", "📊 League Phase Table (36 Clubs)")}
                                  </Text>
                                </View>
                                {uclTable.map((row, idx) => {
                                  const rank = idx + 1;
                                  const isMe = myClaimedClub?.club_id === row.club_id;
                                  const zoneColor = rank <= 8 ? "#34D399" : rank <= 24 ? "#F5C451" : "#F43F5E";
                                  return (
                                    <View
                                      key={row.club_id}
                                      style={[
                                        styles.standingRow,
                                        { borderLeftWidth: 3, borderLeftColor: zoneColor },
                                        isMe && styles.standingRowMe,
                                      ]}
                                    >
                                      <Text style={[styles.standingPts, { color: zoneColor }]}>
                                        {row.points} {L("نق", "pts")}
                                      </Text>
                                      <Text style={styles.standingStat}>
                                        {en
                                          ? `${row.played}P · ${row.won}W · ${row.gd >= 0 ? `+${row.gd}` : row.gd}`
                                          : `${row.played}ل · ${row.won}ف · ${row.gd >= 0 ? `+${row.gd}` : row.gd}`}
                                      </Text>
                                      <View style={{ flex: 1, alignItems: "flex-end" }}>
                                        <Text style={styles.standingClub} numberOfLines={1}>
                                          #{rank} {onlineClubName(row.club_name_ar, row.club_id)} {isMe ? L("(أنت)", "(You)") : ""}
                                        </Text>
                                      </View>
                                    </View>
                                  );
                                })}
                              </View>
                            )}

                            {stages.map((st) => {
                              const items = uclList.filter((f) => f.competition === st.key);
                              if (items.length === 0) {
                                return (
                                  <View key={st.key} style={styles.uclLockedStage}>
                                    <Text style={styles.uclStageTitle}>{st.title}</Text>
                                    <Text style={styles.fixtureSub}>
                                      {L("يتحدد المتأهلون تلقائياً بعد انتهاء الدور السابق", "Qualifiers are determined automatically after the previous round")}
                                    </Text>
                                  </View>
                                );
                              }
                              return (
                                <View key={st.key} style={{ gap: 6 }}>
                                  <Text style={styles.uclStageTitle}>{st.title}</Text>
                                  {items.map((fx) => (
                                    <View key={fx.id} style={styles.uclMatchCard}>
                                      <View style={styles.fixtureRow}>
                                        <Text style={styles.fixtureTeam}>{onlineClubName(fx.away_club_name, fx.away_club_id)}</Text>
                                        {fx.played ? (
                                          <View style={[styles.scoreBadge, { borderColor: "#60A5FA", backgroundColor: "rgba(59,130,246,0.22)" }]}>
                                            <Text style={[styles.scoreTxt, { color: "#BFDBFE" }]}>
                                              {fx.away_goals} - {fx.home_goals}
                                            </Text>
                                          </View>
                                        ) : (
                                          <Text style={[styles.roundTag, { color: "#93C5FD" }]}>{L(`جولة ${fx.round}`, `R${fx.round}`)}</Text>
                                        )}
                                        <Text style={styles.fixtureTeam}>{onlineClubName(fx.home_club_name, fx.home_club_id)}</Text>
                                      </View>
                                      {fx.played && fx.summary ? (
                                        <Text style={styles.fixtureSub}>{fx.summary}</Text>
                                      ) : null}
                                    </View>
                                  ))}
                                </View>
                              );
                            })}
                          </View>
                        );
                      })() : (
                        /* REAL EUROPEAN LEAGUE STANDINGS TABLE */
                        <View style={{ gap: 7 }}>
                          <View style={styles.sectionHeader}>
                            {!myClaimedClub ? (
                              <TouchableOpacity
                                onPress={() => {
                                  if (ONLINE_BIG5_IDS.includes(viewingLeague as LeagueId)) {
                                    setClaimLeagueId(viewingLeague as LeagueId);
                                  }
                                  setWorldSubTab("claim");
                                }}
                                style={styles.refreshBtn}
                              >
                                <Text style={styles.refreshBtnTxt}>{L("✍️ احجز نادياً", "✍️ Claim Club")}</Text>
                              </TouchableOpacity>
                            ) : (
                              <Text style={styles.fixtureSub}>{L("🟢 أبطال (\u2066Top 4\u2069) · 🔴 هبوط", "🟢 Top 4 UCL · 🔴 Relegation")}</Text>
                            )}
                            <Text style={styles.sectionMiniTitle}>
                              {en
                                ? `${viewingLeague.replace("_", " ").toUpperCase()} (${worldDetails.clubs.length} Clubs)`
                                : `${LEAGUE_LABELS_AR[viewingLeague] || "الدوري"} (${worldDetails.clubs.length} نادٍ)`}
                            </Text>
                          </View>

                          {worldDetails.clubs.map((c, idx) => {
                            const isMe = c.user_id === auth.user.id;
                            const isUclZone = idx < 4;
                            const isRelZone = idx >= worldDetails.clubs.length - 3;
                            const gd = c.gf - c.ga;
                            const formArr = c.form || [];
                            return (
                              <TouchableOpacity
                                key={c.id}
                                activeOpacity={0.8}
                                onPress={() => handleOpenPresidentProfile(c.id)}
                                style={[
                                  styles.standingRow,
                                  isUclZone && styles.standingUclBorder,
                                  isRelZone && styles.standingRelBorder,
                                  isMe && styles.standingRowMe,
                                ]}
                              >
                                <View style={{ alignItems: "flex-start", gap: 3 }}>
                                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                                    <Text style={styles.standingPts}>{c.points} {L("نق", "pts")}</Text>
                                    <Text style={styles.standingStat}>
                                      {en
                                        ? `${c.played}P · ${c.won}W · ${gd >= 0 ? `+${gd}` : gd}`
                                        : `${c.played}ل · ${c.won}ف · ${gd >= 0 ? `+${gd}` : gd}`}
                                    </Text>
                                  </View>
                                  {formArr.length > 0 && (
                                    <View style={{ flexDirection: "row", gap: 3 }}>
                                      {formArr.map((resChar, fi) => {
                                        const bg =
                                          resChar === "W"
                                            ? "#10B981"
                                            : resChar === "D"
                                            ? "#F59E0B"
                                            : "#EF4444";
                                        return (
                                          <View
                                            key={`${c.id}_f_${fi}`}
                                            style={{
                                              width: 14,
                                              height: 14,
                                              borderRadius: 4,
                                              backgroundColor: bg,
                                              alignItems: "center",
                                              justifyContent: "center",
                                            }}
                                          >
                                            <Text style={{ color: "#070B14", fontSize: 8.5, fontWeight: "900" }}>
                                              {resChar}
                                            </Text>
                                          </View>
                                        );
                                      })}
                                    </View>
                                  )}
                                </View>
                                <View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 7, marginLeft: 6 }}>
                                  <View style={{ flex: 1, alignItems: "flex-end" }}>
                                    <Text style={styles.standingClub} numberOfLines={1}>
                                      #{idx + 1} {onlineClubName(c.club_name_ar, c.club_id)} {isMe ? L("(أنت)", "(You)") : ""}
                                    </Text>
                                    <Text style={styles.standingOwner} numberOfLines={1}>
                                      {c.owner_is_dev
                                        ? "👑 "
                                        : c.is_ai
                                        ? "🤖 "
                                        : c.president_rank
                                        ? `${c.president_rank.emoji} `
                                        : "👤 "}
                                      {translateOnlineText(c.owner_name).replace(/\s*🤖\s*/g, "").trim()}
                                      {" · "}{"\u2066"}OVR {c.ovr}{"\u2069"} · {"\u2066"}€{Math.round(c.budget_m)}M{"\u2069"}
                                    </Text>
                                  </View>
                                  {renderClubCrest(c.club_id, c.club_name_ar, 26)}
                                </View>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      )}
                    </View>
                  )}

                  {/* ==================== SUB-TAB 4: LIVE AUCTIONS & P2P MARKET ==================== */}
                  {worldSubTab === "auctions" && (
                    <View style={{ gap: 10 }}>
                      {/* 3-Tab Switcher: Dev Mythic Auctions vs P2P Presidents Market vs Free Agents */}
                      <View style={styles.marketSubRow}>
                        <TouchableOpacity
                          onPress={() => {
                            setMarketSubTab("free");
                            refreshMarket();
                          }}
                          style={[styles.marketSubBtn, marketSubTab === "free" && styles.marketSubBtnActive]}
                        >
                          <Text style={[styles.marketSubTxt, marketSubTab === "free" && styles.marketSubTxtActive]}>
                            {L(`🆓 الأحرار (${marketData?.freeAgents?.length ?? 0})`, `🆓 Free (${marketData?.freeAgents?.length ?? 0})`)}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => {
                            setMarketSubTab("p2p");
                            refreshMarket();
                          }}
                          style={[styles.marketSubBtn, marketSubTab === "p2p" && styles.marketSubBtnActive]}
                        >
                          <Text style={[styles.marketSubTxt, marketSubTab === "p2p" && styles.marketSubTxtActive]}>
                            {L(`🤝 الرؤساء (${marketData?.listings.length ?? 0})`, `🤝 P2P (${marketData?.listings.length ?? 0})`)}
                            {(marketData?.incomingOffers.length ?? 0) > 0 ? ` · 📩${marketData?.incomingOffers.length}` : ""}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setMarketSubTab("auctions")}
                          style={[styles.marketSubBtn, marketSubTab === "auctions" && styles.marketSubBtnActive]}
                        >
                          <Text style={[styles.marketSubTxt, marketSubTab === "auctions" && styles.marketSubTxtActive]}>
                            {L(`🔨 المزاد (${worldDetails.auctions.length})`, `🔨 Auctions (${worldDetails.auctions.length})`)}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      {marketSubTab === "free" ? (
                        <View style={{ gap: 8 }}>
                          <View style={styles.claimedBanner}>
                            <Text style={styles.claimedBannerTxt}>
                              {L(
                                "🆓 سوق الأحرار يتجدد تلقائياً بكل المراكز + أي لاعب يبيعه رئيس للبنك — التعاقد بالسعر الحقيقي + 10% (اضغط على اللاعب لبطاقته)!",
                                "🆓 Auto-stocked Free Agents covering all roles + players released to the bank — Sign at true value + 10% (tap player to view card)!"
                              )}
                            </Text>
                          </View>
                          <View style={{ flexDirection: en ? "row" : "row-reverse", flexWrap: "wrap", gap: 6 }}>
                            {([
                              { id: "ALL" as const, label: L("🌟 الكل", "🌟 All") },
                              { id: "FWD" as const, label: L("⚽ هجوم", "⚽ FWD") },
                              { id: "MID" as const, label: L("🎯 وسط", "🎯 MID") },
                              { id: "DEF" as const, label: L("🛡️ دفاع", "🛡️ DEF") },
                              { id: "GK" as const, label: L("🧤 حراس", "🧤 GK") },
                            ]).map((f) => (
                              <TouchableOpacity
                                key={f.id}
                                onPress={() => setFreeAgentPosFilter(f.id)}
                                style={[
                                  styles.leagueChip,
                                  freeAgentPosFilter === f.id && styles.leagueChipActive,
                                ]}
                              >
                                <Text style={styles.leagueChipTxt}>{f.label}</Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                          {(() => {
                            const filteredFAs = (marketData?.freeAgents || []).filter((fa) => {
                              if (freeAgentPosFilter === "ALL") return true;
                              try {
                                const p = JSON.parse(fa.player_json);
                                return p?.position === freeAgentPosFilter;
                              } catch {
                                return false;
                              }
                            });
                            if (filteredFAs.length === 0) {
                              return (
                                <Text style={styles.emptyTxt}>
                                  {L(
                                    "لا يوجد لاعبون أحرار في هذا المركز حالياً — جرّب فلتر الكل أو استخدم 🕵️ كشّاف المركز في ناديك!",
                                    "No free agents in this position right now — try All or use 🕵️ Position Scout in your Squad!"
                                  )}
                                </Text>
                              );
                            }
                            return filteredFAs.map((fa) => {
                              let pl: Player | null = null;
                              try {
                                pl = JSON.parse(fa.player_json);
                              } catch {}
                              if (!pl) return null;
                              const isSigning = signingFreeAgentId === fa.id;
                              const canAfford =
                                Boolean(myClaimedClub) &&
                                Number(myClaimedClub?.budget_m || 0) >= Number(fa.price_m) &&
                                Number(myClaimedClub?.budget_m || 0) >= 0;
                              return (
                                <View key={fa.id} style={styles.facilityRow}>
                                  <TouchableOpacity
                                    disabled={!canAfford || Boolean(signingFreeAgentId)}
                                    onPress={() => handleSignFreeAgent(fa.id)}
                                    style={[
                                      styles.facUpgradeBtn,
                                      (!canAfford || Boolean(signingFreeAgentId)) && { opacity: 0.45 },
                                    ]}
                                  >
                                    <Text style={styles.facUpgradeTxt}>
                                      {isSigning ? "..." : `✍️ €${fa.price_m}M`}
                                    </Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    onPress={() => setInspectPlayer(pl)}
                                    style={{ flex: 1, alignItems: "flex-end", marginLeft: 8 }}
                                  >
                                    <Text style={styles.rosterName}>
                                      {formatPlayerName(pl.name)} · {pl.ovr} OVR ({getExactRole(pl)})
                                    </Text>
                                    <Text style={styles.rosterMeta}>
                                      {en
                                        ? `Age ${pl.age} · Value €${fa.true_value_m}M (+10%) · ${onlineClubName(fa.released_by_club)}`
                                        : `عمر ${pl.age} · القيمة الحقيقية €${fa.true_value_m}M (+10%) · ${onlineClubName(fa.released_by_club)}`}
                                    </Text>
                                  </TouchableOpacity>
                                </View>
                              );
                            });
                          })()}
                        </View>
                      ) : marketSubTab === "auctions" ? (
                        <>
                          <View style={styles.claimedBanner}>
                            <Text style={styles.claimedBannerTxt}>
                              {L(
                                "🔨 الفائز بالمزاد ينضم اللاعب فوراً إلى تشكيلته الحقيقية ويسجل له الأهداف!",
                                "🔨 Auction winners receive the Legend directly into their squad immediately!"
                              )}
                            </Text>
                          </View>
                          {worldDetails.auctions.length === 0 ? (
                            <Text style={styles.emptyTxt}>
                              {L(
                                "لا توجد مزادات نشطة حالياً — ترقّب نزول نجوم جدد من إدارة اللعبة 👑",
                                "No active auctions right now — a new Mythic Legend drops every 2 hours! 👑"
                              )}
                            </Text>
                          ) : (
                            worldDetails.auctions.map((auc) => {
                              const nextMin = Math.round((Number(auc.current_bid_m) + 5) * 10) / 10;
                              const nextJump = Math.round((Number(auc.current_bid_m) + 15) * 10) / 10;
                              const minsLeft = Math.max(0, Math.ceil((new Date(auc.ends_at).getTime() - Date.now()) / 60000));
                              const cleanName = auc.player_name.replace(/\s*\([^)]*\)\s*/g, "").trim();
                              const posNorm: PlayerPosition =
                                auc.position === "GK" || auc.position === "DEF" || auc.position === "MID" || auc.position === "FWD"
                                  ? auc.position
                                  : "FWD";
                              const openAuctionCard = () => {
                                setInspectPlayer({
                                  id: auc.id,
                                  name: cleanName,
                                  position: posNorm,
                                  age: Number(auc.age) || 24,
                                  ovr: Number(auc.ovr) || 88,
                                  valueM: Number(auc.current_bid_m) || 50,
                                  wageK: Math.max(45, Math.round((Number(auc.current_bid_m) || 50) * 2.4)),
                                  nationality: L("عالمي", "World"),
                                  goals: 0,
                                  assists: 0,
                                  fitness: 100,
                                  injuredDays: 0,
                                  mythicTrait: (auc.mythic_trait || undefined) as MythicTraitId | undefined,
                                });
                              };
                              const isMythicAuc = Boolean(auc.mythic_trait);
                              const isSuperstarAuc = !isMythicAuc && Number(auc.ovr) >= 90;
                              const cardColors: [string, string, string] = isMythicAuc
                                ? ["#3B0764", "#1E1B4B", "#090D1F"]
                                : isSuperstarAuc
                                ? ["#451A03", "#1C1917", "#090D1F"]
                                : ["#172554", "#0F172A", "#090D1F"];
                              const cardBorder = isMythicAuc
                                ? "#F5C451"
                                : isSuperstarAuc
                                ? "rgba(245,196,81,0.75)"
                                : "rgba(56,189,248,0.55)";
                              const traitObj = auc.mythic_trait
                                ? MYTHIC_TRAITS.find((mt) => mt.id === auc.mythic_trait)
                                : null;
                              return (
                                <LinearGradient
                                  key={auc.id}
                                  colors={cardColors}
                                  start={{ x: 0, y: 0 }}
                                  end={{ x: 1, y: 1 }}
                                  style={[
                                    styles.auctionCard,
                                    {
                                      borderWidth: isMythicAuc ? 1.8 : 1.2,
                                      borderColor: cardBorder,
                                      borderRadius: 16,
                                      overflow: "hidden",
                                    },
                                  ]}
                                >
                                  <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={openAuctionCard}
                                    style={styles.auctionTop}
                                  >
                                    {/* EA FC Shield OVR + Position Badge */}
                                    <LinearGradient
                                      colors={isMythicAuc ? ["#F5C451", "#B45309"] : isSuperstarAuc ? ["#FDE68A", "#CA8A04"] : ["#38BDF8", "#1D4ED8"]}
                                      style={{
                                        width: 48,
                                        paddingVertical: 6,
                                        borderRadius: 12,
                                        borderBottomLeftRadius: 20,
                                        borderBottomRightRadius: 20,
                                        alignItems: "center",
                                        justifyContent: "center",
                                        borderWidth: 1.2,
                                        borderColor: "rgba(255,255,255,0.45)",
                                      }}
                                    >
                                      <Text style={{ color: "#090B10", fontWeight: "900", fontSize: 18, lineHeight: 20 }}>
                                        {auc.ovr}
                                      </Text>
                                      <Text style={{ color: "#090B10", fontWeight: "900", fontSize: 9.5, letterSpacing: 0.4 }}>
                                        {auc.exact_role || auc.position}
                                      </Text>
                                    </LinearGradient>
                                    <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 9, gap: 2 }}>
                                      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                                        {traitObj && (
                                          <View
                                            style={{
                                              backgroundColor: "rgba(245,196,81,0.2)",
                                              borderWidth: 1,
                                              borderColor: "rgba(245,196,81,0.65)",
                                              paddingHorizontal: 6,
                                              paddingVertical: 2,
                                              borderRadius: 7,
                                            }}
                                          >
                                            <Text style={{ color: "#FDE68A", fontSize: 9.5, fontWeight: "900" }}>
                                              {traitObj.emoji} {traitObj.label}
                                            </Text>
                                          </View>
                                        )}
                                        <Text style={[styles.auctionPlayer, isMythicAuc && { color: "#FDE68A" }]} numberOfLines={1}>
                                          {cleanName}
                                        </Text>
                                      </View>
                                      <Text style={styles.auctionMeta}>
                                        {en
                                          ? `${auc.position} · Age ${auc.age} · ⏱️ ${minsLeft}m left · Top Bid: ${auc.highest_bidder_name || "None"}`
                                          : `\u2066${auc.position}\u2069 · العمر ${auc.age} · ⏱️ متبقي ${minsLeft} دقيقة · أعلى مزايد: ${auc.highest_bidder_name || "لا يوجد بعد"}`}
                                      </Text>
                                      <Text style={styles.auctionCardHint}>
                                        {L("🃏 اضغط لعرض البطاقة والمهارات", "🃏 Tap to view Card & Skills")}{isMythicAuc ? L(" · 👑 أسطوري", " · 👑 Mythic") : ""}
                                      </Text>
                                    </View>
                                    <View
                                      style={{
                                        borderRadius: 28,
                                        padding: 2,
                                        borderWidth: isMythicAuc ? 2 : 1,
                                        borderColor: cardBorder,
                                      }}
                                    >
                                      <PlayerAvatar
                                        name={cleanName}
                                        ovr={auc.ovr}
                                        size={50}
                                      />
                                    </View>
                                  </TouchableOpacity>
                                  <View style={styles.auctionFooter}>
                                    {auth?.user?.id && auc.highest_bidder_id === auth.user.id ? (
                                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                                        <TouchableOpacity
                                          onPress={() => handleCancelBid(auc.id, cleanName, Number(auc.current_bid_m))}
                                          style={[styles.bidBtn, { backgroundColor: "#E11D48" }]}
                                        >
                                          <Text style={[styles.bidBtnTxt, { color: "#FFF" }]}>
                                            {L("❌ إلغاء المزايدة", "❌ Cancel Bid")}
                                          </Text>
                                        </TouchableOpacity>
                                        <View
                                          style={{
                                            paddingHorizontal: 8,
                                            paddingVertical: 5,
                                            borderRadius: 8,
                                            backgroundColor: "rgba(16,185,129,0.2)",
                                            borderWidth: 1,
                                            borderColor: "rgba(52,211,153,0.45)",
                                          }}
                                        >
                                          <Text style={{ color: "#34D399", fontSize: 11, fontWeight: "800" }}>
                                            {L("✅ أعلى مزايد", "✅ Top Bidder")}
                                          </Text>
                                        </View>
                                      </View>
                                    ) : (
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
                                    )}
                                    <Text style={styles.auctionPrice}>€{auc.current_bid_m}M</Text>
                                  </View>
                                </LinearGradient>
                              );
                            })
                          )}
                        </>
                      ) : (
                        <>
                          <View style={styles.claimedBanner}>
                            <Text style={styles.claimedBannerTxt}>
                              {L(
                                "🤝 سوق الرؤساء المفتوح: اعرض لاعبيك من تبويب «التشكيلة» (ممنوع البيع تحت السعر الحقيقي، ومسموح بأي سعر أعلى!)",
                                "🤝 Open Presidents Market: List your players from the Squad tab (cannot sell below true value, any higher price allowed!)"
                              )}
                            </Text>
                          </View>

                          {/* Incoming Trade / Buy Offers */}
                          {(marketData?.incomingOffers.length ?? 0) > 0 && (
                            <View style={styles.devSection}>
                              <Text style={styles.devSectionTitle}>
                                {L(`📩 عروض تفاوض واردة إليك (${marketData!.incomingOffers.length})`, `📩 Incoming Offers (${marketData!.incomingOffers.length})`)}
                              </Text>
                              {marketData!.incomingOffers.map((off) => {
                                let targetPl: Player | null = null;
                                let offeredPl: Player | null = null;
                                try { targetPl = JSON.parse(off.target_player_json); } catch {}
                                try { if (off.offered_player_json) offeredPl = JSON.parse(off.offered_player_json); } catch {}
                                return (
                                  <View key={off.id} style={styles.offerCard}>
                                    <Text style={styles.offerTitle}>
                                      {L("من", "From")} {onlineClubName(off.from_club_name)} ({off.from_owner_name})
                                    </Text>
                                    <Text style={styles.offerBody}>
                                      {L("يطلب:", "Wants:")} {targetPl?.name || L("لاعب", "Player")} ({targetPl?.ovr || "--"} OVR)
                                    </Text>
                                    <Text style={styles.offerMeta}>
                                      {L("يعرض عليك:", "Offers:")} {offeredPl ? `🔄 ${offeredPl.name} (${offeredPl.ovr} OVR)` : ""}
                                      {offeredPl && Number(off.cash_m) > 0 ? " + " : ""}
                                      {Number(off.cash_m) > 0 ? `💰 €${off.cash_m}M` : ""}
                                    </Text>
                                    <View style={{ flexDirection: en ? "row" : "row-reverse", gap: 8, marginTop: 6 }}>
                                      <TouchableOpacity
                                        onPress={() => handleRespondOffer(off.id, "accept")}
                                        style={styles.acceptOfferBtn}
                                      >
                                        <Text style={styles.acceptOfferTxt}>{L("✅ قبول الصفقة", "✅ Accept Deal")}</Text>
                                      </TouchableOpacity>
                                      <TouchableOpacity
                                        onPress={() => handleRespondOffer(off.id, "reject")}
                                        style={styles.rejectOfferBtn}
                                      >
                                        <Text style={styles.rejectOfferTxt}>{L("❌ رفض", "❌ Reject")}</Text>
                                      </TouchableOpacity>
                                    </View>
                                  </View>
                                );
                              })}
                            </View>
                          )}

                          {/* Active P2P Listings */}
                          {(marketData?.listings.length ?? 0) === 0 ? (
                            <Text style={styles.emptyTxt}>
                              {L(
                                "لا يوجد لاعبون معروضون للبيع حالياً — ادخل «التشكيلة» واضغط 💰 بيع على أي لاعب لعرضه هنا!",
                                "No players listed for sale right now — go to Squad and tap 💰 Sell on any player to list them here!"
                              )}
                            </Text>
                          ) : (
                            marketData!.listings.map((lst) => {
                              let pl: Player | null = null;
                              try { pl = JSON.parse(lst.player_json); } catch {}
                              if (!pl) return null;
                              const isMine = auth?.user.id === lst.seller_user_id;
                              return (
                                <LinearGradient key={lst.id} colors={["#0F1D36", "#0B1222"]} style={styles.auctionCard}>
                                  <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => setInspectPlayer(pl)}
                                    style={styles.auctionTop}
                                  >
                                    <View style={styles.ovrBadge}>
                                      <Text style={styles.ovrBadgeTxt}>{pl.ovr}</Text>
                                    </View>
                                    <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 8 }}>
                                      <Text style={styles.auctionPlayer}>
                                        {pl.mythicTrait ? "👑 " : ""}
                                        {formatPlayerName(pl.name)}
                                      </Text>
                                      <Text style={styles.auctionMeta}>
                                        {getExactRole(pl)} · {L(`عمر ${pl.age}`, `Age ${pl.age}`)} · {L("البائع:", "Seller:")} {onlineClubName(lst.seller_club_name)} ({lst.seller_owner_name})
                                      </Text>
                                      <Text style={styles.auctionCardHint}>
                                        {L(`القيمة الحقيقية: €${lst.min_value_m}M · 🃏 اضغط لعرض البطاقة`, `True Value: €${lst.min_value_m}M · 🃏 Tap to view card`)}
                                      </Text>
                                    </View>
                                    <PlayerAvatar name={pl.name} nationality={pl.nationality} ovr={pl.ovr} size={46} />
                                  </TouchableOpacity>
                                  <View style={styles.auctionFooter}>
                                    {isMine ? (
                                      <TouchableOpacity
                                        onPress={() => handleCancelListing(lst.id)}
                                        style={styles.rejectOfferBtn}
                                      >
                                        <Text style={styles.rejectOfferTxt}>{L("❌ سحب من السوق", "❌ Remove Listing")}</Text>
                                      </TouchableOpacity>
                                    ) : (
                                      <View style={{ flexDirection: "row", gap: 6 }}>
                                        <TouchableOpacity
                                          onPress={() => handleBuyListing(lst)}
                                          style={styles.bidBtn}
                                        >
                                          <Text style={styles.bidBtnTxt}>{L(`💰 شراء €${lst.asking_price_m}M`, `💰 Buy €${lst.asking_price_m}M`)}</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                          onPress={() => {
                                            setOfferModalListing(lst);
                                            setOfferSwapPlayerId(null);
                                            setOfferCashInput(String(lst.min_value_m));
                                          }}
                                          style={[styles.bidBtn, { backgroundColor: "#38BDF8" }]}
                                        >
                                          <Text style={styles.bidBtnTxt}>{L("🔄 تبادل/عرض", "🔄 Swap/Offer")}</Text>
                                        </TouchableOpacity>
                                      </View>
                                    )}
                                    <Text style={styles.auctionPrice}>€{lst.asking_price_m}M</Text>
                                  </View>
                                </LinearGradient>
                              );
                            })
                          )}
                        </>
                      )}
                    </View>
                  )}

                  {/* ==================== SUB-TAB 5: GLOBAL CHAT & NEWS FEED ==================== */}
                  {worldSubTab === "chat" && (() => {
                    const fallbackChat = worldDetails.feed.filter((f) => f.kind === "chat" || f.id.startsWith("chat_"));
                    const chatMessages = liveChatMessages.length > 0 ? liveChatMessages : fallbackChat;
                    const newsItems = worldDetails.feed.filter((f) => f.kind !== "chat" && !f.id.startsWith("chat_"));
                    const shownList = chatSubTab === "chat" ? chatMessages : newsItems;
                    return (
                      <View style={{ gap: 10 }}>
                        <View style={styles.marketSubRow}>
                          <TouchableOpacity
                            onPress={() => setChatSubTab("news")}
                            style={[styles.marketSubBtn, chatSubTab === "news" && styles.marketSubBtnActive]}
                          >
                            <Text style={[styles.marketSubTxt, chatSubTab === "news" && styles.marketSubTxtActive]}>
                              {L(`📰 أخبار السيرفر (${newsItems.length})`, `📰 Server News (${newsItems.length})`)}
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => setChatSubTab("chat")}
                            style={[styles.marketSubBtn, chatSubTab === "chat" && styles.marketSubBtnActive]}
                          >
                            <Text style={[styles.marketSubTxt, chatSubTab === "chat" && styles.marketSubTxtActive]}>
                              {L(`💬 الدردشة العامة (${chatMessages.length})`, `💬 Global Chat (${chatMessages.length})`)}
                            </Text>
                          </TouchableOpacity>
                        </View>

                        {!myClaimedClub && (
                          <TouchableOpacity onPress={() => setWorldSubTab("claim")} style={styles.primaryBtn}>
                            <Text style={styles.primaryBtnTxt}>
                              {L("✍️ لم تحجز ناديك بعد — اختر ناديك الأوروبي الآن", "✍️ No club yet — Claim your European club now")}
                            </Text>
                          </TouchableOpacity>
                        )}

                        {chatSubTab === "chat" && (
                          <View style={styles.chatInputRow}>
                            <TouchableOpacity onPress={handleSendChat} style={styles.sendBtn}>
                              <Text style={styles.sendBtnTxt}>{L("إرسال", "Send")}</Text>
                            </TouchableOpacity>
                            <TextInput
                              value={chatText}
                              onChangeText={setChatText}
                              onSubmitEditing={handleSendChat}
                              placeholder={L("تحدث مع جميع الرؤساء في الدردشة العامة...", "Chat with all presidents in Global Chat...")}
                              placeholderTextColor="#64748B"
                              style={[styles.input, en && { textAlign: "left" }, { flex: 1, marginBottom: 0 }]}
                            />
                          </View>
                        )}

                        {shownList.length === 0 ? (
                          <Text style={styles.emptyTxt}>
                            {chatSubTab === "chat"
                              ? L("لا توجد رسائل بعد — ابدأ المحادثة مع الرؤساء الآن! 💬", "No messages yet — start chatting with presidents! 💬")
                              : L("لا توجد أخبار بعد في السيرفر.", "No server news yet.")}
                          </Text>
                        ) : (
                          shownList.map((f) => {
                            const isDevChat = f.author_name.includes("(المطور)") || f.kind === "admin";
                            return (
                              <View
                                key={f.id}
                                style={[
                                  styles.feedItem,
                                  f.kind === "chat" && styles.feedChatBubble,
                                  isDevChat && styles.feedAdmin,
                                  f.kind === "auction" && styles.feedAuction,
                                ]}
                              >
                                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                                  {chatSubTab === "chat" && !isDevChat ? (
                                    <TouchableOpacity
                                      onPress={() => handleReportChat(f)}
                                      style={{ paddingHorizontal: 6, paddingVertical: 2 }}
                                    >
                                      <Text style={{ color: "#94A3B8", fontSize: 10, fontWeight: "700" }}>
                                        {L("🚩 إبلاغ", "🚩 Report")}
                                      </Text>
                                    </TouchableOpacity>
                                  ) : (
                                    <View />
                                  )}
                                  <TouchableOpacity
                                    disabled={f.kind !== "chat" && !f.id.startsWith("chat_")}
                                    activeOpacity={0.75}
                                    onPress={() => {
                                      const cleanName = f.author_name
                                        .replace(/\s*\([^)]*\)/g, "")
                                        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
                                        .trim();
                                      if (cleanName) handleOpenPresidentProfile(cleanName);
                                    }}
                                  >
                                    <Text
                                      style={[
                                        styles.feedAuthor,
                                        (f.kind === "chat" || f.id.startsWith("chat_")) && { textDecorationLine: "underline" },
                                      ]}
                                    >
                                      {f.author_name}
                                    </Text>
                                  </TouchableOpacity>
                                </View>
                                <Text style={styles.feedMsg}>{f.message}</Text>
                              </View>
                            );
                          })
                        )}
                      </View>
                    );
                  })()}

                  {/* ==================== CLUB PICKER (BIG-5 EUROPEAN CLUBS ONLY) ==================== */}
                  {worldSubTab === "claim" && (
                    <View style={{ gap: 10 }}>
                      {myClaimedClub ? (
                        <View style={styles.claimedBanner}>
                          <Text style={styles.claimedBannerTxt}>
                            {en
                              ? `✅ You are the exclusive President of ${onlineClubName(myClaimedClub.club_name_ar, myClaimedClub.club_id)}!`
                              : `✅ أنت الرئيس الحصري لنادي ${onlineClubName(myClaimedClub.club_name_ar, myClaimedClub.club_id)} في ${LEAGUE_LABELS_AR[myClaimedClub.league_id]}!`}
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.claimedBanner}>
                          <Text style={styles.claimedBannerTxt}>
                            {L(
                              "🇪🇺 اختر ناديك الحصري من الدوريات الأوروبية الـ 5 الكبرى (96 نادٍ حقيقي)",
                              "🇪🇺 Claim your exclusive club from the Big-5 European Leagues (96 real clubs)"
                            )}
                          </Text>
                        </View>
                      )}
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={{ flexGrow: 0, flexShrink: 0 }}
                        contentContainerStyle={{ gap: 6, flexDirection: en ? "row" : "row-reverse" }}
                      >
                        {LEAGUES.filter((lg) => ONLINE_BIG5_IDS.includes(lg.id)).map((lg) => (
                          <TouchableOpacity
                            key={lg.id}
                            onPress={() => setClaimLeagueId(lg.id)}
                            style={[styles.leagueChip, claimLeagueId === lg.id && styles.leagueChipActive]}
                          >
                            <Text style={styles.leagueChipTxt}>
                              {lg.flag} {en ? lg.id.replace("_", " ").toUpperCase() : lg.shortAr}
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
                                <Text style={styles.claimBtnTxt}>{L("✍️ حجز", "✍️ Claim")}</Text>
                              </TouchableOpacity>
                            )}
                            <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 10 }}>
                              <Text style={styles.clubPickName}>{en ? (club.nameEn || club.nameAr) : club.nameAr}</Text>
                              <Text style={styles.clubPickMeta}>
                                OVR {ovr} · 💰 €{club.budgetM}M · 👥 {club.players.length} {L("لاعب", "players")}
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
                </ScrollView>

                {/* Floating Glass 5-Tab Bottom Dock (v24.0) */}
                {(() => {
                  const injuredCount = onlineSquad.filter((p: Player) => Number(p?.injuredDays || 0) > 0).length;
                  const aucCount = worldDetails.auctions.length;
                  return (
                    <View
                      style={{
                        flexDirection: en ? "row" : "row-reverse",
                        backgroundColor: "rgba(10,17,34,0.96)",
                        marginHorizontal: 10,
                        marginBottom: 8,
                        marginTop: 4,
                        paddingHorizontal: 6,
                        paddingVertical: 6,
                        borderRadius: 20,
                        borderWidth: 1.2,
                        borderColor: "rgba(245,196,81,0.24)",
                        gap: 4,
                        shadowColor: "#000",
                        shadowOpacity: 0.45,
                        shadowRadius: 12,
                        elevation: 10,
                      }}
                    >
                      {[
                        { id: "matches" as const, icon: "⚽", label: L("المباريات", "Matches"), badge: 0 },
                        { id: "squad" as const, icon: "👥", label: L("التشكيلة", "Squad"), badge: injuredCount, badgeColor: "#EF4444" },
                        { id: "leagues" as const, icon: "🏆", label: L("الدوريات", "Leagues"), badge: 0 },
                        { id: "auctions" as const, icon: "🔨", label: L("المزادات", "Market"), badge: aucCount, badgeColor: "#F59E0B" },
                        { id: "chat" as const, icon: "💬", label: L("الأخبار", "Chat"), badge: 0 },
                      ].map((item) => {
                        const active = worldSubTab === item.id;
                        return (
                          <TouchableOpacity
                            key={item.id}
                            onPress={() => setWorldSubTab(item.id)}
                            activeOpacity={0.85}
                            style={{
                              flex: 1,
                              alignItems: "center",
                              justifyContent: "center",
                              paddingVertical: 6,
                              borderRadius: 14,
                              backgroundColor: active ? "rgba(245,196,81,0.16)" : "transparent",
                              borderWidth: active ? 1 : 0,
                              borderColor: active ? "rgba(245,196,81,0.55)" : "transparent",
                              position: "relative",
                            }}
                          >
                            {active && (
                              <View
                                style={{
                                  position: "absolute",
                                  top: 0,
                                  width: 24,
                                  height: 2.5,
                                  borderRadius: 2,
                                  backgroundColor: "#F5C451",
                                }}
                              />
                            )}
                            {item.badge > 0 && (
                              <View
                                style={{
                                  position: "absolute",
                                  top: 2,
                                  right: 8,
                                  minWidth: 16,
                                  height: 16,
                                  borderRadius: 8,
                                  paddingHorizontal: 4,
                                  backgroundColor: item.badgeColor || "#EF4444",
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                <Text style={{ color: "#090B10", fontSize: 9, fontWeight: "900" }}>
                                  {item.badge}
                                </Text>
                              </View>
                            )}
                            <Text style={{ fontSize: 16 }}>{item.icon}</Text>
                            <Text
                              style={{
                                color: active ? "#FDE68A" : "#94A3B8",
                                fontWeight: active ? "900" : "700",
                                fontSize: 9.5,
                                marginTop: 2,
                              }}
                              numberOfLines={1}
                            >
                              {item.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  );
                })()}
              </View>
            )}

            {/* ==================== TAB 2: CLOUD SAVE ==================== */}
            {tab === "cloud" && (
              <ScrollView contentContainerStyle={styles.scroll}>
                <View style={styles.cloudCard}>
                  <Text style={styles.authEmoji}>☁️💾</Text>
                  <Text style={styles.cloudTitle}>
                    {L("الحفظ السحابي المرتبط بحساب Gmail", "Cloud Save Linked to Your Account")}
                  </Text>
                  <Text style={styles.cloudDesc}>
                    {en
                      ? `Save your offline career to your account (${auth.user.email}) and restore it on any device anytime.`
                      : `احفظ مسيرتك الفردية على حسابك (${auth.user.email}) لتستعيدها على أي هاتف آخر في أي وقت.`}
                  </Text>
                  <TouchableOpacity onPress={handleCloudUpload} disabled={busy} style={styles.primaryBtn}>
                    <Text style={styles.primaryBtnTxt}>
                      {L("☁️ رفع وحفظ المسيرة الحالية", "☁️ Upload & Save Career")}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleCloudDownload} disabled={busy} style={styles.secondaryBtn}>
                    <Text style={styles.secondaryBtnTxt}>
                      {L("📥 استعادة المسيرة من السحابة", "📥 Restore Career from Cloud")}
                    </Text>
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
                      placeholder="15 موسم"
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
                          onPress={() => devLaunchGoatAuction(w.id, "Lionel Messi", "FWD", "goat_pulga", 150)}
                          style={[styles.devMiniBtn, { borderColor: "#F5C451" }]}
                        >
                          <Text style={styles.devMiniBtnTxt}>🔨👑 مزاد ميسي</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => devLaunchGoatAuction(w.id, "Cristiano Ronaldo", "FWD", "goat_cr7", 150)}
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

      <PlayerCardModal
        player={inspectPlayer}
        club={myClubTemplate || undefined}
        onClose={() => setInspectPlayer(null)}
      />

      {/* President Profile & Live Achievement Badges Modal */}
      <Modal
        visible={!!presidentProfile || profileLoading}
        transparent
        animationType="fade"
        onRequestClose={() => setPresidentProfile(null)}
      >
        <View style={styles.popupOverlay}>
          <View style={[styles.popupCard, { maxHeight: "88%", padding: 16 }]}>
            {profileLoading && !presidentProfile ? (
              <View style={{ paddingVertical: 28, alignItems: "center", gap: 10 }}>
                <ActivityIndicator color="#F5C451" size="large" />
                <Text style={{ color: "#CBD5E1", fontWeight: "700" }}>
                  {L("جاري تحميل ملف الرئيس...", "Loading president profile...")}
                </Text>
              </View>
            ) : presidentProfile ? (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                {/* Header */}
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <TouchableOpacity
                    onPress={() => setPresidentProfile(null)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 8,
                      backgroundColor: "rgba(255,255,255,0.08)",
                    }}
                  >
                    <Text style={{ color: "#CBD5E1", fontWeight: "900", fontSize: 13 }}>✕</Text>
                  </TouchableOpacity>
                  <View style={{ flex: 1, alignItems: "flex-end", marginLeft: 8 }}>
                    <Text style={{ color: "#FDE68A", fontSize: 16, fontWeight: "900" }}>
                      {presidentProfile.isDev ? "👑 " : presidentProfile.isAi ? "🤖 " : "🏅 "}
                      {presidentProfile.ownerName}
                    </Text>
                    <Text style={{ color: "#94A3B8", fontSize: 12, fontWeight: "700" }}>
                      🏟️ {onlineClubName(presidentProfile.clubNameAr, presidentProfile.clubId)} · #{presidentProfile.seasonStats.rank || "-"} · {presidentProfile.ovr} OVR · €{presidentProfile.budgetM}M
                    </Text>
                  </View>
                </View>

                {/* Live Achievement Badges */}
                {presidentProfile.badges.length > 0 && (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "flex-end" }}>
                    {presidentProfile.badges.map((b) => (
                      <View
                        key={b.id}
                        style={{
                          paddingHorizontal: 9,
                          paddingVertical: 4,
                          borderRadius: 999,
                          backgroundColor: "rgba(15,23,42,0.85)",
                          borderWidth: 1,
                          borderColor: b.color,
                        }}
                      >
                        <Text style={{ color: b.color, fontSize: 11, fontWeight: "900" }}>
                          {b.icon} {en ? b.labelEn : b.labelAr}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* Season Stats Grid */}
                <View style={{ flexDirection: "row", gap: 6 }}>
                  <View style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.7)", borderRadius: 10, padding: 8, alignItems: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" }}>
                    <Text style={{ color: "#F5C451", fontSize: 15, fontWeight: "900" }}>{presidentProfile.seasonStats.trophies}</Text>
                    <Text style={{ color: "#94A3B8", fontSize: 10, fontWeight: "700" }}>{L("🏆 البطولات", "🏆 Trophies")}</Text>
                  </View>
                  <View style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.7)", borderRadius: 10, padding: 8, alignItems: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" }}>
                    <Text style={{ color: "#34D399", fontSize: 15, fontWeight: "900" }}>{presidentProfile.seasonStats.points}</Text>
                    <Text style={{ color: "#94A3B8", fontSize: 10, fontWeight: "700" }}>{L("النقاط", "Points")}</Text>
                  </View>
                  <View style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.7)", borderRadius: 10, padding: 8, alignItems: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" }}>
                    <Text style={{ color: "#38BDF8", fontSize: 14, fontWeight: "900" }}>
                      {presidentProfile.seasonStats.won}-{presidentProfile.seasonStats.drawn}-{presidentProfile.seasonStats.lost}
                    </Text>
                    <Text style={{ color: "#94A3B8", fontSize: 10, fontWeight: "700" }}>{L("ف-ت-خ", "W-D-L")}</Text>
                  </View>
                  <View style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.7)", borderRadius: 10, padding: 8, alignItems: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" }}>
                    <Text style={{ color: "#C084FC", fontSize: 15, fontWeight: "900" }}>{presidentProfile.legendsCount}</Text>
                    <Text style={{ color: "#94A3B8", fontSize: 10, fontWeight: "700" }}>{L("👑 الأساطير", "👑 Legends")}</Text>
                  </View>
                </View>

                {/* Head-to-Head vs You */}
                {presidentProfile.h2h && (
                  <View
                    style={{
                      backgroundColor: "rgba(30,58,138,0.28)",
                      borderWidth: 1,
                      borderColor: "rgba(96,165,250,0.45)",
                      borderRadius: 12,
                      padding: 10,
                      gap: 4,
                    }}
                  >
                    <Text style={{ color: "#93C5FD", fontSize: 12, fontWeight: "900", textAlign: "center" }}>
                      {L("⚔️ سجل المواجهات المباشرة ضدك (H2H)", "⚔️ Head-to-Head vs You (H2H)")}
                    </Text>
                    <Text style={{ color: "#F8FAFC", fontSize: 13, fontWeight: "900", textAlign: "center" }}>
                      {en
                        ? `You ${presidentProfile.h2h.myWins}W · ${presidentProfile.h2h.draws}D · ${presidentProfile.h2h.theirWins}L Rival`
                        : `أنت ${presidentProfile.h2h.myWins} فوز · ${presidentProfile.h2h.draws} تعادل · ${presidentProfile.h2h.theirWins} خسارة`}
                    </Text>
                  </View>
                )}

                {/* Wager Challenge Record */}
                {!presidentProfile.isAi && (
                  <View
                    style={{
                      backgroundColor: "rgba(15,23,42,0.65)",
                      borderRadius: 10,
                      padding: 10,
                      borderWidth: 1,
                      borderColor: "rgba(255,255,255,0.08)",
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Text
                      style={{
                        color: presidentProfile.challengeStats.netProfitM >= 0 ? "#34D399" : "#FDA4AF",
                        fontSize: 12,
                        fontWeight: "900",
                      }}
                    >
                      {presidentProfile.challengeStats.netProfitM >= 0 ? "+" : ""}€{presidentProfile.challengeStats.netProfitM}M
                    </Text>
                    <Text style={{ color: "#CBD5E1", fontSize: 12, fontWeight: "800" }}>
                      {en
                        ? `🎲 Wagers: ${presidentProfile.challengeStats.won}W / ${presidentProfile.challengeStats.lost}L`
                        : `🎲 الرهانات الودية: ${presidentProfile.challengeStats.won} فوز / ${presidentProfile.challengeStats.lost} خسارة`}
                    </Text>
                  </View>
                )}

                {/* Top 3 Squad Stars */}
                {presidentProfile.topPlayers.length > 0 && (
                  <View style={{ gap: 6 }}>
                    <Text style={{ color: "#E2E8F0", fontSize: 12, fontWeight: "900", textAlign: "right" }}>
                      {L("⭐ أبرز نجوم التشكيلة", "⭐ Top Squad Stars")}
                    </Text>
                    {presidentProfile.topPlayers.map((pl: any, i: number) => (
                      <TouchableOpacity
                        key={pl.id || i}
                        activeOpacity={0.8}
                        onPress={() => {
                          setPresidentProfile(null);
                          setInspectPlayer(pl);
                        }}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          backgroundColor: pl.mythicTrait ? "rgba(168,85,247,0.18)" : "rgba(15,23,42,0.7)",
                          borderWidth: 1,
                          borderColor: pl.mythicTrait ? "rgba(192,132,252,0.5)" : "rgba(255,255,255,0.08)",
                          borderRadius: 10,
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                        }}
                      >
                        <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 13 }}>{pl.ovr} OVR</Text>
                        <Text style={{ color: "#F8FAFC", fontWeight: "800", fontSize: 12.5 }}>
                          {pl.mythicTrait ? "👑 " : ""}{formatPlayerName(pl.name)} ({pl.exactRole || pl.position})
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Quick Action Buttons */}
                <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
                  <TouchableOpacity
                    onPress={() => {
                      const rowId = presidentProfile.rowId;
                      setPresidentProfile(null);
                      handleInspectClub(rowId);
                    }}
                    style={[styles.primaryBtn, { flex: 1, backgroundColor: "#1E293B", borderWidth: 1, borderColor: "rgba(56,189,248,0.5)" }]}
                  >
                    <Text style={[styles.primaryBtnTxt, { color: "#7DD3FC", fontSize: 12 }]}>
                      {L("👥 عرض التشكيلة", "👥 View Squad")}
                    </Text>
                  </TouchableOpacity>
                  {!presidentProfile.isAi && presidentProfile.userId !== auth?.user?.id && (
                    <TouchableOpacity
                      onPress={() => {
                        setPresidentProfile(null);
                        setWorldSubTab("matches");
                        setMatchesSubTab("challenges");
                        refreshChallenges();
                      }}
                      style={[styles.primaryBtn, { flex: 1, backgroundColor: "#D97706" }]}
                    >
                      <Text style={[styles.primaryBtnTxt, { color: "#FFF", fontSize: 12 }]}>
                        {L("⚔️ تحدّاه الآن", "⚔️ Challenge")}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Sofascore-style Match Report, Stats, Player Ratings & MOTM Modal */}
      <Modal
        visible={!!selectedMatchReport}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedMatchReport(null)}
      >
        <View style={styles.popupOverlay}>
          <View style={[styles.popupCard, { maxHeight: "88%", padding: 16 }]}>
            {selectedMatchReport && (() => {
              const { fixture: fx, report: rp } = selectedMatchReport;
              const homeName = onlineClubName(fx.home_club_name, fx.home_club_id);
              const awayName = onlineClubName(fx.away_club_name, fx.away_club_id);
              const ratingColor = (r: number) =>
                r >= 8.5 ? "#F5C451" : r >= 7.5 ? "#34D399" : r >= 6.5 ? "#38BDF8" : "#FB923C";
              return (
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                  {/* Header & Scoreboard */}
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <TouchableOpacity
                      onPress={() => setSelectedMatchReport(null)}
                      style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.08)" }}
                    >
                      <Text style={{ color: "#CBD5E1", fontWeight: "900", fontSize: 13 }}>✕</Text>
                    </TouchableOpacity>
                    <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 13.5 }}>
                      {L(`📊 تقرير المباراة · الجولة ${fx.round}`, `📊 Match Report · Round ${fx.round}`)}
                    </Text>
                  </View>

                  <View
                    style={{
                      backgroundColor: "rgba(15,23,42,0.85)",
                      borderRadius: 12,
                      padding: 12,
                      borderWidth: 1,
                      borderColor: "rgba(245,196,81,0.35)",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <Text style={{ flex: 1, color: "#F8FAFC", fontWeight: "900", fontSize: 13, textAlign: "left" }} numberOfLines={2}>
                      {awayName}
                    </Text>
                    <View
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 6,
                        borderRadius: 10,
                        backgroundColor: "rgba(245,196,81,0.18)",
                        marginHorizontal: 8,
                      }}
                    >
                      <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 18 }}>
                        {fx.away_goals} - {fx.home_goals}
                      </Text>
                    </View>
                    <Text style={{ flex: 1, color: "#F8FAFC", fontWeight: "900", fontSize: 13, textAlign: "right" }} numberOfLines={2}>
                      {homeName}
                    </Text>
                  </View>

                  {/* Man of the Match (MOTM) */}
                  <LinearGradient
                    colors={["rgba(245,196,81,0.22)", "rgba(15,23,42,0.85)"]}
                    style={{
                      borderRadius: 12,
                      padding: 10,
                      borderWidth: 1,
                      borderColor: "rgba(245,196,81,0.55)",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <View
                      style={{
                        backgroundColor: "#F5C451",
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 8,
                      }}
                    >
                      <Text style={{ color: "#090B10", fontWeight: "900", fontSize: 14 }}>
                        ⭐ {rp.motm.rating.toFixed(1)}
                      </Text>
                    </View>
                    <View style={{ flex: 1, alignItems: "flex-end", marginLeft: 10 }}>
                      <Text style={{ color: "#FDE68A", fontSize: 11, fontWeight: "900" }}>
                        {L("⭐ رجل المباراة (MOTM)", "⭐ Man of the Match (MOTM)")}
                      </Text>
                      <Text style={{ color: "#F8FAFC", fontSize: 13.5, fontWeight: "900" }}>
                        {formatPlayerName(rp.motm.name)}
                      </Text>
                      <Text style={{ color: "#CBD5E1", fontSize: 11, fontWeight: "700" }}>
                        {onlineClubName(rp.motm.clubName)}
                        {rp.motm.goals > 0 ? ` · ⚽ ${rp.motm.goals}` : ""}
                        {rp.motm.assists > 0 ? ` · 🎯 ${rp.motm.assists}` : ""}
                      </Text>
                    </View>
                  </LinearGradient>

                  {/* Match Stats (Possession & Shots) */}
                  <View
                    style={{
                      backgroundColor: "rgba(15,23,42,0.7)",
                      borderRadius: 10,
                      padding: 10,
                      borderWidth: 1,
                      borderColor: "rgba(255,255,255,0.08)",
                      gap: 8,
                    }}
                  >
                    {[
                      { label: L("الاستحواذ", "Possession"), a: `${rp.possessionAway}%`, h: `${rp.possessionHome}%` },
                      { label: L("التسديدات", "Total Shots"), a: String(rp.shotsAway), h: String(rp.shotsHome) },
                      { label: L("على المرمى", "On Target"), a: String(rp.shotsOnTargetAway), h: String(rp.shotsOnTargetHome) },
                    ].map((st, idx) => (
                      <View key={idx} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                        <Text style={{ color: "#7DD3FC", fontWeight: "900", fontSize: 12, width: 44 }}>{st.a}</Text>
                        <Text style={{ color: "#94A3B8", fontWeight: "800", fontSize: 11.5 }}>{st.label}</Text>
                        <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 12, width: 44, textAlign: "right" }}>{st.h}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Goal & Assist Timeline */}
                  {rp.events.length > 0 ? (
                    <View style={{ gap: 5 }}>
                      <Text style={{ color: "#E2E8F0", fontSize: 12, fontWeight: "900", textAlign: "right" }}>
                        {L("⚽ سجل الأهداف والأسيستات", "⚽ Goals & Assists Timeline")}
                      </Text>
                      {rp.events.map((ev, i) => (
                        <View
                          key={i}
                          style={{
                            flexDirection: "row",
                            justifyContent: "space-between",
                            alignItems: "center",
                            backgroundColor: "rgba(15,23,42,0.65)",
                            borderRadius: 8,
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderWidth: 1,
                            borderColor: "rgba(255,255,255,0.06)",
                          }}
                        >
                          <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 11.5 }}>{ev.minute}'</Text>
                          <Text style={{ color: "#F8FAFC", fontWeight: "800", fontSize: 11.5, flex: 1, textAlign: "right", marginLeft: 8 }}>
                            ⚽ {formatPlayerName(ev.scorer)}
                            {ev.assister ? ` · 🎯 ${formatPlayerName(ev.assister)}` : ""} (
                            {ev.team === "home" ? homeName : awayName})
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : fx.summary ? (
                    <Text style={{ color: "#CBD5E1", fontSize: 11.5, textAlign: "right" }}>{fx.summary}</Text>
                  ) : null}

                  {/* Player Ratings (out of 10) */}
                  {(rp.homeRatings.length > 0 || rp.awayRatings.length > 0) && (
                    <View style={{ gap: 8 }}>
                      <Text style={{ color: "#E2E8F0", fontSize: 12, fontWeight: "900", textAlign: "right" }}>
                        {L("📈 تقييمات اللاعبين (من 10)", "📈 Player Ratings (out of 10)")}
                      </Text>
                      <View style={{ flexDirection: "row", gap: 8 }}>
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text numberOfLines={1} style={{ color: "#7DD3FC", fontSize: 11, fontWeight: "900", textAlign: "center" }}>
                            {awayName}
                          </Text>
                          {rp.awayRatings.map((p, i) => (
                            <View
                              key={i}
                              style={{
                                flexDirection: "row",
                                justifyContent: "space-between",
                                alignItems: "center",
                                backgroundColor: "rgba(15,23,42,0.7)",
                                borderRadius: 7,
                                paddingHorizontal: 7,
                                paddingVertical: 5,
                              }}
                            >
                              <Text style={{ color: ratingColor(p.rating), fontWeight: "900", fontSize: 11 }}>
                                {p.rating.toFixed(1)}
                              </Text>
                              <Text numberOfLines={1} style={{ color: "#E2E8F0", fontSize: 10.5, fontWeight: "700", flex: 1, textAlign: "right", marginLeft: 4 }}>
                                {formatPlayerName(p.name)}
                              </Text>
                            </View>
                          ))}
                        </View>
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text numberOfLines={1} style={{ color: "#34D399", fontSize: 11, fontWeight: "900", textAlign: "center" }}>
                            {homeName}
                          </Text>
                          {rp.homeRatings.map((p, i) => (
                            <View
                              key={i}
                              style={{
                                flexDirection: "row",
                                justifyContent: "space-between",
                                alignItems: "center",
                                backgroundColor: "rgba(15,23,42,0.7)",
                                borderRadius: 7,
                                paddingHorizontal: 7,
                                paddingVertical: 5,
                              }}
                            >
                              <Text style={{ color: ratingColor(p.rating), fontWeight: "900", fontSize: 11 }}>
                                {p.rating.toFixed(1)}
                              </Text>
                              <Text numberOfLines={1} style={{ color: "#E2E8F0", fontSize: 10.5, fontWeight: "700", flex: 1, textAlign: "right", marginLeft: 4 }}>
                                {formatPlayerName(p.name)}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    </View>
                  )}
                </ScrollView>
              );
            })()}
          </View>
        </View>
      </Modal>

      {/* Cinematic EA FC Pack Reveal Modal (🎉 فتح بطاقة الصفقة الجديدة!) */}
      <Modal
        visible={Boolean(packReveal)}
        transparent
        animationType="fade"
        onRequestClose={() => setPackReveal(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(3,6,15,0.88)",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          {packReveal && (() => {
            const p = packReveal.player;
            const isMythicP = Boolean(p.mythicTrait);
            const isStarP = !isMythicP && Number(p.ovr || 0) >= 88;
            const grad: [string, string, string] = isMythicP
              ? ["#581C87", "#312E81", "#090D1F"]
              : isStarP
              ? ["#78350F", "#451A03", "#0F172A"]
              : ["#1E3A8A", "#0F172A", "#070B14"];
            const borderC = isMythicP ? "#F5C451" : isStarP ? "#FDE68A" : "#38BDF8";
            const traitMeta = p.mythicTrait ? MYTHIC_TRAITS.find((m) => m.id === p.mythicTrait) : null;
            return (
              <Animated.View
                style={{
                  width: "100%",
                  maxWidth: 330,
                  opacity: packOpacity,
                  transform: [{ scale: packScale }],
                }}
              >
                <LinearGradient
                  colors={grad}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    borderRadius: 24,
                    borderBottomLeftRadius: 42,
                    borderBottomRightRadius: 42,
                    borderWidth: 2.2,
                    borderColor: borderC,
                    padding: 20,
                    alignItems: "center",
                    gap: 10,
                    shadowColor: borderC,
                    shadowOpacity: 0.55,
                    shadowRadius: 24,
                    elevation: 16,
                  }}
                >
                  <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 13, letterSpacing: 1 }}>
                    {isMythicP
                      ? L("✨👑 صفقة أسطورية خالدة! 👑✨", "✨👑 MYTHIC ICON SIGNING! 👑✨")
                      : L("✨🎉 صفقة جديدة رسمية! 🎉✨", "✨🎉 OFFICIAL NEW SIGNING! 🎉✨")}
                  </Text>

                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14, marginTop: 4 }}>
                    <View style={{ alignItems: "center" }}>
                      <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 44, lineHeight: 48 }}>
                        {p.ovr}
                      </Text>
                      <View
                        style={{
                          backgroundColor: borderC,
                          paddingHorizontal: 10,
                          paddingVertical: 3,
                          borderRadius: 8,
                        }}
                      >
                        <Text style={{ color: "#090B10", fontWeight: "900", fontSize: 12 }}>
                          {getExactRole(p)}
                        </Text>
                      </View>
                    </View>
                    <View
                      style={{
                        borderRadius: 52,
                        padding: 3,
                        borderWidth: 2.5,
                        borderColor: borderC,
                        backgroundColor: "rgba(0,0,0,0.35)",
                      }}
                    >
                      <PlayerAvatar
                        name={p.name}
                        nationality={p.nationality}
                        ovr={p.ovr}
                        size={92}
                      />
                    </View>
                  </View>

                  <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: 22, textAlign: "center", marginTop: 4 }}>
                    {formatPlayerName(p.name)}
                  </Text>

                  {traitMeta && (
                    <View
                      style={{
                        backgroundColor: "rgba(245,196,81,0.22)",
                        borderWidth: 1.2,
                        borderColor: "#F5C451",
                        paddingHorizontal: 12,
                        paddingVertical: 5,
                        borderRadius: 12,
                      }}
                    >
                      <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 12 }}>
                        {traitMeta.emoji} {traitMeta.label}
                      </Text>
                    </View>
                  )}

                  <Text style={{ color: "#CBD5E1", fontSize: 12, fontWeight: "700", textAlign: "center" }}>
                    {L(`العمر ${p.age}`, `Age ${p.age}`)} · {"\u2066"}€{getMinPlayerValueM(p)}M{"\u2069"}
                  </Text>

                  <Text style={{ color: "#94A3B8", fontSize: 11.5, fontWeight: "700", textAlign: "center" }}>
                    {packReveal.subtitle}
                  </Text>

                  <View style={{ flexDirection: "row", gap: 8, width: "100%", marginTop: 8 }}>
                    <TouchableOpacity
                      onPress={() => {
                        const target = p;
                        setPackReveal(null);
                        setInspectPlayer(target);
                      }}
                      style={{
                        flex: 1,
                        backgroundColor: "rgba(255,255,255,0.12)",
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.25)",
                        paddingVertical: 11,
                        borderRadius: 12,
                        alignItems: "center",
                      }}
                    >
                      <Text style={{ color: "#F8FAFC", fontWeight: "900", fontSize: 12.5 }}>
                        {L("🃏 عرض البطاقة", "🃏 View Card")}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setPackReveal(null)}
                      style={{
                        flex: 1,
                        backgroundColor: "#F5C451",
                        paddingVertical: 11,
                        borderRadius: 12,
                        alignItems: "center",
                      }}
                    >
                      <Text style={{ color: "#090B10", fontWeight: "900", fontSize: 12.5 }}>
                        {L("🔥 رائع!", "🔥 Awesome!")}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </LinearGradient>
              </Animated.View>
            );
          })()}
        </View>
      </Modal>

      {/* Server World Records Book Modal (📖 كتاب الأرقام القياسية العالمية للسيرفر) */}
      <Modal
        visible={recordsModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRecordsModalOpen(false)}
      >
        <View style={styles.popupOverlay}>
          <View style={[styles.popupCard, { maxHeight: "88%", padding: 16, borderColor: "rgba(167,139,250,0.65)" }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <TouchableOpacity
                onPress={() => setRecordsModalOpen(false)}
                style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.08)" }}
              >
                <Text style={{ color: "#CBD5E1", fontWeight: "900", fontSize: 13 }}>✕</Text>
              </TouchableOpacity>
              <Text style={{ color: "#E9D5FF", fontWeight: "900", fontSize: 16 }}>
                {L("📖 كتاب الأرقام القياسية للسيرفر", "📖 Server World Records Book")}
              </Text>
            </View>

            <View
              style={{
                backgroundColor: "rgba(167,139,250,0.14)",
                borderWidth: 1,
                borderColor: "rgba(167,139,250,0.45)",
                borderRadius: 11,
                padding: 10,
                marginBottom: 10,
              }}
            >
              <Text style={{ color: "#DDD6FE", fontSize: 11.5, fontWeight: "800", textAlign: en ? "left" : "right" }}>
                {L(
                  `🏆 كل رقم قياسي يُحفظ للأبد عبر جميع المواسم! أي رئيس يكسر رقماً قياسياً قائماً يحصل فوراً على مكافأة \u2066+€${recordsData?.bonusM ?? 15}M\u2069 وإعلان ذهبي في السيرفر!`,
                  `🏆 Every record is immortalized across all seasons! Any President who breaks an existing record earns an instant +€${recordsData?.bonusM ?? 15}M bonus & a golden server announcement!`
                )}
              </Text>
            </View>

            {!recordsData ? (
              <ActivityIndicator color="#A78BFA" style={{ marginVertical: 30 }} />
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 9, paddingBottom: 10 }}>
                {recordsData.records.map((rec) => {
                  const hasHolder = Boolean(rec.holderClub && rec.valueNum > 0);
                  return (
                    <TouchableOpacity
                      key={rec.key}
                      activeOpacity={rec.holderClubRowId ? 0.8 : 1}
                      onPress={() => {
                        if (rec.holderClubRowId) {
                          setRecordsModalOpen(false);
                          handleOpenPresidentProfile(rec.holderClubRowId);
                        }
                      }}
                      style={{
                        backgroundColor: hasHolder ? "rgba(30,27,75,0.68)" : "rgba(15,23,42,0.55)",
                        borderWidth: 1,
                        borderColor: hasHolder ? "rgba(245,196,81,0.42)" : "rgba(255,255,255,0.08)",
                        borderRadius: 12,
                        padding: 11,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                      }}
                    >
                      <View
                        style={{
                          minWidth: 68,
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                          borderRadius: 10,
                          backgroundColor: hasHolder ? "rgba(245,196,81,0.18)" : "rgba(255,255,255,0.05)",
                          borderWidth: 1,
                          borderColor: hasHolder ? "rgba(245,196,81,0.55)" : "rgba(255,255,255,0.1)",
                          alignItems: "center",
                        }}
                      >
                        <Text style={{ color: hasHolder ? "#FDE68A" : "#64748B", fontWeight: "900", fontSize: 13 }}>
                          {"\u2066"}{rec.valueDisplay}{"\u2069"}
                        </Text>
                      </View>
                      <View style={{ flex: 1, alignItems: "flex-end" }}>
                        <Text style={{ color: "#F8FAFC", fontWeight: "900", fontSize: 13 }}>
                          {rec.emoji} {en ? rec.titleEn : rec.titleAr}
                        </Text>
                        {hasHolder ? (
                          <>
                            <Text style={{ color: "#F5C451", fontWeight: "800", fontSize: 11.5, marginTop: 2 }}>
                              🏟️ {onlineClubName(rec.holderClub)}
                              {rec.holderOwner ? ` · 👤 ${translateOnlineText(rec.holderOwner)}` : ""}
                            </Text>
                            <Text style={{ color: "#CBD5E1", fontWeight: "600", fontSize: 11, marginTop: 2 }}>
                              {en ? rec.detailEn : rec.detailAr} · {L(`موسم ${rec.season} / جولة ${rec.round}`, `S${rec.season} R${rec.round}`)}
                            </Text>
                          </>
                        ) : (
                          <Text style={{ color: "#64748B", fontSize: 11, fontWeight: "700", marginTop: 2 }}>
                            {L("لم يُسجَّل بعد — كن أول من يكتب التاريخ!", "Not yet set — be the first to make history!")}
                          </Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Season Awards Ceremony Gala Modal (Live Race + Archived Seasons up to Season 15) */}
      <Modal
        visible={awardsModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAwardsModalOpen(false)}
      >
        <View style={styles.popupOverlay}>
          <View style={[styles.popupCard, { maxHeight: "88%", padding: 16, borderColor: "rgba(245,196,81,0.55)" }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <TouchableOpacity
                onPress={() => setAwardsModalOpen(false)}
                style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.08)" }}
              >
                <Text style={{ color: "#CBD5E1", fontWeight: "900", fontSize: 13 }}>✕</Text>
              </TouchableOpacity>
              <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 15 }}>
                {L("🏆 حفل جوائز نهاية الموسم الكبرى", "🏆 Season Awards Ceremony")}
              </Text>
            </View>

            {!awardsData ? (
              <View style={{ paddingVertical: 28, alignItems: "center", gap: 10 }}>
                <ActivityIndicator color="#F5C451" size="large" />
                <Text style={{ color: "#CBD5E1", fontWeight: "700" }}>
                  {L("جاري تجهيز قاعة الحفل والجوائز...", "Preparing Awards Gala...")}
                </Text>
              </View>
            ) : (() => {
              const archivedMatch =
                awardsSeasonTab === "live"
                  ? null
                  : awardsData.pastSeasons.find((s) => s.season === awardsSeasonTab) || null;
              const bundle = archivedMatch ? archivedMatch.awards : awardsData.liveAwards;
              const isFinalGala = archivedMatch?.season === awardsData.maxSeasons;
              const cards: {
                icon: string;
                title: string;
                winner: string;
                sub: string;
                color: string;
                bg: string;
              }[] = [
                {
                  icon: "🟡",
                  title: L("الكرة الذهبية (Ballon d'Or)", "Ballon d'Or"),
                  winner: bundle.ballonDor ? formatPlayerName(bundle.ballonDor.player) : L("قيد الحسم...", "TBD..."),
                  sub: bundle.ballonDor
                    ? `${onlineClubName(bundle.ballonDor.club)} · ${bundle.ballonDor.ovr} OVR · ⚽ ${bundle.ballonDor.goals} · 🎯 ${bundle.ballonDor.assists}`
                    : "",
                  color: "#F5C451",
                  bg: "rgba(245,196,81,0.16)",
                },
                {
                  icon: "👑",
                  title: L("أفضل رئيس في الموسم", "Best President"),
                  winner: bundle.bestPresident ? translateOnlineText(bundle.bestPresident.owner) : L("قيد الحسم...", "TBD..."),
                  sub: bundle.bestPresident
                    ? `${onlineClubName(bundle.bestPresident.club)} · ${bundle.bestPresident.points} ${L("نقطة", "pts")} · ${bundle.bestPresident.won} ${L("فوز", "W")}`
                    : "",
                  color: "#FBBF24",
                  bg: "rgba(251,191,36,0.14)",
                },
                {
                  icon: "👟",
                  title: L("الحذاء الذهبي (الهداف)", "Golden Boot (Top Scorer)"),
                  winner: bundle.goldenBoot ? formatPlayerName(bundle.goldenBoot.player) : L("لا أهداف بعد", "No goals yet"),
                  sub: bundle.goldenBoot
                    ? `${onlineClubName(bundle.goldenBoot.club)} · ⚽ ${bundle.goldenBoot.goals} ${L("هدف", "goals")}`
                    : "",
                  color: "#FDA4AF",
                  bg: "rgba(244,63,94,0.15)",
                },
                {
                  icon: "🎯",
                  title: L("صانع الألعاب الذهبي", "Golden Playmaker"),
                  winner: bundle.goldenPlaymaker ? formatPlayerName(bundle.goldenPlaymaker.player) : L("لا أسيست بعد", "No assists yet"),
                  sub: bundle.goldenPlaymaker
                    ? `${onlineClubName(bundle.goldenPlaymaker.club)} · 🎯 ${bundle.goldenPlaymaker.assists} ${L("أسيست", "assists")}`
                    : "",
                  color: "#7DD3FC",
                  bg: "rgba(56,189,248,0.15)",
                },
                {
                  icon: "🧤",
                  title: L("القفاز الذهبي (أقوى دفاع)", "Golden Glove (Best Defense)"),
                  winner: bundle.goldenGlove ? onlineClubName(bundle.goldenGlove.club) : L("قيد الحسم...", "TBD..."),
                  sub: bundle.goldenGlove
                    ? `${translateOnlineText(bundle.goldenGlove.owner)} · ${L("استقبل فقط", "Conceded only")} ${bundle.goldenGlove.ga}`
                    : "",
                  color: "#34D399",
                  bg: "rgba(16,185,129,0.15)",
                },
                {
                  icon: "🌟",
                  title: L("أقوى مفاجأة في الموسم", "Biggest Surprise"),
                  winner: bundle.biggestSurprise ? onlineClubName(bundle.biggestSurprise.club) : L("قيد الحسم...", "TBD..."),
                  sub: bundle.biggestSurprise
                    ? `${translateOnlineText(bundle.biggestSurprise.owner)} · ${bundle.biggestSurprise.ovr} OVR · ${bundle.biggestSurprise.points} ${L("نقطة", "pts")}`
                    : "",
                  color: "#C084FC",
                  bg: "rgba(168,85,247,0.16)",
                },
              ];

              return (
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                  {/* Season Switcher */}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    <TouchableOpacity
                      onPress={() => setAwardsSeasonTab("live")}
                      style={[
                        styles.refreshMiniBtn,
                        awardsSeasonTab === "live" && { backgroundColor: "rgba(245,196,81,0.28)", borderColor: "#F5C451" },
                      ]}
                    >
                      <Text style={[styles.refreshMiniTxt, awardsSeasonTab === "live" && { color: "#FDE68A" }]}>
                        {L(
                          `🔴 سباق موسم #${awardsData.currentSeason} (جولة ${awardsData.currentRound}/38)`,
                          `🔴 Live S${awardsData.currentSeason} (R${awardsData.currentRound}/38)`
                        )}
                      </Text>
                    </TouchableOpacity>
                    {awardsData.pastSeasons.map((ps) => (
                      <TouchableOpacity
                        key={ps.season}
                        onPress={() => setAwardsSeasonTab(ps.season)}
                        style={[
                          styles.refreshMiniBtn,
                          awardsSeasonTab === ps.season && { backgroundColor: "rgba(245,196,81,0.28)", borderColor: "#F5C451" },
                        ]}
                      >
                        <Text style={[styles.refreshMiniTxt, awardsSeasonTab === ps.season && { color: "#FDE68A" }]}>
                          {ps.season === awardsData.maxSeasons
                            ? L(`👑 الختامي #${ps.season}`, `👑 Final S${ps.season}`)
                            : L(`🏆 موسم #${ps.season}`, `🏆 S${ps.season}`)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  {isFinalGala && (
                    <View
                      style={{
                        backgroundColor: "rgba(245,196,81,0.22)",
                        borderRadius: 10,
                        padding: 8,
                        borderWidth: 1,
                        borderColor: "#F5C451",
                      }}
                    >
                      <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 12, textAlign: "center" }}>
                        {L(
                          `👑 الحفل الختامي التاريخي للموسم #${awardsData.maxSeasons}!`,
                          `👑 Historic Grand Finale Ceremony — Season #${awardsData.maxSeasons}!`
                        )}
                      </Text>
                    </View>
                  )}

                  {cards.map((c, idx) => (
                    <View
                      key={idx}
                      style={{
                        backgroundColor: c.bg,
                        borderRadius: 12,
                        padding: 11,
                        borderWidth: 1,
                        borderColor: c.color,
                        gap: 3,
                      }}
                    >
                      <Text style={{ color: c.color, fontSize: 11.5, fontWeight: "900", textAlign: "right" }}>
                        {c.icon} {c.title}
                      </Text>
                      <Text style={{ color: "#F8FAFC", fontSize: 14.5, fontWeight: "900", textAlign: "right" }}>
                        {c.winner}
                      </Text>
                      {c.sub ? (
                        <Text style={{ color: "#CBD5E1", fontSize: 11, fontWeight: "700", textAlign: "right" }}>
                          {c.sub}
                        </Text>
                      ) : null}
                    </View>
                  ))}
                </ScrollView>
              );
            })()}
          </View>
        </View>
      </Modal>

      {/* List Player For Sale Modal (Anti-Cheat: price >= true value) */}
      <Modal
        visible={!!sellModalPlayer}
        transparent
        animationType="fade"
        onRequestClose={() => setSellModalPlayer(null)}
      >
        <View style={styles.popupOverlay}>
          <View style={styles.popupCard}>
            <Text style={styles.popupTitle}>
              {L("💰 عرض لاعب للبيع في سوق الرؤساء", "💰 List Player on Presidents Market")}
            </Text>
            {sellModalPlayer && (
              <>
                <Text style={styles.popupSub}>
                  {formatPlayerName(sellModalPlayer.name)} ({sellModalPlayer.ovr} OVR)
                </Text>
                <Text style={styles.popupRule}>
                  {en
                    ? `🔒 Minimum allowed (True Value): €${getMinPlayerValueM(sellModalPlayer)}M — you can ask any higher price!`
                    : `🔒 الحد الأدنى المسموح (السعر الحقيقي): €${getMinPlayerValueM(sellModalPlayer)}M — يمكنك طلب سعر أعلى بحرية!`}
                </Text>
                <TextInput
                  value={sellPriceInput}
                  onChangeText={setSellPriceInput}
                  keyboardType="numeric"
                  placeholder={L("السعر المطلوب بالمليون (€M)", "Asking price in millions (€M)")}
                  placeholderTextColor="#64748B"
                  style={[styles.input, en && { textAlign: "left" }]}
                />
                <View style={{ flexDirection: en ? "row" : "row-reverse", gap: 6 }}>
                  {[0, 10, 25, 50].map((bump) => {
                    const v = Math.round((getMinPlayerValueM(sellModalPlayer) + bump) * 10) / 10;
                    return (
                      <TouchableOpacity
                        key={bump}
                        onPress={() => setSellPriceInput(String(v))}
                        style={styles.quickPriceChip}
                      >
                        <Text style={styles.quickPriceTxt}>€{v}M</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}
            {sellModalPlayer && (
              <TouchableOpacity
                onPress={handleQuickSellPlayer}
                style={[styles.acceptOfferBtn, { backgroundColor: "#F5C451", flex: 0 }]}
              >
                <Text style={styles.acceptOfferTxt}>
                  {en
                    ? `🏦 Instant Sell to Bank (€${getMinPlayerValueM(sellModalPlayer)}M) & Release`
                    : `🏦 بيع فوري للبنك (€${getMinPlayerValueM(sellModalPlayer)}M) وإزالة من التشكيلة`}
                </Text>
              </TouchableOpacity>
            )}
            <View style={{ flexDirection: en ? "row" : "row-reverse", gap: 8, marginTop: 2 }}>
              <TouchableOpacity onPress={handleSubmitListPlayer} style={styles.acceptOfferBtn}>
                <Text style={styles.acceptOfferTxt}>{L("📢 عرض للرؤساء في السوق", "📢 List on P2P Market")}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setSellModalPlayer(null)} style={styles.rejectOfferBtn}>
                <Text style={styles.rejectOfferTxt}>{L("إلغاء", "Cancel")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Send Swap / Trade Offer Modal (Anti-Cheat: cash + offeredPlayerValue >= targetValue) */}
      <Modal
        visible={!!offerModalListing}
        transparent
        animationType="fade"
        onRequestClose={() => setOfferModalListing(null)}
      >
        <View style={styles.popupOverlay}>
          <View style={styles.popupCard}>
            <Text style={styles.popupTitle}>{L("🔄 إرسال عرض شراء أو تبادل", "🔄 Send Transfer / Swap Offer")}</Text>
            {offerModalListing && (() => {
              let tPl: Player | null = null;
              try { tPl = JSON.parse(offerModalListing.player_json); } catch {}
              const swapPl = offerSwapPlayerId ? onlineSquad.find((p) => p.id === offerSwapPlayerId) || null : null;
              const swapVal = swapPl ? getMinPlayerValueM(swapPl) : 0;
              const cashVal = Math.max(0, Number(offerCashInput || 0));
              const totalVal = Math.round((swapVal + cashVal) * 10) / 10;
              const minRequired = Number(offerModalListing.min_value_m);
              const meetsMin = totalVal >= minRequired;
              return (
                <>
                  <Text style={styles.popupSub}>
                    {L("المطلوب:", "Target:")} {tPl ? formatPlayerName(tPl.name) : L("لاعب", "Player")} ({tPl?.ovr} OVR) · {L("من", "from")} {onlineClubName(offerModalListing.seller_club_name)}
                  </Text>
                  <Text style={styles.popupRule}>
                    {L(`🔒 السعر الحقيقي للاعب: €${minRequired}M · قيمة عرضك الحالية: `, `🔒 True Player Value: €${minRequired}M · Your Offer: `)}
                    <Text style={{ color: meetsMin ? "#34D399" : "#F87171" }}>€{totalVal}M</Text>
                  </Text>

                  <Text style={styles.popupLabel}>{L("اختر لاعباً للتبادل (اختياري):", "Select a player to swap (optional):")}</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 54 }}>
                    <View style={{ flexDirection: en ? "row" : "row-reverse", gap: 6, alignItems: "center" }}>
                      <TouchableOpacity
                        onPress={() => setOfferSwapPlayerId(null)}
                        style={[styles.swapChip, !offerSwapPlayerId && styles.swapChipActive]}
                      >
                        <Text style={styles.swapChipTxt}>{L("بدون لاعب (مال فقط)", "Cash Only")}</Text>
                      </TouchableOpacity>
                      {onlineSquad.map((p) => {
                        const sel = offerSwapPlayerId === p.id;
                        const pVal = getMinPlayerValueM(p);
                        return (
                          <TouchableOpacity
                            key={p.id}
                            onPress={() => {
                              setOfferSwapPlayerId(p.id);
                              const rem = Math.max(0, Math.round((minRequired - pVal) * 10) / 10);
                              setOfferCashInput(String(rem));
                            }}
                            style={[styles.swapChip, sel && styles.swapChipActive]}
                          >
                            <Text style={styles.swapChipTxt}>
                              {formatPlayerName(p.name)} ({p.ovr}) · €{pVal}M
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </ScrollView>

                  <Text style={styles.popupLabel}>{L("المبلغ المالي المضاف (€M):", "Added Cash (€M):")}</Text>
                  <TextInput
                    value={offerCashInput}
                    onChangeText={setOfferCashInput}
                    keyboardType="numeric"
                    placeholder={L("المبلغ بالمليون (€M)", "Amount in millions (€M)")}
                    placeholderTextColor="#64748B"
                    style={[styles.input, en && { textAlign: "left" }]}
                  />
                </>
              );
            })()}
            <View style={{ flexDirection: en ? "row" : "row-reverse", gap: 8, marginTop: 4 }}>
              <TouchableOpacity onPress={handleSubmitTradeOffer} style={styles.acceptOfferBtn}>
                <Text style={styles.acceptOfferTxt}>{L("📩 إرسال العرض", "📩 Send Offer")}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setOfferModalListing(null)} style={styles.rejectOfferBtn}>
                <Text style={styles.rejectOfferTxt}>{L("إلغاء", "Cancel")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Inspect Rival Club & President Modal (OVR, Budget, Trophies, Full Squad, & Instant Prize Challenge) */}
      <Modal
        visible={!!inspectedClub}
        transparent
        animationType="fade"
        onRequestClose={() => setInspectedClub(null)}
      >
        <View style={styles.popupOverlay}>
          <View style={[styles.popupCard, { maxHeight: "84%" }]}>
            {inspectedClub && (
              <>
                <Text style={styles.popupTitle}>
                  🔍 {onlineClubName(inspectedClub.club.club_name_ar, inspectedClub.club.club_id)} · {inspectedClub.club.ovr} OVR
                </Text>
                <Text style={styles.popupSub}>
                  {inspectedClub.club.owner_is_dev ? "👑 " : inspectedClub.club.is_ai ? "🤖 " : "👤 "}
                  {L("الرئيس:", "President:")} {translateOnlineText(inspectedClub.club.owner_name)}
                </Text>
                <Text style={styles.popupRule}>
                  {en
                    ? `💰 Budget: €${Math.round(inspectedClub.club.budget_m)}M · 🏆 League: ${inspectedClub.club.trophies} · ⭐ UCL: ${inspectedClub.club.ucl_trophies || 0}`
                    : `💰 الميزانية: €${Math.round(inspectedClub.club.budget_m)}M · 🏆 الدوري: ${inspectedClub.club.trophies} · ⭐ الأبطال: ${inspectedClub.club.ucl_trophies || 0}`}
                </Text>
                <Text style={styles.popupRule}>
                  {L("📋 الخطة:", "📋 Formation:")} {inspectedClub.club.formation || "4-3-3"} · 🏟️ Lv{inspectedClub.club.stadium_level || 1} · 📣 Lv{inspectedClub.club.marketing_level || 1} · 🏋️ Lv{inspectedClub.club.training_level || 1}
                </Text>

                {/* Instant Prize Challenge Buttons if real human rival */}
                {!inspectedClub.club.is_ai && inspectedClub.club.user_id && inspectedClub.club.user_id !== auth?.user.id && (
                  <View style={{ gap: 6 }}>
                    <Text style={styles.popupLabel}>
                      {L("⚔️ تحدّي جائزة فوري ضد هذا الرئيس:", "⚔️ Instant Prize Challenge vs this President:")}
                    </Text>
                    <View style={{ flexDirection: en ? "row" : "row-reverse", flexWrap: "wrap", gap: 5 }}>
                      {[5, 15, 30, 50, 100, 500].map((st) => (
                        <TouchableOpacity
                          key={st}
                          onPress={() => {
                            const targetId = inspectedClub.club.id;
                            setInspectedClub(null);
                            handleSendChallenge(targetId, st);
                          }}
                          style={styles.stakeChip}
                        >
                          <Text style={styles.stakeChipTxt}>⚔️ €{st}M</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}

                <Text style={styles.popupLabel}>
                  {en
                    ? `👥 Club Squad (${inspectedClub.squad.length} players — tap any player for Card):`
                    : `👥 تشكيلة الفريق (${inspectedClub.squad.length} لاعب — اضغط على أي لاعب لبطاقته):`}
                </Text>
                <ScrollView style={{ maxHeight: 260 }} showsVerticalScrollIndicator={false}>
                  <View style={{ gap: 6 }}>
                    {inspectedClub.squad.length === 0 ? (
                      <Text style={styles.emptyTxt}>
                        {L("تشكيلة افتراضية (لم يفتح الرئيس التشكيلة بعد).", "Default squad (President hasn't opened squad yet).")}
                      </Text>
                    ) : (
                      [...inspectedClub.squad]
                        .sort((a, b) => Number(b.ovr || 0) - Number(a.ovr || 0))
                        .map((p: Player) => (
                          <TouchableOpacity
                            key={p.id}
                            activeOpacity={0.8}
                            onPress={() => {
                              setInspectedClub(null);
                              setInspectPlayer(p);
                            }}
                            style={styles.leaderRow}
                          >
                            <View style={styles.rosterOvrBox}>
                              <Text style={styles.rosterOvrTxt}>{p.ovr}</Text>
                            </View>
                            <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 8 }}>
                              <Text style={styles.rosterName} numberOfLines={1}>
                                {p.mythicTrait ? "👑 " : ""}
                                {formatPlayerName(p.name)}
                              </Text>
                              <Text style={styles.rosterMeta}>
                                {getExactRole(p)} · {L(`عمر ${p.age}`, `Age ${p.age}`)} · ⚽ {p.goals || 0} · 🎯 {p.assists || 0}
                              </Text>
                            </View>
                            <PlayerAvatar name={p.name} nationality={p.nationality} ovr={p.ovr} size={34} />
                          </TouchableOpacity>
                        ))
                    )}
                  </View>
                </ScrollView>

                <TouchableOpacity onPress={() => setInspectedClub(null)} style={styles.rejectOfferBtn}>
                  <Text style={styles.rejectOfferTxt}>{L("إغلاق", "Close")}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* ==================== END-OF-SEASON CHAMPIONS SUMMARY MODAL ==================== */}
      <Modal
        visible={Boolean(seasonSummaryHof)}
        transparent
        animationType="fade"
        onRequestClose={() => setSeasonSummaryHof(null)}
      >
        <View style={styles.popupOverlay}>
          <View
            style={[
              styles.popupCard,
              {
                maxHeight: "88%",
                borderColor: "rgba(245,196,81,0.7)",
                padding: 0,
                overflow: "hidden",
              },
            ]}
          >
            {seasonSummaryHof && (() => {
              const allHof = worldDetails?.hallOfFame || [seasonSummaryHof];
              const leagueChamps = parseLeagueChampions(seasonSummaryHof.league_champions_json, en);
              return (
                <>
                  <LinearGradient
                    colors={["#1E1B4B", "#0F172A"]}
                    style={{
                      paddingHorizontal: 16,
                      paddingVertical: 14,
                      borderBottomWidth: 1,
                      borderBottomColor: "rgba(245,196,81,0.35)",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <Text style={{ fontSize: 28 }}>🏆</Text>
                    <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 17, textAlign: "center" }}>
                      {L(
                        `أبطال الموسم #${seasonSummaryHof.season}`,
                        `Season #${seasonSummaryHof.season} Champions`
                      )}
                    </Text>
                    <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 11.5, textAlign: "center" }}>
                      {L(
                        "الملخص الرسمي لأبطال دوري الأبطال والدوريات الأوروبية الخمسة",
                        "Official Champions League & Big-5 European Leagues Summary"
                      )}
                    </Text>
                    {allHof.length > 1 && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={{ flexGrow: 0, marginTop: 6 }}
                        contentContainerStyle={{ gap: 6, flexDirection: en ? "row" : "row-reverse" }}
                      >
                        {allHof.map((h) => {
                          const active = h.id === seasonSummaryHof.id;
                          return (
                            <TouchableOpacity
                              key={h.id}
                              onPress={() => setSeasonSummaryHof(h)}
                              style={{
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                                borderRadius: 999,
                                backgroundColor: active ? "#F5C451" : "rgba(255,255,255,0.08)",
                                borderWidth: 1,
                                borderColor: active ? "#FDE68A" : "rgba(255,255,255,0.16)",
                              }}
                            >
                              <Text
                                style={{
                                  color: active ? "#090B10" : "#CBD5E1",
                                  fontWeight: "900",
                                  fontSize: 11,
                                }}
                              >
                                {L(`الموسم #${h.season}`, `Season #${h.season}`)}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    )}
                  </LinearGradient>

                  <ScrollView
                    style={{ maxHeight: 420 }}
                    contentContainerStyle={{ padding: 14, gap: 10 }}
                    showsVerticalScrollIndicator={false}
                  >
                    {/* UCL Hero Banner */}
                    {seasonSummaryHof.ucl_champion_club && (
                      <LinearGradient
                        colors={["#1D4ED8", "#0F172A"]}
                        style={{
                          borderRadius: 14,
                          padding: 13,
                          borderWidth: 1.2,
                          borderColor: "rgba(96,165,250,0.65)",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Text style={{ color: "#93C5FD", fontWeight: "900", fontSize: 11.5 }}>
                          {L("⭐ بطل دوري أبطال أوروبا", "⭐ UEFA Champions League Winner")}
                        </Text>
                        <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: 18, textAlign: "center" }}>
                          🏆 {onlineClubName(seasonSummaryHof.ucl_champion_club)}
                        </Text>
                      </LinearGradient>
                    )}

                    {/* Big-5 European League Champions */}
                    {leagueChamps.length > 0 && (
                      <View
                        style={{
                          backgroundColor: "rgba(15,23,42,0.88)",
                          borderRadius: 14,
                          padding: 12,
                          borderWidth: 1,
                          borderColor: "rgba(245,196,81,0.3)",
                          gap: 7,
                        }}
                      >
                        <Text
                          style={{
                            color: "#F5C451",
                            fontWeight: "900",
                            fontSize: 12.5,
                            textAlign: en ? "left" : "right",
                          }}
                        >
                          {L("🏆 أبطال الدوريات الأوروبية الخمسة", "🏆 Big-5 European League Champions")}
                        </Text>
                        {leagueChamps.map((lc) => (
                          <View
                            key={lc.league}
                            style={{
                              flexDirection: en ? "row" : "row-reverse",
                              justifyContent: "space-between",
                              alignItems: "center",
                              backgroundColor: "rgba(255,255,255,0.04)",
                              borderRadius: 10,
                              paddingHorizontal: 10,
                              paddingVertical: 7,
                            }}
                          >
                            <Text style={{ color: "#CBD5E1", fontWeight: "700", fontSize: 12 }}>
                              {lc.league}
                            </Text>
                            <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 12.5 }}>
                              🥇 {onlineClubName(lc.club)}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {/* Presidents Cup & Ballon d'Or */}
                    <View style={{ gap: 8 }}>
                      {seasonSummaryHof.presidents_cup_winner && (
                        <View
                          style={{
                            backgroundColor: "rgba(14,116,144,0.18)",
                            borderRadius: 12,
                            paddingHorizontal: 12,
                            paddingVertical: 9,
                            borderWidth: 1,
                            borderColor: "rgba(56,189,248,0.4)",
                            flexDirection: en ? "row" : "row-reverse",
                            justifyContent: "space-between",
                            alignItems: "center",
                          }}
                        >
                          <Text style={{ color: "#7DD3FC", fontWeight: "800", fontSize: 12 }}>
                            {L("⚔️ بطل كأس الرؤساء", "⚔️ Presidents Cup")}
                          </Text>
                          <Text style={{ color: "#F8FAFC", fontWeight: "900", fontSize: 13 }}>
                            {onlineClubName(seasonSummaryHof.presidents_cup_winner)}
                          </Text>
                        </View>
                      )}

                      {seasonSummaryHof.ballon_dor_player && (
                        <View
                          style={{
                            backgroundColor: "rgba(245,196,81,0.12)",
                            borderRadius: 12,
                            padding: 11,
                            borderWidth: 1,
                            borderColor: "rgba(245,196,81,0.45)",
                            alignItems: en ? "flex-start" : "flex-end",
                            gap: 2,
                          }}
                        >
                          <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 11.5 }}>
                            {L("🟡 الفائز بالكرة الذهبية", "🟡 Ballon d'Or Winner")}
                          </Text>
                          <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: 14 }}>
                            {formatPlayerName(seasonSummaryHof.ballon_dor_player)}
                          </Text>
                          <Text style={{ color: "#CBD5E1", fontWeight: "700", fontSize: 11.5 }}>
                            {onlineClubName(seasonSummaryHof.ballon_dor_club || "")} · {seasonSummaryHof.ballon_dor_ovr ?? 90} OVR · ⚽{seasonSummaryHof.ballon_dor_goals ?? 0} · 🎯{seasonSummaryHof.ballon_dor_assists ?? 0}
                          </Text>
                        </View>
                      )}
                    </View>
                  </ScrollView>

                  <View
                    style={{
                      flexDirection: en ? "row" : "row-reverse",
                      gap: 8,
                      padding: 12,
                      borderTopWidth: 1,
                      borderTopColor: "rgba(255,255,255,0.08)",
                    }}
                  >
                    <TouchableOpacity
                      onPress={() => {
                        setSeasonSummaryHof(null);
                        handleOpenAwardsCeremony();
                      }}
                      style={[styles.primaryBtn, { flex: 1, paddingVertical: 10 }]}
                    >
                      <Text style={styles.primaryBtnTxt}>
                        {L("🏆 حفل الجوائز", "🏆 Awards Gala")}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setSeasonSummaryHof(null)}
                      style={[styles.rejectOfferBtn, { flex: 1, paddingVertical: 10 }]}
                    >
                      <Text style={styles.rejectOfferTxt}>{L("إغلاق", "Close")}</Text>
                    </TouchableOpacity>
                  </View>
                </>
              );
            })()}
          </View>
        </View>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  stakeChip: {
    backgroundColor: "rgba(245,196,81,0.16)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.5)",
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  stakeChipActive: { backgroundColor: "#F5C451", borderColor: "#F5C451" },
  stakeChipTxt: { color: "#FDE68A", fontWeight: "900", fontSize: 11.5 },
  leaderRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(7,11,20,0.75)",
    borderRadius: 11,
    padding: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  badgeLine: { color: "#FDE68A", fontWeight: "800", fontSize: 10.5, marginTop: 2, textAlign: "right" },
  feedChatBubble: {
    backgroundColor: "rgba(30,41,59,0.92)",
    borderColor: "rgba(56,189,248,0.35)",
  },
  naturalGrowNote: { color: "#A7F3D0", fontWeight: "700", fontSize: 11, textAlign: "right", marginBottom: 4 },
  facilityRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(7,11,20,0.72)",
    borderRadius: 12,
    padding: 9,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  facUpgradeBtn: {
    backgroundColor: "#F5C451",
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  facUpgradeTxt: { color: "#090B10", fontWeight: "900", fontSize: 10.5 },
  sellListBtn: {
    backgroundColor: "rgba(245,196,81,0.18)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.5)",
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  sellListBtnTxt: { color: "#FDE68A", fontWeight: "900", fontSize: 10.5 },
  marketSubRow: { flexDirection: "row", gap: 8 },
  marketSubBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
  },
  marketSubBtnActive: { backgroundColor: "rgba(245,196,81,0.2)", borderColor: "#F5C451" },
  marketSubTxt: { color: "#94A3B8", fontWeight: "800", fontSize: 11.5 },
  marketSubTxtActive: { color: "#FDE68A", fontWeight: "900" },
  offerCard: {
    backgroundColor: "rgba(7,11,20,0.78)",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.35)",
    gap: 3,
  },
  offerTitle: { color: "#38BDF8", fontWeight: "900", fontSize: 12, textAlign: "right" },
  offerBody: { color: "#FFFFFF", fontWeight: "900", fontSize: 13, textAlign: "right" },
  offerMeta: { color: "#34D399", fontWeight: "800", fontSize: 11.5, textAlign: "right" },
  acceptOfferBtn: {
    flex: 1,
    backgroundColor: "#10B981",
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
    alignItems: "center",
  },
  acceptOfferTxt: { color: "#052E16", fontWeight: "900", fontSize: 12 },
  rejectOfferBtn: {
    backgroundColor: "rgba(239,68,68,0.2)",
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.45)",
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  rejectOfferTxt: { color: "#FCA5A5", fontWeight: "900", fontSize: 11.5 },
  popupOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.78)",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
  },
  popupCard: {
    width: "100%",
    maxWidth: 370,
    backgroundColor: "#0F172A",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#F5C451",
    gap: 9,
  },
  popupTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 15.5, textAlign: "center" },
  popupSub: { color: "#FFFFFF", fontWeight: "900", fontSize: 13.5, textAlign: "right" },
  popupRule: { color: "#CBD5E1", fontWeight: "700", fontSize: 11.5, textAlign: "right", lineHeight: 17 },
  popupLabel: { color: "#94A3B8", fontWeight: "800", fontSize: 11, textAlign: "right" },
  quickPriceChip: {
    flex: 1,
    backgroundColor: "rgba(245,196,81,0.16)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.45)",
    borderRadius: 8,
    paddingVertical: 6,
    alignItems: "center",
  },
  quickPriceTxt: { color: "#FDE68A", fontWeight: "900", fontSize: 11 },
  swapChip: {
    backgroundColor: "rgba(30,41,59,0.9)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  swapChipActive: { backgroundColor: "rgba(56,189,248,0.22)", borderColor: "#38BDF8" },
  swapChipTxt: { color: "#F8FAFC", fontWeight: "800", fontSize: 11 },
  roleGroupHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: "rgba(15,23,42,0.85)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  roleGroupTitle: { color: "#F8FAFC", fontWeight: "900", fontSize: 12 },
  roleGroupCount: { color: "#94A3B8", fontWeight: "900", fontSize: 11 },
  auctionCardHint: { color: "#FDE68A", fontWeight: "800", fontSize: 10.5, marginTop: 3 },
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
  bottomNav: {
    flexDirection: "row",
    flexShrink: 0,
    backgroundColor: "#080E1E",
    borderTopWidth: 1,
    borderTopColor: "rgba(245,196,81,0.28)",
    paddingVertical: 6,
    paddingHorizontal: 4,
    paddingBottom: 10,
  },
  bottomNavItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 5,
    borderRadius: 10,
    gap: 2,
  },
  bottomNavItemActive: {
    backgroundColor: "rgba(245,196,81,0.16)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.5)",
  },
  bottomNavIcon: { fontSize: 16 },
  bottomNavLbl: { color: "#94A3B8", fontWeight: "800", fontSize: 10 },
  bottomNavLblActive: { color: "#FDE68A", fontWeight: "900" },
  clubHeroCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.2,
    borderColor: "rgba(245,196,81,0.4)",
  },
  rosterRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(9,15,30,0.85)",
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    gap: 6,
  },
  rolePill: {
    minWidth: 34,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 7,
    alignItems: "center",
  },
  rolePillTxt: { color: "#090B10", fontWeight: "900", fontSize: 10.5 },
  rosterName: { color: "#F8FAFC", fontWeight: "900", fontSize: 12.5 },
  rosterMeta: { color: "#94A3B8", fontWeight: "700", fontSize: 10.5, marginTop: 1 },
  rosterOvrBox: {
    backgroundColor: "rgba(245,196,81,0.18)",
    borderWidth: 1,
    borderColor: "#F5C451",
    borderRadius: 8,
    minWidth: 34,
    paddingVertical: 4,
    alignItems: "center",
  },
  rosterOvrTxt: { color: "#FDE68A", fontWeight: "900", fontSize: 12.5 },
  trainBtn: {
    backgroundColor: "rgba(52,211,153,0.18)",
    borderWidth: 1,
    borderColor: "#34D399",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  trainBtnTxt: { color: "#6EE7B7", fontWeight: "900", fontSize: 10.5 },
  uclChipActive: {
    backgroundColor: "#2563EB",
    borderColor: "#93C5FD",
  },
  uclHero: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.2,
    borderColor: "rgba(96,165,250,0.5)",
    alignItems: "center",
    gap: 4,
  },
  uclHeroTitle: { color: "#DBEAFE", fontWeight: "900", fontSize: 15, textAlign: "center" },
  uclHeroSub: { color: "#93C5FD", fontWeight: "700", fontSize: 11.5, textAlign: "center" },
  uclStageTitle: { color: "#93C5FD", fontWeight: "900", fontSize: 13, textAlign: "right" },
  uclLockedStage: {
    backgroundColor: "rgba(15,23,42,0.65)",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(96,165,250,0.22)",
    gap: 4,
  },
  uclMatchCard: {
    backgroundColor: "rgba(23,37,84,0.6)",
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: "rgba(96,165,250,0.4)",
    gap: 4,
  },
  standingUclBorder: {
    borderRightWidth: 3,
    borderRightColor: "#22C55E",
  },
  standingRelBorder: {
    borderRightWidth: 3,
    borderRightColor: "#EF4444",
  },
});
