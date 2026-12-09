import React, { useEffect, useState } from "react";
import { Alert, ImageBackground, Linking, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import ClubCrest from "../components/ClubCrest";
import { t } from "../i18n";
import { GCP_PRIVACY_URL, getStoredAuth, submitGameFeedback } from "../services/onlineApi";
import type { CareerState } from "../types/game";
import {
  formatMoneyM,
  formatSeasonDate,
  getClubOvr,
  getPresidentRank,
} from "../engine/gameEngine";

const STADIUM_HERO_IMG = require("../../assets/art/stadium_night.jpg");
const LEGAL_ACCEPT_KEY = "GCP_LEGAL_ACCEPTED_V1";

interface MainMenuScreenProps {
  savedCareer: CareerState | null;
  onContinue: () => void;
  onNewCareer: () => void;
  onOpenSettings: () => void;
  onOpenOnline: () => void;
  onOpenDevCenter?: () => void;
  isDevLoggedIn?: boolean;
}

export default function MainMenuScreen({
  savedCareer,
  onContinue,
  onNewCareer,
  onOpenSettings,
  onOpenOnline,
  onOpenDevCenter,
  isDevLoggedIn,
}: MainMenuScreenProps) {
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [fbCategory, setFbCategory] = useState<"bug" | "suggestion" | "complaint" | "other">("bug");
  const [fbMessage, setFbMessage] = useState("");
  const [fbSending, setFbSending] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  const [legalAccepted, setLegalAccepted] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(LEGAL_ACCEPT_KEY)
      .then((val) => {
        if (!val) {
          setLegalAccepted(false);
          setLegalOpen(true);
        }
      })
      .catch(() => {});
  }, []);

  const handleAcceptLegal = async () => {
    try {
      await AsyncStorage.setItem(LEGAL_ACCEPT_KEY, "1");
    } catch {}
    setLegalAccepted(true);
    setLegalOpen(false);
  };

  const handleSendFeedback = async () => {
    const clean = fbMessage.trim();
    if (clean.length < 4) {
      Alert.alert("تنبيه", "اكتب تفاصيل العطل أو الاقتراح أولاً (4 أحرف على الأقل).");
      return;
    }
    try {
      setFbSending(true);
      const stored = await getStoredAuth().catch(() => null);
      const msg = await submitGameFeedback(
        stored?.token || null,
        fbCategory,
        clean,
        stored?.user?.displayName || (savedCareer ? "رئيس نادٍ" : "لاعب")
      );
      setFbMessage("");
      setFeedbackOpen(false);
      Alert.alert("📩 تم الإرسال", msg);
    } catch (e: any) {
      Alert.alert("خطأ", e?.message || "تعذر إرسال الرسالة، تأكد من اتصالك بالإنترنت.");
    } finally {
      setFbSending(false);
    }
  };

  const savedClub = savedCareer
    ? savedCareer.clubs.find((c) => c.id === savedCareer.userClubId)
    : null;
  const savedRank = savedCareer ? getPresidentRank(savedCareer) : null;
  const savedTrophies = savedCareer
    ? (savedCareer.trophiesLeague || 0) +
      (savedCareer.trophiesCup || 0) +
      (savedCareer.trophiesUcl || 0) +
      (savedCareer.trophiesUel || 0) +
      (savedCareer.trophiesSuperCup || 0) +
      (savedCareer.trophiesEuroSuper || 0) +
      (savedCareer.trophiesCwc || 0)
    : 0;

  return (
    <ImageBackground source={STADIUM_HERO_IMG} style={styles.root} resizeMode="cover">
      <LinearGradient
        colors={["rgba(5,8,17,0.62)", "rgba(9,15,28,0.84)", "rgba(5,9,18,0.96)"]}
        style={styles.root}
      >
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Executive Emblem Hero */}
          <View style={styles.heroWrap}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setWhatsNewOpen(true)}
              style={styles.badge}
            >
              <Text style={styles.badgeText}>✨ v20.0 · الدوريات الأوروبية والأبطال · ما الجديد؟</Text>
            </TouchableOpacity>

          <View style={styles.crestShowcase}>
            <View style={styles.crestBubble}>
              <ClubCrest clubId="real_madrid" shortName="RMA" primaryColor="#FFFFFF" secondaryColor="#F5C451" accentColor="#4F46E5" size={42} />
            </View>
            <View style={styles.crestBubble}>
              <ClubCrest clubId="man_city" shortName="MCI" primaryColor="#6CABDD" secondaryColor="#FFFFFF" accentColor="#1C2C5B" size={42} />
            </View>
            <LinearGradient colors={["#F5C451", "#B45309"]} style={styles.crownCenter}>
              <Text style={{ fontSize: 28 }}>👑</Text>
            </LinearGradient>
            <View style={styles.crestBubble}>
              <ClubCrest clubId="bayern" shortName="FCB" primaryColor="#DC052D" secondaryColor="#FFFFFF" accentColor="#0066B2" size={42} />
            </View>
            <View style={styles.crestBubble}>
              <ClubCrest clubId="psg" shortName="PSG" primaryColor="#004170" secondaryColor="#DA291C" accentColor="#FFFFFF" size={42} />
            </View>
          </View>

          <Text style={styles.titleEn}>{t.appNameEn}</Text>
          <Text style={styles.titleAr}>{t.appSubtitleAr}</Text>
        </View>

        {/* Luxury Saved Career Executive Card */}
        {savedCareer && savedClub && savedRank && (
          <TouchableOpacity activeOpacity={0.92} onPress={onContinue}>
            <LinearGradient colors={["#132820", "#0C1C28", "#0A1220"]} style={styles.continueCard}>
              <View style={[styles.clubStripe, { backgroundColor: savedClub.primaryColor === "#FFFFFF" ? "#F5C451" : savedClub.primaryColor }]} />
              <View style={styles.continueTop}>
                <View style={styles.playBadge}>
                  <Text style={styles.playBadgeText}>متابعة ▶</Text>
                </View>
                <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 10 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <View style={[styles.rankMini, { borderColor: savedRank.badgeColor }]}>
                      <Text style={[styles.rankMiniTxt, { color: savedRank.badgeColor }]}>
                        {savedRank.titleAr}
                      </Text>
                    </View>
                    <Text style={styles.continueLabel}>{t.mainMenu.continueCareer}</Text>
                  </View>
                  <Text style={styles.continueClub}>{savedClub.nameAr}</Text>
                  <Text style={styles.continueMeta}>
                    📅 {formatSeasonDate(savedCareer.season, savedCareer.dayOfSeason)} · {savedCareer.season}/{savedCareer.season + 1}
                  </Text>
                </View>
                <ClubCrest
                  clubId={savedClub.id}
                  shortName={savedClub.shortName}
                  primaryColor={savedClub.primaryColor}
                  secondaryColor={savedClub.secondaryColor}
                  accentColor={savedClub.accentColor}
                  size={56}
                />
              </View>

              {/* Quick Career Stats Strip */}
              <View style={styles.careerMiniStats}>
                <View style={styles.miniStat}>
                  <Text style={[styles.miniStatVal, { color: "#34D399" }]}>{formatMoneyM(savedClub.budgetM)}</Text>
                  <Text style={styles.miniStatLbl}>الميزانية</Text>
                </View>
                <View style={styles.miniStat}>
                  <Text style={[styles.miniStatVal, { color: "#F5C451" }]}>🏆 {savedTrophies}</Text>
                  <Text style={styles.miniStatLbl}>الألقاب</Text>
                </View>
                <View style={styles.miniStat}>
                  <Text style={styles.miniStatVal}>{getClubOvr(savedClub, savedCareer.startingXIIds)}</Text>
                  <Text style={styles.miniStatLbl}>قوة الفريق</Text>
                </View>
                <View style={styles.miniStat}>
                  <Text style={[styles.miniStatVal, { color: "#38BDF8" }]}>
                    🎖️ {(savedCareer.unlockedAchievements || []).length}/12
                  </Text>
                  <Text style={styles.miniStatLbl}>الأوسمة</Text>
                </View>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {/* Primary Action Buttons */}
        <TouchableOpacity activeOpacity={0.9} onPress={onNewCareer}>
          <LinearGradient colors={["#FDE047", "#F5C451", "#D97706"]} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>👑 {t.mainMenu.newCareer}</Text>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity activeOpacity={0.9} onPress={onOpenOnline}>
          <LinearGradient colors={["#0C4A6E", "#0369A1", "#0284C7"]} style={styles.onlineBtn}>
            <View style={styles.livePill}>
              <View style={styles.liveDot} />
              <Text style={styles.livePillTxt}>LIVE</Text>
            </View>
            <Text style={[styles.primaryBtnText, { color: "#FFFFFF" }]}>
              🌐 العوالم الأونلاين · مزادات وتحديات
            </Text>
          </LinearGradient>
        </TouchableOpacity>

        {isDevLoggedIn && onOpenDevCenter && (
          <TouchableOpacity activeOpacity={0.9} onPress={onOpenDevCenter}>
            <LinearGradient colors={["#92400E", "#D97706", "#F5C451"]} style={styles.primaryBtn}>
              <Text style={[styles.primaryBtnText, { color: "#090704" }]}>
                👑 مركز قيادة المطور · GOD MODE v20.0
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        )}

        <TouchableOpacity activeOpacity={0.85} onPress={onOpenSettings} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>⚙️ {t.mainMenu.settings}</Text>
          <Text style={styles.secondaryBtnSub}>{t.mainMenu.languageNote}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setFeedbackOpen(true)}
          style={[styles.secondaryBtn, { borderColor: "rgba(56,189,248,0.35)" }]}
        >
          <Text style={[styles.secondaryBtnText, { color: "#7DD3FC" }]}>📩 الإبلاغ عن عطل أو اقتراح للمطور</Text>
          <Text style={styles.secondaryBtnSub}>أرسل شكوى أو فكرة جديدة مباشرة لصندوق المطور</Text>
        </TouchableOpacity>

        {/* Feature Highlights Grid */}
        <View style={styles.featuresGrid}>
          <View style={styles.featCard}>
            <Text style={styles.featEmoji}>🇪🇺</Text>
            <Text style={styles.featTitle}>الدوريات الأوروبية + الأبطال</Text>
            <Text style={styles.featSub}>166 نادٍ و9 دوريات أوروبية</Text>
          </View>
          <View style={styles.featCard}>
            <Text style={styles.featEmoji}>⚔️</Text>
            <Text style={styles.featTitle}>التحديات الودية بجائزة والمزادات</Text>
            <Text style={styles.featSub}>جوائز حتى €500M وسوق الرؤساء</Text>
          </View>
          <View style={styles.featCard}>
            <Text style={styles.featEmoji}>📺</Text>
            <Text style={styles.featTitle}>مباريات 2D مباشرة</Text>
            <Text style={styles.featSub}>رادار حي وتكتيك وتبديلات</Text>
          </View>
          <View style={styles.featCard}>
            <Text style={styles.featEmoji}>⭐</Text>
            <Text style={styles.featTitle}>بطاقات FUT ومراكز دقيقة</Text>
            <Text style={styles.featSub}>CF · LW · CAM · CB + أفاتار</Text>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setLegalOpen(true)}
          style={{
            marginTop: 6,
            paddingVertical: 10,
            paddingHorizontal: 14,
            borderRadius: 12,
            backgroundColor: "rgba(15,23,42,0.72)",
            borderWidth: 1,
            borderColor: "rgba(148,163,184,0.22)",
            alignItems: "center",
          }}
        >
          <Text style={{ color: "#94A3B8", fontWeight: "800", fontSize: 12 }}>
            ⚖️📜 الشؤون القانونية وسياسة الخصوصية
          </Text>
        </TouchableOpacity>
      </ScrollView>
      </LinearGradient>

      {/* What's New Modal */}
      <Modal visible={whatsNewOpen} transparent animationType="fade" onRequestClose={() => setWhatsNewOpen(false)}>
        <View style={styles.newsOverlay}>
          <View style={styles.newsCard}>
            <Text style={styles.newsTitle}>✨ ما الجديد في v20.0 الأسطوري</Text>
            <View style={{ gap: 7 }}>
              <Text style={styles.newsItemTxt}>🟡 حفل الكرة الذهبية + 🏛️ قاعة الخالدين لحفظ تاريخ الأبطال والكرة الذهبية في كل موسم!</Text>
              <Text style={styles.newsItemTxt}>⚔️🏆 كأس الرؤساء الحقيقيين: بطولة خروج مغلوب حصرية بين الرؤساء الحقيقيين (+€25M للبطل)!</Text>
              <Text style={styles.newsItemTxt}>👑 نظام رتب الرؤساء: شارات فخرية (🥉 صاعد ← 💎 نخبة ← 👑 إمبراطور أوروبا) في الشات والترتيب.</Text>
              <Text style={styles.newsItemTxt}>🆓 سوق اللاعبين الأحرار الممتلئ تلقائياً بكل المراكز + 🕵️ كشّاف المركز (صفقتان في الموسم).</Text>
              <Text style={styles.newsItemTxt}>💰 اقتصاد متوازن: بداية موحّدة €100M للجميع، رواتب حقيقية، عمولة الاتحاد 10%، وضريبة FFP!</Text>
              <Text style={styles.newsItemTxt}>🔨 34 أسطورة جاهزة للمزادات + تطور طبيعي وتجديد أجيال لأكثر من 50 موسماً!</Text>
            </View>
            <TouchableOpacity onPress={() => setWhatsNewOpen(false)} style={styles.newsCloseBtn}>
              <Text style={styles.newsCloseTxt}>حماس! إغلاق 🔥</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Bug Report / Suggestion Modal */}
      <Modal visible={feedbackOpen} transparent animationType="fade" onRequestClose={() => setFeedbackOpen(false)}>
        <View style={styles.newsOverlay}>
          <View style={styles.newsCard}>
            <Text style={styles.newsTitle}>📩 تواصل مع المطور (بلاغ / اقتراح)</Text>
            <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
              {([
                { id: "bug" as const, label: "🐛 عطل / مشكلة" },
                { id: "suggestion" as const, label: "💡 اقتراح" },
                { id: "complaint" as const, label: "⚖️ شكوى" },
                { id: "other" as const, label: "💬 أخرى" },
              ]).map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => setFbCategory(cat.id)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 10,
                    backgroundColor: fbCategory === cat.id ? "rgba(245,196,81,0.22)" : "rgba(15,23,42,0.85)",
                    borderWidth: 1,
                    borderColor: fbCategory === cat.id ? "#F5C451" : "rgba(148,163,184,0.25)",
                  }}
                >
                  <Text style={{ color: fbCategory === cat.id ? "#FDE68A" : "#CBD5E1", fontWeight: "800", fontSize: 11.5 }}>
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              value={fbMessage}
              onChangeText={setFbMessage}
              placeholder="اكتب وصف العطل أو الاقتراح أو الشكوى هنا..."
              placeholderTextColor="#64748B"
              multiline
              numberOfLines={4}
              maxLength={600}
              style={{
                backgroundColor: "#070B14",
                borderWidth: 1,
                borderColor: "rgba(56,189,248,0.35)",
                borderRadius: 12,
                padding: 12,
                color: "#F8FAFC",
                textAlign: "right",
                textAlignVertical: "top",
                minHeight: 100,
                fontSize: 13,
              }}
            />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TouchableOpacity
                onPress={() => setFeedbackOpen(false)}
                style={[styles.newsCloseBtn, { flex: 1, backgroundColor: "rgba(148,163,184,0.2)" }]}
              >
                <Text style={[styles.newsCloseTxt, { color: "#CBD5E1" }]}>إلغاء</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={fbSending}
                onPress={handleSendFeedback}
                style={[styles.newsCloseBtn, { flex: 1.4, opacity: fbSending ? 0.6 : 1 }]}
              >
                <Text style={styles.newsCloseTxt}>{fbSending ? "جارٍ الإرسال..." : "📤 إرسال للمطور"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* First-Launch & Always-Accessible Legal & Privacy Policy Modal */}
      <Modal
        visible={legalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (legalAccepted) setLegalOpen(false);
        }}
      >
        <View style={styles.newsOverlay}>
          <View style={[styles.newsCard, { maxHeight: "82%" }]}>
            <Text style={styles.newsTitle}>⚖️📜 الشؤون القانونية وسياسة الخصوصية</Text>
            <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 10 }}>
              <Text style={styles.newsItemTxt}>
                🔒 <Text style={{ fontWeight: "900", color: "#FDE68A" }}>سياسة الخصوصية والبيانات:</Text> نجمع فقط البريد الإلكتروني والاسم المعروض لتشغيل حساب الأونلاين والحفظ السحابي. لا نجمع موقعك أو جهات اتصالك أو أي بيانات مالية، ويمكنك حذف حسابك نهائياً في أي وقت من شاشة الأونلاين.
              </Text>
              <Text style={styles.newsItemTxt}>
                🤝 <Text style={{ fontWeight: "900", color: "#FDE68A" }}>قواعد المجتمع والدردشة:</Text> يُمنع السب أو الإساءة أو الغش في الانتقالات. يتوفر فلتر تلقائي وزر 🚩 إبلاغ داخل الدردشة العامة، وتحتفظ إدارة اللعبة بحق حظر المخالفين حفاظاً على بيئة محترمة.
              </Text>
              <Text style={styles.newsItemTxt}>
                ⚖️ <Text style={{ fontWeight: "900", color: "#FDE68A" }}>إخلاء المسؤولية القانونية:</Text> لعبة Grand Club President هي لعبة محاكاة ترفيهية مستقلة لإدارة كرة القدم، وجميع الأموال والميزانيات والجوائز داخل اللعبة افتراضية بالكامل وليست أموالاً حقيقية.
              </Text>
              <TouchableOpacity
                onPress={() => Linking.openURL(GCP_PRIVACY_URL).catch(() => {})}
                style={{
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 10,
                  backgroundColor: "rgba(56,189,248,0.14)",
                  borderWidth: 1,
                  borderColor: "rgba(56,189,248,0.4)",
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "#7DD3FC", fontWeight: "800", fontSize: 12 }}>
                  🌐 قراءة السياسة الكاملة عبر الويب
                </Text>
              </TouchableOpacity>
            </ScrollView>
            <TouchableOpacity onPress={handleAcceptLegal} style={styles.newsCloseBtn}>
              <Text style={styles.newsCloseTxt}>
                {legalAccepted ? "إغلاق ✓" : "✅ أوافق على الشروط وأبدأ اللعب"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  spotlightTop: {
    position: "absolute",
    top: -80,
    left: "12%",
    right: "12%",
    height: 200,
    borderRadius: 999,
    backgroundColor: "rgba(245,196,81,0.12)",
  },
  scroll: { padding: 16, paddingTop: 24, paddingBottom: 36, gap: 13 },
  heroWrap: { alignItems: "center", marginBottom: 4 },
  badge: {
    backgroundColor: "rgba(245,196,81,0.14)",
    borderColor: "rgba(245,196,81,0.45)",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
    marginBottom: 14,
  },
  badgeText: { color: "#FDE68A", fontSize: 11, fontWeight: "900" },
  crestShowcase: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    marginBottom: 12,
  },
  crestBubble: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: "rgba(15,23,42,0.92)",
    borderWidth: 1.2,
    borderColor: "rgba(245,196,81,0.38)",
    alignItems: "center",
    justifyContent: "center",
  },
  crownCenter: {
    width: 54,
    height: 54,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FEF08A",
  },
  titleEn: {
    fontSize: 25,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: 0.7,
    textAlign: "center",
  },
  titleAr: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#94A3B8",
    marginTop: 3,
    textAlign: "center",
  },
  continueCard: {
    borderRadius: 20,
    padding: 13,
    borderWidth: 1.5,
    borderColor: "rgba(52,211,153,0.65)",
    gap: 10,
    overflow: "hidden",
  },
  clubStripe: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 3.5,
  },
  continueTop: { flexDirection: "row", alignItems: "center" },
  rankMini: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    backgroundColor: "rgba(7,11,20,0.7)",
  },
  rankMiniTxt: { fontSize: 9, fontWeight: "900" },
  continueLabel: { color: "#34D399", fontSize: 10.5, fontWeight: "900" },
  continueClub: { color: "#FFFFFF", fontSize: 18, fontWeight: "900", marginTop: 1 },
  continueMeta: { color: "#CBD5E1", fontSize: 11, fontWeight: "700", marginTop: 2 },
  playBadge: {
    backgroundColor: "#34D399",
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
  },
  playBadgeText: { color: "#052E16", fontWeight: "900", fontSize: 12 },
  careerMiniStats: {
    flexDirection: "row-reverse",
    backgroundColor: "rgba(7,11,20,0.68)",
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  miniStat: { flex: 1, alignItems: "center", gap: 2 },
  miniStatVal: { color: "#FFFFFF", fontWeight: "900", fontSize: 12 },
  miniStatLbl: { color: "#94A3B8", fontWeight: "700", fontSize: 9 },
  primaryBtn: {
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#FEF08A",
  },
  primaryBtnText: { color: "#090B10", fontSize: 16, fontWeight: "900" },
  secondaryBtn: {
    backgroundColor: "rgba(15,23,42,0.88)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.24)",
    borderRadius: 15,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    gap: 2,
  },
  secondaryBtnText: { color: "#F8FAFC", fontSize: 13.5, fontWeight: "900" },
  secondaryBtnSub: { color: "#94A3B8", fontSize: 10.5, fontWeight: "700" },
  featuresGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 9,
    marginTop: 2,
  },
  featCard: {
    width: "48.6%",
    backgroundColor: "rgba(15,23,42,0.84)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    borderRadius: 15,
    padding: 11,
    alignItems: "center",
    gap: 3,
  },
  featEmoji: { fontSize: 22 },
  featTitle: { color: "#F8FAFC", fontWeight: "900", fontSize: 12, textAlign: "center" },
  featSub: { color: "#94A3B8", fontWeight: "700", fontSize: 10, textAlign: "center" },
  onlineBtn: {
    borderRadius: 16,
    paddingVertical: 15,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(5,46,22,0.85)",
    borderWidth: 1,
    borderColor: "#34D399",
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: "#34D399",
  },
  livePillTxt: { color: "#6EE7B7", fontWeight: "900", fontSize: 9.5 },
  newsOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.78)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  newsCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#0F172A",
    borderRadius: 22,
    padding: 18,
    borderWidth: 1.5,
    borderColor: "#F5C451",
    gap: 12,
  },
  newsTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 17, textAlign: "center" },
  newsItemTxt: { color: "#E2E8F0", fontWeight: "700", fontSize: 12.5, textAlign: "right", lineHeight: 19 },
  newsCloseBtn: {
    backgroundColor: "#F5C451",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
    marginTop: 4,
  },
  newsCloseTxt: { color: "#090B10", fontWeight: "900", fontSize: 14 },
});
