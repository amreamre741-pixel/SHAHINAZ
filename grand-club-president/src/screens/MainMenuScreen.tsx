import React from "react";
import { ImageBackground, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import ClubCrest from "../components/ClubCrest";
import { t } from "../i18n";
import type { CareerState } from "../types/game";
import {
  formatMoneyM,
  formatSeasonDate,
  getClubOvr,
  getPresidentRank,
} from "../engine/gameEngine";

const STADIUM_HERO_IMG = require("../../assets/art/stadium_night.jpg");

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
            <View style={styles.badge}>
              <Text style={styles.badgeText}>✨ v18.0 · الدوريات الأوروبية + الأبطال · 166 نادٍ</Text>
            </View>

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
          <LinearGradient colors={["#0C4A6E", "#0369A1", "#0284C7"]} style={styles.primaryBtn}>
            <Text style={[styles.primaryBtnText, { color: "#FFFFFF" }]}>
              🌐 العوالم الأونلاين · 100 لاعب (Gmail)
            </Text>
          </LinearGradient>
        </TouchableOpacity>

        {isDevLoggedIn && onOpenDevCenter && (
          <TouchableOpacity activeOpacity={0.9} onPress={onOpenDevCenter}>
            <LinearGradient colors={["#92400E", "#D97706", "#F5C451"]} style={styles.primaryBtn}>
              <Text style={[styles.primaryBtnText, { color: "#090704" }]}>
                👑 مركز قيادة المطور · GOD MODE v18.0
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        )}

        <TouchableOpacity activeOpacity={0.85} onPress={onOpenSettings} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>⚙️ {t.mainMenu.settings}</Text>
          <Text style={styles.secondaryBtnSub}>{t.mainMenu.languageNote}</Text>
        </TouchableOpacity>

        {/* Feature Highlights Grid */}
        <View style={styles.featuresGrid}>
          <View style={styles.featCard}>
            <Text style={styles.featEmoji}>🇪🇺</Text>
            <Text style={styles.featTitle}>166 نادٍ · 9 دوريات أوروبية</Text>
            <Text style={styles.featSub}>الدوريات الخمسة وكأس العالم</Text>
          </View>
          <View style={styles.featCard}>
            <Text style={styles.featEmoji}>📺</Text>
            <Text style={styles.featTitle}>مباريات 2D مباشرة</Text>
            <Text style={styles.featSub}>رادار حي وتكتيك وتبديلات</Text>
          </View>
          <View style={styles.featCard}>
            <Text style={styles.featEmoji}>🃏</Text>
            <Text style={styles.featTitle}>بطاقات FUT ومراكز دقيقة</Text>
            <Text style={styles.featSub}>CF · LW · CAM · CB + أفاتار</Text>
          </View>
          <View style={styles.featCard}>
            <Text style={styles.featEmoji}>🎙️</Text>
            <Text style={styles.featTitle}>مؤتمرات وعروض رئاسة</Text>
            <Text style={styles.featSub}>غرفة ملابس وعقود وإعارات</Text>
          </View>
        </View>
      </ScrollView>
      </LinearGradient>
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
});
