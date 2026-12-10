import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  Vibration,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Defs, Line, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import ClubCrest from "./ClubCrest";
import PlayerAvatar from "./PlayerAvatar";
import { getClubOvr } from "../engine/gameEngine";
import { formatPlayerName } from "../utils/playerNames";
import { getPlayerMythicTrait, getPlayerPlayStyles } from "../utils/playStyles";
import { getExactRole } from "../utils/playerRoles";
import type {
  BigMatchGoalEvent,
  Club,
  ClubTactics,
  LiveMatchEvent,
  MatchFixture,
  Player,
  TacticalMentality,
} from "../types/game";

export interface LiveMatchResultPayload {
  fixtureId: string;
  homeGoals: number;
  awayGoals: number;
  goals: BigMatchGoalEvent[];
  penaltiesWinnerId?: string;
  homePossession: number;
  homeShots: number;
  awayShots: number;
}

type TouchlineShoutId = "demand" | "calm" | "counter" | "tighten";

interface GoalBannerPayload {
  scorer: Player;
  assisterName?: string;
  clubShort: string;
  clubColor: string;
  clubAccent: string;
  minute: number;
  xg: number;
  playStyleTag?: string;
}

interface ShotPoint {
  x: number; // 0..100
  y: number; // 0..100
  isHome: boolean;
  isGoal: boolean;
  xg: number;
}

interface PlayerMatchRating {
  player: Player;
  rating: number;
  goals: number;
  card?: "yellow" | "red";
  isSub?: boolean;
}

interface LiveMatchModalProps {
  visible: boolean;
  fixture: MatchFixture | null;
  homeClub: Club | null;
  awayClub: Club | null;
  userClubId: string;
  competitionLabel: string;
  initialTactics: ClubTactics;
  onFinish: (result: LiveMatchResultPayload) => void;
  onCancel: () => void;
}

const MENTALITIES: { id: TacticalMentality; label: string; emoji: string; color: string }[] = [
  { id: "attacking", label: "هجومي", emoji: "🔥", color: "#F43F5E" },
  { id: "gegenpress", label: "ضغط عالٍ", emoji: "⚡", color: "#F5C451" },
  { id: "balanced", label: "متوازن", emoji: "⚖️", color: "#34D399" },
  { id: "defensive", label: "دفاعي", emoji: "🛡️", color: "#38BDF8" },
];

const TOUCHLINE_SHOUTS: { id: TouchlineShoutId; label: string; emoji: string; color: string; msg: string }[] = [
  { id: "demand", label: "اضغطوا!", emoji: "🔥", color: "#F43F5E", msg: "صيحة من خط التماس: «اضغطوا أكثر يا أبطال!» — ارتفاع فوري في الحماس والهجوم!" },
  { id: "calm", label: "هدّئوا", emoji: "🧊", color: "#38BDF8", msg: "صيحة من خط التماس: «هدّئوا الإيقاع وسيطروا على الكرة!» — ارتفاع الاستحواذ." },
  { id: "counter", label: "مرتدات", emoji: "⚡", color: "#F5C451", msg: "صيحة من خط التماس: «انطلقوا بالمرتدات السريعة!» — خطورة مضاعفة في التحولات." },
  { id: "tighten", label: "تكتل", emoji: "🛡️", color: "#34D399", msg: "صيحة من خط التماس: «أغلقوا المساحات ودافعوا ككتلة واحدة!» — صلابة دفاعية عالية." },
];

// 11-man base coordinates (normalized 0..1 on left side attacking right)
const BASE_XI_COORDS: { x: number; y: number; num: number }[] = [
  { x: 0.06, y: 0.5, num: 1 }, // GK
  { x: 0.2, y: 0.16, num: 3 }, // LB
  { x: 0.18, y: 0.39, num: 4 }, // CB
  { x: 0.18, y: 0.61, num: 5 }, // CB
  { x: 0.2, y: 0.84, num: 2 }, // RB
  { x: 0.35, y: 0.26, num: 8 }, // CM
  { x: 0.32, y: 0.5, num: 6 }, // CDM
  { x: 0.35, y: 0.74, num: 10 }, // CM
  { x: 0.47, y: 0.18, num: 11 }, // LW
  { x: 0.49, y: 0.5, num: 9 }, // CF
  { x: 0.47, y: 0.82, num: 7 }, // RW
];

function pickScorer(club: Club, boostedIds: Set<string>): Player {
  const pool = club.players.filter((p) => p.position !== "GK" && p.injuredDays === 0 && !p.onLoanTo);
  const list = pool.length > 0 ? pool : club.players;
  const weights = list.map((p) => {
    const base = Math.pow(Math.max(8, p.ovr - 56), 1.35);
    const posMult = p.position === "FWD" ? 4.2 : p.position === "MID" ? 1.7 : 0.35;
    const subMult = boostedIds.has(p.id) ? 1.35 : 1.0;
    const mythicMult = getPlayerMythicTrait(p)?.goalMult || 1.0;
    return base * posMult * subMult * mythicMult;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < list.length; i++) {
    r -= weights[i];
    if (r <= 0) return list[i];
  }
  return list[0];
}

function pickAssister(club: Club, scorerId: string): Player | undefined {
  if (Math.random() > 0.78) return undefined;
  const pool = club.players.filter(
    (p) => p.id !== scorerId && p.position !== "GK" && p.injuredDays === 0 && !p.onLoanTo
  );
  if (pool.length === 0) return undefined;
  const weights = pool.map((p) => {
    const base = Math.pow(Math.max(8, p.ovr - 56), 1.3);
    const posMult = p.position === "MID" ? 3.5 : p.position === "FWD" ? 2.4 : 0.9;
    const mythicMult = getPlayerMythicTrait(p)?.assistMult || 1.0;
    return base * posMult * mythicMult;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[0];
}

export default function LiveMatchModal({
  visible,
  fixture,
  homeClub,
  awayClub,
  userClubId,
  competitionLabel,
  initialTactics,
  onFinish,
  onCancel,
}: LiveMatchModalProps) {
  const [minute, setMinute] = useState(0);
  const [homeGoals, setHomeGoals] = useState(0);
  const [awayGoals, setAwayGoals] = useState(0);
  const [homeShots, setHomeShots] = useState(0);
  const [awayShots, setAwayShots] = useState(0);
  const [homeXG, setHomeXG] = useState(0);
  const [awayXG, setAwayXG] = useState(0);
  const [homeReds, setHomeReds] = useState(0);
  const [awayReds, setAwayReds] = useState(0);
  const [homePoss, setHomePoss] = useState(50);
  const [goals, setGoals] = useState<BigMatchGoalEvent[]>([]);
  const [shotPoints, setShotPoints] = useState<ShotPoint[]>([]);
  const [events, setEvents] = useState<LiveMatchEvent[]>([]);
  const [mentality, setMentality] = useState<TacticalMentality>(initialTactics.mentality);
  const [passingStyle, setPassingStyle] = useState<"short" | "mixed" | "direct">(initialTactics.passingStyle || "mixed");
  const [defensiveLine, setDefensiveLine] = useState<"high" | "balanced" | "deep">(initialTactics.defensiveLine || "balanced");
  const [tempo, setTempo] = useState<"fast" | "normal" | "slow">(initialTactics.tempo || "normal");
  const [tacticsDrawerOpen, setTacticsDrawerOpen] = useState(false);
  const [activeShout, setActiveShout] = useState<{ id: TouchlineShoutId; untilMin: number } | null>(null);
  const [lastShoutMin, setLastShoutMin] = useState<number>(-20);
  const [speed, setSpeed] = useState<0 | 1 | 2>(1);
  const [subsUsed, setSubsUsed] = useState(0);
  const [subPickerOpen, setSubPickerOpen] = useState(false);
  const [subbedInIds, setSubbedInIds] = useState<string[]>([]);
  const [autoSubEnabled, setAutoSubEnabled] = useState(true);
  const [penaltiesWinnerId, setPenaltiesWinnerId] = useState<string | undefined>(undefined);
  const [finished, setFinished] = useState(false);
  const [postTab, setPostTab] = useState<"events" | "ratings">("events");
  const [goalBanner, setGoalBanner] = useState<GoalBannerPayload | null>(null);
  const [attackSide, setAttackSide] = useState<"home" | "away" | "mid">("mid");
  const [pitchSize, setPitchSize] = useState({ w: 300, h: 146 });
  const ballPos = useRef(new Animated.ValueXY({ x: 142, y: 65 })).current;

  const moveBall = (xRatio: number, yRatio: number, duration = 220) => {
    const px = Math.max(8, Math.min(pitchSize.w - 20, xRatio * pitchSize.w - 7));
    const py = Math.max(8, Math.min(pitchSize.h - 20, yRatio * pitchSize.h - 7));
    Animated.timing(ballPos, {
      toValue: { x: px, y: py },
      duration,
      useNativeDriver: true,
    }).start();
  };

  const triggerVibe = (pattern: number | number[]) => {
    if (Platform.OS === "web") return;
    try {
      Vibration.vibrate(pattern);
    } catch {}
  };

  const stateRef = useRef({
    minute: 0,
    homeGoals: 0,
    awayGoals: 0,
    homeShots: 0,
    awayShots: 0,
    homeXG: 0,
    awayXG: 0,
    homeReds: 0,
    awayReds: 0,
    homePoss: 50,
    mentality: initialTactics.mentality,
    passingStyle: (initialTactics.passingStyle || "mixed") as "short" | "mixed" | "direct",
    defensiveLine: (initialTactics.defensiveLine || "balanced") as "high" | "balanced" | "deep",
    tempo: (initialTactics.tempo || "normal") as "fast" | "normal" | "slow",
    activeShout: null as { id: TouchlineShoutId; untilMin: number } | null,
    subsUsed: 0,
    subbedInIds: [] as string[],
    subbedOutIds: [] as string[],
    autoSubEnabled: true,
    hadAutoInjury: false,
    goals: [] as BigMatchGoalEvent[],
    shotPoints: [] as ShotPoint[],
    yellowIds: new Set<string>(),
    redIds: new Set<string>(),
    finished: false,
  });

  const isUserHome = homeClub?.id === userClubId;
  const userClub = isUserHome ? homeClub : awayClub;
  const isKnockout = fixture
    ? fixture.competition === "cup" ||
      fixture.competition === "super_cup" ||
      fixture.competition === "euro_super" ||
      fixture.competition === "uel" ||
      fixture.competition === "cwc" ||
      (fixture.competition === "ucl" && !fixture.groupName)
    : false;

  useEffect(() => {
    if (!visible || !fixture || !homeClub || !awayClub) return;
    setMinute(0);
    setHomeGoals(0);
    setAwayGoals(0);
    setHomeShots(0);
    setAwayShots(0);
    setHomeXG(0);
    setAwayXG(0);
    setHomeReds(0);
    setAwayReds(0);
    setHomePoss(50);
    setGoals([]);
    setShotPoints([]);
    setMentality(initialTactics.mentality);
    setPassingStyle(initialTactics.passingStyle || "mixed");
    setDefensiveLine(initialTactics.defensiveLine || "balanced");
    setTempo(initialTactics.tempo || "normal");
    setTacticsDrawerOpen(false);
    setActiveShout(null);
    setLastShoutMin(-20);
    setSpeed(1);
    setSubsUsed(0);
    setSubPickerOpen(false);
    setSubbedInIds([]);
    setPenaltiesWinnerId(undefined);
    setFinished(false);
    setPostTab("events");
    setGoalBanner(null);
    setAttackSide("mid");
    moveBall(0.5, 0.5, 100);
    setEvents([
      {
        minute: 0,
        type: "whistle",
        text: `📣 انطلاق صافرة البداية! ${homeClub.nameAr} × ${awayClub.nameAr} (${initialTactics.formation})`,
      },
    ]);
    stateRef.current = {
      minute: 0,
      homeGoals: 0,
      awayGoals: 0,
      homeShots: 0,
      awayShots: 0,
      homeXG: 0,
      awayXG: 0,
      homeReds: 0,
      awayReds: 0,
      homePoss: 50,
      mentality: initialTactics.mentality,
      passingStyle: initialTactics.passingStyle || "mixed",
      defensiveLine: initialTactics.defensiveLine || "balanced",
      tempo: initialTactics.tempo || "normal",
      activeShout: null,
      subsUsed: 0,
      subbedInIds: [],
      subbedOutIds: [],
      autoSubEnabled: stateRef.current.autoSubEnabled,
      hadAutoInjury: false,
      goals: [],
      shotPoints: [],
      yellowIds: new Set<string>(),
      redIds: new Set<string>(),
      finished: false,
    };
  }, [visible, fixture?.id]);

  useEffect(() => {
    stateRef.current.mentality = mentality;
  }, [mentality]);

  useEffect(() => {
    stateRef.current.passingStyle = passingStyle;
  }, [passingStyle]);

  useEffect(() => {
    stateRef.current.defensiveLine = defensiveLine;
  }, [defensiveLine]);

  useEffect(() => {
    stateRef.current.tempo = tempo;
  }, [tempo]);

  useEffect(() => {
    stateRef.current.activeShout = activeShout;
  }, [activeShout]);

  const benchCandidates = useMemo(() => {
    if (!userClub) return [];
    const sorted = userClub.players
      .filter((p) => p.position !== "GK" && p.injuredDays === 0 && !p.onLoanTo && !subbedInIds.includes(p.id))
      .sort((a, b) => b.ovr - a.ovr);
    return sorted.slice(Math.min(6, Math.max(0, sorted.length - 6)));
  }, [userClub, subbedInIds]);

  // Compute realistic 1.0 - 10.0 post-match player ratings for the user's squad
  const playerRatings: PlayerMatchRating[] = useMemo(() => {
    if (!finished || !userClub) return [];
    const userGoalsCount = isUserHome ? homeGoals : awayGoals;
    const oppGoalsCount = isUserHome ? awayGoals : homeGoals;
    const resultBonus = userGoalsCount > oppGoalsCount ? 0.6 : userGoalsCount === oppGoalsCount ? 0.15 : -0.45;
    const cleanSheet = oppGoalsCount === 0;

    const activePool = userClub.players
      .filter((p) => !p.onLoanTo && p.injuredDays === 0)
      .sort((a, b) => b.ovr - a.ovr);
    const gk = activePool.find((p) => p.position === "GK");
    const outfield = activePool.filter((p) => p.id !== gk?.id).slice(0, 10);
    const xi = gk ? [gk, ...outfield] : activePool.slice(0, 11);
    const xiSet = new Set(xi.map((p) => p.id));
    const subPlayers = userClub.players.filter((p) => subbedInIds.includes(p.id) && !xiSet.has(p.id));
    const participants = [...xi, ...subPlayers];

    const goalCounts = new Map<string, number>();
    for (const g of goals) {
      if (g.isHome === isUserHome) {
        goalCounts.set(g.playerName, (goalCounts.get(g.playerName) || 0) + 1);
      }
    }

    return participants
      .map((pl) => {
        const gCount = goalCounts.get(pl.name) || 0;
        const isRed = stateRef.current.redIds.has(pl.id);
        const isYellow = stateRef.current.yellowIds.has(pl.id);
        const isSub = !xiSet.has(pl.id);
        let r = 6.5 + ((pl.ovr - 75) * 0.03) + resultBonus;
        r += gCount * 1.15;
        if ((pl.position === "GK" || pl.position === "DEF") && cleanSheet) r += 0.65;
        if (pl.position === "GK" && oppGoalsCount >= 3) r -= 0.7;
        if (isYellow) r -= 0.25;
        if (isRed) r -= 1.4;
        if (isSub) r += 0.2;
        // Slight deterministic variance by name hash
        const v = ((pl.name.charCodeAt(0) + minute) % 7) * 0.08 - 0.24;
        const finalRating = Math.max(4.5, Math.min(9.9, Math.round((r + v) * 10) / 10));
        return {
          player: pl,
          rating: finalRating,
          goals: gCount,
          card: isRed ? ("red" as const) : isYellow ? ("yellow" as const) : undefined,
          isSub,
        };
      })
      .sort((a, b) => b.rating - a.rating);
  }, [finished, userClub, isUserHome, homeGoals, awayGoals, goals, subbedInIds, minute]);

  const simulateOneMinute = () => {
    if (!homeClub || !awayClub || stateRef.current.finished) return;
    const cur = stateRef.current;
    const nextMin = cur.minute + 1;
    cur.minute = nextMin;

    const baseHomeStr = getClubOvr(homeClub) + 2.2 + homeClub.facilities.stadium * 0.14 - cur.homeReds * 3.8;
    const baseAwayStr = getClubOvr(awayClub) - cur.awayReds * 3.8;
    const subBoost = cur.subsUsed * 0.65;

    let homeAtk = 1.0;
    let awayAtk = 1.0;
    const m = cur.mentality;
    if (m === "attacking") {
      if (isUserHome) {
        homeAtk += 0.24;
        awayAtk += 0.12;
      } else {
        awayAtk += 0.24;
        homeAtk += 0.12;
      }
    } else if (m === "defensive") {
      if (isUserHome) {
        homeAtk -= 0.18;
        awayAtk -= 0.22;
      } else {
        awayAtk -= 0.18;
        homeAtk -= 0.22;
      }
    } else if (m === "gegenpress") {
      if (isUserHome) {
        homeAtk += 0.18;
        awayAtk -= 0.05;
      } else {
        awayAtk += 0.18;
        homeAtk -= 0.05;
      }
    }

    // SM27 Deep Tactical Instructions (Passing / Defense Line / Tempo)
    let possMod = 0;
    const applyUser = (uAtk: number, oAtk: number, uPoss: number) => {
      if (isUserHome) {
        homeAtk += uAtk;
        awayAtk += oAtk;
        possMod += uPoss;
      } else {
        awayAtk += uAtk;
        homeAtk += oAtk;
        possMod -= uPoss;
      }
    };

    if (cur.passingStyle === "short") applyUser(0.05, -0.04, 5);
    else if (cur.passingStyle === "direct") applyUser(0.11, 0.05, -4);

    if (cur.defensiveLine === "high") applyUser(0.1, 0.09, 3);
    else if (cur.defensiveLine === "deep") applyUser(-0.08, -0.14, -4);

    if (cur.tempo === "fast") applyUser(0.12, 0.08, 0);
    else if (cur.tempo === "slow") applyUser(-0.05, -0.09, 4);

    // Active Touchline Shout (12-minute tactical burst)
    if (cur.activeShout && nextMin <= cur.activeShout.untilMin) {
      if (cur.activeShout.id === "demand") applyUser(0.16, 0.04, 4);
      else if (cur.activeShout.id === "calm") applyUser(-0.04, -0.14, 7);
      else if (cur.activeShout.id === "counter") applyUser(0.18, 0.02, -3);
      else if (cur.activeShout.id === "tighten") applyUser(-0.14, -0.32, -5);
    } else if (cur.activeShout && nextMin > cur.activeShout.untilMin) {
      cur.activeShout = null;
      setActiveShout(null);
    }

    const diff =
      (baseHomeStr + (isUserHome ? subBoost : 0) - (baseAwayStr + (!isUserHome ? subBoost : 0))) / 15;
    const targetPoss = Math.max(
      28,
      Math.min(
        72,
        Math.round(
          50 +
            diff * 6 +
            possMod +
            (m === "attacking" || m === "gegenpress"
              ? isUserHome
                ? 4
                : -4
              : m === "defensive"
              ? isUserHome
                ? -6
                : 6
              : 0)
        )
      )
    );
    cur.homePoss = Math.round(cur.homePoss * 0.85 + targetPoss * 0.15);

    const homeGoalProb = Math.max(0.004, Math.min(0.045, (0.0155 + diff * 0.009) * Math.max(0.45, homeAtk)));
    const awayGoalProb = Math.max(0.003, Math.min(0.04, (0.0125 - diff * 0.008) * Math.max(0.45, awayAtk)));

    const newEvents: LiveMatchEvent[] = [];
    const boostedSet = new Set(cur.subbedInIds);

    if (nextMin === 45) {
      newEvents.push({
        minute: 45,
        type: "whistle",
        text: `⏱️ نهاية الشوط الأول: ${homeClub.nameAr} ${cur.homeGoals} - ${cur.awayGoals} ${awayClub.nameAr}`,
      });
    }

    // Automatic Smart Substitutions (Injury or Fatigue)
    if (cur.autoSubEnabled && cur.subsUsed < 3 && userClub) {
      const fitPool = userClub.players
        .filter((p) => !p.onLoanTo && p.injuredDays === 0)
        .sort((a, b) => b.ovr - a.ovr);
      const gkStarter = fitPool.find((p) => p.position === "GK");
      const xiIds = new Set(
        (gkStarter ? [gkStarter, ...fitPool.filter((p) => p.id !== gkStarter.id).slice(0, 10)] : fitPool.slice(0, 11)).map((p) => p.id)
      );
      const activeStarters = userClub.players.filter(
        (p) => xiIds.has(p.id) && p.position !== "GK" && !cur.subbedOutIds.includes(p.id) && !cur.redIds.has(p.id)
      );
      const fitBench = userClub.players
        .filter(
          (p) =>
            !xiIds.has(p.id) &&
            p.position !== "GK" &&
            p.injuredDays === 0 &&
            !p.onLoanTo &&
            !cur.subbedInIds.includes(p.id)
        )
        .sort((a, b) => b.ovr - a.ovr);

      const pickReplacement = (outPlayer: Player) =>
        fitBench.find((b) => b.position === outPlayer.position) || fitBench[0] || null;

      // 1) Sudden in-match injury check (mins 20-82, max once per match)
      const injuryTriggered =
        !cur.hadAutoInjury && nextMin >= 20 && nextMin <= 82 && activeStarters.length > 0 && fitBench.length > 0 && Math.random() < 0.0038;

      // 2) Fatigue check at tactical windows (62', 72', 80')
      const fatigueWindow = nextMin === 62 || nextMin === 72 || nextMin === 80;
      const drainRate = m === "gegenpress" ? 0.58 : m === "attacking" ? 0.5 : 0.43;

      let outTarget: Player | null = null;
      let reason: "injury" | "fatigue" | null = null;

      if (injuryTriggered) {
        outTarget = activeStarters[Math.floor(Math.random() * activeStarters.length)];
        reason = "injury";
        cur.hadAutoInjury = true;
      } else if (fatigueWindow && activeStarters.length > 0 && fitBench.length > 0) {
        const tired = [...activeStarters]
          .map((p) => ({ p, effFit: (p.fitness ?? 85) - nextMin * drainRate }))
          .sort((a, b) => a.effFit - b.effFit)[0];
        if (tired && tired.effFit < 60) {
          outTarget = tired.p;
          reason = "fatigue";
        }
      }

      if (outTarget && reason) {
        const subIn = pickReplacement(outTarget);
        if (subIn) {
          cur.subsUsed += 1;
          cur.subbedInIds = [...cur.subbedInIds, subIn.id];
          cur.subbedOutIds = [...cur.subbedOutIds, outTarget.id];
          setSubsUsed(cur.subsUsed);
          setSubbedInIds(cur.subbedInIds);
          newEvents.push({
            minute: nextMin,
            type: "sub",
            isUser: true,
            text:
              reason === "injury"
                ? `🚑🔄 تبديل تلقائي (إصابة): خروج ${formatPlayerName(outTarget.name)} ودخول ${formatPlayerName(subIn.name)} (${getExactRole(subIn)} · ${subIn.ovr} OVR)`
                : `😓🔄 تبديل تلقائي (إرهاق): خروج ${formatPlayerName(outTarget.name)} ودخول ${formatPlayerName(subIn.name)} (${getExactRole(subIn)} · ${subIn.ovr} OVR)`,
          });
        }
      }
    }

    const roll = Math.random();
    if (roll < homeGoalProb) {
      const scorer = pickScorer(homeClub, isUserHome ? boostedSet : new Set());
      const assister = pickAssister(homeClub, scorer.id);
      const xgVal = Math.round((0.26 + Math.random() * 0.34) * 100) / 100;
      cur.homeGoals += 1;
      cur.homeShots += 1;
      cur.homeXG = Math.round((cur.homeXG + xgVal) * 100) / 100;
      cur.goals.push({ minute: nextMin, playerName: scorer.name, assisterName: assister?.name, isHome: true });
      cur.shotPoints.push({
        x: 6 + Math.random() * 11,
        y: 32 + Math.random() * 36,
        isHome: true,
        isGoal: true,
        xg: xgVal,
      });
      setAttackSide("home");
      moveBall(0.04, 0.5, 190);
      const topPs = getPlayerPlayStyles(scorer)[0];
      const psTag = topPs ? `${topPs.meta.emoji} ${topPs.meta.nameEn}${topPs.tier === "gold" ? "+" : ""}` : undefined;
      setGoalBanner({
        scorer,
        assisterName: assister?.name,
        clubShort: homeClub.shortName,
        clubColor: homeClub.primaryColor,
        clubAccent: homeClub.accentColor,
        minute: nextMin,
        xg: xgVal,
        playStyleTag: psTag,
      });
      setTimeout(() => setGoalBanner(null), 1850);
      triggerVibe([0, 70, 45, 130]);
      newEvents.push({
        minute: nextMin,
        type: "goal",
        isUser: isUserHome,
        text: `⚽ هدف لـ ${homeClub.nameAr}! ${formatPlayerName(scorer.name)}${psTag ? ` [${psTag}]` : ""}${assister ? ` (صناعة ${formatPlayerName(assister.name)} 🎯)` : ""} يهز الشباك (${xgVal.toFixed(2)} xG) في الدقيقة ${nextMin}'!`,
      });
    } else if (roll < homeGoalProb + awayGoalProb) {
      const scorer = pickScorer(awayClub, !isUserHome ? boostedSet : new Set());
      const assister = pickAssister(awayClub, scorer.id);
      const xgVal = Math.round((0.24 + Math.random() * 0.34) * 100) / 100;
      cur.awayGoals += 1;
      cur.awayShots += 1;
      cur.awayXG = Math.round((cur.awayXG + xgVal) * 100) / 100;
      cur.goals.push({ minute: nextMin, playerName: scorer.name, assisterName: assister?.name, isHome: false });
      cur.shotPoints.push({
        x: 83 + Math.random() * 11,
        y: 32 + Math.random() * 36,
        isHome: false,
        isGoal: true,
        xg: xgVal,
      });
      setAttackSide("away");
      moveBall(0.96, 0.5, 190);
      const topPs = getPlayerPlayStyles(scorer)[0];
      const psTag = topPs ? `${topPs.meta.emoji} ${topPs.meta.nameEn}${topPs.tier === "gold" ? "+" : ""}` : undefined;
      setGoalBanner({
        scorer,
        assisterName: assister?.name,
        clubShort: awayClub.shortName,
        clubColor: awayClub.primaryColor,
        clubAccent: awayClub.accentColor,
        minute: nextMin,
        xg: xgVal,
        playStyleTag: psTag,
      });
      setTimeout(() => setGoalBanner(null), 1850);
      triggerVibe([0, 70, 45, 130]);
      newEvents.push({
        minute: nextMin,
        type: "goal",
        isUser: !isUserHome,
        text: `⚽ هدف لـ ${awayClub.nameAr}! ${formatPlayerName(scorer.name)}${psTag ? ` [${psTag}]` : ""}${assister ? ` (صناعة ${formatPlayerName(assister.name)} 🎯)` : ""} يسجل (${xgVal.toFixed(2)} xG) في الدقيقة ${nextMin}'!`,
      });
    } else if (roll < homeGoalProb + awayGoalProb + 0.062) {
      const homeChance = Math.random() < cur.homePoss / 100;
      const atkClub = homeChance ? homeClub : awayClub;
      const defClub = homeChance ? awayClub : homeClub;
      const shooter = pickScorer(atkClub, new Set());
      const gk = defClub.players.find((p) => p.position === "GK");
      const xgVal = Math.round((0.06 + Math.random() * 0.22) * 100) / 100;
      if (homeChance) {
        cur.homeShots += 1;
        cur.homeXG = Math.round((cur.homeXG + xgVal) * 100) / 100;
      } else {
        cur.awayShots += 1;
        cur.awayXG = Math.round((cur.awayXG + xgVal) * 100) / 100;
      }
      const sx = homeChance ? 8 + Math.random() * 16 : 76 + Math.random() * 16;
      const sy = 20 + Math.random() * 60;
      cur.shotPoints.push({ x: sx, y: sy, isHome: homeChance, isGoal: false, xg: xgVal });
      setAttackSide(homeChance ? "home" : "away");
      moveBall(sx / 100, sy / 100, 190);
      triggerVibe(25);
      const isSave = Math.random() < 0.55;
      const gkPs = gk ? getPlayerPlayStyles(gk)[0] : undefined;
      const gkTag = gkPs ? ` [${gkPs.meta.emoji} ${gkPs.meta.nameEn}]` : "";
      newEvents.push({
        minute: nextMin,
        type: isSave ? "save" : "chance",
        text: isSave
          ? `🧤 تصدي عالمي من ${gk ? formatPlayerName(gk.name) : "الحارس"}${gkTag} لتسديدة ${formatPlayerName(shooter.name)} (${xgVal.toFixed(2)} xG)!`
          : `😱 تسديدة خطيرة من ${formatPlayerName(shooter.name)} (${atkClub.nameAr}) تمر بمحاذاة القائم!`,
      });
    } else if (roll < homeGoalProb + awayGoalProb + 0.076) {
      const cardHome = Math.random() < 0.5;
      const cClub = cardHome ? homeClub : awayClub;
      const p = cClub.players[Math.floor(Math.random() * cClub.players.length)];
      if (p) {
        const isSecondYellow = cur.yellowIds.has(p.id);
        const directRed = !isSecondYellow && Math.random() < 0.08;
        if ((isSecondYellow || directRed) && !cur.redIds.has(p.id)) {
          cur.redIds.add(p.id);
          if (cardHome) cur.homeReds += 1;
          else cur.awayReds += 1;
          triggerVibe([0, 90, 40, 90]);
          newEvents.push({
            minute: nextMin,
            type: "card",
            text: `🟥 طرد مباشر! بطاقة حمراء على ${formatPlayerName(p.name)} (${cClub.nameAr}) — فريقه يكمل المباراة منقوصاً!`,
          });
        } else {
          cur.yellowIds.add(p.id);
          newEvents.push({
            minute: nextMin,
            type: "card",
            text: `🟨 بطاقة صفراء على ${formatPlayerName(p.name)} (${cClub.nameAr})`,
          });
        }
      }
    } else if (nextMin % 2 === 0) {
      const homePush = Math.random() < cur.homePoss / 100;
      setAttackSide(homePush ? "home" : "away");
      moveBall(
        homePush ? 0.22 + Math.random() * 0.34 : 0.44 + Math.random() * 0.34,
        0.16 + Math.random() * 0.68,
        220
      );
    }

    if (nextMin >= 90) {
      cur.finished = true;
      let penWin: string | undefined;
      if (isKnockout && cur.homeGoals === cur.awayGoals) {
        penWin = Math.random() < 0.5 + diff * 0.08 ? homeClub.id : awayClub.id;
        const penChamp = penWin === homeClub.id ? homeClub.nameAr : awayClub.nameAr;
        setPenaltiesWinnerId(penWin);
        newEvents.push({
          minute: 90,
          type: "whistle",
          text: `🎯 ركلات الترجيح تحسم القمة لصالح ${penChamp}!`,
        });
      } else {
        newEvents.push({
          minute: 90,
          type: "whistle",
          text: `🏁 صافرة النهاية! ${homeClub.nameAr} ${cur.homeGoals} - ${cur.awayGoals} ${awayClub.nameAr}`,
        });
      }
      setFinished(true);
    }

    setMinute(cur.minute);
    setHomeGoals(cur.homeGoals);
    setAwayGoals(cur.awayGoals);
    setHomeShots(cur.homeShots);
    setAwayShots(cur.awayShots);
    setHomeXG(cur.homeXG);
    setAwayXG(cur.awayXG);
    setHomeReds(cur.homeReds);
    setAwayReds(cur.awayReds);
    setHomePoss(cur.homePoss);
    setGoals([...cur.goals]);
    setShotPoints([...cur.shotPoints]);
    if (newEvents.length > 0) {
      setEvents((prev) => [...newEvents.reverse(), ...prev]);
    }
  };

  useEffect(() => {
    if (!visible || finished || speed === 0) return;
    const ms = speed === 2 ? 90 : 210;
    const timer = setInterval(() => {
      simulateOneMinute();
    }, ms);
    return () => clearInterval(timer);
  }, [visible, finished, speed]);

  const handleInstantFinish = () => {
    while (!stateRef.current.finished && stateRef.current.minute < 90) {
      simulateOneMinute();
    }
  };

  const handleMakeSub = (player: Player) => {
    if (subsUsed >= 3 || finished) return;
    const nextSubs = subsUsed + 1;
    setSubsUsed(nextSubs);
    stateRef.current.subsUsed = nextSubs;
    const nextIds = [...subbedInIds, player.id];
    setSubbedInIds(nextIds);
    stateRef.current.subbedInIds = nextIds;
    setSubPickerOpen(false);
    setEvents((prev) => [
      {
        minute: stateRef.current.minute,
        type: "sub",
        isUser: true,
        text: `🔄 تبديل تكتيكي: دخول ${formatPlayerName(player.name)} (${getExactRole(player)} · ${player.ovr} OVR) لتنشيط الفريق!`,
      },
      ...prev,
    ]);
  };

  if (!visible || !fixture || !homeClub || !awayClub) return null;

  const awayPoss = 100 - homePoss;
  const totalXG = Math.max(0.1, homeXG + awayXG);
  const homeXGPct = Math.round((homeXG / totalXG) * 100);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={finished ? undefined : onCancel}>
      <View style={styles.overlay}>
        <LinearGradient colors={["#061311", "#0A1526", "#070B14"]} style={styles.sheet}>
          {/* TV Broadcast Top Bar */}
          <View style={styles.topBar}>
            <View style={[styles.livePill, finished && { backgroundColor: "rgba(52,211,153,0.18)", borderColor: "#34D399" }]}>
              <Text style={[styles.livePillText, finished && { color: "#6EE7B7" }]}>
                {finished ? "🏁 النهاية" : `🔴 مباشر ${minute}'`}
              </Text>
            </View>
            <Text style={styles.compTitle} numberOfLines={1}>
              {competitionLabel}
            </Text>
          </View>

          {/* Scoreboard */}
          <View style={styles.scoreboard}>
            <View style={styles.teamCol}>
              <ClubCrest
                clubId={awayClub.id}
                shortName={awayClub.shortName}
                primaryColor={awayClub.primaryColor}
                secondaryColor={awayClub.secondaryColor}
                accentColor={awayClub.accentColor}
                size={42}
              />
              <Text style={styles.teamName} numberOfLines={1}>
                {awayClub.nameAr} {awayReds > 0 ? "🟥".repeat(awayReds) : ""}
              </Text>
            </View>

            <View style={styles.scoreCenter}>
              <Text style={styles.bigScore}>
                {awayGoals} - {homeGoals}
              </Text>
              <Text style={styles.minSub}>
                {finished
                  ? penaltiesWinnerId
                    ? `ترجيح: ${penaltiesWinnerId === homeClub.id ? homeClub.shortName : awayClub.shortName}`
                    : "نهاية المباراة"
                  : `${minute} / 90'`}
              </Text>
            </View>

            <View style={styles.teamCol}>
              <ClubCrest
                clubId={homeClub.id}
                shortName={homeClub.shortName}
                primaryColor={homeClub.primaryColor}
                secondaryColor={homeClub.secondaryColor}
                accentColor={homeClub.accentColor}
                size={42}
              />
              <Text style={styles.teamName} numberOfLines={1}>
                {homeClub.nameAr} {homeReds > 0 ? "🟥".repeat(homeReds) : ""}
              </Text>
            </View>
          </View>

          {/* TV Analytics Bars: xG | Possession | Shots */}
          <View style={styles.analyticsCard}>
            <View style={styles.statLine}>
              <Text style={styles.statNumL}>{awayXG.toFixed(2)}</Text>
              <View style={styles.barWrap}>
                <Text style={styles.barLbl}>الأهداف المتوقعة (xG)</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barAway, { width: `${100 - homeXGPct}%`, backgroundColor: awayClub.primaryColor }]} />
                  <View style={[styles.barHome, { width: `${homeXGPct}%`, backgroundColor: homeClub.primaryColor }]} />
                </View>
              </View>
              <Text style={styles.statNumR}>{homeXG.toFixed(2)}</Text>
            </View>

            <View style={styles.statLine}>
              <Text style={styles.statNumL}>{awayPoss}% · {awayShots}🎯</Text>
              <View style={styles.barWrap}>
                <Text style={styles.barLbl}>الاستحواذ والتسديدات</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barAway, { width: `${awayPoss}%`, backgroundColor: awayClub.primaryColor }]} />
                  <View style={[styles.barHome, { width: `${homePoss}%`, backgroundColor: homeClub.primaryColor }]} />
                </View>
              </View>
              <Text style={styles.statNumR}>{homeShots}🎯 · {homePoss}%</Text>
            </View>
          </View>

          {/* Next-Gen 2.5D SVG Stadium Pitch (22 Moving Players + Live Shot Map) */}
          <View
            style={styles.pitchFrame}
            onLayout={(e) =>
              setPitchSize({
                w: e.nativeEvent.layout.width,
                h: e.nativeEvent.layout.height,
              })
            }
          >
            <Svg width="100%" height="100%" viewBox="0 0 320 156" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
              <Defs>
                <RadialGradient id="flood" cx="50%" cy="50%" r="65%">
                  <Stop offset="0%" stopColor="#34D399" stopOpacity="0.18" />
                  <Stop offset="100%" stopColor="#021A10" stopOpacity="0.45" />
                </RadialGradient>
              </Defs>
              {/* 10 alternating mowed grass stripes */}
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => (
                <Rect
                  key={s}
                  x={s * 32}
                  y={0}
                  width={32}
                  height={156}
                  fill={s % 2 === 0 ? "#0D5C38" : "#116E43"}
                />
              ))}
              {/* Stadium floodlight vignette */}
              <Rect x={0} y={0} width={320} height={156} fill="url(#flood)" />
              {/* Outer pitch boundary */}
              <Rect x={8} y={6} width={304} height={144} fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth={1.3} />
              {/* Halfway line & center circle */}
              <Line x1={160} y1={6} x2={160} y2={150} stroke="rgba(255,255,255,0.42)" strokeWidth={1.2} />
              <Circle cx={160} cy={78} r={22} fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth={1.2} />
              <Circle cx={160} cy={78} r={2.2} fill="rgba(255,255,255,0.75)" />
              {/* Left & Right Penalty Boxes + 6-yard boxes + Goal Nets */}
              <Rect x={8} y={36} width={44} height={84} fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth={1.2} />
              <Rect x={8} y={56} width={15} height={44} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={1} />
              <Rect x={2} y={62} width={6} height={32} fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.75)" strokeWidth={1.2} />
              <Circle cx={38} cy={78} r={1.8} fill="rgba(255,255,255,0.7)" />
              <Path d="M 52 63 A 18 18 0 0 1 52 93" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={1.1} />

              <Rect x={268} y={36} width={44} height={84} fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth={1.2} />
              <Rect x={297} y={56} width={15} height={44} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={1} />
              <Rect x={312} y={62} width={6} height={32} fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.75)" strokeWidth={1.2} />
              <Circle cx={282} cy={78} r={1.8} fill="rgba(255,255,255,0.7)" />
              <Path d="M 268 63 A 18 18 0 0 0 268 93" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={1.1} />

              {/* Live Shot Map dots (Goals = Gold star circle, Shots = Cyan ring) */}
              {shotPoints.map((sp, idx) => (
                <Circle
                  key={`sp_${idx}`}
                  cx={8 + (sp.x / 100) * 304}
                  cy={6 + (sp.y / 100) * 144}
                  r={sp.isGoal ? 4.2 : 2.6}
                  fill={sp.isGoal ? "#F5C451" : "rgba(56,189,248,0.35)"}
                  stroke={sp.isGoal ? "#FFFFFF" : "#7DD3FC"}
                  strokeWidth={sp.isGoal ? 1.4 : 0.9}
                />
              ))}
            </Svg>

            {/* 11 Away Players (left side attacking right) */}
            {BASE_XI_COORDS.slice(0, Math.max(8, 11 - awayReds)).map((pt, i) => {
              const push = i === 0 ? 0 : attackSide === "away" ? 0.24 : attackSide === "home" ? -0.06 : 0.06;
              const sway = i === 0 ? 0 : (((minute + i * 3) % 5) - 2) * 0.015;
              const x = Math.max(0.05, Math.min(0.91, pt.x + push + sway));
              const y = Math.max(0.09, Math.min(0.89, pt.y + sway));
              return (
                <View
                  key={`a_${i}`}
                  style={[
                    styles.playerToken,
                    {
                      left: `${x * 100}%`,
                      top: `${y * 100}%`,
                      backgroundColor: awayClub.primaryColor,
                      borderColor: "#FFFFFF",
                    },
                  ]}
                >
                  <Text style={styles.tokenNum}>{pt.num}</Text>
                </View>
              );
            })}

            {/* 11 Home Players (right side attacking left) */}
            {BASE_XI_COORDS.slice(0, Math.max(8, 11 - homeReds)).map((pt, i) => {
              const push = i === 0 ? 0 : attackSide === "home" ? -0.24 : attackSide === "away" ? 0.06 : -0.06;
              const sway = i === 0 ? 0 : (((minute + i * 5) % 5) - 2) * 0.015;
              const x = Math.max(0.07, Math.min(0.93, 1 - pt.x + push + sway));
              const y = Math.max(0.09, Math.min(0.89, pt.y - sway));
              return (
                <View
                  key={`h_${i}`}
                  style={[
                    styles.playerToken,
                    {
                      left: `${x * 100}%`,
                      top: `${y * 100}%`,
                      backgroundColor: homeClub.primaryColor,
                      borderColor: "#F5C451",
                    },
                  ]}
                >
                  <Text style={styles.tokenNum}>{pt.num}</Text>
                </View>
              );
            })}

            {/* Animated Ball */}
            <Animated.View style={[styles.radarBall, { transform: ballPos.getTranslateTransform() }]}>
              <Text style={styles.radarBallEmoji}>⚽</Text>
            </Animated.View>

            {/* SM27 Cinematic Goal Celebration Overlay with Real Player Photo */}
            {goalBanner && (
              <LinearGradient
                colors={["rgba(15,23,42,0.96)", "rgba(30,41,59,0.95)"]}
                style={[
                  styles.goalFlashOverlay,
                  {
                    flexDirection: "row-reverse",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 10,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    borderWidth: 2,
                    borderColor: "#F5C451",
                  },
                ]}
              >
                <PlayerAvatar
                  name={goalBanner.scorer.name}
                  nationality={goalBanner.scorer.nationality}
                  ovr={goalBanner.scorer.ovr}
                  jerseyColor={goalBanner.clubColor}
                  jerseyAccent={goalBanner.clubAccent}
                  size={48}
                />
                <View style={{ flex: 1, alignItems: "flex-end" }}>
                  <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 11.5 }}>
                    ⚽ هدف! ({goalBanner.clubShort}) · {goalBanner.minute}&apos; · {goalBanner.xg.toFixed(2)} xG
                  </Text>
                  <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: 15 }} numberOfLines={1}>
                    {formatPlayerName(goalBanner.scorer.name)}
                  </Text>
                  <Text style={{ color: "#94A3B8", fontWeight: "800", fontSize: 10 }} numberOfLines={1}>
                    {goalBanner.playStyleTag ? `${goalBanner.playStyleTag}` : ""}
                    {goalBanner.playStyleTag && goalBanner.assisterName ? " · " : ""}
                    {goalBanner.assisterName ? `🎯 صناعة: ${formatPlayerName(goalBanner.assisterName)}` : ""}
                  </Text>
                </View>
              </LinearGradient>
            )}
          </View>

          {/* Live Mentality, Touchline Shouts & Tactical Controls (SM27 Style) */}
          {!finished ? (
            <View style={styles.controlsBox}>
              <View style={styles.mentalityRow}>
                {MENTALITIES.map((m) => {
                  const active = mentality === m.id;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => {
                        setMentality(m.id);
                        setEvents((prev) => [
                          {
                            minute: stateRef.current.minute,
                            type: "sub",
                            isUser: true,
                            text: `📋 غيّرت الأسلوب إلى: ${m.emoji} ${m.label}`,
                          },
                          ...prev,
                        ]);
                      }}
                      style={[styles.mentBtn, active && { backgroundColor: m.color, borderColor: m.color }]}
                    >
                      <Text style={[styles.mentText, active && { color: "#090B10" }]}>
                        {m.emoji} {m.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Touchline Shouts Bar (SM27) */}
              <View style={{ gap: 4 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  {activeShout && minute <= activeShout.untilMin ? (
                    <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 9.5 }}>
                      📣 صيحة نشطة ({Math.max(1, activeShout.untilMin - minute)} د)
                    </Text>
                  ) : (
                    <Text style={{ color: "#64748B", fontWeight: "800", fontSize: 9.5 }}>
                      {minute - lastShoutMin < 15
                        ? `⏳ التهدئة (${15 - (minute - lastShoutMin)} د)`
                        : "جاهز للإلقاء"}
                    </Text>
                  )}
                  <Text style={{ color: "#94A3B8", fontWeight: "900", fontSize: 9.5 }}>📣 صيحات خط التماس</Text>
                </View>
                <View style={styles.mentalityRow}>
                  {TOUCHLINE_SHOUTS.map((sh) => {
                    const isActive = activeShout?.id === sh.id && minute <= activeShout.untilMin;
                    const onCooldown = minute - lastShoutMin < 15 && !isActive;
                    return (
                      <TouchableOpacity
                        key={sh.id}
                        disabled={onCooldown}
                        onPress={() => {
                          const until = Math.min(90, stateRef.current.minute + 12);
                          setActiveShout({ id: sh.id, untilMin: until });
                          setLastShoutMin(stateRef.current.minute);
                          triggerVibe(35);
                          setEvents((prev) => [
                            {
                              minute: stateRef.current.minute,
                              type: "sub",
                              isUser: true,
                              text: `📣 ${sh.msg}`,
                            },
                            ...prev,
                          ]);
                        }}
                        style={[
                          styles.mentBtn,
                          { paddingVertical: 5 },
                          isActive && { backgroundColor: sh.color, borderColor: sh.color },
                          onCooldown && { opacity: 0.4 },
                        ]}
                      >
                        <Text style={[styles.mentText, { fontSize: 10 }, isActive && { color: "#090B10" }]}>
                          {sh.emoji} {sh.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.speedRow}>
                <TouchableOpacity onPress={() => setSpeed(speed === 0 ? 1 : 0)} style={styles.speedBtn}>
                  <Text style={styles.speedText}>{speed === 0 ? "▶️" : "⏸"}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setSpeed(speed === 2 ? 1 : 2)}
                  style={[styles.speedBtn, speed === 2 && styles.speedBtnActive]}
                >
                  <Text style={[styles.speedText, speed === 2 && { color: "#090B10" }]}>
                    ⏩ {speed === 2 ? "2x" : "1x"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setTacticsDrawerOpen(!tacticsDrawerOpen)}
                  style={[styles.speedBtn, tacticsDrawerOpen && styles.speedBtnActive]}
                >
                  <Text style={[styles.speedText, tacticsDrawerOpen && { color: "#090B10" }]}>🎛️ تكتيك</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={subsUsed >= 3}
                  onPress={() => setSubPickerOpen(!subPickerOpen)}
                  style={[styles.speedBtn, subsUsed >= 3 && { opacity: 0.45 }]}
                >
                  <Text style={styles.speedText}>🔄 ({3 - subsUsed})</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    const next = !autoSubEnabled;
                    setAutoSubEnabled(next);
                    stateRef.current.autoSubEnabled = next;
                  }}
                  style={[
                    styles.speedBtn,
                    autoSubEnabled && { backgroundColor: "rgba(16,185,129,0.28)", borderColor: "#34D399" },
                  ]}
                >
                  <Text style={[styles.speedText, autoSubEnabled && { color: "#6EE7B7" }]}>
                    {autoSubEnabled ? "🤖 تلقائي" : "🤖 يدوي"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleInstantFinish} style={styles.skipBtn}>
                  <Text style={styles.skipText}>⏭️ إنهاء</Text>
                </TouchableOpacity>
              </View>

              {/* Collapsible SM27 Deep Tactical Instructions Drawer */}
              {tacticsDrawerOpen && (
                <View style={[styles.subDrawer, { gap: 6 }]}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                    <View style={{ flexDirection: "row", gap: 4 }}>
                      {(
                        [
                          { id: "short" as const, lbl: "قصير" },
                          { id: "mixed" as const, lbl: "متوازن" },
                          { id: "direct" as const, lbl: "مباشر" },
                        ] as const
                      ).map((opt) => (
                        <TouchableOpacity
                          key={opt.id}
                          onPress={() => setPassingStyle(opt.id)}
                          style={[
                            styles.subChip,
                            { paddingVertical: 4, paddingHorizontal: 8 },
                            passingStyle === opt.id && { backgroundColor: "#F5C451", borderColor: "#F5C451" },
                          ]}
                        >
                          <Text style={[styles.subChipName, { fontSize: 10 }, passingStyle === opt.id && { color: "#090B10" }]}>
                            {opt.lbl}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <Text style={styles.subTitle}>🎯 التمرير:</Text>
                  </View>

                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                    <View style={{ flexDirection: "row", gap: 4 }}>
                      {(
                        [
                          { id: "high" as const, lbl: "متقدم" },
                          { id: "balanced" as const, lbl: "متوازن" },
                          { id: "deep" as const, lbl: "متأخر" },
                        ] as const
                      ).map((opt) => (
                        <TouchableOpacity
                          key={opt.id}
                          onPress={() => setDefensiveLine(opt.id)}
                          style={[
                            styles.subChip,
                            { paddingVertical: 4, paddingHorizontal: 8 },
                            defensiveLine === opt.id && { backgroundColor: "#38BDF8", borderColor: "#38BDF8" },
                          ]}
                        >
                          <Text style={[styles.subChipName, { fontSize: 10 }, defensiveLine === opt.id && { color: "#090B10" }]}>
                            {opt.lbl}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <Text style={styles.subTitle}>🛡️ خط الدفاع:</Text>
                  </View>

                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                    <View style={{ flexDirection: "row", gap: 4 }}>
                      {(
                        [
                          { id: "fast" as const, lbl: "سريع ⚡" },
                          { id: "normal" as const, lbl: "عادي" },
                          { id: "slow" as const, lbl: "بطيء 🧊" },
                        ] as const
                      ).map((opt) => (
                        <TouchableOpacity
                          key={opt.id}
                          onPress={() => setTempo(opt.id)}
                          style={[
                            styles.subChip,
                            { paddingVertical: 4, paddingHorizontal: 8 },
                            tempo === opt.id && { backgroundColor: "#34D399", borderColor: "#34D399" },
                          ]}
                        >
                          <Text style={[styles.subChipName, { fontSize: 10 }, tempo === opt.id && { color: "#090B10" }]}>
                            {opt.lbl}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <Text style={styles.subTitle}>⏱️ الإيقاع:</Text>
                  </View>
                </View>
              )}

              {subPickerOpen && (
                <View style={styles.subDrawer}>
                  <Text style={styles.subTitle}>اختر بديلاً لتنشيط الفريق:</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {benchCandidates.map((pl) => (
                      <TouchableOpacity key={pl.id} onPress={() => handleMakeSub(pl)} style={styles.subChip}>
                        <Text style={styles.subChipName}>{formatPlayerName(pl.name)}</Text>
                        <Text style={styles.subChipMeta}>
                          {getExactRole(pl)} · {pl.ovr}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>
          ) : (
            /* Post-Match Switcher: Events vs 1-10 Player Ratings */
            <View style={styles.postTabs}>
              <TouchableOpacity
                onPress={() => setPostTab("ratings")}
                style={[styles.postTabBtn, postTab === "ratings" && styles.postTabActive]}
              >
                <Text style={[styles.postTabTxt, postTab === "ratings" && styles.postTabTxtActive]}>
                  ⭐ تقييمات الفريق (1-10)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setPostTab("events")}
                style={[styles.postTabBtn, postTab === "events" && styles.postTabActive]}
              >
                <Text style={[styles.postTabTxt, postTab === "events" && styles.postTabTxtActive]}>
                  📝 أحداث المباراة ({events.length})
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Commentary Feed OR Post-Match 1-10 Ratings */}
          {finished && postTab === "ratings" ? (
            <ScrollView style={styles.feed} contentContainerStyle={{ gap: 5, paddingBottom: 8 }}>
              {playerRatings.map((item, idx) => {
                const isMotm = idx === 0;
                const badgeBg =
                  item.rating >= 8.5
                    ? "#F5C451"
                    : item.rating >= 7.5
                    ? "#34D399"
                    : item.rating >= 6.5
                    ? "#38BDF8"
                    : "#94A3B8";
                return (
                  <View key={item.player.id} style={[styles.ratingRow, isMotm && styles.ratingRowMotm]}>
                    <View style={[styles.ratingBadge, { backgroundColor: badgeBg }]}>
                      <Text style={styles.ratingBadgeTxt}>{item.rating.toFixed(1)}</Text>
                    </View>
                    <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 8 }}>
                      <Text style={styles.ratingName}>
                        {isMotm ? "👑 " : ""}
                        {formatPlayerName(item.player.name)}
                        {item.goals > 0 ? ` ${"⚽".repeat(item.goals)}` : ""}
                        {item.card === "red" ? " 🟥" : item.card === "yellow" ? " 🟨" : ""}
                      </Text>
                      <Text style={styles.ratingMeta}>
                        {getExactRole(item.player)} · OVR {item.player.ovr}
                        {item.isSub ? " · 🔄 بديل" : ""}
                        {isMotm ? " · رجل المباراة" : ""}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          ) : (
            <ScrollView style={styles.feed} contentContainerStyle={{ gap: 5, paddingBottom: 8 }}>
              {events.map((ev, idx) => (
                <View
                  key={`${ev.minute}_${idx}`}
                  style={[
                    styles.evRow,
                    ev.type === "goal" && styles.evGoal,
                    ev.type === "sub" && styles.evSub,
                  ]}
                >
                  <Text style={styles.evText}>{ev.text}</Text>
                  <Text style={styles.evMin}>{ev.minute}'</Text>
                </View>
              ))}
            </ScrollView>
          )}

          {/* Footer Action */}
          {finished ? (
            <TouchableOpacity
              onPress={() =>
                onFinish({
                  fixtureId: fixture.id,
                  homeGoals,
                  awayGoals,
                  goals,
                  penaltiesWinnerId,
                  homePossession: homePoss,
                  homeShots,
                  awayShots,
                })
              }
              activeOpacity={0.9}
            >
              <LinearGradient colors={["#34D399", "#059669"]} style={styles.finishBtn}>
                <Text style={styles.finishText}>✅ اعتماد النتيجة ومتابعة الموسم</Text>
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={onCancel} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>العودة (إلغاء البث المباشر)</Text>
            </TouchableOpacity>
          )}
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(3,6,14,0.9)",
    justifyContent: "center",
    padding: 10,
  },
  sheet: {
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "rgba(245,196,81,0.42)",
    padding: 12,
    gap: 8,
    maxHeight: "94%",
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  livePill: {
    backgroundColor: "rgba(244,63,94,0.22)",
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.65)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  livePillText: { color: "#FDA4AF", fontWeight: "900", fontSize: 11 },
  compTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 12.5, flex: 1, textAlign: "right" },
  scoreboard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(15,23,42,0.85)",
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  teamCol: { alignItems: "center", flex: 1, gap: 3 },
  teamName: { color: "#F8FAFC", fontWeight: "900", fontSize: 11.5, textAlign: "center" },
  scoreCenter: { alignItems: "center", minWidth: 88 },
  bigScore: { color: "#F5C451", fontWeight: "900", fontSize: 28 },
  minSub: { color: "#94A3B8", fontWeight: "800", fontSize: 10.5 },
  analyticsCard: {
    backgroundColor: "rgba(15,23,42,0.75)",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 5,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  statLine: { flexDirection: "row", alignItems: "center", gap: 8 },
  statNumL: { color: "#E2E8F0", fontSize: 10, fontWeight: "900", width: 58, textAlign: "left" },
  statNumR: { color: "#E2E8F0", fontSize: 10, fontWeight: "900", width: 58, textAlign: "right" },
  barWrap: { flex: 1, gap: 2 },
  barLbl: { color: "#94A3B8", fontSize: 9, fontWeight: "800", textAlign: "center" },
  barTrack: {
    height: 6,
    borderRadius: 999,
    overflow: "hidden",
    flexDirection: "row",
    backgroundColor: "rgba(30,41,59,0.9)",
  },
  barAway: { height: "100%" },
  barHome: { height: "100%" },
  pitchFrame: {
    height: 146,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.22)",
    position: "relative",
  },
  playerToken: {
    position: "absolute",
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 1.3,
    marginLeft: -7.5,
    marginTop: -7.5,
    alignItems: "center",
    justifyContent: "center",
  },
  tokenNum: { color: "#FFFFFF", fontSize: 7.5, fontWeight: "900" },
  radarBall: {
    position: "absolute",
    width: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  radarBallEmoji: { fontSize: 12.5 },
  goalFlashOverlay: {
    position: "absolute",
    left: 16,
    right: 16,
    top: "35%",
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  goalFlashText: { color: "#090B10", fontWeight: "900", fontSize: 13.5, textAlign: "center" },
  controlsBox: { gap: 6 },
  mentalityRow: { flexDirection: "row-reverse", gap: 5 },
  mentBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 9,
    alignItems: "center",
    backgroundColor: "rgba(15,23,42,0.85)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  mentText: { color: "#E2E8F0", fontWeight: "900", fontSize: 10 },
  speedRow: { flexDirection: "row-reverse", gap: 5 },
  speedBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: "center",
    backgroundColor: "rgba(30,41,59,0.9)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  speedBtnActive: { backgroundColor: "#F5C451", borderColor: "#F5C451" },
  speedText: { color: "#F1F5F9", fontWeight: "900", fontSize: 10 },
  skipBtn: {
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 9,
    alignItems: "center",
    backgroundColor: "rgba(244,63,94,0.22)",
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.55)",
  },
  skipText: { color: "#FDA4AF", fontWeight: "900", fontSize: 10 },
  subDrawer: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 12,
    padding: 8,
    gap: 5,
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.4)",
  },
  subTitle: { color: "#7DD3FC", fontWeight: "900", fontSize: 10.5, textAlign: "right" },
  subChip: {
    backgroundColor: "rgba(30,41,59,0.95)",
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(52,211,153,0.45)",
    alignItems: "center",
  },
  subChipName: { color: "#FFFFFF", fontWeight: "900", fontSize: 10.5 },
  subChipMeta: { color: "#34D399", fontWeight: "800", fontSize: 9.5 },
  postTabs: { flexDirection: "row", gap: 6 },
  postTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: "rgba(15,23,42,0.85)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  postTabActive: { backgroundColor: "#F5C451", borderColor: "#F5C451" },
  postTabTxt: { color: "#CBD5E1", fontWeight: "900", fontSize: 11 },
  postTabTxtActive: { color: "#090B10" },
  feed: { maxHeight: 155 },
  evRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    backgroundColor: "rgba(15,23,42,0.7)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  evGoal: {
    backgroundColor: "rgba(245,196,81,0.16)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.5)",
  },
  evSub: {
    backgroundColor: "rgba(56,189,248,0.14)",
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.4)",
  },
  evText: { color: "#F1F5F9", fontSize: 11, fontWeight: "700", flex: 1, textAlign: "right" },
  evMin: { color: "#F5C451", fontSize: 10.5, fontWeight: "900", width: 28, textAlign: "center" },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(15,23,42,0.78)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  ratingRowMotm: {
    backgroundColor: "rgba(245,196,81,0.14)",
    borderColor: "rgba(245,196,81,0.55)",
  },
  ratingBadge: {
    width: 38,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: "center",
  },
  ratingBadgeTxt: { color: "#090B10", fontWeight: "900", fontSize: 11.5 },
  ratingName: { color: "#F8FAFC", fontWeight: "900", fontSize: 11.5 },
  ratingMeta: { color: "#94A3B8", fontWeight: "700", fontSize: 9.5 },
  finishBtn: { borderRadius: 14, paddingVertical: 12, alignItems: "center" },
  finishText: { color: "#090B10", fontWeight: "900", fontSize: 14 },
  cancelBtn: { alignItems: "center", paddingVertical: 8 },
  cancelText: { color: "#94A3B8", fontWeight: "800", fontSize: 11.5 },
});
