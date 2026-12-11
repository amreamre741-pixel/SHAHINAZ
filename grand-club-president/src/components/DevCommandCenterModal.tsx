import React, { useEffect, useMemo, useState } from "react";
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
import PlayerAvatar from "./PlayerAvatar";
import PlayerCardModal from "./PlayerCardModal";
import { getAllWorldClubsSnapshot } from "../data/leagues";
import { advanceCareerDays, autoPickStartingXI, getClubOvr } from "../engine/gameEngine";
import { formatPlayerName } from "../utils/playerNames";
import { isEn, L, toggleEnglish, useLocale } from "../i18n";
import type {
  CareerState,
  MythicTraitId,
  Player,
  PlayerPosition,
  PlayerRole,
} from "../types/game";
import {
  adjustUserBudget,
  broadcastDevAnnouncement,
  clearWorldAuctions,
  createOnlineWorld,
  deleteOnlineAuction,
  deleteOnlineWorld,
  deleteWorldFeedMessage,
  evictWorldClub,
  getAdminFeedback,
  getAdminStats,
  getAdminUsers,
  getWorldDetails,
  getWorldEconomyRadar,
  giftAllPresidents,
  giftUserBudget,
  giftWorldBudget,
  launchFlashAuction,
  listWorlds,
  manageAdminFeedback,
  muteOnlineUser,
  releaseUserClub,
  resetOnlineWorld,
  sendWorldAnnouncement,
  sendWorldMassGift,
  setAdminUserBan,
  tickWorldMultiRounds,
  type AdminStatsResponse,
  type AdminUserRow,
  type ChatReportRow,
  type FeedbackRow,
  type OnlineWorldSummary,
  type StoredAuth,
  type WorldDetailsResponse,
  type WorldEconomyRadar,
} from "../services/onlineApi";

interface DevCommandCenterModalProps {
  visible: boolean;
  auth: StoredAuth | null;
  career: CareerState | null;
  onUpdateCareer: (next: CareerState) => void;
  onClose: () => void;
}

type DevTab = "forge" | "steal" | "career" | "worlds" | "users" | "inbox";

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

const ROLES: { role: PlayerRole; pos: PlayerPosition }[] = [
  { role: "CF", pos: "FWD" },
  { role: "LW", pos: "FWD" },
  { role: "RW", pos: "FWD" },
  { role: "CAM", pos: "MID" },
  { role: "CM", pos: "MID" },
  { role: "CDM", pos: "MID" },
  { role: "CB", pos: "DEF" },
  { role: "LB", pos: "DEF" },
  { role: "RB", pos: "DEF" },
  { role: "GK", pos: "GK" },
];

const AUCTION_LEGEND_PRESETS: {
  label: string;
  name: string;
  pos: PlayerPosition;
  role: PlayerRole;
  ovr: string;
  age: string;
  bid: string;
  trait: MythicTraitId | null;
}[] = [
  // الهجوم (FWD)
  { label: "🇧🇷 رونالدو الظاهرة 98", name: "Ronaldo Nazário", pos: "FWD", role: "CF", ovr: "98", age: "21", bid: "155", trait: "goat_cr7" },
  { label: "🐐 ميسي 98", name: "Lionel Messi", pos: "FWD", role: "RW", ovr: "98", age: "22", bid: "155", trait: "goat_pulga" },
  { label: "⚡ كريستيانو 98", name: "Cristiano Ronaldo", pos: "FWD", role: "CF", ovr: "98", age: "23", bid: "155", trait: "goat_cr7" },
  { label: "👑 بيليه 98", name: "Pelé", pos: "FWD", role: "CF", ovr: "98", age: "21", bid: "155", trait: "goat_cr7" },
  { label: "🇦🇷 مارادونا 98", name: "Diego Maradona", pos: "FWD", role: "RW", ovr: "98", age: "23", bid: "155", trait: "goat_pulga" },
  { label: "🦢 فان باستن 96", name: "Marco van Basten", pos: "FWD", role: "CF", ovr: "96", age: "23", bid: "140", trait: "goat_cr7" },
  { label: "🎭 رونالدينيو 96", name: "Ronaldinho", pos: "FWD", role: "LW", ovr: "96", age: "24", bid: "140", trait: "goat_joga" },
  { label: "🎭 نيمار 95", name: "Neymar Jr", pos: "FWD", role: "LW", ovr: "95", age: "23", bid: "130", trait: "goat_joga" },
  { label: "🎭 غارينشا 96", name: "Garrincha", pos: "FWD", role: "RW", ovr: "96", age: "24", bid: "135", trait: "goat_joga" },
  { label: "🎭 جورج بيست 95", name: "George Best", pos: "FWD", role: "LW", ovr: "95", age: "23", bid: "125", trait: "goat_joga" },
  { label: "👑 كرويف 97", name: "Johan Cruyff", pos: "FWD", role: "CF", ovr: "97", age: "24", bid: "145", trait: "goat_cr7" },
  { label: "⚡ هنري 96", name: "Thierry Henry", pos: "FWD", role: "LW", ovr: "96", age: "24", bid: "135", trait: "goat_pulga" },
  { label: "🇮🇹 ديل بييرو 95", name: "Alessandro Del Piero", pos: "FWD", role: "LW", ovr: "95", age: "23", bid: "130", trait: "goat_pulga" },
  { label: "🦁 إبراهيموفيتش 95", name: "Zlatan Ibrahimović", pos: "FWD", role: "CF", ovr: "95", age: "25", bid: "125", trait: "goat_cr7" },

  // الوسط (MID)
  { label: "🎩 زيدان 97", name: "Zinedine Zidane", pos: "MID", role: "CAM", ovr: "97", age: "25", bid: "145", trait: "goat_maestro" },
  { label: "🪄 إنييستا 96", name: "Andrés Iniesta", pos: "MID", role: "CM", ovr: "96", age: "24", bid: "135", trait: "goat_maestro" },
  { label: "🧠 تشافي 96", name: "Xavi Hernández", pos: "MID", role: "CM", ovr: "96", age: "25", bid: "135", trait: "goat_maestro" },
  { label: "✨ كاكا 96", name: "Kaká", pos: "MID", role: "CAM", ovr: "96", age: "24", bid: "135", trait: "goat_maestro" },
  { label: "🎼 بيرلو 95", name: "Andrea Pirlo", pos: "MID", role: "CDM", ovr: "95", age: "25", bid: "125", trait: "goat_maestro" },
  { label: "🦁 فييرا 95", name: "Patrick Vieira", pos: "MID", role: "CDM", ovr: "95", age: "25", bid: "125", trait: "goat_vieira" },
  { label: "⚙️ ماتيوس 95", name: "Lothar Matthäus", pos: "MID", role: "CM", ovr: "95", age: "25", bid: "125", trait: "goat_vieira" },
  { label: "🇭🇷 مودريتش 95", name: "Luka Modrić", pos: "MID", role: "CM", ovr: "95", age: "26", bid: "120", trait: "goat_maestro" },
  { label: "🔥 جيرارد 94", name: "Steven Gerrard", pos: "MID", role: "CM", ovr: "94", age: "25", bid: "115", trait: "goat_vieira" },

  // الدفاع (DEF)
  { label: "🛡️ مالديني 97", name: "Paolo Maldini", pos: "DEF", role: "CB", ovr: "97", age: "24", bid: "140", trait: "goat_maldini" },
  { label: "👑 القيصر بيكنباور 97", name: "Franz Beckenbauer", pos: "DEF", role: "CB", ovr: "97", age: "25", bid: "140", trait: "goat_maldini" },
  { label: "🧱 راموس 96", name: "Sergio Ramos", pos: "DEF", role: "CB", ovr: "96", age: "25", bid: "130", trait: "goat_maldini" },
  { label: "🛡️ نيستا 95", name: "Alessandro Nesta", pos: "DEF", role: "CB", ovr: "95", age: "25", bid: "125", trait: "goat_maldini" },
  { label: "🏆 كانافارو 95", name: "Fabio Cannavaro", pos: "DEF", role: "CB", ovr: "95", age: "26", bid: "125", trait: "goat_maldini" },
  { label: "🚀 ر. كارلوس 95", name: "Roberto Carlos", pos: "DEF", role: "LB", ovr: "95", age: "24", bid: "125", trait: "goat_carlos" },
  { label: "⚡ كافو 95", name: "Cafu", pos: "DEF", role: "RB", ovr: "95", age: "25", bid: "120", trait: "goat_carlos" },
  { label: "🎯 لام 94", name: "Philipp Lahm", pos: "DEF", role: "RB", ovr: "94", age: "25", bid: "115", trait: "goat_carlos" },

  // الحراس (GK)
  { label: "🦁 أوليفر كان 96", name: "Oliver Kahn", pos: "GK", role: "GK", ovr: "96", age: "26", bid: "130", trait: "goat_buffon" },
  { label: "🕷️ ليف ياشين 97", name: "Lev Yashin", pos: "GK", role: "GK", ovr: "97", age: "26", bid: "135", trait: "goat_buffon" },
  { label: "🧤 بوفون 96", name: "Gianluigi Buffon", pos: "GK", role: "GK", ovr: "96", age: "25", bid: "130", trait: "goat_buffon" },
  { label: "🧤 كاسياس 95", name: "Iker Casillas", pos: "GK", role: "GK", ovr: "95", age: "24", bid: "120", trait: "goat_buffon" },
  { label: "🧤 نوير 95", name: "Manuel Neuer", pos: "GK", role: "GK", ovr: "95", age: "25", bid: "120", trait: "goat_buffon" },
];

export default function DevCommandCenterModal({
  visible,
  auth,
  career,
  onUpdateCareer,
  onClose,
}: DevCommandCenterModalProps) {
  useLocale();
  const en = isEn();
  const [tab, setTab] = useState<DevTab>("forge");
  const [busy, setBusy] = useState(false);
  const [worldRadar, setWorldRadar] = useState<WorldEconomyRadar | null>(null);
  const [eventGiftReason, setEventGiftReason] = useState("");

  // 1. Forge tab state
  const [customName, setCustomName] = useState("");
  const [customAge, setCustomAge] = useState("18");
  const [customOvr, setCustomOvr] = useState(99);
  const [customRoleIdx, setCustomRoleIdx] = useState(0);
  const [customTrait, setCustomTrait] = useState<MythicTraitId | undefined>("goat_pulga");
  const [selectedSquadId, setSelectedSquadId] = useState<string | null>(null);

  // 2. Steal & Switch tab state
  const [searchQuery, setSearchQuery] = useState("");

  // 3. Rival sabotage state
  const [selectedRivalId, setSelectedRivalId] = useState<string | null>(null);

  // 4. Online worlds admin state
  const [worlds, setWorlds] = useState<OnlineWorldSummary[]>([]);
  const [selectedWorldId, setSelectedWorldId] = useState<string>("world_1");
  const [worldDetails, setWorldDetails] = useState<WorldDetailsResponse | null>(null);
  const [broadcastMsg, setBroadcastMsg] = useState("");
  const [newWorldName, setNewWorldName] = useState("🌍 سيرفر النخبة #2");
  const [newWorldPlayers, setNewWorldPlayers] = useState("100");
  const [newWorldSeasons, setNewWorldSeasons] = useState("15");
  const [newWorldDays, setNewWorldDays] = useState("3");

  // Custom Auction builder state
  const [aucName, setAucName] = useState("Lionel Messi");
  const [aucPos, setAucPos] = useState<PlayerPosition>("FWD");
  const [aucRole, setAucRole] = useState<PlayerRole>("RW");
  const [aucOvr, setAucOvr] = useState("98");
  const [aucAge, setAucAge] = useState("21");
  const [aucTrait, setAucTrait] = useState<MythicTraitId | null>("goat_pulga");
  const [aucBid, setAucBid] = useState("140");
  const [aucDuration, setAucDuration] = useState("90");
  const [aucPresetFilter, setAucPresetFilter] = useState<"ALL" | PlayerPosition>("ALL");
  const [previewPlayer, setPreviewPlayer] = useState<Player | null>(null);
  const [announceMsg, setAnnounceMsg] = useState("");

  // 5. Users & stats state
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [userActivityFilter, setUserActivityFilter] = useState<"all" | "online" | "today" | "inactive">("all");
  // 6. Dev Inbox state (bug reports, suggestions, complaints & chat reports)
  const [feedbackList, setFeedbackList] = useState<FeedbackRow[]>([]);
  const [chatReports, setChatReports] = useState<ChatReportRow[]>([]);

  const userClub = useMemo(
    () => (career ? career.clubs.find((c) => c.id === career.userClubId) || null : null),
    [career]
  );

  const worldCatalog = useMemo(() => (visible ? getAllWorldClubsSnapshot() : []), [visible]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const out: { player: Player; clubName: string }[] = [];
    for (const item of worldCatalog) {
      for (const p of item.club.players) {
        const display = formatPlayerName(p.name).toLowerCase();
        const raw = p.name.toLowerCase();
        if (!q ? p.ovr >= 88 : display.includes(q) || raw.includes(q)) {
          out.push({ player: p, clubName: item.club.nameAr });
          if (out.length >= 25) return out;
        }
      }
    }
    return out;
  }, [worldCatalog, searchQuery]);

  const loadOnlineAdminData = async () => {
    if (!auth?.user.isDev) return;
    try {
      setBusy(true);
      const [wList, st, uList, fbRes] = await Promise.all([
        listWorlds(),
        getAdminStats(auth.token),
        getAdminUsers(auth.token),
        getAdminFeedback(auth.token).catch(() => ({ feedback: [], chatReports: [] })),
      ]);
      setWorlds(wList);
      setStats(st);
      setUsers(uList);
      setFeedbackList(fbRes.feedback);
      setChatReports(fbRes.chatReports);
      const targetId = wList.some((w) => w.id === selectedWorldId) ? selectedWorldId : wList[0]?.id;
      if (targetId) {
        setSelectedWorldId(targetId);
        const [det, rad] = await Promise.all([
          getWorldDetails(targetId, auth.token),
          getWorldEconomyRadar(auth.token, targetId).catch(() => null),
        ]);
        setWorldDetails(det);
        setWorldRadar(rad);
      }
    } catch (e: any) {
      Alert.alert(L("تنبيه", "Notice"), e?.message || L("تعذر تحميل بيانات السيرفر", "Could not load server data"));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (visible && auth?.user.isDev) {
      if (tab === "worlds" || tab === "users" || tab === "inbox") {
        loadOnlineAdminData();
      } else {
        // Silently load unread feedback & chat reports for the red Inbox badge
        getAdminFeedback(auth.token)
          .then((fbRes) => {
            setFeedbackList(fbRes.feedback);
            setChatReports(fbRes.chatReports);
          })
          .catch(() => {});
      }
    }
  }, [visible, tab]);

  if (!auth?.user.isDev) return null;

  // ==================== TAB 1: GOAT FORGE & SQUAD EDITOR ====================
  const handleCreateCustomLegend = () => {
    if (!career || !userClub) {
      Alert.alert("تنبيه", "افتح أو ابدأ مسيرة أولاً لضم اللاعب لفريقك.");
      return;
    }
    const name = customName.trim() || "Amr El-Legend";
    const age = Math.max(16, Math.min(38, Number(customAge) || 18));
    const roleObj = ROLES[customRoleIdx] || ROLES[0];
    const newPlayer: Player = {
      id: `dev_goat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      position: roleObj.pos,
      role: roleObj.role,
      age,
      ovr: customOvr,
      potential: 99,
      valueM: customOvr >= 95 ? 200 : 120,
      wageK: 150,
      nationality: "🇩🇿",
      goals: 0,
      assists: 0,
      fitness: 100,
      injuredDays: 0,
      morale: 100,
      contractYears: 5,
      mythicTrait: customTrait,
    };

    const next: CareerState = {
      ...career,
      clubs: career.clubs.map((c) =>
        c.id === career.userClubId ? { ...c, players: [newPlayer, ...c.players] } : c
      ),
    };
    onUpdateCareer(next);
    setCustomName("");
    Alert.alert(
      "🧬 تم صنع الأسطورة!",
      `انضم ${name} (${customOvr} OVR · ${roleObj.role} · عمر ${age}) إلى ${userClub.nameAr} فوراً!`
    );
  };

  const mutateSelectedPlayer = (fn: (p: Player) => Player, msg: string) => {
    if (!career || !userClub) return;
    const pid = selectedSquadId || userClub.players[0]?.id;
    if (!pid) return;
    const next: CareerState = {
      ...career,
      clubs: career.clubs.map((c) =>
        c.id === career.userClubId
          ? { ...c, players: c.players.map((p) => (p.id === pid ? fn(p) : p)) }
          : c
      ),
    };
    onUpdateCareer(next);
    Alert.alert("👑 تم التعديل", msg);
  };

  const handleActivateDreamTeam = () => {
    if (!career || !userClub) return;
    const xiSet = new Set(
      (career.startingXIIds || []).length >= 11
        ? career.startingXIIds
        : userClub.players.slice(0, 11).map((p) => p.id)
    );
    let fwdIdx = 0;
    let midIdx = 0;
    let defIdx = 0;
    let gkDone = false;

    const next: CareerState = {
      ...career,
      clubs: career.clubs.map((c) => {
        if (c.id !== career.userClubId) return c;
        return {
          ...c,
          players: c.players.map((p) => {
            if (!xiSet.has(p.id)) return p;
            let trait: MythicTraitId | undefined = p.mythicTrait;
            if (p.position === "FWD") {
              trait = fwdIdx % 2 === 0 ? "goat_pulga" : "goat_cr7";
              fwdIdx++;
            } else if (p.position === "MID") {
              trait = midIdx % 2 === 0 ? "goat_maestro" : "goat_vieira";
              midIdx++;
            } else if (p.position === "DEF") {
              trait = defIdx % 2 === 0 ? "goat_maldini" : "goat_carlos";
              defIdx++;
            } else if (p.position === "GK" && !gkDone) {
              trait = "goat_buffon";
              gkDone = true;
            }
            return {
              ...p,
              ovr: 99,
              potential: 99,
              fitness: 100,
              morale: 100,
              injuredDays: 0,
              contractYears: 5,
              mythicTrait: trait,
            };
          }),
        };
      }),
    };
    onUpdateCareer(next);
    Alert.alert(
      "👑 فريق الأحلام الأسطوري مفعّل!",
      "تحول جميع اللاعبين الـ 11 الأساسيين إلى 99 OVR مع توزيع المواهب الـ 7 الأسطورية بالكامل!"
    );
  };

  // ==================== TAB 2: FORCE SIGN & SWITCH CLUB ====================
  const handleForceSign = (p: Player, fromClub: string) => {
    if (!career || !userClub) {
      Alert.alert("تنبيه", "افتح مسيرة أولاً لخطف اللاعب.");
      return;
    }
    if (userClub.players.some((x) => x.name === p.name)) {
      Alert.alert("تنبيه", `${formatPlayerName(p.name)} موجود بالفعل في تشكيلتك!`);
      return;
    }
    const clone: Player = {
      ...p,
      id: `stolen_${p.id}_${Date.now().toString(36)}`,
      fitness: 100,
      morale: 100,
      injuredDays: 0,
      contractYears: 5,
      goals: 0,
      assists: 0,
      onLoanTo: undefined,
    };
    const next: CareerState = {
      ...career,
      clubs: career.clubs.map((c) =>
        c.id === career.userClubId
          ? { ...c, players: [clone, ...c.players] }
          : { ...c, players: c.players.filter((pl) => pl.name !== p.name) }
      ),
      europeClubs: Array.isArray(career.europeClubs)
        ? career.europeClubs.map((ec) =>
            ec.id === career.userClubId
              ? ec
              : { ...ec, players: ec.players.filter((pl) => pl.name !== p.name) }
          )
        : career.europeClubs,
    };
    onUpdateCareer(next);
    Alert.alert(
      "🕵️ تم خطف النجم مجاناً!",
      `انتقل ${formatPlayerName(p.name)} (${p.ovr} OVR) من ${fromClub} إلى ${userClub.nameAr} بقيمة €0!`
    );
  };

  const handleSwitchClub = (newClubId: string, clubNameAr: string) => {
    if (!career) return;
    const target = career.clubs.find((c) => c.id === newClubId);
    if (!target) return;
    const next: CareerState = {
      ...career,
      userClubId: newClubId,
      startingXIIds: autoPickStartingXI(target, career.tactics?.formation || "4-3-3"),
    };
    onUpdateCareer(next);
    Alert.alert("🔄 تم تبديل النادي!", `أصبحت الآن الرئيس الرسمي لنادي ${clubNameAr}!`);
  };

  // ==================== TAB 3: CAREER & RIVAL GOD CONTROLS ====================
  const handleInjectBudget = (amountM: number) => {
    if (!career || !userClub) return;
    const next: CareerState = {
      ...career,
      clubs: career.clubs.map((c) =>
        c.id === career.userClubId ? { ...c, budgetM: Math.round((c.budgetM + amountM) * 10) / 10 } : c
      ),
    };
    onUpdateCareer(next);
    Alert.alert("💰 تم الضخ!", `أُضيف +€${amountM}M إلى خزينة ${userClub.nameAr}!`);
  };

  const handleMaxEverything = () => {
    if (!career || !userClub) return;
    const next: CareerState = {
      ...career,
      fanHappiness: 100,
      boardConfidence: 100,
      clubs: career.clubs.map((c) =>
        c.id === career.userClubId
          ? {
              ...c,
              stadiumCapacity: Math.max(c.stadiumCapacity, 120000),
              facilities: { stadium: 15, training: 15, youth: 15, medical: 15, marketing: 15 },
              players: c.players.map((p) => ({ ...p, fitness: 100, morale: 100, injuredDays: 0 })),
            }
          : c
      ),
    };
    onUpdateCareer(next);
    Alert.alert("⚡ ترقية شاملة!", "كل المنشآت Lv 15 + الجماهير والإدارة 100% + شفاء كامل للفريق!");
  };

  const handleGrantTrophy = (kind: "league" | "ucl" | "cup" | "cwc") => {
    if (!career) return;
    const next: CareerState = {
      ...career,
      trophiesLeague: (career.trophiesLeague || 0) + (kind === "league" ? 1 : 0),
      trophiesUcl: (career.trophiesUcl || 0) + (kind === "ucl" ? 1 : 0),
      trophiesCup: (career.trophiesCup || 0) + (kind === "cup" ? 1 : 0),
      trophiesCwc: (career.trophiesCwc || 0) + (kind === "cwc" ? 1 : 0),
    };
    onUpdateCareer(next);
    Alert.alert("🏆 لقب جديد!", "تمت إضافة البطولة إلى خزينة ألقابك فوراً!");
  };

  const handleFastForwardDays = (days: number) => {
    if (!career) return;
    onUpdateCareer(advanceCareerDays(career, days));
    Alert.alert("⏩ تسريع الزمن", `تم التقدم ${days} يوماً بنجاح!`);
  };

  const handleSabotageRival = (mode: "budget" | "ovr") => {
    if (!career) return;
    const rivals = career.clubs.filter((c) => c.id !== career.userClubId);
    const rivalId = selectedRivalId || rivals[0]?.id;
    const rival = rivals.find((c) => c.id === rivalId);
    if (!rival) return;
    const next: CareerState = {
      ...career,
      clubs: career.clubs.map((c) => {
        if (c.id !== rival.id) return c;
        if (mode === "budget") return { ...c, budgetM: Math.max(5, Math.round(c.budgetM * 0.2)) };
        return {
          ...c,
          players: c.players.map((p) => ({ ...p, ovr: Math.max(60, p.ovr - 12), fitness: 55 })),
        };
      }),
    };
    onUpdateCareer(next);
    Alert.alert(
      "😈 تم إضعاف المنافس!",
      mode === "budget"
        ? `تم خصم 80% من ميزانية ${rival.nameAr}!`
        : `تم خفض طاقة جميع لاعبي ${rival.nameAr} بمقدار -12 OVR!`
    );
  };

  // ==================== TAB 4 & 5: ONLINE WORLDS & USERS ====================
  const runOnlineAction = async (fn: () => Promise<string>) => {
    try {
      setBusy(true);
      const msg = await fn();
      Alert.alert("👑 تم التنفيذ", msg);
      await loadOnlineAdminData();
    } catch (e: any) {
      Alert.alert("خطأ", e?.message || "تعذر تنفيذ العملية");
    } finally {
      setBusy(false);
    }
  };

  const openFeedbackCount = feedbackList.filter((f) => f.status !== "resolved").length;
  const totalUnreadInbox = openFeedbackCount + chatReports.length;
  const TABS: { id: DevTab; label: string; badge?: number }[] = [
    { id: "forge", label: L("🧬 الأساطير", "🧬 Forge") },
    { id: "steal", label: L("🕵️ خطف", "🕵️ Steal") },
    { id: "career", label: L("⚡ المسيرة", "⚡ Career") },
    { id: "worlds", label: L("🌐 السيرفرات", "🌐 Worlds") },
    { id: "users", label: L("👥 اللاعبون", "👥 Users") },
    { id: "inbox", label: L("📩 البريد", "📩 Inbox"), badge: totalUnreadInbox },
  ];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <LinearGradient colors={["#090704", "#151107", "#070B14"]} style={styles.root}>
        {/* Royal Gold Header */}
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
          <View style={{ flex: 1, alignItems: "flex-end", marginLeft: 8 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {L("👑 مركز قيادة المطور · GOD MODE v21.0", "👑 Dev Command Center · GOD MODE v21.0")}
            </Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {L("صلاحيات كاملة حصرية لـ", "Full Live-Ops access for")} {auth.user.displayName}
            </Text>
          </View>
        </View>

        {busy && (
          <View style={styles.busyBar}>
            <ActivityIndicator size="small" color="#F5C451" />
            <Text style={styles.busyTxt}>{L("جاري تنفيذ أمر المطور...", "Executing dev command...")}</Text>
          </View>
        )}

        {/* 6 Command Tabs with Red Unread Inbox Badge */}
        <View style={styles.tabsRow}>
          {TABS.map((tb) => (
            <TouchableOpacity
              key={tb.id}
              onPress={() => setTab(tb.id)}
              style={[styles.tabBtn, tab === tb.id && styles.tabBtnActive, { flexDirection: "row", alignItems: "center", gap: 4 }]}
            >
              <Text style={[styles.tabTxt, tab === tb.id && styles.tabTxtActive]}>{tb.label}</Text>
              {(tb.badge ?? 0) > 0 && (
                <View
                  style={{
                    backgroundColor: "#EF4444",
                    borderRadius: 999,
                    minWidth: 18,
                    height: 18,
                    paddingHorizontal: 4,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: 10 }}>
                    {(tb.badge ?? 0) > 99 ? "99+" : tb.badge}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* ==================== TAB 1: GOAT FORGE ==================== */}
          {tab === "forge" && (
            <View style={{ gap: 12 }}>
              <TouchableOpacity onPress={handleActivateDreamTeam} activeOpacity={0.9}>
                <LinearGradient colors={["#F59E0B", "#B45309"]} style={styles.dreamBtn}>
                  <Text style={styles.dreamBtnTitle}>👑 تفعيل فريق الأحلام بضغطة زر!</Text>
                  <Text style={styles.dreamBtnSub}>
                    كل الـ 11 الأساسيين 99 OVR + توزيع المواهب السبع الأسطورية + لياقة 100%
                  </Text>
                </LinearGradient>
              </TouchableOpacity>

              {/* Create Custom Legend */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>🧬 صانع اللاعب الأسطوري من الصفر</Text>
                <Text style={styles.subLbl}>اسم اللاعب:</Text>
                <TextInput
                  value={customName}
                  onChangeText={setCustomName}
                  placeholder="اسم اللاعب (مثال: Amr El-Legend)"
                  placeholderTextColor="#64748B"
                  style={styles.input}
                />
                <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>العمر</Text>
                    <TextInput
                      value={customAge}
                      onChangeText={setCustomAge}
                      keyboardType="numeric"
                      placeholder="18"
                      placeholderTextColor="#64748B"
                      style={[styles.input, { textAlign: "center" }]}
                    />
                  </View>
                  <View style={{ flex: 2.2 }}>
                    <Text style={styles.fieldLabel}>القوة (OVR)</Text>
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      {[88, 93, 96, 99].map((v) => (
                        <TouchableOpacity
                          key={v}
                          onPress={() => setCustomOvr(v)}
                          style={[styles.pillBtn, { flex: 1 }, customOvr === v && styles.pillBtnActive]}
                        >
                          <Text style={styles.pillTxt}>{v}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                </View>

                <Text style={styles.subLbl}>المركز:</Text>
                <View style={styles.wrapRow}>
                  {ROLES.map((r, idx) => (
                    <TouchableOpacity
                      key={r.role}
                      onPress={() => setCustomRoleIdx(idx)}
                      style={[styles.chip, customRoleIdx === idx && styles.chipActive]}
                    >
                      <Text style={styles.chipTxt}>{r.role}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.subLbl}>الموهبة النادرة:</Text>
                <View style={styles.wrapRow}>
                  <TouchableOpacity
                    onPress={() => setCustomTrait(undefined)}
                    style={[styles.chip, !customTrait && styles.chipActive]}
                  >
                    <Text style={styles.chipTxt}>بدون</Text>
                  </TouchableOpacity>
                  {MYTHIC_TRAITS.map((tr) => (
                    <TouchableOpacity
                      key={tr.id}
                      onPress={() => setCustomTrait(tr.id)}
                      style={[styles.chip, customTrait === tr.id && styles.chipActive]}
                    >
                      <Text style={styles.chipTxt}>
                        {tr.emoji} {tr.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity onPress={handleCreateCustomLegend} style={styles.goldBtn}>
                  <Text style={styles.goldBtnTxt}>✨ إنشاء وضم الأسطورة إلى فريقي فوراً</Text>
                </TouchableOpacity>
              </View>

              {/* Edit Existing Squad Player */}
              {userClub && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>🛠️ تعديل أي لاعب في تشكيلتك ({userClub.nameAr})</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {userClub.players.map((p) => {
                      const sel = (selectedSquadId || userClub.players[0]?.id) === p.id;
                      return (
                        <TouchableOpacity
                          key={p.id}
                          onPress={() => setSelectedSquadId(p.id)}
                          style={[styles.chip, sel && styles.chipActive]}
                        >
                          <Text style={styles.chipTxt}>
                            {p.mythicTrait ? "👑 " : ""}
                            {formatPlayerName(p.name)} ({p.ovr} · {p.age}س)
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  <View style={styles.wrapRow}>
                    <TouchableOpacity
                      onPress={() =>
                        mutateSelectedPlayer((p) => ({ ...p, ovr: 99, potential: 99 }), "تمت الترقية إلى 99 OVR ⭐")
                      }
                      style={styles.actionBtn}
                    >
                      <Text style={styles.actionBtnTxt}>⭐ 99 OVR</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() =>
                        mutateSelectedPlayer((p) => ({ ...p, age: 18, potential: 99 }), "تمت إعادة شبابه إلى 18 سنة 👶")
                      }
                      style={styles.actionBtn}
                    >
                      <Text style={styles.actionBtnTxt}>👶 عمر 18 سنة</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() =>
                        mutateSelectedPlayer((p) => ({ ...p, contractYears: 5 }), "تم تجديد عقده لـ 5 سنوات 📝")
                      }
                      style={styles.actionBtn}
                    >
                      <Text style={styles.actionBtnTxt}>📝 عقد 5 سنوات</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() =>
                        mutateSelectedPlayer(
                          (p) => ({ ...p, fitness: 100, morale: 100, injuredDays: 0 }),
                          "تم الشفاء واللياقة 100% 💚"
                        )
                      }
                      style={styles.actionBtn}
                    >
                      <Text style={styles.actionBtnTxt}>💚 شفاء 100%</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() =>
                        mutateSelectedPlayer((p) => ({ ...p, mythicTrait: undefined }), "تمت إزالة الموهبة")
                      }
                      style={[styles.actionBtn, { borderColor: "#F43F5E" }]}
                    >
                      <Text style={styles.actionBtnTxt}>❌ إزالة موهبة</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.wrapRow}>
                    {MYTHIC_TRAITS.map((tr) => (
                      <TouchableOpacity
                        key={tr.id}
                        onPress={() =>
                          mutateSelectedPlayer(
                            (p) => ({ ...p, mythicTrait: tr.id, ovr: Math.max(p.ovr, 95) }),
                            `تم منح موهبة ${tr.label} 👑`
                          )
                        }
                        style={styles.purpleBtn}
                      >
                        <Text style={styles.purpleBtnTxt}>
                          {tr.emoji} {tr.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
            </View>
          )}

          {/* ==================== TAB 2: FORCE SIGN & SWITCH CLUB ==================== */}
          {tab === "steal" && (
            <View style={{ gap: 12 }}>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>🕵️ خطف أي نجم في العالم مجاناً (€0)</Text>
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="ابحث بالاسم (Haaland, Mbappe, Messi, Yamal, Ronaldo...)"
                  placeholderTextColor="#64748B"
                  style={styles.input}
                />
                {searchResults.map(({ player, clubName }) => (
                  <View key={`${player.id}_${clubName}`} style={styles.rowItem}>
                    <TouchableOpacity
                      onPress={() => handleForceSign(player, clubName)}
                      style={styles.stealBtn}
                    >
                      <Text style={styles.stealBtnTxt}>⚡ خطف €0</Text>
                    </TouchableOpacity>
                    <View style={{ flex: 1, alignItems: "flex-end" }}>
                      <Text style={styles.rowMain}>
                        {formatPlayerName(player.name)} ({player.ovr})
                      </Text>
                      <Text style={styles.rowSub}>
                        {player.role || player.position} · {player.age} سنة · {clubName}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              {career && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>🔄 تبديل ناديك فوراً داخل الدوري</Text>
                  <View style={styles.wrapRow}>
                    {career.clubs.map((c) => {
                      const isMine = c.id === career.userClubId;
                      return (
                        <TouchableOpacity
                          key={c.id}
                          disabled={isMine}
                          onPress={() => handleSwitchClub(c.id, c.nameAr)}
                          style={[styles.chip, isMine && styles.chipActive]}
                        >
                          <Text style={styles.chipTxt}>
                            {isMine ? "✅ " : ""}
                            {c.nameAr} ({getClubOvr(c)})
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>
          )}

          {/* ==================== TAB 3: CAREER GOD CONTROLS ==================== */}
          {tab === "career" && (
            <View style={{ gap: 12 }}>
              {!career || !userClub ? (
                <Text style={styles.emptyTxt}>ابدأ مسيرة أولاً لاستخدام أدوات التحكم بالمسيرة.</Text>
              ) : (
                <>
                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>💰 الخزينة والمنشآت ({userClub.nameAr}: €{userClub.budgetM}M)</Text>
                    <View style={styles.wrapRow}>
                      <TouchableOpacity onPress={() => handleInjectBudget(100)} style={styles.actionBtn}>
                        <Text style={styles.actionBtnTxt}>+€100M</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleInjectBudget(500)} style={styles.actionBtn}>
                        <Text style={styles.actionBtnTxt}>+€500M</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleInjectBudget(2000)} style={styles.goldMiniBtn}>
                        <Text style={styles.goldMiniTxt}>💎 +€2,000M (€2B)</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={handleMaxEverything} style={styles.actionBtn}>
                        <Text style={styles.actionBtnTxt}>🏟️ كل المنشآت Lv 15 + جماهير 100%</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>⏩ تسريع الزمن + إهداء كؤوس فورية</Text>
                    <View style={styles.wrapRow}>
                      <TouchableOpacity onPress={() => handleFastForwardDays(10)} style={styles.actionBtn}>
                        <Text style={styles.actionBtnTxt}>⏩ +10 أيام</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleFastForwardDays(30)} style={styles.actionBtn}>
                        <Text style={styles.actionBtnTxt}>⏩ +30 يوماً</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleGrantTrophy("league")} style={styles.purpleBtn}>
                        <Text style={styles.purpleBtnTxt}>🏆 +1 دوري</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleGrantTrophy("ucl")} style={styles.purpleBtn}>
                        <Text style={styles.purpleBtnTxt}>⭐ +1 أبطال</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleGrantTrophy("cup")} style={styles.purpleBtn}>
                        <Text style={styles.purpleBtnTxt}>🥇 +1 كأس</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleGrantTrophy("cwc")} style={styles.purpleBtn}>
                        <Text style={styles.purpleBtnTxt}>🌍 +1 مونديال</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>😈 إضعاف نادٍ منافس مباشر</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                      {career.clubs
                        .filter((c) => c.id !== career.userClubId)
                        .map((c) => {
                          const sel = (selectedRivalId || career.clubs.find((x) => x.id !== career.userClubId)?.id) === c.id;
                          return (
                            <TouchableOpacity
                              key={c.id}
                              onPress={() => setSelectedRivalId(c.id)}
                              style={[styles.chip, sel && styles.chipActive]}
                            >
                              <Text style={styles.chipTxt}>
                                {c.nameAr} (€{c.budgetM}M)
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                    </ScrollView>
                    <View style={styles.wrapRow}>
                      <TouchableOpacity
                        onPress={() => handleSabotageRival("budget")}
                        style={[styles.actionBtn, { borderColor: "#F43F5E" }]}
                      >
                        <Text style={styles.actionBtnTxt}>💸 خصم 80% من ميزانيتهم</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleSabotageRival("ovr")}
                        style={[styles.actionBtn, { borderColor: "#F43F5E" }]}
                      >
                        <Text style={styles.actionBtnTxt}>📉 إضعاف لاعبيهم (-12 OVR)</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </>
              )}
            </View>
          )}

          {/* ==================== TAB 4: ONLINE WORLDS & CUSTOM AUCTIONS ==================== */}
          {tab === "worlds" && (
            <View style={{ gap: 12 }}>
              {/* Global Broadcast */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>📢 بث إعلان رسمي عالمي من المطور</Text>
                <TextInput
                  value={broadcastMsg}
                  onChangeText={setBroadcastMsg}
                  placeholder="اكتب رسالة ذهبية تظهر لجميع اللاعبين في السيرفرات..."
                  placeholderTextColor="#64748B"
                  style={styles.input}
                />
                <View style={styles.wrapRow}>
                  <TouchableOpacity
                    onPress={() =>
                      runOnlineAction(async () => {
                        const msg = await broadcastDevAnnouncement(auth.token, "ALL", broadcastMsg);
                        setBroadcastMsg("");
                        return msg;
                      })
                    }
                    style={styles.goldMiniBtn}
                  >
                    <Text style={styles.goldMiniTxt}>📢 بث لكل السيرفرات</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      runOnlineAction(async () => {
                        const msg = await broadcastDevAnnouncement(auth.token, selectedWorldId, broadcastMsg);
                        setBroadcastMsg("");
                        return msg;
                      })
                    }
                    style={styles.actionBtn}
                  >
                    <Text style={styles.actionBtnTxt}>📣 بث للسيرفر المحدد فقط</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Select World & Quick Controls */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{L("🌍 التحكم المباشر بالسيرفر", "🌍 Live Server Controls")}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {worlds.map((w) => (
                    <TouchableOpacity
                      key={w.id}
                      onPress={async () => {
                        setSelectedWorldId(w.id);
                        try {
                          const [det, rad] = await Promise.all([
                            getWorldDetails(w.id, auth.token),
                            getWorldEconomyRadar(auth.token, w.id).catch(() => null),
                          ]);
                          setWorldDetails(det);
                          setWorldRadar(rad);
                        } catch {}
                      }}
                      style={[styles.chip, selectedWorldId === w.id && styles.chipActive]}
                    >
                      <Text style={styles.chipTxt}>
                        {w.name} ({w.player_count}/{w.max_players})
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {/* Live Economy & Auto-Auction Radar */}
                {worldRadar && (
                  <View
                    style={{
                      backgroundColor: "rgba(15,23,42,0.88)",
                      borderRadius: 12,
                      padding: 10,
                      borderWidth: 1,
                      borderColor: "rgba(56,189,248,0.38)",
                      gap: 8,
                    }}
                  >
                    <Text style={{ color: "#7DD3FC", fontWeight: "900", fontSize: 12.5, textAlign: en ? "left" : "right" }}>
                      {L("📊 رادار الاقتصاد والمزاد التلقائي", "📊 Live Economy & Auto-Auction Radar")}
                    </Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                      <View style={{ flex: 1, minWidth: "30%", backgroundColor: "rgba(7,11,20,0.8)", borderRadius: 9, padding: 7, alignItems: "center" }}>
                        <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 13 }}>€{worldRadar.avgBudgetM}M</Text>
                        <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 9.5 }}>{L("متوسط الميزانية", "Avg Budget")}</Text>
                      </View>
                      <View style={{ flex: 1, minWidth: "30%", backgroundColor: "rgba(7,11,20,0.8)", borderRadius: 9, padding: 7, alignItems: "center" }}>
                        <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 13 }}>€{worldRadar.maxBudgetM}M</Text>
                        <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 9.5 }} numberOfLines={1}>
                          {L("أغنى نادٍ:", "Richest:")} {worldRadar.richestClubName}
                        </Text>
                      </View>
                      <View style={{ flex: 1, minWidth: "30%", backgroundColor: "rgba(7,11,20,0.8)", borderRadius: 9, padding: 7, alignItems: "center" }}>
                        <Text style={{ color: worldRadar.inDebtCount > 0 ? "#FB7185" : "#34D399", fontWeight: "900", fontSize: 13 }}>
                          {worldRadar.inDebtCount}
                        </Text>
                        <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 9.5 }}>{L("أندية في الدين", "In Debt")}</Text>
                      </View>
                      <View style={{ flex: 1, minWidth: "30%", backgroundColor: "rgba(7,11,20,0.8)", borderRadius: 9, padding: 7, alignItems: "center" }}>
                        <Text style={{ color: "#E879F9", fontWeight: "900", fontSize: 13 }}>
                          👑 {worldRadar.ownedLegendsCount}/{worldRadar.totalLegendsPool}
                        </Text>
                        <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 9.5 }}>{L("أساطير مملوكة", "Owned Legends")}</Text>
                      </View>
                      <View style={{ flex: 1, minWidth: "30%", backgroundColor: "rgba(7,11,20,0.8)", borderRadius: 9, padding: 7, alignItems: "center" }}>
                        <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 13 }}>
                          ⏱️ {worldRadar.nextAutoAuctionInMin}m
                        </Text>
                        <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 9.5 }}>{L("المزاد القادم", "Next Legend")}</Text>
                      </View>
                      <View style={{ flex: 1, minWidth: "30%", backgroundColor: "rgba(7,11,20,0.8)", borderRadius: 9, padding: 7, alignItems: "center" }}>
                        <Text style={{ color: "#7DD3FC", fontWeight: "900", fontSize: 13 }}>
                          🤝 {worldRadar.activeListingsCount} · ⚔️ {worldRadar.pendingChallengesCount}
                        </Text>
                        <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 9.5 }}>{L("سوق · تحديات", "P2P · Duels")}</Text>
                      </View>
                    </View>
                  </View>
                )}

                {/* Server Event Drop: Mass Gift to ALL Human Presidents */}
                <View
                  style={{
                    backgroundColor: "rgba(120,53,15,0.22)",
                    borderRadius: 12,
                    padding: 10,
                    borderWidth: 1,
                    borderColor: "rgba(245,196,81,0.45)",
                    gap: 8,
                  }}
                >
                  <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 12.5, textAlign: en ? "left" : "right" }}>
                    {L("🎁 هدية إيفنت جماعية لكل الرؤساء الحقيقيين (Event Drop)", "🎁 Mass Event Gift to All Human Presidents")}
                  </Text>
                  <TextInput
                    value={eventGiftReason}
                    onChangeText={setEventGiftReason}
                    placeholder={L("سبب الهدية (اختياري، مثلاً: هدية الجمعة / تعويض صيانة)", "Gift reason (optional, e.g. Weekend Bonus)")}
                    placeholderTextColor="#64748B"
                    style={[styles.input, en && { textAlign: "left" }]}
                  />
                  <View style={{ flexDirection: en ? "row" : "row-reverse", flexWrap: "wrap", gap: 6 }}>
                    {[15, 25, 50, 100].map((amt) => (
                      <TouchableOpacity
                        key={amt}
                        onPress={() =>
                          Alert.alert(
                            L("🎁 تأكيد الهدية الجماعية", "🎁 Confirm Mass Gift"),
                            L(
                              `هل تريد توزيع +€${amt}M لكل الرؤساء الحقيقيين في هذا السيرفر ونشر إعلان رسمي؟`,
                              `Send +€${amt}M to all human presidents in this world and post an announcement?`
                            ),
                            [
                              { text: L("إلغاء", "Cancel"), style: "cancel" },
                              {
                                text: L(`🎁 إرسال +€${amt}M`, `🎁 Send +€${amt}M`),
                                onPress: () =>
                                  runOnlineAction(async () => {
                                    const msg = await sendWorldMassGift(auth.token, selectedWorldId, amt, eventGiftReason);
                                    setEventGiftReason("");
                                    return msg;
                                  }),
                              },
                            ]
                          )
                        }
                        style={styles.goldMiniBtn}
                      >
                        <Text style={styles.goldMiniTxt}>🎁 +€{amt}M</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={styles.wrapRow}>
                  <TouchableOpacity
                    onPress={() => runOnlineAction(() => tickWorldMultiRounds(auth.token, selectedWorldId, 1))}
                    style={styles.actionBtn}
                  >
                    <Text style={styles.actionBtnTxt}>⏩ +1 جولة</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => runOnlineAction(() => tickWorldMultiRounds(auth.token, selectedWorldId, 5))}
                    style={styles.actionBtn}
                  >
                    <Text style={styles.actionBtnTxt}>⏩ +5 جولات</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => runOnlineAction(() => tickWorldMultiRounds(auth.token, selectedWorldId, 38))}
                    style={styles.purpleBtn}
                  >
                    <Text style={styles.purpleBtnTxt}>🏆 موسم كامل (38 جولة)</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => runOnlineAction(() => giftWorldBudget(auth.token, selectedWorldId, 100))}
                    style={styles.goldMiniBtn}
                  >
                    <Text style={styles.goldMiniTxt}>🎁 +€100M لكل أندية السيرفر</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      Alert.alert(
                        "تأكيد التصفير",
                        "هل تريد حقاً تصفير الموسم وإعادة جميع النقاط إلى 0 والعودة للموسم 1؟",
                        [
                          { text: "إلغاء", style: "cancel" },
                          {
                            text: "تصفير 🔄",
                            style: "destructive",
                            onPress: () => runOnlineAction(() => resetOnlineWorld(auth.token, selectedWorldId)),
                          },
                        ]
                      )
                    }
                    style={[styles.actionBtn, { borderColor: "#F59E0B" }]}
                  >
                    <Text style={styles.actionBtnTxt}>🔄 تصفير الموسم</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      Alert.alert(
                        "تأكيد الحذف",
                        "هل أنت متأكد من حذف هذا السيرفر وجميع بياناته نهائياً؟",
                        [
                          { text: "إلغاء", style: "cancel" },
                          {
                            text: "حذف 🗑️",
                            style: "destructive",
                            onPress: () => runOnlineAction(() => deleteOnlineWorld(auth.token, selectedWorldId)),
                          },
                        ]
                      )
                    }
                    style={[styles.actionBtn, { borderColor: "#F43F5E" }]}
                  >
                    <Text style={styles.actionBtnTxt}>🗑️ حذف السيرفر</Text>
                  </TouchableOpacity>
                </View>

                {/* Claimed Clubs in Selected World (Human vs AI across ALL leagues) */}
                {worldDetails && (worldDetails.clubs.length > 0 || (worldDetails.allClaimed?.length || 0) > 0) && (() => {
                  const humanClubs =
                    worldDetails.allClaimed && worldDetails.allClaimed.length > 0
                      ? worldDetails.allClaimed
                      : worldDetails.clubs.filter((c) => !c.is_ai && !!c.user_id);
                  const aiCount =
                    typeof worldDetails.totalAiCount === "number"
                      ? worldDetails.totalAiCount
                      : Math.max(0, (worldDetails.totalClubsCount ?? worldDetails.clubs.length) - humanClubs.length);
                  const leagueLabelMap: Record<string, string> = {
                    premier_league: "🏴󠁧󠁢󠁥󠁮󠁧󠁿 الإنجليزي",
                    la_liga: "🇪🇸 الإسباني",
                    serie_a: "🇮🇹 الإيطالي",
                    bundesliga: "🇩🇪 الألماني",
                    ligue_1: "🇫🇷 الفرنسي",
                  };
                  return (
                    <View style={{ gap: 6, marginTop: 6 }}>
                      <Text style={styles.subLbl}>
                        الأندية المحجوزة بشرياً ({humanClubs.length}) · 🤖 ذكاء اصطناعي ({aiCount}):
                      </Text>
                      {humanClubs.length === 0 ? (
                        <Text style={[styles.rowSub, { textAlign: "right", paddingVertical: 6 }]}>
                          لا توجد أندية محجوزة بشرياً بعد
                        </Text>
                      ) : (
                        humanClubs.map((c) => {
                          const clubRowId = c.id || c.club_id;
                          const leagueTag = leagueLabelMap[c.league_id] || "";
                          return (
                            <View key={clubRowId} style={styles.rowItem}>
                              <View style={{ flexDirection: "row", gap: 6 }}>
                                {c.id && (
                                  <>
                                    <TouchableOpacity
                                      onPress={() => runOnlineAction(() => evictWorldClub(auth.token, selectedWorldId, c.id!))}
                                      style={[styles.stealBtn, { backgroundColor: "#F43F5E" }]}
                                    >
                                      <Text style={[styles.stealBtnTxt, { color: "#FFF" }]}>🔓 تحرير</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                      onPress={() => runOnlineAction(() => giftWorldBudget(auth.token, selectedWorldId, 100, c.id!))}
                                      style={styles.stealBtn}
                                    >
                                      <Text style={styles.stealBtnTxt}>+€100M</Text>
                                    </TouchableOpacity>
                                  </>
                                )}
                              </View>
                              <View style={{ flex: 1, alignItems: "flex-end" }}>
                                <Text style={styles.rowMain}>
                                  {c.club_name_ar}{leagueTag ? ` · ${leagueTag}` : ""}
                                </Text>
                                <Text style={styles.rowSub}>
                                  {c.owner_name} · {"\u2066"}€{Math.round(c.budget_m ?? 0)}M{"\u2069"} · {c.points ?? 0} نق
                                </Text>
                              </View>
                            </View>
                          );
                        })
                      )}
                    </View>
                  );
                })()}
              </View>

              {/* Active Auctions Management (View & Delete Players in Auction) */}
              <View style={styles.card}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  {(worldDetails?.auctions?.length || 0) > 0 ? (
                    <TouchableOpacity
                      onPress={() =>
                        Alert.alert(
                          "تأكيد الحذف",
                          "هل تريد حذف جميع اللاعبين الموجودين حالياً في المزاد؟",
                          [
                            { text: "إلغاء", style: "cancel" },
                            {
                              text: "حذف الكل 🧹",
                              style: "destructive",
                              onPress: () => runOnlineAction(() => clearWorldAuctions(auth.token, selectedWorldId)),
                            },
                          ]
                        )
                      }
                      style={[styles.stealBtn, { backgroundColor: "#F43F5E" }]}
                    >
                      <Text style={[styles.stealBtnTxt, { color: "#FFF" }]}>🧹 حذف الكل</Text>
                    </TouchableOpacity>
                  ) : (
                    <View />
                  )}
                  <Text style={styles.cardTitle}>
                    📋 اللاعبون في المزاد ({worldDetails?.auctions?.length || 0})
                  </Text>
                </View>

                {!worldDetails || worldDetails.auctions.length === 0 ? (
                  <Text style={[styles.rowSub, { textAlign: "right", paddingVertical: 6 }]}>
                    المزاد فارغ حالياً — فقط اللاعبون الذين تضيفهم من الأسفل يظهرون في المزاد 👑
                  </Text>
                ) : (
                  worldDetails.auctions.map((auc) => {
                    const minsLeft = Math.max(0, Math.ceil((new Date(auc.ends_at).getTime() - Date.now()) / 60000));
                    return (
                      <View key={auc.id} style={styles.rowItem}>
                        <TouchableOpacity
                          onPress={() =>
                            runOnlineAction(() => deleteOnlineAuction(auth.token, selectedWorldId, auc.id))
                          }
                          style={[styles.stealBtn, { backgroundColor: "#F43F5E" }]}
                        >
                          <Text style={[styles.stealBtnTxt, { color: "#FFF" }]}>🗑️ حذف</Text>
                        </TouchableOpacity>
                        <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 8 }}>
                          <Text style={styles.rowMain}>
                            {auc.mythic_trait ? "👑 " : ""}
                            {auc.player_name} ({auc.ovr} OVR)
                          </Text>
                          <Text style={styles.rowSub}>
                            {"\u2066"}{auc.position}{"\u2069"} · العمر {auc.age} · السعر {"\u2066"}€{auc.current_bid_m}M{"\u2069"} · متبقي {minsLeft} دقيقة
                          </Text>
                        </View>
                        <PlayerAvatar
                          name={auc.player_name.replace(/\s*\([^)]*\)\s*/g, "").trim()}
                          ovr={auc.ovr}
                          size={38}
                        />
                      </View>
                    );
                  })
                )}
              </View>

              {/* Custom Auction Builder (with Quick Presets, Exact Roles, Optional Mythic Trait & Live Card Preview) */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>🔨👑 إضافة لاعب جديد إلى المزاد</Text>

                {/* 1-Tap Legend & Star Presets with Position Filter */}
                <Text style={styles.subLbl}>⚡ قوالب الأساطير الجاهزة ({AUCTION_LEGEND_PRESETS.length} أسطورة):</Text>
                <View style={[styles.wrapRow, { marginBottom: 4 }]}>
                  {([
                    { id: "ALL" as const, label: "🌟 الكل" },
                    { id: "FWD" as const, label: "⚽ هجوم" },
                    { id: "MID" as const, label: "🎯 وسط" },
                    { id: "DEF" as const, label: "🛡️ دفاع" },
                    { id: "GK" as const, label: "🧤 حراس" },
                  ]).map((f) => (
                    <TouchableOpacity
                      key={f.id}
                      onPress={() => setAucPresetFilter(f.id)}
                      style={[styles.chip, aucPresetFilter === f.id && styles.chipActive]}
                    >
                      <Text style={styles.chipTxt}>{f.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
                  <View style={{ flexDirection: "row-reverse", gap: 6 }}>
                    {AUCTION_LEGEND_PRESETS.filter(
                      (pr) => aucPresetFilter === "ALL" || pr.pos === aucPresetFilter
                    ).map((pr) => (
                      <TouchableOpacity
                        key={pr.label}
                        onPress={() => {
                          setAucName(pr.name);
                          setAucPos(pr.pos);
                          setAucRole(pr.role);
                          setAucOvr(pr.ovr);
                          setAucAge(pr.age);
                          setAucBid(pr.bid);
                          setAucTrait(pr.trait);
                        }}
                        style={[styles.chip, aucName === pr.name && styles.chipActive]}
                      >
                        <Text style={styles.chipTxt}>{pr.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>

                <Text style={styles.subLbl}>اسم اللاعب:</Text>
                <TextInput
                  value={aucName}
                  onChangeText={setAucName}
                  placeholder="اسم اللاعب في المزاد"
                  placeholderTextColor="#64748B"
                  style={styles.input}
                />
                <View style={{ flexDirection: "row", gap: 6 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>القوة (OVR)</Text>
                    <TextInput
                      value={aucOvr}
                      onChangeText={setAucOvr}
                      keyboardType="numeric"
                      placeholder="98"
                      placeholderTextColor="#64748B"
                      style={[styles.input, { textAlign: "center" }]}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>العمر</Text>
                    <TextInput
                      value={aucAge}
                      onChangeText={setAucAge}
                      keyboardType="numeric"
                      placeholder="21"
                      placeholderTextColor="#64748B"
                      style={[styles.input, { textAlign: "center" }]}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>السعر (€M)</Text>
                    <TextInput
                      value={aucBid}
                      onChangeText={setAucBid}
                      keyboardType="numeric"
                      placeholder="140"
                      placeholderTextColor="#64748B"
                      style={[styles.input, { textAlign: "center" }]}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>المدة (دقيقة)</Text>
                    <TextInput
                      value={aucDuration}
                      onChangeText={setAucDuration}
                      keyboardType="numeric"
                      placeholder="90"
                      placeholderTextColor="#64748B"
                      style={[styles.input, { textAlign: "center" }]}
                    />
                  </View>
                </View>

                <Text style={styles.subLbl}>المركز الدقيق:</Text>
                <View style={styles.wrapRow}>
                  {([
                    { r: "CF" as PlayerRole, p: "FWD" as PlayerPosition },
                    { r: "LW" as PlayerRole, p: "FWD" as PlayerPosition },
                    { r: "RW" as PlayerRole, p: "FWD" as PlayerPosition },
                    { r: "CAM" as PlayerRole, p: "MID" as PlayerPosition },
                    { r: "CM" as PlayerRole, p: "MID" as PlayerPosition },
                    { r: "CDM" as PlayerRole, p: "MID" as PlayerPosition },
                    { r: "LB" as PlayerRole, p: "DEF" as PlayerPosition },
                    { r: "CB" as PlayerRole, p: "DEF" as PlayerPosition },
                    { r: "RB" as PlayerRole, p: "DEF" as PlayerPosition },
                    { r: "GK" as PlayerRole, p: "GK" as PlayerPosition },
                  ]).map((item) => (
                    <TouchableOpacity
                      key={item.r}
                      onPress={() => {
                        setAucRole(item.r);
                        setAucPos(item.p);
                      }}
                      style={[styles.chip, aucRole === item.r && styles.chipActive]}
                    >
                      <Text style={styles.chipTxt}>{item.r}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.subLbl}>الموهبة النادرة:</Text>
                <View style={styles.wrapRow}>
                  <TouchableOpacity
                    onPress={() => setAucTrait(null)}
                    style={[styles.chip, aucTrait === null && styles.chipActive]}
                  >
                    <Text style={styles.chipTxt}>⚪ بدون موهبة (عادي)</Text>
                  </TouchableOpacity>
                  {MYTHIC_TRAITS.map((tr) => (
                    <TouchableOpacity
                      key={tr.id}
                      onPress={() => setAucTrait(tr.id)}
                      style={[styles.chip, aucTrait === tr.id && styles.chipActive]}
                    >
                      <Text style={styles.chipTxt}>
                        {tr.emoji} {tr.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Preview Card + Launch Auction Buttons */}
                <View style={{ flexDirection: "row-reverse", gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => {
                      const cleanName = (aucName.trim() || "GOAT Legend").replace(/\s*\([^)]*\)\s*/g, "").trim();
                      setPreviewPlayer({
                        id: "preview_auc",
                        name: cleanName,
                        position: aucPos,
                        role: aucRole,
                        age: Number(aucAge) || 22,
                        ovr: Number(aucOvr) || 96,
                        valueM: Number(aucBid) || 120,
                        wageK: 200,
                        nationality: "عالمي",
                        goals: 0,
                        assists: 0,
                        fitness: 100,
                        injuredDays: 0,
                        ...(aucTrait ? { mythicTrait: aucTrait } : {}),
                      });
                    }}
                    style={[styles.chip, { flex: 0.9, paddingVertical: 12, alignItems: "center", borderColor: "#38BDF8" }]}
                  >
                    <Text style={[styles.chipTxt, { color: "#7DD3FC" }]}>🃏 معاينة البطاقة</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      runOnlineAction(() =>
                        launchFlashAuction(auth.token, selectedWorldId, {
                          playerName: aucName.trim() || "GOAT Legend",
                          position: aucPos,
                          role: aucRole,
                          ovr: Number(aucOvr) || 96,
                          age: Number(aucAge) || 22,
                          mythicTrait: aucTrait,
                          startBidM: Number(aucBid) || 120,
                          durationMin: Number(aucDuration) || 90,
                        })
                      )
                    }
                    style={[styles.goldBtn, { flex: 1.5 }]}
                  >
                    <Text style={styles.goldBtnTxt}>🔨 إطلاق المزاد الآن</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Official Server Announcement & Mass President Gift */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>📢 إعلان رسمي وهدايا جماعية للسيرفر</Text>
                <Text style={styles.subLbl}>إرسال إعلان رسمي في أخبار السيرفر:</Text>
                <TextInput
                  value={announceMsg}
                  onChangeText={setAnnounceMsg}
                  placeholder="مثال: استعدوا لمزاد ميسي الأسطوري بعد 10 دقائق! 🔥"
                  placeholderTextColor="#64748B"
                  style={styles.input}
                />
                <TouchableOpacity
                  onPress={() => {
                    if (!announceMsg.trim()) return;
                    const msg = announceMsg.trim();
                    setAnnounceMsg("");
                    runOnlineAction(() => sendWorldAnnouncement(auth.token, selectedWorldId, msg));
                  }}
                  style={styles.goldBtn}
                >
                  <Text style={styles.goldBtnTxt}>📢 نشر الإعلان الرسمي في السيرفر</Text>
                </TouchableOpacity>

                <Text style={[styles.subLbl, { marginTop: 8 }]}>🎁 توزيع مكافأة مالية على جميع الرؤساء:</Text>
                <View style={styles.wrapRow}>
                  {[25, 50, 100, 250].map((amt) => (
                    <TouchableOpacity
                      key={amt}
                      onPress={() =>
                        runOnlineAction(() => giftAllPresidents(auth.token, selectedWorldId, amt))
                      }
                      style={[styles.chip, { borderColor: "#34D399" }]}
                    >
                      <Text style={[styles.chipTxt, { color: "#6EE7B7" }]}>🎁 +€{amt}M للجميع</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Create New World */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>🚀 إنشاء سيرفر أونلاين جديد</Text>
                <Text style={styles.subLbl}>اسم السيرفر:</Text>
                <TextInput
                  value={newWorldName}
                  onChangeText={setNewWorldName}
                  placeholder="اسم السيرفر الجديد"
                  placeholderTextColor="#64748B"
                  style={styles.input}
                />
                <View style={{ flexDirection: "row", gap: 6 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>عدد اللاعبين</Text>
                    <TextInput
                      value={newWorldPlayers}
                      onChangeText={setNewWorldPlayers}
                      keyboardType="numeric"
                      placeholder="96"
                      placeholderTextColor="#64748B"
                      style={[styles.input, { textAlign: "center" }]}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>عدد المواسم</Text>
                    <TextInput
                      value={newWorldSeasons}
                      onChangeText={setNewWorldSeasons}
                      keyboardType="numeric"
                      placeholder="15"
                      placeholderTextColor="#64748B"
                      style={[styles.input, { textAlign: "center" }]}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>أيام الموسم</Text>
                    <TextInput
                      value={newWorldDays}
                      onChangeText={setNewWorldDays}
                      keyboardType="numeric"
                      placeholder="3"
                      placeholderTextColor="#64748B"
                      style={[styles.input, { textAlign: "center" }]}
                    />
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() =>
                    runOnlineAction(async () => {
                      const res = await createOnlineWorld(auth.token, {
                        name: newWorldName.trim() || "🌍 عالم جديد",
                        maxPlayers: Number(newWorldPlayers) || 96,
                        maxSeasons: Number(newWorldSeasons) || 15,
                        seasonDays: Number(newWorldDays) || 3,
                      });
                      return res.message;
                    })
                  }
                  style={styles.goldBtn}
                >
                  <Text style={styles.goldBtnTxt}>🌍 إنشاء السيرفر</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ==================== TAB 5: USERS & LIVE TELEMETRY ==================== */}
          {tab === "users" && (() => {
            const q = userSearch.trim().toLowerCase();
            const filteredUsers = !q
              ? users
              : users.filter(
                  (u) =>
                    (u.display_name || "").toLowerCase().includes(q) ||
                    (u.email || "").toLowerCase().includes(q) ||
                    (u.club_name_ar || "").toLowerCase().includes(q)
                );

            const formatLastSeen = (iso?: string) => {
              if (!iso) return { label: L("⚪ غير معروف", "⚪ Unknown"), color: "#64748B", bucket: "inactive" as const, exact: "" };
              const d = new Date(iso);
              const diffMs = Date.now() - d.getTime();
              if (Number.isNaN(diffMs)) return { label: L("⚪ غير معروف", "⚪ Unknown"), color: "#64748B", bucket: "inactive" as const, exact: "" };
              const pad = (n: number) => String(n).padStart(2, "0");
              const exact = `${pad(d.getDate())}/${pad(d.getMonth() + 1)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
              const mins = Math.max(0, Math.floor(diffMs / 60000));
              if (mins < 5) return { label: L("🟢 متصل الآن", "🟢 Online Now"), color: "#34D399", bucket: "online" as const, exact };
              if (mins < 60) return { label: L(`🟡 منذ ${mins} د`, `🟡 ${mins}m ago`), color: "#FDE68A", bucket: "today" as const, exact };
              const hrs = Math.floor(mins / 60);
              if (hrs < 24) return { label: L(`🔵 منذ ${hrs} س`, `🔵 ${hrs}h ago`), color: "#7DD3FC", bucket: "today" as const, exact };
              const days = Math.floor(hrs / 24);
              return {
                label: days >= 3 ? L(`💤 خامل (${days} يوم)`, `💤 Inactive (${days}d)`) : L(`⚪ منذ ${days} يوم`, `⚪ ${days}d ago`),
                color: days >= 3 ? "#FDA4AF" : "#94A3B8",
                bucket: days >= 3 ? ("inactive" as const) : ("older" as const),
                exact,
              };
            };

            const onlineNowCount = users.filter((u) => {
              if (!u.last_seen_at) return false;
              return Date.now() - new Date(u.last_seen_at).getTime() < 5 * 60000;
            }).length;

            const todayCount = users.filter((u) => {
              if (!u.last_seen_at) return false;
              return Date.now() - new Date(u.last_seen_at).getTime() < 24 * 3600000;
            }).length;

            const inactiveCount = users.filter((u) => {
              if (!u.last_seen_at) return true;
              return Date.now() - new Date(u.last_seen_at).getTime() >= 3 * 24 * 3600000;
            }).length;

            const shownUsers = filteredUsers.filter((u) => {
              if (userActivityFilter === "all") return true;
              const info = formatLastSeen(u.last_seen_at);
              if (userActivityFilter === "online") return info.bucket === "online";
              if (userActivityFilter === "today") return info.bucket === "online" || info.bucket === "today";
              return info.bucket === "inactive";
            });

            return (
              <View style={{ gap: 12 }}>
                {stats && (
                  <View style={styles.statsRow}>
                    <View style={[styles.statBox, { borderColor: "rgba(52,211,153,0.65)" }]}>
                      <Text style={[styles.statVal, { color: "#34D399" }]}>{onlineNowCount}</Text>
                      <Text style={styles.statLbl}>{L("🟢 متصل الآن", "🟢 Online")}</Text>
                    </View>
                    <View style={[styles.statBox, { borderColor: "rgba(56,189,248,0.5)" }]}>
                      <Text style={[styles.statVal, { color: "#7DD3FC" }]}>{stats.activeToday ?? todayCount}</Text>
                      <Text style={styles.statLbl}>{L("🕒 اليوم", "🕒 Today")}</Text>
                    </View>
                    <View style={[styles.statBox, { borderColor: "rgba(251,113,133,0.45)" }]}>
                      <Text style={[styles.statVal, { color: "#FDA4AF" }]}>{inactiveCount}</Text>
                      <Text style={styles.statLbl}>{L("💤 خامل (+3ي)", "💤 3d+ Idle")}</Text>
                    </View>
                    <View style={styles.statBox}>
                      <Text style={styles.statVal}>{stats.users}</Text>
                      <Text style={styles.statLbl}>{L("الإجمالي", "Total")}</Text>
                    </View>
                  </View>
                )}

                <View style={styles.card}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <TouchableOpacity onPress={loadOnlineAdminData} style={styles.chip}>
                      <Text style={styles.chipTxt}>{L("🔄 تحديث", "🔄 Refresh")}</Text>
                    </TouchableOpacity>
                    <Text style={styles.cardTitle}>
                      {L(
                        `👥 آخر اتصال للاعبين (${shownUsers.length}/${users.length})`,
                        `👥 Players Last Seen (${shownUsers.length}/${users.length})`
                      )}
                    </Text>
                  </View>

                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "flex-end" }}>
                    {(
                      [
                        { id: "all", label: L("الكل", "All") },
                        { id: "online", label: L(`🟢 متصل (${onlineNowCount})`, `🟢 Online (${onlineNowCount})`) },
                        { id: "today", label: L(`🕒 اليوم (${todayCount})`, `🕒 Today (${todayCount})`) },
                        { id: "inactive", label: L(`💤 خامل (${inactiveCount})`, `💤 Idle (${inactiveCount})`) },
                      ] as const
                    ).map((f) => (
                      <TouchableOpacity
                        key={f.id}
                        onPress={() => setUserActivityFilter(f.id)}
                        style={[
                          styles.chip,
                          userActivityFilter === f.id && {
                            backgroundColor: "rgba(245,196,81,0.22)",
                            borderColor: "#F5C451",
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipTxt,
                            userActivityFilter === f.id && { color: "#FDE68A" },
                          ]}
                        >
                          {f.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <TextInput
                    value={userSearch}
                    onChangeText={setUserSearch}
                    placeholder={L("🔍 ابحث بالاسم أو البريد أو النادي...", "🔍 Search by name, email or club...")}
                    placeholderTextColor="#64748B"
                    style={styles.input}
                  />

                  {shownUsers.length === 0 ? (
                    <Text style={styles.emptyTxt}>
                      {L("لا يوجد لاعبون مطابقون للفلتر أو البحث.", "No matching players found.")}
                    </Text>
                  ) : (
                    shownUsers.map((u) => {
                      const lastInfo = formatLastSeen(u.last_seen_at);
                      const isMuted = Boolean(
                        u.chat_muted_until && new Date(u.chat_muted_until).getTime() > Date.now()
                      );
                      return (
                        <View
                          key={u.id}
                          style={[
                            styles.rowItem,
                            { flexDirection: "column", alignItems: "stretch", gap: 8 },
                          ]}
                        >
                          <View style={{ alignItems: "flex-end", gap: 2 }}>
                            <Text style={styles.rowMain}>
                              {u.display_name} {u.is_dev ? "👑" : ""} {u.is_banned ? "🚫" : ""}{" "}
                              {isMuted ? "🔇" : ""}
                            </Text>
                            <Text style={styles.rowSub}>{u.email}</Text>
                            <Text style={[styles.rowSub, { color: lastInfo.color, fontWeight: "800" }]}>
                              {L("🕒 آخر اتصال:", "🕒 Last seen:")} {lastInfo.label}
                              {lastInfo.exact ? ` (${lastInfo.exact})` : ""}
                            </Text>
                            <Text style={[styles.rowSub, { color: "#94A3B8" }]}>
                              {u.club_name_ar
                                ? `🏟️ ${u.club_name_ar} · ${u.club_ovr ?? "--"} OVR · €${Math.round(
                                    u.club_budget_m || 0
                                  )}M`
                                : L("بدون نادٍ بعد", "No club yet")}
                            </Text>
                          </View>

                          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "flex-end" }}>
                            {u.is_dev ? (
                              <View style={styles.devTag}>
                                <Text style={styles.devTagTxt}>{L("👑 المطور", "👑 Dev")}</Text>
                              </View>
                            ) : (
                              <>
                                <TouchableOpacity
                                  onPress={() =>
                                    Alert.alert(
                                      u.is_banned
                                        ? L("تأكيد فك الحظر", "Confirm Unban")
                                        : L("تأكيد حظر اللاعب", "Confirm Ban"),
                                      u.is_banned
                                        ? L(
                                            `هل تريد فك الحظر عن "${u.display_name}"؟`,
                                            `Unban "${u.display_name}"?`
                                          )
                                        : L(
                                            `هل أنت متأكد من حظر "${u.display_name}" ومنعه من الدخول؟`,
                                            `Are you sure you want to ban "${u.display_name}"?`
                                          ),
                                      [
                                        { text: L("إلغاء", "Cancel"), style: "cancel" },
                                        {
                                          text: u.is_banned
                                            ? L("✅ فك الحظر", "✅ Unban")
                                            : L("🚫 تأكيد الحظر", "🚫 Ban"),
                                          style: u.is_banned ? "default" : "destructive",
                                          onPress: () =>
                                            runOnlineAction(() => setAdminUserBan(auth.token, u.id, !u.is_banned)),
                                        },
                                      ]
                                    )
                                  }
                                  style={[
                                    styles.stealBtn,
                                    { backgroundColor: u.is_banned ? "#10B981" : "#F43F5E" },
                                  ]}
                                >
                                  <Text style={[styles.stealBtnTxt, { color: "#FFF" }]}>
                                    {u.is_banned ? L("✅ فك الحظر", "✅ Unban") : L("🚫 حظر", "🚫 Ban")}
                                  </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                  onPress={() =>
                                    runOnlineAction(() =>
                                      muteOnlineUser(auth.token, u.id, isMuted ? 0 : 24)
                                    )
                                  }
                                  style={[
                                    styles.stealBtn,
                                    { backgroundColor: isMuted ? "#0EA5E9" : "#F97316" },
                                  ]}
                                >
                                  <Text style={[styles.stealBtnTxt, { color: "#FFF" }]}>
                                    {isMuted
                                      ? L("🔊 فك الكتم", "🔊 Unmute")
                                      : L("🔇 كتم 24س", "🔇 Mute 24h")}
                                  </Text>
                                </TouchableOpacity>
                              </>
                            )}

                            {u.clubs_count > 0 && (
                              <>
                                <TouchableOpacity
                                  onPress={() =>
                                    runOnlineAction(() => giftUserBudget(auth.token, u.id, 50))
                                  }
                                  style={[styles.stealBtn, { backgroundColor: "#F5C451" }]}
                                >
                                  <Text style={styles.stealBtnTxt}>🎁 +€50M</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                  onPress={() =>
                                    runOnlineAction(() => adjustUserBudget(auth.token, u.id, -25))
                                  }
                                  style={[styles.stealBtn, { backgroundColor: "#E11D48" }]}
                                >
                                  <Text style={[styles.stealBtnTxt, { color: "#FFF" }]}>💸 -€25M</Text>
                                </TouchableOpacity>

                                {!u.is_dev && (
                                  <TouchableOpacity
                                    onPress={() =>
                                      Alert.alert(
                                        L("🔓 تحرير النادي", "🔓 Release Club"),
                                        L(
                                          `هل تريد سحب النادي من "${u.display_name}" وإعادته متاحاً للاعبين الآخرين؟`,
                                          `Release "${u.display_name}"'s club back to AI so others can claim it?`
                                        ),
                                        [
                                          { text: L("إلغاء", "Cancel"), style: "cancel" },
                                          {
                                            text: L("🔓 تأكيد التحرير", "🔓 Release"),
                                            style: "destructive",
                                            onPress: () =>
                                              runOnlineAction(() => releaseUserClub(auth.token, u.id)),
                                          },
                                        ]
                                      )
                                    }
                                    style={[styles.stealBtn, { backgroundColor: "#6366F1" }]}
                                  >
                                    <Text style={[styles.stealBtnTxt, { color: "#FFF" }]}>
                                      {L("🔓 تحرير النادي", "🔓 Release")}
                                    </Text>
                                  </TouchableOpacity>
                                )}
                              </>
                            )}
                          </View>
                        </View>
                      );
                    })
                  )}
                </View>
              </View>
            );
          })()}

          {/* ==================== TAB 6: DEV INBOX (BUG REPORTS, SUGGESTIONS & CHAT REPORTS) ==================== */}
          {tab === "inbox" && (
            <View style={{ gap: 12 }}>
              <View style={styles.card}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <TouchableOpacity onPress={loadOnlineAdminData} style={styles.chip}>
                    <Text style={styles.chipTxt}>{L("🔄 تحديث", "🔄 Refresh")}</Text>
                  </TouchableOpacity>
                  <Text style={styles.cardTitle}>
                    {L(
                      `📩 رسائل وشكاوى واقتراحات اللاعبين (${feedbackList.length})`,
                      `📩 Player Messages & Suggestions (${feedbackList.length})`
                    )}
                  </Text>
                </View>

                {feedbackList.length === 0 ? (
                  <Text style={styles.emptyTxt}>
                    {L("لا توجد رسائل أو بلاغات من اللاعبين حتى الآن.", "No player messages or reports yet.")}
                  </Text>
                ) : (
                  feedbackList.map((fb) => {
                    const catLabel =
                      fb.category === "bug"
                        ? L("🐛 عطل", "🐛 Bug")
                        : fb.category === "suggestion"
                        ? L("💡 اقتراح", "💡 Suggestion")
                        : fb.category === "complaint"
                        ? L("⚖️ شكوى", "⚖️ Complaint")
                        : L("💬 أخرى", "💬 Other");
                    const isResolved = fb.status === "resolved";
                    return (
                      <View
                        key={fb.id}
                        style={[
                          styles.rowItem,
                          {
                            flexDirection: "column",
                            alignItems: "stretch",
                            opacity: isResolved ? 0.6 : 1,
                            borderColor: isResolved ? "rgba(16,185,129,0.35)" : "rgba(245,196,81,0.35)",
                          },
                        ]}
                      >
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                          <View style={{ flexDirection: "row", gap: 6 }}>
                            {!isResolved && (
                              <TouchableOpacity
                                onPress={() =>
                                  runOnlineAction(() => manageAdminFeedback(auth.token, fb.id, "resolve"))
                                }
                                style={[styles.stealBtn, { backgroundColor: "#10B981" }]}
                              >
                                <Text style={[styles.stealBtnTxt, { color: "#FFF" }]}>
                                  {L("✅ تم الحل", "✅ Resolve")}
                                </Text>
                              </TouchableOpacity>
                            )}
                            <TouchableOpacity
                              onPress={() =>
                                runOnlineAction(() => manageAdminFeedback(auth.token, fb.id, "delete"))
                              }
                              style={[styles.stealBtn, { backgroundColor: "#F43F5E" }]}
                            >
                              <Text style={[styles.stealBtnTxt, { color: "#FFF" }]}>🗑️</Text>
                            </TouchableOpacity>
                          </View>
                          <Text style={[styles.rowMain, { color: "#FDE68A" }]}>
                            {catLabel} · {fb.user_name} {isResolved ? "✅" : ""}
                          </Text>
                        </View>
                        {fb.user_email ? (
                          <Text style={[styles.rowSub, { textAlign: "right" }]}>{fb.user_email}</Text>
                        ) : null}
                        <Text style={[styles.rowMain, { textAlign: "right", fontWeight: "700", marginTop: 4 }]}>
                          {fb.message}
                        </Text>
                      </View>
                    );
                  })
                )}
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {L(
                    `🚩 بلاغات الدردشة العامة (${chatReports.length})`,
                    `🚩 Global Chat Reports (${chatReports.length})`
                  )}
                </Text>
                {chatReports.length === 0 ? (
                  <Text style={styles.emptyTxt}>
                    {L(
                      "لا توجد بلاغات على الدردشة العامة — المجتمع محترم! ✅",
                      "No chat reports — community is clean! ✅"
                    )}
                  </Text>
                ) : (
                  chatReports.map((rep) => (
                    <View
                      key={rep.id}
                      style={[
                        styles.rowItem,
                        {
                          flexDirection: "column",
                          alignItems: "stretch",
                          gap: 6,
                          borderColor: "rgba(244,63,94,0.4)",
                        },
                      ]}
                    >
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                        <TouchableOpacity
                          onPress={() =>
                            Alert.alert(
                              L("🗑️ حذف الرسالة", "🗑️ Delete Message"),
                              L(
                                `هل تريد حذف رسالة "${rep.reported_author}" من الدردشة العامة وإغلاق البلاغ؟`,
                                `Delete "${rep.reported_author}"'s message from global chat and close this report?`
                              ),
                              [
                                { text: L("إلغاء", "Cancel"), style: "cancel" },
                                {
                                  text: L("🗑️ حذف نهائي", "🗑️ Delete"),
                                  style: "destructive",
                                  onPress: () =>
                                    runOnlineAction(() =>
                                      deleteWorldFeedMessage(auth.token, rep.world_id, rep.feed_id)
                                    ),
                                },
                              ]
                            )
                          }
                          style={[styles.stealBtn, { backgroundColor: "#F43F5E" }]}
                        >
                          <Text style={[styles.stealBtnTxt, { color: "#FFF" }]}>
                            {L("🗑️ حذف الرسالة", "🗑️ Delete Message")}
                          </Text>
                        </TouchableOpacity>
                        <Text style={[styles.rowMain, { color: "#FDA4AF" }]}>
                          {L("🚩 المُبلّغ عنه:", "🚩 Reported:")} {rep.reported_author}
                        </Text>
                      </View>
                      <Text style={[styles.rowSub, { textAlign: "right", color: "#E2E8F0" }]}>
                        "{rep.message_text}"
                      </Text>
                      <Text style={[styles.rowSub, { textAlign: "right" }]}>
                        {L("السبب:", "Reason:")} {rep.reason}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </View>
          )}
        </ScrollView>
      </LinearGradient>

      <PlayerCardModal
        player={previewPlayer}
        onClose={() => setPreviewPlayer(null)}
      />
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
    paddingTop: 44,
    paddingBottom: 12,
    borderBottomWidth: 1.5,
    borderBottomColor: "rgba(245,196,81,0.45)",
  },
  headerTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 15 },
  headerSub: { color: "#F59E0B", fontWeight: "700", fontSize: 11, marginTop: 2 },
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
    backgroundColor: "rgba(245,196,81,0.16)",
  },
  busyTxt: { color: "#FDE68A", fontWeight: "800", fontSize: 12 },
  tabsRow: {
    flexDirection: "row-reverse",
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 4,
    backgroundColor: "rgba(15,12,6,0.95)",
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.2)",
  },
  tabBtnActive: {
    backgroundColor: "rgba(245,196,81,0.24)",
    borderColor: "#F5C451",
  },
  tabTxt: { color: "#94A3B8", fontWeight: "800", fontSize: 10.5 },
  tabTxtActive: { color: "#FDE68A", fontWeight: "900" },
  scroll: { padding: 12, paddingBottom: 42 },
  dreamBtn: {
    borderRadius: 16,
    padding: 15,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#FDE68A",
  },
  dreamBtnTitle: { color: "#090704", fontWeight: "900", fontSize: 15.5 },
  dreamBtnSub: { color: "#1F1605", fontWeight: "800", fontSize: 11, marginTop: 3, textAlign: "center" },
  card: {
    backgroundColor: "rgba(15,23,42,0.9)",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.2,
    borderColor: "rgba(245,196,81,0.32)",
    gap: 10,
  },
  cardTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 14, textAlign: "right" },
  subLbl: { color: "#CBD5E1", fontWeight: "800", fontSize: 11.5, textAlign: "right" },
  input: {
    backgroundColor: "#070B14",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.3)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: "#F8FAFC",
    fontSize: 13,
    textAlign: "right",
  },
  wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "flex-end" },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "#090F1E",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.28)",
  },
  chipActive: { borderColor: "#F5C451", backgroundColor: "rgba(245,196,81,0.22)" },
  chipTxt: { color: "#F8FAFC", fontWeight: "800", fontSize: 11 },
  pillBtn: {
    paddingHorizontal: 11,
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: "#090F1E",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.3)",
  },
  pillBtnActive: { borderColor: "#F5C451", backgroundColor: "rgba(245,196,81,0.25)" },
  pillTxt: { color: "#FDE68A", fontWeight: "900", fontSize: 12 },
  goldBtn: {
    backgroundColor: "#F5C451",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  goldBtnTxt: { color: "#090704", fontWeight: "900", fontSize: 13.5 },
  goldMiniBtn: {
    backgroundColor: "#F5C451",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  goldMiniTxt: { color: "#090704", fontWeight: "900", fontSize: 11.5 },
  actionBtn: {
    backgroundColor: "rgba(56,189,248,0.14)",
    borderWidth: 1,
    borderColor: "#38BDF8",
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  actionBtnTxt: { color: "#E0F2FE", fontWeight: "900", fontSize: 11.5 },
  purpleBtn: {
    backgroundColor: "rgba(139,92,246,0.2)",
    borderWidth: 1,
    borderColor: "#A78BFA",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  purpleBtnTxt: { color: "#EDE9FE", fontWeight: "800", fontSize: 11 },
  rowItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#090F1E",
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 8,
  },
  rowMain: { color: "#F8FAFC", fontWeight: "900", fontSize: 13 },
  rowSub: { color: "#94A3B8", fontWeight: "700", fontSize: 11 },
  stealBtn: {
    backgroundColor: "#F5C451",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  stealBtnTxt: { color: "#090704", fontWeight: "900", fontSize: 11 },
  statsRow: { flexDirection: "row", gap: 8 },
  statBox: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1.2,
    borderColor: "rgba(245,196,81,0.4)",
  },
  statVal: { color: "#F5C451", fontWeight: "900", fontSize: 20 },
  statLbl: { color: "#CBD5E1", fontWeight: "700", fontSize: 11, marginTop: 2 },
  devTag: {
    backgroundColor: "rgba(245,196,81,0.2)",
    borderWidth: 1,
    borderColor: "#F5C451",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  devTagTxt: { color: "#FDE68A", fontWeight: "900", fontSize: 11 },
  emptyTxt: { color: "#94A3B8", fontWeight: "700", fontSize: 13, textAlign: "center", padding: 20 },
  fieldLabel: { color: "#CBD5E1", fontWeight: "800", fontSize: 11, textAlign: "center", marginBottom: 4 },
});
