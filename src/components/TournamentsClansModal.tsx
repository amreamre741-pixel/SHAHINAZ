import React, { useEffect, useState } from "react";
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
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "../store/AppContext";
import { apiFetch } from "../services/api";

const CLAN_EMOJIS = ["🦁", "👑", "🦅", "🔥", "⚔️", "🐺", "💎", "🌍"];
const QUICK_WILAYAS = ["دبي", "القاهرة", "الرياض", "الدار البيضاء", "لندن", "باريس", "إسطنبول", "نيويورك"];
const CUP_GAMES = [
  { id: "billiards", label: "🎱 بلياردو" },
  { id: "ludo", label: "🎲 لودو" },
  { id: "domino", label: "🀄 دومينو" },
  { id: "xo", label: "❌⭕ إكس-أو" },
];

export default function TournamentsClansModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { currentUser, token, theme, setMyPoints } = useApp();
  const [tab, setTab] = useState<"tournaments" | "clans">("tournaments");
  const [loading, setLoading] = useState(false);

  // Tournaments state
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [cupTitle, setCupTitle] = useState("كأس شاهيناز الذهبي 👑");
  const [cupGame, setCupGame] = useState("ludo");
  const [cupSize, setCupSize] = useState<4 | 8>(4);
  const [cupFee, setCupFee] = useState<number>(100);

  // Clans state
  const [clans, setClans] = useState<any[]>([]);
  const [myClanId, setMyClanId] = useState("");
  const [myClanMembers, setMyClanMembers] = useState<any[]>([]);
  const [clanName, setClanName] = useState("");
  const [clanTag, setClanTag] = useState("PRO");
  const [clanEmoji, setClanEmoji] = useState("🦁");
  const [clanWilaya, setClanWilaya] = useState("دبي");

  async function refreshAll() {
    if (!token) return;
    try {
      const [tData, cData] = await Promise.all([
        apiFetch<any>("/api/tournaments"),
        apiFetch<any>("/api/clans", token),
      ]);
      if (Array.isArray(tData?.tournaments)) setTournaments(tData.tournaments);
      if (Array.isArray(cData?.clans)) setClans(cData.clans);
      if (typeof cData?.myClanId === "string") setMyClanId(cData.myClanId);
      if (Array.isArray(cData?.myClanMembers)) setMyClanMembers(cData.myClanMembers);
    } catch {}
  }

  useEffect(() => {
    if (!visible) return;
    refreshAll();
  }, [visible, token]);

  async function handleCreateCup() {
    if (!token) return Alert.alert("تسجيل الدخول", "يرجى تسجيل الدخول أونلاين أولاً.");
    setLoading(true);
    try {
      const res = await apiFetch<any>("/api/tournaments/create", token, {
        method: "POST",
        body: JSON.stringify({ title: cupTitle, gameType: cupGame, maxPlayers: cupSize, entryFee: cupFee }),
      });
      if (typeof res?.points === "number") setMyPoints(res.points);
      Alert.alert("🏆 تم إنشاء البطولة!", "أخبر أصدقاءك بالانضمام لتبدأ التصفيات الإقصائية فوراً!");
      refreshAll();
    } catch (err) {
      Alert.alert("تعذر الإنشاء", err instanceof Error ? err.message : "خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }

  async function handleJoinCup(id: string) {
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiFetch<any>(`/api/tournaments/${id}/join`, token, { method: "POST" });
      if (typeof res?.points === "number") setMyPoints(res.points);
      Alert.alert(
        res?.status === "LIVE" ? "🔥 اكتملت البطولة وبدأت!" : "✅ تم تسجيلك في البطولة!",
        res?.status === "LIVE" ? "القرعة جاهزة — اضغط تشغيل الجولة الآن!" : "بانتظار اكتمال باقي اللاعبين."
      );
      refreshAll();
    } catch (err) {
      Alert.alert("تنبيه", err instanceof Error ? err.message : "تعذر الانضمام");
    } finally {
      setLoading(false);
    }
  }

  async function handleAdvanceCup(id: string) {
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiFetch<any>(`/api/tournaments/${id}/advance`, token, { method: "POST" });
      if (typeof res?.points === "number") setMyPoints(res.points);
      if (res?.finished) {
        Alert.alert(
          "🏆 انتهى النهائي!",
          `البطل: ${res.champion?.name} 👑\nالوصيف: ${res.runnerUp?.name} 🥈\nتم توزيع الجوائز وأرباح الساحة (10%) تلقائياً!`
        );
      } else {
        Alert.alert("⚡ انتهت الجولة!", `تأهل الفائزون إلى الجولة ${res?.roundNumber || 2}!`);
      }
      refreshAll();
    } catch (err) {
      Alert.alert("تنبيه", err instanceof Error ? err.message : "تعذر تشغيل الجولة");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateClan() {
    if (!token) return;
    if (clanName.trim().length < 3) {
      return Alert.alert("تنبيه", "اكتب اسم قبيلة (3 أحرف على الأقل) مثل: نسور القمة");
    }
    setLoading(true);
    try {
      const res = await apiFetch<any>("/api/clans/create", token, {
        method: "POST",
        body: JSON.stringify({ name: clanName.trim(), tag: clanTag.trim() || "PRO", emoji: clanEmoji, wilaya: clanWilaya }),
      });
      if (typeof res?.points === "number") setMyPoints(res.points);
      setClanName("");
      Alert.alert("🛡️ مبروك!", "تم تأسيس قبيلتك في دوري القبائل العالمي! كل فوز في الألعاب يضيف +50 كأساً لقبيلتك!");
      refreshAll();
    } catch (err) {
      Alert.alert("تعذر التأسيس", err instanceof Error ? err.message : "خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }

  async function handleJoinClan(id: string) {
    if (!token) return;
    setLoading(true);
    try {
      await apiFetch<any>(`/api/clans/${id}/join`, token, { method: "POST" });
      Alert.alert("🛡️ انضممت للقبيلة!", "كل فوز لك في ألعاب الساحة (بلياردو، لودو، دومينو، إكس-أو) سيرفع ترتيب قبيلتك الآن! 🔥");
      refreshAll();
    } catch (err) {
      Alert.alert("خطأ", err instanceof Error ? err.message : "تعذر الانضمام");
    } finally {
      setLoading(false);
    }
  }

  async function handleLeaveClan() {
    if (!token) return;
    try {
      await apiFetch<any>("/api/clans/leave", token, { method: "POST" });
      refreshAll();
    } catch {}
  }

  const potPreview = cupSize * cupFee;
  const champPreview = Math.round(potPreview * 0.75);
  const feePreview = Math.round(potPreview * 0.1);
  const runnerPreview = potPreview - champPreview - feePreview;
  const myClan = clans.find((c) => c.id === myClanId);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { backgroundColor: theme.glass, borderBottomColor: theme.border }]}>
          <TouchableOpacity onPress={onClose} style={[styles.iconBtn, { backgroundColor: theme.surface2 }]}>
            <Ionicons name="close" size={20} color={theme.text} />
          </TouchableOpacity>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ color: theme.text, fontWeight: "900", fontSize: 16 }}>🏆 بطولات الكأس والقبائل العالمية</Text>
            <Text style={{ color: theme.primary, fontWeight: "800", fontSize: 11.5 }}>
              🪙 رصيدك: {(currentUser?.points ?? 150).toLocaleString("fr-DZ")}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: "row-reverse", gap: 8, padding: 12 }}>
          <TouchableOpacity
            onPress={() => setTab("tournaments")}
            style={[
              styles.tabBtn,
              {
                backgroundColor: tab === "tournaments" ? theme.primarySoft : theme.surface,
                borderColor: tab === "tournaments" ? theme.primary : theme.border,
              },
            ]}
          >
            <Text style={{ color: tab === "tournaments" ? theme.primary : theme.text, fontWeight: "900", fontSize: 13 }}>
              🏆 بطولات الكأس ({tournaments.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTab("clans")}
            style={[
              styles.tabBtn,
              {
                backgroundColor: tab === "clans" ? theme.primarySoft : theme.surface,
                borderColor: tab === "clans" ? theme.primary : theme.border,
              },
            ]}
          >
            <Text style={{ color: tab === "clans" ? theme.primary : theme.text, fontWeight: "900", fontSize: 13 }}>
              🛡️ دوري القبائل ({clans.length})
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 36, gap: 12 }} showsVerticalScrollIndicator={false}>
          {tab === "tournaments" ? (
            <>
              {/* Create Knockout Tournament Card */}
              <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderGlow, gap: 10 }]}>
                <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 14, textAlign: "right" }}>
                  🏆 أنشئ بطولة كأس إقصائية جديدة
                </Text>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.surface2, color: theme.text, borderColor: theme.border }]}
                  value={cupTitle}
                  onChangeText={setCupTitle}
                  placeholder="اسم البطولة..."
                  placeholderTextColor={theme.muted}
                />
                <View style={{ flexDirection: "row-reverse", gap: 6, flexWrap: "wrap" }}>
                  {CUP_GAMES.map((g) => (
                    <TouchableOpacity
                      key={g.id}
                      onPress={() => setCupGame(g.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: cupGame === g.id ? theme.primarySoft : theme.surface2,
                          borderColor: cupGame === g.id ? theme.primary : theme.border,
                        },
                      ]}
                    >
                      <Text style={{ color: cupGame === g.id ? theme.primary : theme.text, fontWeight: "800", fontSize: 11.5 }}>
                        {g.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={{ flexDirection: "row-reverse", gap: 8 }}>
                  {([4, 8] as const).map((sz) => (
                    <TouchableOpacity
                      key={sz}
                      onPress={() => setCupSize(sz)}
                      style={[
                        styles.chip,
                        {
                          flex: 1,
                          alignItems: "center",
                          backgroundColor: cupSize === sz ? theme.primarySoft : theme.surface2,
                          borderColor: cupSize === sz ? theme.primary : theme.border,
                        },
                      ]}
                    >
                      <Text style={{ color: cupSize === sz ? theme.primary : theme.text, fontWeight: "900", fontSize: 12 }}>
                        {sz} لاعبين ({sz === 4 ? "نصف نهائي + نهائي" : "ربع + نصف + نهائي"})
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={{ flexDirection: "row-reverse", gap: 6 }}>
                  {[50, 100, 250, 500].map((fee) => (
                    <TouchableOpacity
                      key={fee}
                      onPress={() => setCupFee(fee)}
                      style={[
                        styles.chip,
                        {
                          flex: 1,
                          alignItems: "center",
                          backgroundColor: cupFee === fee ? theme.primarySoft : theme.surface2,
                          borderColor: cupFee === fee ? theme.primary : theme.border,
                        },
                      ]}
                    >
                      <Text style={{ color: cupFee === fee ? theme.primary : theme.text, fontWeight: "900", fontSize: 12 }}>
                        🪙 {fee}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={{ color: theme.muted, fontSize: 11.5, textAlign: "right" }}>
                  🥇 البطل: <Text style={{ color: "#34D399", fontWeight: "900" }}>{champPreview} 🪙</Text> · 🥈 الوصيف:{" "}
                  <Text style={{ color: "#38BDF8", fontWeight: "900" }}>{runnerPreview} 🪙</Text> · 🏦 الساحة:{" "}
                  <Text style={{ color: "#F59E0B", fontWeight: "900" }}>{feePreview} 🪙</Text>
                </Text>
                <TouchableOpacity onPress={handleCreateCup} disabled={loading}>
                  <LinearGradient colors={theme.btnGrad} style={styles.bigBtn}>
                    {loading ? <ActivityIndicator color={theme.btnText} /> : (
                      <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 14 }}>🏆 إنشاء البطولة الآن</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              {/* Tournaments List */}
              {tournaments.map((t) => {
                const joined = (t.players || []).some((p: any) => p.id === currentUser?.id);
                return (
                  <View key={t.id} style={[styles.card, { backgroundColor: theme.surface, borderColor: t.status === "LIVE" ? "#10B981" : theme.border, gap: 8 }]}>
                    <View style={styles.rowBetween}>
                      <Text style={{ color: t.status === "OPEN" ? "#F59E0B" : t.status === "LIVE" ? "#34D399" : theme.muted, fontWeight: "900", fontSize: 11.5 }}>
                        {t.status === "OPEN" ? `🟢 مفتوحة (${t.players.length}/${t.maxPlayers})` : t.status === "LIVE" ? "🔥 قيد اللعب" : "🏆 منتهية"}
                      </Text>
                      <Text style={{ color: theme.text, fontWeight: "900", fontSize: 14 }}>{t.title}</Text>
                    </View>
                    <Text style={{ color: theme.muted, fontSize: 11.5, textAlign: "right" }}>
                      دخول {t.entryFee} 🪙 · 🥇 جائزة البطل: <Text style={{ color: "#34D399", fontWeight: "900" }}>{t.championPayout} 🪙</Text>
                    </Text>
                    {t.status === "FINISHED" && !!t.championName && (
                      <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 12.5, textAlign: "right" }}>
                        👑 البطل: {t.championName} · 🥈 الوصيف: {t.runnerUpName}
                      </Text>
                    )}
                    {t.status === "OPEN" && !joined && (
                      <TouchableOpacity
                        onPress={() => handleJoinCup(t.id)}
                        style={[styles.actionBtn, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}
                      >
                        <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 13 }}>⚔️ انضم للبطولة ({t.entryFee} 🪙)</Text>
                      </TouchableOpacity>
                    )}
                    {t.status === "LIVE" && joined && (
                      <TouchableOpacity
                        onPress={() => handleAdvanceCup(t.id)}
                        style={[styles.actionBtn, { backgroundColor: "rgba(16,185,129,0.2)", borderColor: "#10B981" }]}
                      >
                        <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 13 }}>⚡ تشغيل الجولة الإقصائية الآن!</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </>
          ) : (
            <>
              {/* My Current Clan */}
              {myClan && (
                <LinearGradient colors={[theme.surface, theme.bgAlt]} style={[styles.card, { borderColor: "#F59E0B", gap: 8 }]}>
                  <View style={styles.rowBetween}>
                    <TouchableOpacity onPress={handleLeaveClan}>
                      <Text style={{ color: "#FCA5A5", fontSize: 11.5, fontWeight: "800" }}>مغادرة</Text>
                    </TouchableOpacity>
                    <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 15 }}>
                      {myClan.emoji} [{myClan.tag}] {myClan.name}
                    </Text>
                  </View>
                  <Text style={{ color: theme.muted, fontSize: 12, textAlign: "right" }}>
                    📍 {myClan.wilaya} · 🏆 {myClan.trophies} كأس · 👥 {myClanMembers.length} أعضاء
                  </Text>
                  <Text style={{ color: "#34D399", fontSize: 11.5, fontWeight: "800", textAlign: "right" }}>
                    ✨ كل فوز لك في ألعاب الساحة (بلياردو، لودو، دومينو، إكس-أو) يضيف تلقائياً +50 كأساً لقبيلتك!
                  </Text>
                </LinearGradient>
              )}

              {/* Create New Clan */}
              {!myClan && (
                <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderGlow, gap: 9 }]}>
                  <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 14, textAlign: "right" }}>
                    🛡️ أسّس قبيلتك في دوري القبائل العالمي (200 🪙)
                  </Text>
                  <View style={{ flexDirection: "row-reverse", gap: 8 }}>
                    <TextInput
                      style={[styles.input, { flex: 1, backgroundColor: theme.surface2, color: theme.text, borderColor: theme.border }]}
                      placeholder="اسم القبيلة (مثال: نسور القمة)"
                      placeholderTextColor={theme.muted}
                      value={clanName}
                      onChangeText={setClanName}
                    />
                    <TextInput
                      style={[styles.input, { width: 72, textAlign: "center", backgroundColor: theme.surface2, color: theme.text, borderColor: theme.border }]}
                      placeholder="TAG"
                      placeholderTextColor={theme.muted}
                      maxLength={4}
                      value={clanTag}
                      onChangeText={setClanTag}
                    />
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {CLAN_EMOJIS.map((em) => (
                      <TouchableOpacity
                        key={em}
                        onPress={() => setClanEmoji(em)}
                        style={[styles.chip, { backgroundColor: clanEmoji === em ? theme.primarySoft : theme.surface2, borderColor: clanEmoji === em ? theme.primary : theme.border }]}
                      >
                        <Text style={{ fontSize: 18 }}>{em}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {QUICK_WILAYAS.map((w) => (
                      <TouchableOpacity
                        key={w}
                        onPress={() => setClanWilaya(w)}
                        style={[styles.chip, { backgroundColor: clanWilaya === w ? theme.primarySoft : theme.surface2, borderColor: clanWilaya === w ? theme.primary : theme.border }]}
                      >
                        <Text style={{ color: clanWilaya === w ? theme.primary : theme.muted, fontSize: 11, fontWeight: "800" }}>📍 {w}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  <TouchableOpacity onPress={handleCreateClan} disabled={loading}>
                    <LinearGradient colors={theme.btnGrad} style={styles.bigBtn}>
                      <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 14 }}>🛡️ تأسيس القبيلة (200 🪙)</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              )}

              {/* Clans War Leaderboard */}
              <Text style={{ color: theme.text, fontWeight: "900", fontSize: 13.5, textAlign: "right", marginTop: 4 }}>
                🏆 ترتيب القبائل العالمية (Clans Leaderboard 🌍):
              </Text>
              {clans.length === 0 ? (
                <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, alignItems: "center" }]}>
                  <Text style={{ color: theme.muted, fontSize: 12.5 }}>لا توجد قبائل بعد — كن أول قائد يؤسس قبيلة ولايته! 👑</Text>
                </View>
              ) : (
                clans.map((c, idx) => (
                  <View key={c.id} style={[styles.card, { backgroundColor: theme.surface, borderColor: idx === 0 ? "#F59E0B" : theme.border }]}>
                    <View style={styles.rowBetween}>
                      {myClanId !== c.id ? (
                        <TouchableOpacity
                          onPress={() => handleJoinClan(c.id)}
                          style={[styles.chip, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}
                        >
                          <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 11.5 }}>انضمام 🛡️</Text>
                        </TouchableOpacity>
                      ) : (
                        <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 11.5 }}>قبيلتك ✓</Text>
                      )}
                      <View style={{ flex: 1, alignItems: "flex-end", marginRight: 8 }}>
                        <Text style={{ color: theme.text, fontWeight: "900", fontSize: 13.5 }}>
                          {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`} {c.emoji} [{c.tag}] {c.name}
                        </Text>
                        <Text style={{ color: theme.muted, fontSize: 11 }}>
                          📍 {c.wilaya} · 🏆 {c.trophies} كأس · 👥 {c.membersCount || 1} أعضاء
                        </Text>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </>
          )}
        </ScrollView>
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
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: 14, borderWidth: 1, alignItems: "center" },
  card: { borderRadius: 18, borderWidth: 1, padding: 14 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13.5, textAlign: "right" },
  chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 12, borderWidth: 1 },
  bigBtn: { paddingVertical: 13, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  actionBtn: { paddingVertical: 11, borderRadius: 13, borderWidth: 1, alignItems: "center" },
});
