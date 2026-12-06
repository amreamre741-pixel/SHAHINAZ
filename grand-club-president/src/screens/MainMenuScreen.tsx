import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import ClubCrest from "../components/ClubCrest";
import { t } from "../i18n";
import type { CareerState } from "../types/game";
import { formatMoneyM, formatSeasonDate } from "../engine/gameEngine";

interface MainMenuScreenProps {
  savedCareer: CareerState | null;
  onContinue: () => void;
  onNewCareer: () => void;
  onOpenSettings: () => void;
}

export default function MainMenuScreen({
  savedCareer,
  onContinue,
  onNewCareer,
  onOpenSettings,
}: MainMenuScreenProps) {
  const savedClub = savedCareer
    ? savedCareer.clubs.find((c) => c.id === savedCareer.userClubId)
    : null;

  return (
    <LinearGradient colors={["#070B14", "#0C1829", "#071411"]} style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Executive Emblem Hero */}
        <View style={styles.heroWrap}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{t.versionTag}</Text>
          </View>

          <View style={styles.crestShowcase}>
            <View style={styles.crestBubble}>
              <ClubCrest clubId="real_madrid" shortName="RMA" primaryColor="#FFFFFF" secondaryColor="#F5C451" accentColor="#4F46E5" size={46} />
            </View>
            <View style={styles.crestBubble}>
              <ClubCrest clubId="man_city" shortName="MCI" primaryColor="#6CABDD" secondaryColor="#FFFFFF" accentColor="#1C2C5B" size={46} />
            </View>
            <View style={styles.crownCenter}>
              <Text style={{ fontSize: 28 }}>👑</Text>
            </View>
            <View style={styles.crestBubble}>
              <ClubCrest clubId="inter" shortName="INT" primaryColor="#010E80" secondaryColor="#111827" accentColor="#F5C451" size={46} />
            </View>
            <View style={styles.crestBubble}>
              <ClubCrest clubId="psg" shortName="PSG" primaryColor="#004170" secondaryColor="#DA291C" accentColor="#FFFFFF" size={46} />
            </View>
          </View>

          <Text style={styles.titleEn}>{t.appNameEn}</Text>
          <Text style={styles.titleAr}>{t.appSubtitleAr}</Text>
        </View>

        {/* Saved Career Card (if exists) */}
        {savedCareer && savedClub && (
          <TouchableOpacity activeOpacity={0.9} onPress={onContinue}>
            <LinearGradient colors={["#1B2A1E", "#0E1C16"]} style={styles.continueCard}>
              <View style={styles.rowRev}>
                <ClubCrest
                  clubId={savedClub.id}
                  shortName={savedClub.shortName}
                  primaryColor={savedClub.primaryColor}
                  secondaryColor={savedClub.secondaryColor}
                  accentColor={savedClub.accentColor}
                  size={50}
                />
                <View style={{ flex: 1, alignItems: "flex-end", marginRight: 10 }}>
                  <Text style={styles.continueLabel}>{t.mainMenu.continueCareer}</Text>
                  <Text style={styles.continueClub}>{savedClub.nameAr}</Text>
                  <Text style={styles.continueMeta}>
                    {formatSeasonDate(savedCareer.season, savedCareer.dayOfSeason)} · {formatMoneyM(savedClub.budgetM)}
                  </Text>
                </View>
                <View style={styles.playBadge}>
                  <Text style={styles.playBadgeText}>متابعة ▶</Text>
                </View>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {/* Primary Action Buttons */}
        <TouchableOpacity activeOpacity={0.9} onPress={onNewCareer}>
          <LinearGradient colors={["#F5C451", "#D97706"]} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>⚽ {t.mainMenu.newCareer}</Text>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity activeOpacity={0.85} onPress={onOpenSettings} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>⚙️ {t.mainMenu.settings}</Text>
          <Text style={styles.secondaryBtnSub}>{t.mainMenu.languageNote}</Text>
        </TouchableOpacity>

        {/* Feature Highlights Grid */}
        <View style={styles.featuresGrid}>
          <View style={styles.featCard}>
            <Text style={styles.featEmoji}>🌍</Text>
            <Text style={styles.featTitle}>5 دوريات كبرى + المونديال</Text>
            <Text style={styles.featSub}>96 نادياً ونجوم حقيقيون</Text>
          </View>
          <View style={styles.featCard}>
            <Text style={styles.featEmoji}>⚡</Text>
            <Text style={styles.featTitle}>محاكاة سريعة</Text>
            <Text style={styles.featSub}>يومي · أسبوعي · شهري</Text>
          </View>
          <View style={styles.featCard}>
            <Text style={styles.featEmoji}>🏟️</Text>
            <Text style={styles.featTitle}>الصطاد والمنشآت</Text>
            <Text style={styles.featSub}>5 منشآت بـ 10 مستويات</Text>
          </View>
          <View style={styles.featCard}>
            <Text style={styles.featEmoji}>💼</Text>
            <Text style={styles.featTitle}>سوق الانتقالات</Text>
            <Text style={styles.featSub}>بيع وشراء لاعبين ومدربين</Text>
          </View>
        </View>

        {/* Expansion Roadmap Banner */}
        <View style={styles.roadmapCard}>
          <Text style={styles.roadmapTitle}>🗺️ {t.mainMenu.roadmap}</Text>
          <Text style={styles.roadmapDesc}>{t.mainMenu.roadmapDesc}</Text>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 18, paddingTop: 28, paddingBottom: 40, gap: 14 },
  heroWrap: { alignItems: "center", marginBottom: 8 },
  badge: {
    backgroundColor: "rgba(245,196,81,0.14)",
    borderColor: "rgba(245,196,81,0.45)",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
    marginBottom: 18,
  },
  badgeText: { color: "#FDE68A", fontSize: 11.5, fontWeight: "800" },
  crestShowcase: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 14,
  },
  crestBubble: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: "rgba(15,23,42,0.88)",
    borderWidth: 1.5,
    borderColor: "rgba(245,196,81,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  crownCenter: {
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: "rgba(245,196,81,0.16)",
    borderWidth: 1.5,
    borderColor: "#F5C451",
    alignItems: "center",
    justifyContent: "center",
  },
  titleEn: {
    fontSize: 26,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: 0.6,
    textAlign: "center",
  },
  titleAr: {
    fontSize: 14.5,
    fontWeight: "800",
    color: "#94A3B8",
    marginTop: 4,
    textAlign: "center",
  },
  continueCard: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "#34D399",
  },
  rowRev: { flexDirection: "row-reverse", alignItems: "center" },
  continueLabel: { color: "#34D399", fontSize: 11, fontWeight: "900" },
  continueClub: { color: "#FFFFFF", fontSize: 17, fontWeight: "900", marginTop: 1 },
  continueMeta: { color: "#CBD5E1", fontSize: 11.5, fontWeight: "700", marginTop: 2 },
  playBadge: {
    backgroundColor: "#34D399",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  playBadgeText: { color: "#052E16", fontWeight: "900", fontSize: 12 },
  primaryBtn: {
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#F5C451",
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },
  primaryBtnText: { color: "#090B10", fontSize: 16, fontWeight: "900" },
  secondaryBtn: {
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.28)",
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: "center",
    gap: 3,
  },
  secondaryBtnText: { color: "#F8FAFC", fontSize: 14, fontWeight: "900" },
  secondaryBtnSub: { color: "#94A3B8", fontSize: 11, fontWeight: "700" },
  featuresGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
    marginTop: 4,
  },
  featCard: {
    width: "48.5%",
    backgroundColor: "rgba(15,23,42,0.85)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
    borderRadius: 16,
    padding: 12,
    alignItems: "center",
    gap: 4,
  },
  featEmoji: { fontSize: 24 },
  featTitle: { color: "#F8FAFC", fontWeight: "900", fontSize: 12.5, textAlign: "center" },
  featSub: { color: "#94A3B8", fontWeight: "700", fontSize: 10.5, textAlign: "center" },
  roadmapCard: {
    backgroundColor: "rgba(30,41,59,0.55)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.22)",
    borderRadius: 15,
    padding: 12,
    alignItems: "flex-end",
    gap: 3,
  },
  roadmapTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 12.5 },
  roadmapDesc: { color: "#CBD5E1", fontWeight: "700", fontSize: 11.5, textAlign: "right", lineHeight: 18 },
});
