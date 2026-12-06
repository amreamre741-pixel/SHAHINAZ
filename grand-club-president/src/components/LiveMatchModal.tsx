import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, Vibration, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import ClubCrest from "./ClubCrest";
import { getClubOvr } from "../engine/gameEngine";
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

function pickScorer(club: Club, boostedIds: Set<string>): Player {
  const pool = club.players.filter((p) => p.position !== "GK" && p.injuredDays === 0);
  const list = pool.length > 0 ? pool : club.players;
  const weights = list.map((p) => {
    const base = Math.pow(Math.max(8, p.ovr - 56), 1.35);
    const posMult = p.position === "FWD" ? 4.2 : p.position === "MID" ? 1.7 : 0.35;
    const subMult = boostedIds.has(p.id) ? 1.35 : 1.0;
    return base * posMult * subMult;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < list.length; i++) {
    r -= weights[i];
    if (r <= 0) return list[i];
  }
  return list[0];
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
  const [homePoss, setHomePoss] = useState(50);
  const [goals, setGoals] = useState<BigMatchGoalEvent[]>([]);
  const [events, setEvents] = useState<LiveMatchEvent[]>([]);
  const [mentality, setMentality] = useState<TacticalMentality>(initialTactics.mentality);
  const [speed, setSpeed] = useState<0 | 1 | 2>(1);
  const [subsUsed, setSubsUsed] = useState(0);
  const [subPickerOpen, setSubPickerOpen] = useState(false);
  const [subbedInIds, setSubbedInIds] = useState<string[]>([]);
  const [penaltiesWinnerId, setPenaltiesWinnerId] = useState<string | undefined>(undefined);
  const [finished, setFinished] = useState(false);
  const [goalBanner, setGoalBanner] = useState<string | null>(null);
  const [attackSide, setAttackSide] = useState<"home" | "away" | "mid">("mid");
  const [radarWidth, setRadarWidth] = useState(280);
  const ballPos = useRef(new Animated.ValueXY({ x: 132, y: 48 })).current;

  const moveBall = (xRatio: number, yRatio: number, duration = 240) => {
    const px = Math.max(8, Math.min(radarWidth - 20, xRatio * radarWidth - 7));
    const py = Math.max(8, Math.min(92, yRatio * 106 - 7));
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
    homePoss: 50,
    mentality: initialTactics.mentality,
    subsUsed: 0,
    subbedInIds: [] as string[],
    goals: [] as BigMatchGoalEvent[],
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

  // Reset state whenever a new match opens
  useEffect(() => {
    if (!visible || !fixture || !homeClub || !awayClub) return;
    setMinute(0);
    setHomeGoals(0);
    setAwayGoals(0);
    setHomeShots(0);
    setAwayShots(0);
    setHomePoss(50);
    setGoals([]);
    setMentality(initialTactics.mentality);
    setSpeed(1);
    setSubsUsed(0);
    setSubPickerOpen(false);
    setSubbedInIds([]);
    setPenaltiesWinnerId(undefined);
    setFinished(false);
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
      homePoss: 50,
      mentality: initialTactics.mentality,
      subsUsed: 0,
      subbedInIds: [],
      goals: [],
      finished: false,
    };
  }, [visible, fixture?.id]);

  useEffect(() => {
    stateRef.current.mentality = mentality;
  }, [mentality]);

  const benchCandidates = useMemo(() => {
    if (!userClub) return [];
    const sorted = userClub.players
      .filter((p) => p.position !== "GK" && p.injuredDays === 0 && !p.onLoanTo && !subbedInIds.includes(p.id))
      .sort((a, b) => b.ovr - a.ovr);
    return sorted.slice(Math.min(6, Math.max(0, sorted.length - 6)));
  }, [userClub, subbedInIds]);

  const simulateOneMinute = () => {
    if (!homeClub || !awayClub || stateRef.current.finished) return;
    const cur = stateRef.current;
    const nextMin = cur.minute + 1;
    cur.minute = nextMin;

    const baseHomeStr = getClubOvr(homeClub) + 2.2 + homeClub.facilities.stadium * 0.14;
    const baseAwayStr = getClubOvr(awayClub);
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

    const diff = ((baseHomeStr + (isUserHome ? subBoost : 0)) - (baseAwayStr + (!isUserHome ? subBoost : 0))) / 15;
    const targetPoss = Math.max(
      32,
      Math.min(68, Math.round(50 + diff * 6 + (m === "attacking" || m === "gegenpress" ? (isUserHome ? 4 : -4) : m === "defensive" ? (isUserHome ? -6 : 6) : 0)))
    );
    cur.homePoss = Math.round(cur.homePoss * 0.85 + targetPoss * 0.15);

    const homeGoalProb = Math.max(0.005, Math.min(0.042, (0.0155 + diff * 0.009) * homeAtk));
    const awayGoalProb = Math.max(0.004, Math.min(0.038, (0.0125 - diff * 0.008) * awayAtk));

    const newEvents: LiveMatchEvent[] = [];
    const boostedSet = new Set(cur.subbedInIds);

    if (nextMin === 45) {
      newEvents.push({
        minute: 45,
        type: "whistle",
        text: `⏱️ نهاية الشوط الأول: ${homeClub.nameAr} ${cur.homeGoals} - ${cur.awayGoals} ${awayClub.nameAr}`,
      });
    }

    const roll = Math.random();
    if (roll < homeGoalProb) {
      const scorer = pickScorer(homeClub, isUserHome ? boostedSet : new Set());
      cur.homeGoals += 1;
      cur.homeShots += 1;
      cur.goals.push({ minute: nextMin, playerName: scorer.name, isHome: true });
      setAttackSide("home");
      moveBall(0.05, 0.5, 200);
      setGoalBanner(`⚽ هدف! ${scorer.name} (${homeClub.shortName})`);
      setTimeout(() => setGoalBanner(null), 1300);
      triggerVibe([0, 70, 45, 130]);
      newEvents.push({
        minute: nextMin,
        type: "goal",
        isUser: isUserHome,
        text: `⚽ هدف لـ ${homeClub.nameAr}! ${scorer.name} يهز الشباك في الدقيقة ${nextMin}'!`,
      });
    } else if (roll < homeGoalProb + awayGoalProb) {
      const scorer = pickScorer(awayClub, !isUserHome ? boostedSet : new Set());
      cur.awayGoals += 1;
      cur.awayShots += 1;
      cur.goals.push({ minute: nextMin, playerName: scorer.name, isHome: false });
      setAttackSide("away");
      moveBall(0.95, 0.5, 200);
      setGoalBanner(`⚽ هدف! ${scorer.name} (${awayClub.shortName})`);
      setTimeout(() => setGoalBanner(null), 1300);
      triggerVibe([0, 70, 45, 130]);
      newEvents.push({
        minute: nextMin,
        type: "goal",
        isUser: !isUserHome,
        text: `⚽ هدف لـ ${awayClub.nameAr}! ${scorer.name} يسجل في الدقيقة ${nextMin}'!`,
      });
    } else if (roll < homeGoalProb + awayGoalProb + 0.055) {
      const homeChance = Math.random() < cur.homePoss / 100;
      const atkClub = homeChance ? homeClub : awayClub;
      const defClub = homeChance ? awayClub : homeClub;
      const shooter = pickScorer(atkClub, new Set());
      const gk = defClub.players.find((p) => p.position === "GK");
      if (homeChance) cur.homeShots += 1;
      else cur.awayShots += 1;
      setAttackSide(homeChance ? "home" : "away");
      moveBall(homeChance ? 0.14 : 0.86, 0.25 + Math.random() * 0.5, 200);
      triggerVibe(28);
      newEvents.push({
        minute: nextMin,
        type: Math.random() < 0.5 ? "save" : "chance",
        text:
          Math.random() < 0.5
            ? `🧤 تصدي رائع من ${gk?.name || "الحارس"} لتسديدة ${shooter.name}!`
            : `😱 فرصة خطيرة لـ ${atkClub.nameAr} عبر ${shooter.name} تمر بجوار القائم!`,
      });
    } else if (roll < homeGoalProb + awayGoalProb + 0.068) {
      const cardHome = Math.random() < 0.5;
      const cClub = cardHome ? homeClub : awayClub;
      const p = cClub.players[Math.floor(Math.random() * cClub.players.length)];
      newEvents.push({
        minute: nextMin,
        type: "card",
        text: `🟨 بطاقة صفراء على ${p?.name || "لاعب"} (${cClub.nameAr})`,
      });
    } else if (nextMin % 2 === 0) {
      const homePush = Math.random() < cur.homePoss / 100;
      setAttackSide(homePush ? "home" : "away");
      moveBall(
        homePush ? 0.25 + Math.random() * 0.3 : 0.45 + Math.random() * 0.3,
        0.18 + Math.random() * 0.64,
        240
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
    setHomePoss(cur.homePoss);
    setGoals([...cur.goals]);
    if (newEvents.length > 0) {
      setEvents((prev) => [...newEvents.reverse(), ...prev]);
    }
  };

  useEffect(() => {
    if (!visible || finished || speed === 0) return;
    const ms = speed === 2 ? 90 : 220;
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
        text: `🔄 تبديل تكتيكي: دخول ${player.name} (${player.ovr} OVR) لتنشيط الفريق!`,
      },
      ...prev,
    ]);
  };

  if (!visible || !fixture || !homeClub || !awayClub) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={finished ? undefined : onCancel}>
      <View style={styles.overlay}>
        <LinearGradient colors={["#071412", "#0B1626", "#070B14"]} style={styles.sheet}>
          {/* Header */}
          <View style={styles.topBar}>
            <View style={styles.livePill}>
              <Text style={styles.livePillText}>
                {finished ? "🏁 انتهت" : `🔴 مباشر ${minute}'`}
              </Text>
            </View>
            <Text style={styles.compTitle}>{competitionLabel}</Text>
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
                size={46}
              />
              <Text style={styles.teamName} numberOfLines={1}>
                {awayClub.nameAr}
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
                  : `${minute} / 90 دقيقة`}
              </Text>
            </View>

            <View style={styles.teamCol}>
              <ClubCrest
                clubId={homeClub.id}
                shortName={homeClub.shortName}
                primaryColor={homeClub.primaryColor}
                secondaryColor={homeClub.secondaryColor}
                accentColor={homeClub.accentColor}
                size={46}
              />
              <Text style={styles.teamName} numberOfLines={1}>
                {homeClub.nameAr}
              </Text>
            </View>
          </View>

          {/* Live Stats Bar */}
          <View style={styles.statsBar}>
            <Text style={styles.statTxt}>تسديدات: {awayShots} - {homeShots}</Text>
            <Text style={styles.statTxt}>استحواذ: {100 - homePoss}% - {homePoss}%</Text>
          </View>

          {/* 2D Live Animated Pitch Radar */}
          <LinearGradient
            colors={["#0F5132", "#157347", "#0F5132"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.radarPitch}
            onLayout={(e) => setRadarWidth(e.nativeEvent.layout.width)}
          >
            {/* Pitch markings */}
            <View style={styles.radarCenterLine} />
            <View style={styles.radarCenterCircle} />
            <View style={styles.radarBoxLeft} />
            <View style={styles.radarBoxRight} />

            {/* Away dots (left side attacking right) */}
            {[
              { x: attackSide === "away" ? 0.14 : 0.08, y: 0.5 },
              { x: attackSide === "away" ? 0.34 : 0.22, y: 0.24 },
              { x: attackSide === "away" ? 0.34 : 0.22, y: 0.76 },
              { x: attackSide === "away" ? 0.62 : 0.44, y: 0.34 },
              { x: attackSide === "away" ? 0.78 : 0.56, y: 0.64 },
            ].map((pt, i) => (
              <View
                key={`a_${i}`}
                style={[
                  styles.radarDot,
                  {
                    left: `${pt.x * 100}%`,
                    top: `${pt.y * 100}%`,
                    backgroundColor: awayClub.primaryColor,
                    borderColor: "#FFFFFF",
                  },
                ]}
              />
            ))}

            {/* Home dots (right side attacking left) */}
            {[
              { x: attackSide === "home" ? 0.86 : 0.92, y: 0.5 },
              { x: attackSide === "home" ? 0.66 : 0.78, y: 0.24 },
              { x: attackSide === "home" ? 0.66 : 0.78, y: 0.76 },
              { x: attackSide === "home" ? 0.38 : 0.56, y: 0.34 },
              { x: attackSide === "home" ? 0.22 : 0.44, y: 0.64 },
            ].map((pt, i) => (
              <View
                key={`h_${i}`}
                style={[
                  styles.radarDot,
                  {
                    left: `${pt.x * 100}%`,
                    top: `${pt.y * 100}%`,
                    backgroundColor: homeClub.primaryColor,
                    borderColor: "#F5C451",
                  },
                ]}
              />
            ))}

            {/* Animated Ball */}
            <Animated.View
              style={[
                styles.radarBall,
                { transform: ballPos.getTranslateTransform() },
              ]}
            >
              <Text style={styles.radarBallEmoji}>⚽</Text>
            </Animated.View>

            {/* Goal Celebration Flash */}
            {goalBanner && (
              <View style={styles.goalFlashOverlay}>
                <Text style={styles.goalFlashText}>{goalBanner}</Text>
              </View>
            )}
          </LinearGradient>

          {/* Live Mentality Controls */}
          {!finished && (
            <View style={styles.controlsBox}>
              <Text style={styles.ctrlTitle}>🎯 تكتيكك المباشر أثناء المباراة:</Text>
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
                      style={[
                        styles.mentBtn,
                        active && { backgroundColor: m.color, borderColor: m.color },
                      ]}
                    >
                      <Text style={[styles.mentText, active && { color: "#090B10" }]}>
                        {m.emoji} {m.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.speedRow}>
                <TouchableOpacity
                  onPress={() => setSpeed(speed === 0 ? 1 : 0)}
                  style={styles.speedBtn}
                >
                  <Text style={styles.speedText}>{speed === 0 ? "▶️ استئناف" : "⏸ إيقاف"}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setSpeed(speed === 2 ? 1 : 2)}
                  style={[styles.speedBtn, speed === 2 && styles.speedBtnActive]}
                >
                  <Text style={[styles.speedText, speed === 2 && { color: "#090B10" }]}>
                    ⏩ سرعة {speed === 2 ? "2x" : "1x"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={subsUsed >= 3}
                  onPress={() => setSubPickerOpen(!subPickerOpen)}
                  style={[styles.speedBtn, subsUsed >= 3 && { opacity: 0.45 }]}
                >
                  <Text style={styles.speedText}>🔄 تبديل ({3 - subsUsed})</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleInstantFinish} style={styles.skipBtn}>
                  <Text style={styles.skipText}>⏭️ إنهاء</Text>
                </TouchableOpacity>
              </View>

              {subPickerOpen && (
                <View style={styles.subDrawer}>
                  <Text style={styles.subTitle}>اختر بديلاً لتنشيط الفريق:</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {benchCandidates.map((pl) => (
                      <TouchableOpacity
                        key={pl.id}
                        onPress={() => handleMakeSub(pl)}
                        style={styles.subChip}
                      >
                        <Text style={styles.subChipName}>{pl.name}</Text>
                        <Text style={styles.subChipMeta}>{pl.position} · {pl.ovr}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>
          )}

          {/* Live Commentary Feed */}
          <ScrollView style={styles.feed} contentContainerStyle={{ gap: 6, paddingBottom: 8 }}>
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
                  homeShots: Math.max(homeShots, homeGoals + 2),
                  awayShots: Math.max(awayShots, awayGoals + 2),
                })
              }
              style={styles.doneBtn}
            >
              <Text style={styles.doneBtnText}>✅ اعتماد النتيجة والعودة للمكتب</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={onCancel} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>إلغاء والعودة (بدون حفظ)</Text>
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
    backgroundColor: "rgba(0,0,0,0.86)",
    justifyContent: "center",
    padding: 12,
  },
  sheet: {
    borderRadius: 20,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "rgba(52,211,153,0.45)",
    maxHeight: "92%",
    gap: 10,
  },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  livePill: {
    backgroundColor: "rgba(239,68,68,0.22)",
    borderWidth: 1,
    borderColor: "#F87171",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  livePillText: { color: "#FCA5A5", fontWeight: "900", fontSize: 11 },
  compTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 13 },
  scoreboard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.3)",
  },
  teamCol: { alignItems: "center", width: "33%", gap: 4 },
  teamName: { color: "#FFFFFF", fontWeight: "900", fontSize: 11.5, textAlign: "center" },
  scoreCenter: { alignItems: "center", width: "34%" },
  bigScore: { color: "#F5C451", fontWeight: "900", fontSize: 30 },
  minSub: { color: "#34D399", fontWeight: "800", fontSize: 10.5, marginTop: 2 },
  statsBar: {
    flexDirection: "row",
    justifyContent: "space-around",
    backgroundColor: "rgba(30,41,59,0.65)",
    borderRadius: 10,
    paddingVertical: 6,
  },
  statTxt: { color: "#CBD5E1", fontWeight: "800", fontSize: 11 },
  controlsBox: {
    backgroundColor: "rgba(15,23,42,0.9)",
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    gap: 8,
  },
  ctrlTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 11.5, textAlign: "right" },
  mentalityRow: { flexDirection: "row-reverse", gap: 5 },
  mentBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(30,41,59,0.8)",
    alignItems: "center",
  },
  mentText: { color: "#E2E8F0", fontWeight: "900", fontSize: 10 },
  speedRow: { flexDirection: "row-reverse", gap: 6 },
  speedBtn: {
    flex: 1,
    backgroundColor: "rgba(30,41,59,0.9)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.3)",
    borderRadius: 9,
    paddingVertical: 7,
    alignItems: "center",
  },
  speedBtnActive: { backgroundColor: "#F5C451", borderColor: "#F5C451" },
  speedText: { color: "#E2E8F0", fontWeight: "900", fontSize: 10.5 },
  skipBtn: {
    backgroundColor: "rgba(56,189,248,0.2)",
    borderWidth: 1,
    borderColor: "#38BDF8",
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
    alignItems: "center",
  },
  skipText: { color: "#7DD3FC", fontWeight: "900", fontSize: 10.5 },
  subDrawer: {
    backgroundColor: "rgba(6,78,59,0.35)",
    borderRadius: 10,
    padding: 8,
    gap: 6,
  },
  subTitle: { color: "#A7F3D0", fontWeight: "800", fontSize: 10.5, textAlign: "right" },
  subChip: {
    backgroundColor: "rgba(15,23,42,0.95)",
    borderWidth: 1,
    borderColor: "#34D399",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "center",
  },
  subChipName: { color: "#FFFFFF", fontWeight: "900", fontSize: 11 },
  subChipMeta: { color: "#34D399", fontWeight: "800", fontSize: 9.5 },
  feed: { maxHeight: 190 },
  evRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    backgroundColor: "rgba(15,23,42,0.85)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  evGoal: {
    backgroundColor: "rgba(245,196,81,0.16)",
    borderColor: "rgba(245,196,81,0.5)",
  },
  evSub: {
    backgroundColor: "rgba(52,211,153,0.14)",
    borderColor: "rgba(52,211,153,0.45)",
  },
  evText: { flex: 1, color: "#F8FAFC", fontWeight: "800", fontSize: 11.5, textAlign: "right" },
  evMin: { color: "#F5C451", fontWeight: "900", fontSize: 11, width: 28, textAlign: "center" },
  doneBtn: {
    backgroundColor: "#34D399",
    borderRadius: 13,
    paddingVertical: 12,
    alignItems: "center",
  },
  doneBtnText: { color: "#052E16", fontWeight: "900", fontSize: 13.5 },
  cancelBtn: {
    backgroundColor: "rgba(30,41,59,0.85)",
    borderRadius: 11,
    paddingVertical: 9,
    alignItems: "center",
  },
  cancelText: { color: "#94A3B8", fontWeight: "800", fontSize: 11.5 },
  radarPitch: {
    height: 106,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.28)",
    overflow: "hidden",
    position: "relative",
  },
  radarCenterLine: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: "50%",
    width: 1.2,
    backgroundColor: "rgba(255,255,255,0.28)",
  },
  radarCenterCircle: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: 34,
    height: 34,
    marginLeft: -17,
    marginTop: -17,
    borderRadius: 17,
    borderWidth: 1.2,
    borderColor: "rgba(255,255,255,0.28)",
  },
  radarBoxLeft: {
    position: "absolute",
    left: 0,
    top: "22%",
    height: "56%",
    width: 26,
    borderWidth: 1.2,
    borderLeftWidth: 0,
    borderColor: "rgba(255,255,255,0.28)",
  },
  radarBoxRight: {
    position: "absolute",
    right: 0,
    top: "22%",
    height: "56%",
    width: 26,
    borderWidth: 1.2,
    borderRightWidth: 0,
    borderColor: "rgba(255,255,255,0.28)",
  },
  radarDot: {
    position: "absolute",
    width: 11,
    height: 11,
    marginLeft: -5.5,
    marginTop: -5.5,
    borderRadius: 6,
    borderWidth: 1.4,
  },
  radarBall: {
    position: "absolute",
    width: 15,
    height: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  radarBallEmoji: { fontSize: 12 },
  goalFlashOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(245,196,81,0.88)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  goalFlashText: {
    color: "#090B10",
    fontWeight: "900",
    fontSize: 16,
    textAlign: "center",
  },
});
