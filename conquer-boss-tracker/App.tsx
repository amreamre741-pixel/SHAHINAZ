import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import * as Haptics from "expo-haptics";
import * as Notifications from "expo-notifications";
import * as Updates from "expo-updates";
import {
  BossDefinition,
  DEFAULT_EU_SERVERS,
  MAP_NAMES_AR,
  OFFICIAL_BOSSES,
} from "./src/data/bosses";
import { BOSS_IMAGES } from "./src/data/bossImages";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const STORAGE_KEY = "CONQUER_EU_BOSS_TRACKER_ANDROID_V1";

interface PersistedState {
  lang: "ar" | "en";
  euSummerDst: boolean;
  server: string;
  servers: string[];
  kills: Record<string, Record<string, number>>;
  alerts: Record<string, boolean>;
}

const DEFAULT_STATE: PersistedState = {
  lang: "ar",
  euSummerDst: false,
  server: "Talent_EU",
  servers: DEFAULT_EU_SERVERS,
  kills: {},
  alerts: {
    immortal_queen_of_evil: true,
    immortal_angry_dragon: true,
    immortal_thrilling_spook: true,
    immortal_nether_tyrant: true,
    immortal_bloody_banshee: true,
    evil_labyrinth_boss: true,
    nemesis_tyrant: true,
    blood_mine_boss: true,
    blue_octopus: true,
  },
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatUtcWallClock(ms: number): string {
  const d = new Date(ms);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}`;
}

function formatDzHourMin(tsMs: number): string {
  const d = new Date(tsMs + 3600 * 1000);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

function formatEuHourMin(tsMs: number, euSummerDst: boolean): string {
  const d = new Date(tsMs + (euSummerDst ? 3600 * 1000 : 0));
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

const WEEKDAYS_AR = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatDzWithDayIfFar(tsMs: number, nowMs: number, ar: boolean): string {
  const base = formatDzHourMin(tsMs);
  if (tsMs - nowMs < 24 * 3600 * 1000) return base;
  const dzDay = new Date(tsMs + 3600 * 1000).getUTCDay();
  return `${ar ? WEEKDAYS_AR[dzDay] : WEEKDAYS_EN[dzDay]} ${base}`;
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return "00:00";
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)}`;
  return `${pad2(mins)}:${pad2(secs)}`;
}

interface SpawnInfo {
  status: "scheduled" | "counting" | "spawned" | "ready" | "summon";
  nextMs: number | null;
  remainingMs: number;
  dzTimeStr: string | null;
  euTimeStr: string | null;
}

function computeNextSpawn(
  boss: BossDefinition,
  nowMs: number,
  euSummerDst: boolean,
  serverKills: Record<string, number>,
  ar = true
): SpawnInfo {
  const euOffsetMs = (euSummerDst ? 1 : 0) * 3600 * 1000;

  if (boss.scheduleType === "summon") {
    return { status: "summon", nextMs: null, remainingMs: 0, dzTimeStr: null, euTimeStr: null };
  }

  if (boss.scheduleType === "fixed_minutes" && boss.minutes) {
    const euNow = new Date(nowMs + euOffsetMs);
    const baseHourEuMs = Date.UTC(
      euNow.getUTCFullYear(),
      euNow.getUTCMonth(),
      euNow.getUTCDate(),
      euNow.getUTCHours(),
      0,
      0
    );
    let best: number | null = null;
    for (let hShift = 0; hShift <= 24; hShift++) {
      const euHourTs = baseHourEuMs + hShift * 3600000;
      const euH = new Date(euHourTs).getUTCHours();
      if (boss.euActiveHours) {
        if (euH < boss.euActiveHours.start || euH >= boss.euActiveHours.end) {
          continue;
        }
      }
      for (const m of boss.minutes) {
        const candidate = euHourTs + m * 60000 - euOffsetMs;
        if (candidate > nowMs && (best === null || candidate < best)) {
          best = candidate;
        }
      }
      if (best !== null) break;
    }
    if (best !== null) {
      return {
        status: "scheduled",
        nextMs: best,
        remainingMs: best - nowMs,
        dzTimeStr: formatDzWithDayIfFar(best, nowMs, ar),
        euTimeStr: formatEuHourMin(best, euSummerDst),
      };
    }
  }

  if (boss.scheduleType === "daily_eu" && boss.euHours) {
    const euNow = new Date(nowMs + euOffsetMs);
    const y = euNow.getUTCFullYear();
    const mo = euNow.getUTCMonth();
    const da = euNow.getUTCDate();
    let best: number | null = null;
    for (let dayShift = 0; dayShift <= 7; dayShift++) {
      for (const slot of boss.euHours) {
        const euCandidateMs = Date.UTC(y, mo, da + dayShift, slot.h, slot.m, 0);
        if (boss.euDaysOfWeek) {
          const euDow = new Date(euCandidateMs).getUTCDay();
          if (!boss.euDaysOfWeek.includes(euDow)) continue;
        }
        const candidate = euCandidateMs - euOffsetMs;
        if (candidate > nowMs && (best === null || candidate < best)) {
          best = candidate;
        }
      }
    }
    if (best !== null) {
      return {
        status: "scheduled",
        nextMs: best,
        remainingMs: best - nowMs,
        dzTimeStr: formatDzWithDayIfFar(best, nowMs, ar),
        euTimeStr: formatEuHourMin(best, euSummerDst),
      };
    }
  }

  const killedAt = serverKills[boss.id];
  if (!killedAt) {
    return { status: "ready", nextMs: null, remainingMs: 0, dzTimeStr: null, euTimeStr: null };
  }
  const respawnMs = (boss.respawnMinutes || 60) * 60000;
  const nextMs = killedAt + respawnMs;
  const rem = nextMs - nowMs;
  if (rem <= 0) {
    return {
      status: "spawned",
      nextMs,
      remainingMs: 0,
      dzTimeStr: formatDzHourMin(nextMs),
      euTimeStr: formatEuHourMin(nextMs, euSummerDst),
    };
  }
  return {
    status: "counting",
    nextMs,
    remainingMs: rem,
    dzTimeStr: formatDzHourMin(nextMs),
    euTimeStr: formatEuHourMin(nextMs, euSummerDst),
  };
}

async function setupAndroidNotifications() {
  if (Platform.OS === "web") return;
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing !== "granted") {
      await Notifications.requestPermissionsAsync();
    }
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("boss-alerts", {
        name: "Conquer Boss Alerts",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 300, 150, 300],
        lightColor: "#F5C451",
        sound: "default",
      });
    }
  } catch {
    // Ignore permission errors gracefully
  }
}

async function syncAllScheduledNotifications(state: PersistedState) {
  if (Platform.OS === "web") return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    const now = Date.now();
    const kills = state.kills[state.server] || {};
    const ar = state.lang === "ar";

    const jobs: { triggerSec: number; title: string; body: string }[] = [];

    for (const boss of OFFICIAL_BOSSES) {
      if (!state.alerts[boss.id]) continue;
      const info = computeNextSpawn(boss, now, state.euSummerDst, kills, ar);
      if (!info.nextMs || info.nextMs <= now) continue;

      const diffSec = Math.floor((info.nextMs - now) / 1000);
      const bossTitle = ar ? boss.nameAr : boss.nameEn;

      if (diffSec > 310) {
        jobs.push({
          triggerSec: diffSec - 300,
          title: ar ? `⏳ باقي 5 دقائق: ${bossTitle}` : `⏳ 5 Minutes Left: ${bossTitle}`,
          body: ar
            ? `🗺️ ${boss.mapAr} (${boss.coords}) · 🇩🇿 ${info.dzTimeStr} · سيرفر ${state.server}`
            : `🗺️ ${boss.mapId} (${boss.coords}) · DZ ${info.dzTimeStr} · Server ${state.server}`,
        });
      }

      if (diffSec > 10) {
        jobs.push({
          triggerSec: diffSec,
          title: ar ? `🔥 ظهر الآن: ${bossTitle}!` : `🔥 SPAWNED NOW: ${bossTitle}!`,
          body: ar
            ? `انطلق إلى ${boss.mapAr} (${boss.coords}) الآن!`
            : `Head to ${boss.mapId} (${boss.coords}) now!`,
        });
      }
    }

    jobs.sort((a, b) => a.triggerSec - b.triggerSec);
    for (const job of jobs.slice(0, 30)) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: job.title,
          body: job.body,
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: job.triggerSec,
          channelId: "boss-alerts",
        },
      });
    }
  } catch {
    // Ignore scheduling errors gracefully
  }
}

export default function App() {
  const [data, setData] = useState<PersistedState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(Date.now());
  const [category, setCategory] = useState<"all" | "major" | "sea" | "small">("all");
  const [mapFilter, setMapFilter] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const [selectedBoss, setSelectedBoss] = useState<BossDefinition | null>(null);
  const [serverModalOpen, setServerModalOpen] = useState<boolean>(false);
  const [newServerInput, setNewServerInput] = useState<string>("");

  const ar = data.lang === "ar";
  const L = (arTxt: string, enTxt: string) => (ar ? arTxt : enTxt);

  useEffect(() => {
    setupAndroidNotifications();
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          setData((prev) => ({
            ...prev,
            ...parsed,
            servers:
              Array.isArray(parsed.servers) && parsed.servers.length > 0
                ? parsed.servers
                : prev.servers,
            kills: parsed.kills || {},
            alerts: { ...prev.alerts, ...(parsed.alerts || {}) },
          }));
        }
      })
      .catch(() => {})
      .finally(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    syncAllScheduledNotifications(data);
  }, [hydrated, data]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const updateData = (updater: (prev: PersistedState) => PersistedState) => {
    setData((prev) => {
      const next = updater(prev);
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const serverKills = data.kills[data.server] || {};

  const allMaps = useMemo(
    () => Array.from(new Set(OFFICIAL_BOSSES.map((b) => b.mapId))),
    []
  );

  const upcomingTop3 = useMemo(() => {
    return OFFICIAL_BOSSES.map((boss) => ({
      boss,
      info: computeNextSpawn(boss, nowMs, data.euSummerDst, serverKills, ar),
    }))
      .filter((x) => x.info.status === "scheduled" || x.info.status === "counting")
      .sort((a, b) => a.info.remainingMs - b.info.remainingMs)
      .slice(0, 3);
  }, [nowMs, data.euSummerDst, serverKills, ar]);

  const filteredBosses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return OFFICIAL_BOSSES.filter((b) => {
      if (category === "major" && b.category !== "major") return false;
      if (category === "sea" && !b.isSea && b.category !== "sea") return false;
      if (category === "small" && b.category !== "small") return false;
      if (mapFilter !== "all" && b.mapId !== mapFilter) return false;
      if (q) {
        const hay = `${b.nameAr} ${b.nameEn} ${b.mapAr} ${b.mapEn} ${b.coords} ${b.level}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [category, mapFilter, search]);

  const handleMarkKilled = async (boss: BossDefinition) => {
    const now = Date.now();
    const respawnMs = (boss.respawnMinutes || 60) * 60000;
    const targetMs = now + respawnMs;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    updateData((prev) => ({
      ...prev,
      kills: {
        ...prev.kills,
        [prev.server]: {
          ...(prev.kills[prev.server] || {}),
          [boss.id]: now,
        },
      },
      alerts: { ...prev.alerts, [boss.id]: true },
    }));

    Alert.alert(
      L("⚔️ تم بدء العدّاد والتنبيه!", "⚔️ Timer & Alert Set!"),
      L(
        `سيظهر ${boss.nameAr} مجدداً الساعة ${formatDzHourMin(targetMs)} بتوقيت الجزائر (${formatEuHourMin(targetMs, data.euSummerDst)} سيرفر).\nسيصلك إشعار أندرويد قبل الظهور بـ 5 دقائق وعند الظهور!`,
        `${boss.nameEn} will respawn at ${formatDzHourMin(targetMs)} Algeria (${formatEuHourMin(targetMs, data.euSummerDst)} EU).\nAndroid alerts scheduled for 5m before & at spawn!`
      )
    );
  };

  const handleToggleAlert = async (boss: BossDefinition) => {
    const nextVal = !data.alerts[boss.id];
    Haptics.selectionAsync().catch(() => {});
    updateData((prev) => ({
      ...prev,
      alerts: { ...prev.alerts, [boss.id]: nextVal },
    }));
  };

  const handleTestNotification = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    if (Platform.OS === "web") {
      Alert.alert(L("🔔 تجربة التنبيه", "🔔 Test Alert"), L("التنبيه يعمل!", "Alert works!"));
      return;
    }
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: L("⚔️ تجربة منبّه زعماء قهر أونلاين", "⚔️ Conquer Boss Tracker Alert"),
          body: L(
            "الإشعارات تعمل بنجاح! سيصلك تنبيه قبل ظهور الزعماء بـ 5 دقائق حتى والشاشة مغلقة.",
            "Notifications are active! You'll get alerts 5m before boss spawns even when locked."
          ),
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 2,
          channelId: "boss-alerts",
        },
      });
      Alert.alert(
        L("🔔 تم جدولة إشعار تجريبي", "🔔 Test Alert Scheduled"),
        L("سيصلك إشعار أندرويد بعد ثانيتين!", "You will receive an Android notification in 2 seconds!")
      );
    } catch (e: any) {
      Alert.alert(L("تنبيه", "Notice"), e?.message || L("يرجى تفعيل صلاحية الإشعارات في إعدادات الهاتف.", "Please enable notifications in Android settings."));
    }
  };

  const handleAddServer = () => {
    const clean = newServerInput.trim();
    if (!clean) return;
    updateData((prev) => ({
      ...prev,
      server: clean,
      servers: prev.servers.includes(clean) ? prev.servers : [clean, ...prev.servers],
    }));
    setNewServerInput("");
    setServerModalOpen(false);
  };

  const handleCheckOtaUpdate = async () => {
    Haptics.selectionAsync().catch(() => {});
    if (Platform.OS === "web" || __DEV__) {
      Alert.alert(L("🔄 التحديثات", "🔄 Updates"), L("التطبيق على أحدث نسخة.", "App is up to date."));
      return;
    }
    try {
      const check = await Updates.checkForUpdateAsync();
      if (check.isAvailable) {
        await Updates.fetchUpdateAsync();
        await Updates.reloadAsync();
      } else {
        Alert.alert(
          L("✅ التطبيق محدّث", "✅ Up to Date"),
          L("أنت تستخدم أحدث نسخة من أوقات وخرائط الزعماء.", "You already have the latest boss timers & maps.")
        );
      }
    } catch {
      Alert.alert(
        L("تنبيه", "Notice"),
        L("تعذر فحص التحديث الآن، تأكد من اتصال الإنترنت.", "Could not check for updates right now. Check internet.")
      );
    }
  };

  const dzClock = formatUtcWallClock(nowMs + 3600 * 1000);
  const euClock = formatUtcWallClock(nowMs + (data.euSummerDst ? 3600 * 1000 : 0));

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <LinearGradient colors={["#070B14", "#0D1526", "#070B14"]} style={styles.root}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* ==================== LUXURY HEADER & DUAL CLOCK ==================== */}
          <LinearGradient colors={["#1C152B", "#0F172A"]} style={styles.heroCard}>
            <View style={[styles.rowBetween, { flexDirection: ar ? "row-reverse" : "row" }]}>
              <View style={{ flex: 1, alignItems: ar ? "flex-end" : "flex-start" }}>
                <Text style={styles.heroTitle}>
                  {L("⚔️ منبّه زعماء قهر أونلاين", "⚔️ Conquer EU Bosses")}
                </Text>
                <Text style={styles.heroSub}>
                  {L("إحداثيات وخرائط رسمية من co.99.com", "Official co.99.com Maps & Timers")}
                </Text>
              </View>
              <View style={{ flexDirection: "row", gap: 6 }}>
                <TouchableOpacity onPress={handleCheckOtaUpdate} style={styles.smallPillBtn}>
                  <Text style={styles.smallPillTxt}>🔄</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleTestNotification} style={styles.smallPillBtn}>
                  <Text style={styles.smallPillTxt}>🔔</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => updateData((p) => ({ ...p, lang: p.lang === "ar" ? "en" : "ar" }))}
                  style={[styles.smallPillBtn, { borderColor: "#F5C451" }]}
                >
                  <Text style={[styles.smallPillTxt, { color: "#F5C451" }]}>{ar ? "EN" : "ع"}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Dual Clocks Row */}
            <View style={{ flexDirection: ar ? "row-reverse" : "row", gap: 8, marginTop: 10 }}>
              <View style={styles.clockBox}>
                <Text style={styles.clockLabel}>{L("🇩🇿 توقيت الجزائر", "🇩🇿 Algeria (UTC+1)")}</Text>
                <Text style={[styles.clockVal, { color: "#F5C451" }]}>{dzClock}</Text>
              </View>
              <View style={styles.clockBox}>
                <Text style={styles.clockLabel}>
                  {L(
                    data.euSummerDst ? "🇪🇺 أوروبا (صيف +1)" : "🇪🇺 أوروبا (شتاء 0)",
                    data.euSummerDst ? "🇪🇺 EU Summer (+1)" : "🇪🇺 EU Winter (GMT)"
                  )}
                </Text>
                <Text style={[styles.clockVal, { color: "#38BDF8" }]}>{euClock}</Text>
              </View>
            </View>

            {/* Server Selector & DST Toggle */}
            <View style={{ flexDirection: ar ? "row-reverse" : "row", gap: 8, marginTop: 8 }}>
              <TouchableOpacity
                onPress={() => setServerModalOpen(true)}
                style={[styles.actionChip, { flex: 1, borderColor: "rgba(245,196,81,0.5)" }]}
              >
                <Text style={styles.actionChipTxt} numberOfLines={1}>
                  🌐 {L("السيرفر:", "Server:")} {data.server} ▾
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => updateData((p) => ({ ...p, euSummerDst: !p.euSummerDst }))}
                style={styles.actionChip}
              >
                <Text style={styles.actionChipTxt}>
                  {data.euSummerDst ? L("☀️ صيف", "☀️ Summer") : L("❄️ شتاء", "❄️ Winter")}
                </Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>

          {/* ==================== NEXT UPCOMING BOSSES ==================== */}
          <View style={styles.sectionBox}>
            <Text style={[styles.sectionTitle, { textAlign: ar ? "right" : "left" }]}>
              {L("🔥 أقرب الزعماء والفعاليات ظهوراً الآن", "🔥 Next Bosses Spawning Soon")}
            </Text>
            <View style={{ gap: 7, marginTop: 8 }}>
              {upcomingTop3.map(({ boss, info }) => {
                const soon = info.remainingMs <= 5 * 60000;
                return (
                  <TouchableOpacity
                    key={boss.id}
                    onPress={() => setSelectedBoss(boss)}
                    style={[
                      styles.nextUpRow,
                      {
                        flexDirection: ar ? "row-reverse" : "row",
                        borderColor: soon ? "#F59E0B" : "rgba(255,255,255,0.09)",
                      },
                    ]}
                  >
                    {BOSS_IMAGES[boss.id] ? (
                      <Image
                        source={BOSS_IMAGES[boss.id]}
                        style={[
                          styles.nextUpAvatar,
                          { borderColor: soon ? "#F59E0B" : "rgba(245,196,81,0.45)" },
                        ]}
                      />
                    ) : null}
                    <View style={{ flex: 1, alignItems: ar ? "flex-end" : "flex-start" }}>
                      <Text style={styles.nextUpName} numberOfLines={1}>
                        {ar ? boss.nameAr : boss.nameEn}
                      </Text>
                      <Text style={styles.nextUpMeta} numberOfLines={1}>
                        🗺️ {ar ? boss.mapAr : boss.mapId} ({boss.coords})
                      </Text>
                    </View>
                    <View style={{ alignItems: ar ? "flex-start" : "flex-end" }}>
                      <Text style={[styles.nextUpTimer, { color: soon ? "#F59E0B" : "#34D399" }]}>
                        {formatCountdown(info.remainingMs)}
                      </Text>
                      <Text style={styles.nextUpDz}>{info.dzTimeStr} 🇩🇿</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* ==================== CATEGORY TABS ==================== */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 7, flexDirection: ar ? "row-reverse" : "row" }}
          >
            {[
              { id: "all" as const, label: L(`⚔️ الكل (${OFFICIAL_BOSSES.length})`, `⚔️ All (${OFFICIAL_BOSSES.length})`) },
              {
                id: "major" as const,
                label: L(
                  `🐉 الكبار (${OFFICIAL_BOSSES.filter((b) => b.category === "major").length})`,
                  `🐉 Major (${OFFICIAL_BOSSES.filter((b) => b.category === "major").length})`
                ),
              },
              {
                id: "sea" as const,
                label: L(
                  `🌊 البحر والفعاليات (${OFFICIAL_BOSSES.filter((b) => b.isSea || b.category === "sea").length})`,
                  `🌊 Sea & Events (${OFFICIAL_BOSSES.filter((b) => b.isSea || b.category === "sea").length})`
                ),
              },
              {
                id: "small" as const,
                label: L(
                  `👹 الصغار (${OFFICIAL_BOSSES.filter((b) => b.category === "small").length})`,
                  `👹 Small (${OFFICIAL_BOSSES.filter((b) => b.category === "small").length})`
                ),
              },
            ].map((tab) => {
              const active = category === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => setCategory(tab.id)}
                  style={[styles.catTab, active && styles.catTabActive]}
                >
                  <Text style={[styles.catTabTxt, active && { color: "#090B10" }]}>{tab.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* ==================== SEARCH & MAP FILTER ==================== */}
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={L("🔍 ابحث باسم الزعيم أو الخريطة أو الإحداثيات...", "🔍 Search boss, map, or coordinates...")}
            placeholderTextColor="#64748B"
            style={[styles.searchInput, { textAlign: ar ? "right" : "left" }]}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, flexDirection: ar ? "row-reverse" : "row" }}
          >
            <TouchableOpacity
              onPress={() => setMapFilter("all")}
              style={[styles.mapChip, mapFilter === "all" && styles.mapChipActive]}
            >
              <Text style={[styles.mapChipTxt, mapFilter === "all" && { color: "#FFFFFF" }]}>
                {L("🗺️ كل الخرائط", "🗺️ All Maps")}
              </Text>
            </TouchableOpacity>
            {allMaps.map((m) => {
              const active = mapFilter === m;
              return (
                <TouchableOpacity
                  key={m}
                  onPress={() => setMapFilter(m)}
                  style={[styles.mapChip, active && styles.mapChipActive]}
                >
                  <Text style={[styles.mapChipTxt, active && { color: "#FFFFFF" }]}>
                    {ar ? MAP_NAMES_AR[m] ?? m : m}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* ==================== BOSS CARDS LIST ==================== */}
          <View style={{ gap: 10 }}>
            {filteredBosses.map((boss) => {
              const info = computeNextSpawn(boss, nowMs, data.euSummerDst, serverKills, ar);
              const alertOn = Boolean(data.alerts[boss.id]);
              const isMajor = boss.category === "major";
              const isSea = boss.isSea || boss.category === "sea";
              const isSummon = boss.scheduleType === "summon";

              return (
                <View
                  key={boss.id}
                  style={[
                    styles.bossCard,
                    isMajor && { borderColor: "rgba(245,196,81,0.55)" },
                    !isMajor && isSea && { borderColor: "rgba(56,189,248,0.45)" },
                  ]}
                >
                  {/* Top Row: Boss Portrait + Name + Level + Alert Bell */}
                  <View style={[styles.rowBetween, { flexDirection: ar ? "row-reverse" : "row", alignItems: "flex-start" }]}>
                    {BOSS_IMAGES[boss.id] ? (
                      <TouchableOpacity onPress={() => setSelectedBoss(boss)} activeOpacity={0.85}>
                        <Image
                          source={BOSS_IMAGES[boss.id]}
                          style={[
                            styles.bossAvatar,
                            {
                              borderColor: isMajor
                                ? "#F5C451"
                                : isSea
                                ? "#38BDF8"
                                : "rgba(148,163,184,0.45)",
                            },
                          ]}
                        />
                      </TouchableOpacity>
                    ) : null}
                    <View style={{ flex: 1, alignItems: ar ? "flex-end" : "flex-start" }}>
                      <View style={{ flexDirection: ar ? "row-reverse" : "row", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                        <View
                          style={[
                            styles.badge,
                            isMajor
                              ? { backgroundColor: "rgba(245,196,81,0.22)" }
                              : isSea
                              ? { backgroundColor: "rgba(56,189,248,0.2)" }
                              : { backgroundColor: "rgba(148,163,184,0.16)" },
                          ]}
                        >
                          <Text
                            style={[
                              styles.badgeTxt,
                              { color: isMajor ? "#F5C451" : isSea ? "#7DD3FC" : "#CBD5E1" },
                            ]}
                          >
                            {isMajor
                              ? L("🐉 زعيم كبير", "🐉 Major")
                              : isSea
                              ? L("🌊 بحر / فعالية", "🌊 Sea / Event")
                              : L("👹 زعيم صغير", "👹 Small")}
                          </Text>
                        </View>
                        <Text style={styles.lvlTxt}>Lv.{boss.level} · HP {boss.hp}</Text>
                      </View>
                      <Text style={styles.bossName}>{ar ? boss.nameAr : boss.nameEn}</Text>
                      <Text style={styles.bossSubName}>{ar ? boss.nameEn : boss.nameAr}</Text>
                    </View>

                    {!isSummon && (
                      <TouchableOpacity
                        onPress={() => handleToggleAlert(boss)}
                        style={[
                          styles.bellBtn,
                          alertOn && { backgroundColor: "rgba(245,196,81,0.22)", borderColor: "#F5C451" },
                        ]}
                      >
                        <Text style={{ fontSize: 16 }}>{alertOn ? "🔔" : "🔕"}</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Map & Official Coordinates Button */}
                  <TouchableOpacity
                    onPress={() => setSelectedBoss(boss)}
                    style={[styles.coordBox, { flexDirection: ar ? "row-reverse" : "row" }]}
                  >
                    <View style={{ flex: 1, alignItems: ar ? "flex-end" : "flex-start" }}>
                      <Text style={styles.mapTitle} numberOfLines={1}>
                        🗺️ {ar ? boss.mapAr : boss.mapEn}
                      </Text>
                      <Text style={styles.coordsTxt}>
                        📍 ({boss.coords}) · {L("اضغط لفتح الرادار والطريق", "Tap for Radar & Route")}
                      </Text>
                    </View>
                    <Text style={{ color: "#38BDF8", fontWeight: "900", fontSize: 12 }}>
                      {L("رادار 📡", "Radar 📡")}
                    </Text>
                  </TouchableOpacity>

                  {/* Drops */}
                  <Text style={[styles.dropsTxt, { textAlign: ar ? "right" : "left" }]}>
                    🎁 {ar ? boss.dropsAr : boss.dropsEn}
                  </Text>

                  {/* Live Timer & Actions */}
                  <View style={[styles.cardFooter, { flexDirection: ar ? "row-reverse" : "row" }]}>
                    <View style={{ flex: 1, alignItems: ar ? "flex-end" : "flex-start" }}>
                      <Text style={styles.schedNote}>
                        {boss.scheduleLabelAr || boss.scheduleLabelEn
                          ? ar
                            ? boss.scheduleLabelAr
                            : boss.scheduleLabelEn
                          : boss.scheduleType === "fixed_minutes"
                          ? L(
                              `⏰ كل ساعة (${(boss.minutes || []).map((m) => `:${pad2(m)}`).join(" و ")})`,
                              `⏰ Hourly (${(boss.minutes || []).map((m) => `:${pad2(m)}`).join(" & ")})`
                            )
                          : boss.scheduleType === "daily_eu"
                          ? L("📅 توقيت يومي ثابت (EU → الجزائر)", "📅 Fixed Daily (EU → DZ)")
                          : L(`⏱️ يعود بعد ${boss.respawnMinutes} د من موته`, `⏱️ ${boss.respawnMinutes}m respawn`)}
                      </Text>
                      {info.status === "scheduled" || info.status === "counting" ? (
                        <View style={{ flexDirection: ar ? "row-reverse" : "row", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                          <Text
                            style={[
                              styles.timerBig,
                              { color: info.remainingMs <= 5 * 60000 ? "#F59E0B" : "#34D399" },
                            ]}
                          >
                            {formatCountdown(info.remainingMs)}
                          </Text>
                          <Text style={styles.dzTimeChip}>🇩🇿 {info.dzTimeStr}</Text>
                          {info.euTimeStr && (
                            <Text style={[styles.dzTimeChip, { color: "#38BDF8" }]}>🇪🇺 {info.euTimeStr}</Text>
                          )}
                        </View>
                      ) : info.status === "spawned" ? (
                        <Text style={[styles.timerBig, { color: "#34D399", fontSize: 14 }]}>
                          {L(`🔥 ظهر الآن! (منذ ${info.dzTimeStr})`, `🔥 SPAWNED! (since ${info.dzTimeStr})`)}
                        </Text>
                      ) : info.status === "summon" ? (
                        <Text style={[styles.readyTxt, { color: "#C084FC" }]}>
                          {L("متاح طوال اليوم بدون مؤقت ثابت", "Available all day — no fixed timer")}
                        </Text>
                      ) : (
                        <Text style={styles.readyTxt}>
                          {L("اضغط «مات الآن» بعد قتله", "Tap «Killed Now» after kill")}
                        </Text>
                      )}
                    </View>

                    {boss.scheduleType === "respawn" ? (
                      <View style={{ flexDirection: "row", gap: 6 }}>
                        <TouchableOpacity onPress={() => handleMarkKilled(boss)} style={styles.killBtn}>
                          <Text style={styles.killBtnTxt}>{L("⚔️ مات الآن", "⚔️ Killed")}</Text>
                        </TouchableOpacity>
                        {serverKills[boss.id] ? (
                          <TouchableOpacity
                            onPress={() =>
                              updateData((p) => {
                                const nextK = { ...(p.kills[p.server] || {}) };
                                delete nextK[boss.id];
                                return { ...p, kills: { ...p.kills, [p.server]: nextK } };
                              })
                            }
                            style={styles.resetMiniBtn}
                          >
                            <Text style={{ color: "#CBD5E1", fontWeight: "900" }}>↺</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ) : isSummon ? (
                      <View style={[styles.autoBadge, { borderColor: "rgba(192,132,252,0.5)", backgroundColor: "rgba(192,132,252,0.14)" }]}>
                        <Text style={[styles.autoBadgeTxt, { color: "#E9D5FF" }]}>{L("🔮 دائم", "🔮 Always")}</Text>
                      </View>
                    ) : (
                      <View style={styles.autoBadge}>
                        <Text style={styles.autoBadgeTxt}>{L("⚡ تلقائي", "⚡ Auto")}</Text>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>

          <Text style={styles.footerCredit}>
            {L(
              "✅ جميع الإحداثيات والخرائط موثقة من الموقع الرسمي co.99.com & qahr.99.com",
              "✅ All coordinates & maps verified from co.99.com & qahr.99.com"
            )}
          </Text>
        </ScrollView>

        {/* ==================== BOSS RADAR & ROUTE MODAL ==================== */}
        <Modal
          visible={Boolean(selectedBoss)}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedBoss(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              {selectedBoss && (
                <>
                  <View style={[styles.modalBossHeader, { flexDirection: ar ? "row-reverse" : "row" }]}>
                    {BOSS_IMAGES[selectedBoss.id] ? (
                      <Image source={BOSS_IMAGES[selectedBoss.id]} style={styles.modalBossAvatar} />
                    ) : null}
                    <View style={{ flex: 1, alignItems: ar ? "flex-end" : "flex-start" }}>
                      <Text style={[styles.modalTitle, { textAlign: ar ? "right" : "left" }]}>
                        {ar ? selectedBoss.nameAr : selectedBoss.nameEn}
                      </Text>
                      <Text style={[styles.modalSub, { textAlign: ar ? "right" : "left" }]}>
                        Lv.{selectedBoss.level} · HP {selectedBoss.hp}
                      </Text>
                      <Text style={[styles.modalSub, { textAlign: ar ? "right" : "left", color: "#38BDF8" }]}>
                        🗺️ {ar ? selectedBoss.mapAr : selectedBoss.mapEn}
                      </Text>
                    </View>
                  </View>

                  {/* Visual Radar Grid */}
                  <View style={styles.radarBox}>
                    <View style={styles.radarCrossH} />
                    <View style={styles.radarCrossV} />
                    <View
                      style={[
                        styles.radarPinWrap,
                        {
                          left: `${Math.max(10, Math.min(90, (selectedBoss.x / 1000) * 100))}%`,
                          top: `${Math.max(14, Math.min(86, (selectedBoss.y / 1000) * 100))}%`,
                        },
                      ]}
                    >
                      <View style={styles.radarDot} />
                      <View style={styles.radarLabelBox}>
                        <Text style={styles.radarLabelTxt}>({selectedBoss.coords})</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.modalInfoBox}>
                    <Text style={[styles.modalInfoLbl, { textAlign: ar ? "right" : "left" }]}>
                      {L("🧭 طريقة الوصول والموقع الرسمي:", "🧭 Official Route & Location:")}
                    </Text>
                    <Text style={[styles.modalInfoVal, { textAlign: ar ? "right" : "left" }]}>
                      {ar ? selectedBoss.coordsNoteAr : selectedBoss.coordsNoteEn}
                    </Text>
                  </View>

                  <View style={styles.modalInfoBox}>
                    <Text style={[styles.modalInfoLbl, { textAlign: ar ? "right" : "left" }]}>
                      {L("🎁 الجوائز الرسمية:", "🎁 Official Drops:")}
                    </Text>
                    <Text style={[styles.modalInfoVal, { textAlign: ar ? "right" : "left" }]}>
                      {ar ? selectedBoss.dropsAr : selectedBoss.dropsEn}
                    </Text>
                  </View>

                  <Text style={styles.sourceTxt}>🔗 {selectedBoss.source}</Text>

                  <View style={{ flexDirection: ar ? "row-reverse" : "row", gap: 8, marginTop: 4 }}>
                    {selectedBoss.scheduleType === "respawn" && (
                      <TouchableOpacity
                        onPress={() => {
                          const b = selectedBoss;
                          setSelectedBoss(null);
                          handleMarkKilled(b);
                        }}
                        style={[styles.killBtn, { flex: 1, paddingVertical: 11 }]}
                      >
                        <Text style={[styles.killBtnTxt, { textAlign: "center" }]}>
                          {L("⚔️ مات الآن (ابدأ العد)", "⚔️ Killed Now")}
                        </Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      onPress={() => setSelectedBoss(null)}
                      style={[styles.closeModalBtn, { flex: 1 }]}
                    >
                      <Text style={styles.closeModalTxt}>{L("إغلاق", "Close")}</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          </View>
        </Modal>

        {/* ==================== EU SERVER SELECTOR MODAL ==================== */}
        <Modal
          visible={serverModalOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setServerModalOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{L("🌐 اختر السيرفر الأوروبي (EU)", "🌐 Select EU Server")}</Text>
              <ScrollView style={{ maxHeight: 240 }} contentContainerStyle={{ gap: 6 }}>
                {data.servers.map((srv) => {
                  const active = srv === data.server;
                  return (
                    <TouchableOpacity
                      key={srv}
                      onPress={() => {
                        updateData((p) => ({ ...p, server: srv }));
                        setServerModalOpen(false);
                      }}
                      style={[
                        styles.srvRow,
                        active && { borderColor: "#F5C451", backgroundColor: "rgba(245,196,81,0.16)" },
                      ]}
                    >
                      <Text style={[styles.srvRowTxt, active && { color: "#F5C451" }]}>
                        {active ? "✅ " : "🌐 "}
                        {srv}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={{ flexDirection: ar ? "row-reverse" : "row", gap: 6, marginTop: 6 }}>
                <TextInput
                  value={newServerInput}
                  onChangeText={setNewServerInput}
                  placeholder={L("أضف اسم سيرفر جديد...", "Add custom server...")}
                  placeholderTextColor="#64748B"
                  style={[styles.searchInput, { flex: 1, textAlign: ar ? "right" : "left" }]}
                />
                <TouchableOpacity onPress={handleAddServer} style={styles.killBtn}>
                  <Text style={styles.killBtnTxt}>{L("+ إضافة", "+ Add")}</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity onPress={() => setServerModalOpen(false)} style={styles.closeModalBtn}>
                <Text style={styles.closeModalTxt}>{L("إغلاق", "Close")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#070B14" },
  scrollContent: { padding: 14, paddingBottom: 36, gap: 12 },
  rowBetween: { justifyContent: "space-between", alignItems: "center", gap: 8 },
  heroCard: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.2,
    borderColor: "rgba(245,196,81,0.45)",
  },
  heroTitle: { color: "#F8FAFC", fontSize: 17, fontWeight: "900" },
  heroSub: { color: "#94A3B8", fontSize: 11.5, fontWeight: "700", marginTop: 2 },
  smallPillBtn: {
    backgroundColor: "rgba(15,23,42,0.85)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  smallPillTxt: { color: "#F8FAFC", fontWeight: "900", fontSize: 12 },
  clockBox: {
    flex: 1,
    backgroundColor: "rgba(7,11,20,0.75)",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
  },
  clockLabel: { color: "#94A3B8", fontSize: 11, fontWeight: "700" },
  clockVal: { fontSize: 18, fontWeight: "900", marginTop: 2, fontVariant: ["tabular-nums"] },
  actionChip: {
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 8,
    alignItems: "center",
  },
  actionChipTxt: { color: "#F8FAFC", fontSize: 12, fontWeight: "800" },
  sectionBox: {
    backgroundColor: "rgba(15,23,42,0.9)",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
  },
  sectionTitle: { color: "#F5C451", fontSize: 13.5, fontWeight: "900" },
  nextUpRow: {
    backgroundColor: "rgba(7,11,20,0.72)",
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  nextUpName: { color: "#F8FAFC", fontSize: 12.5, fontWeight: "900" },
  nextUpMeta: { color: "#94A3B8", fontSize: 11, fontWeight: "700", marginTop: 1 },
  nextUpTimer: { fontSize: 15, fontWeight: "900", fontVariant: ["tabular-nums"] },
  nextUpDz: { color: "#CBD5E1", fontSize: 10.5, fontWeight: "700" },
  catTab: {
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  catTabActive: { backgroundColor: "#F5C451", borderColor: "#FDE68A" },
  catTabTxt: { color: "#E2E8F0", fontSize: 12, fontWeight: "900" },
  searchInput: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "700",
  },
  mapChip: {
    backgroundColor: "rgba(15,23,42,0.82)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  mapChipActive: { backgroundColor: "#2563EB", borderColor: "#60A5FA" },
  mapChipTxt: { color: "#94A3B8", fontSize: 11.5, fontWeight: "800" },
  bossCard: {
    backgroundColor: "rgba(15,23,42,0.94)",
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    gap: 9,
  },
  badge: { borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3 },
  badgeTxt: { fontSize: 10.5, fontWeight: "900" },
  lvlTxt: { color: "#94A3B8", fontSize: 11, fontWeight: "700" },
  bossName: { color: "#F8FAFC", fontSize: 15, fontWeight: "900", marginTop: 3 },
  bossSubName: { color: "#94A3B8", fontSize: 11.5, fontWeight: "700" },
  bellBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: "rgba(7,11,20,0.7)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  coordBox: {
    backgroundColor: "rgba(7,11,20,0.72)",
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.28)",
    alignItems: "center",
    gap: 8,
  },
  mapTitle: { color: "#F8FAFC", fontSize: 12.5, fontWeight: "800" },
  coordsTxt: { color: "#7DD3FC", fontSize: 11.5, fontWeight: "800", marginTop: 2 },
  dropsTxt: { color: "#CBD5E1", fontSize: 11.5, fontWeight: "700", lineHeight: 17 },
  cardFooter: {
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  schedNote: { color: "#94A3B8", fontSize: 10.5, fontWeight: "700" },
  timerBig: { fontSize: 17, fontWeight: "900", fontVariant: ["tabular-nums"] },
  dzTimeChip: { color: "#FDE68A", fontSize: 11.5, fontWeight: "800" },
  readyTxt: { color: "#94A3B8", fontSize: 11.5, fontWeight: "700", marginTop: 2 },
  killBtn: {
    backgroundColor: "#F5C451",
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 8,
    justifyContent: "center",
  },
  killBtnTxt: { color: "#090B10", fontSize: 12, fontWeight: "900" },
  resetMiniBtn: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: "center",
  },
  autoBadge: {
    backgroundColor: "rgba(52,211,153,0.16)",
    borderWidth: 1,
    borderColor: "rgba(52,211,153,0.4)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  autoBadgeTxt: { color: "#34D399", fontSize: 11.5, fontWeight: "900" },
  footerCredit: {
    color: "#64748B",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 8,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.78)",
    justifyContent: "center",
    padding: 18,
  },
  modalCard: {
    backgroundColor: "#0F172A",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.2,
    borderColor: "rgba(245,196,81,0.5)",
    gap: 10,
  },
  modalTitle: { color: "#F5C451", fontSize: 16, fontWeight: "900", textAlign: "center" },
  modalSub: { color: "#CBD5E1", fontSize: 12.5, fontWeight: "700", textAlign: "center" },
  radarBox: {
    height: 155,
    borderRadius: 14,
    backgroundColor: "#070B14",
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.4)",
    overflow: "hidden",
    position: "relative",
  },
  radarCrossH: {
    position: "absolute",
    top: "50%",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: "rgba(56,189,248,0.22)",
  },
  radarCrossV: {
    position: "absolute",
    left: "50%",
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: "rgba(56,189,248,0.22)",
  },
  radarPinWrap: {
    position: "absolute",
    transform: [{ translateX: -36 }, { translateY: -12 }],
    alignItems: "center",
    width: 72,
  },
  radarDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#EF4444",
    borderWidth: 2,
    borderColor: "#FDE68A",
  },
  radarLabelBox: {
    marginTop: 3,
    backgroundColor: "rgba(15,23,42,0.95)",
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.5)",
  },
  radarLabelTxt: { color: "#FDE68A", fontSize: 10, fontWeight: "900" },
  modalInfoBox: {
    backgroundColor: "rgba(7,11,20,0.7)",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 3,
  },
  modalInfoLbl: { color: "#94A3B8", fontSize: 11, fontWeight: "800" },
  modalInfoVal: { color: "#F8FAFC", fontSize: 12, fontWeight: "700", lineHeight: 18 },
  sourceTxt: { color: "#38BDF8", fontSize: 11, fontWeight: "700", textAlign: "center" },
  closeModalBtn: {
    backgroundColor: "rgba(255,255,255,0.09)",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  closeModalTxt: { color: "#F8FAFC", fontSize: 12.5, fontWeight: "800" },
  srvRow: {
    backgroundColor: "rgba(7,11,20,0.75)",
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
  },
  srvRowTxt: { color: "#F8FAFC", fontSize: 13, fontWeight: "800", textAlign: "center" },
  nextUpAvatar: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1.5,
    backgroundColor: "#0B1120",
  },
  bossAvatar: {
    width: 62,
    height: 62,
    borderRadius: 14,
    borderWidth: 1.8,
    backgroundColor: "#0B1120",
  },
  modalBossHeader: {
    alignItems: "center",
    gap: 12,
  },
  modalBossAvatar: {
    width: 78,
    height: 78,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#F5C451",
    backgroundColor: "#0B1120",
  },
});
