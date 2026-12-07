import React from "react";
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { formatPlayerName, formatShortPlayerName } from "../utils/playerNames";
import type { SeasonAwardsRecord, TeamOfSeasonSlot, WorldCupRecord } from "../types/game";

interface SeasonAwardsModalProps {
  visible: boolean;
  awards: SeasonAwardsRecord | null;
  worldCup?: WorldCupRecord | null;
  onClose: () => void;
}

function shortLastName(name: string): string {
  return formatShortPlayerName(name);
}

export default function SeasonAwardsModal({
  visible,
  awards,
  worldCup,
  onClose,
}: SeasonAwardsModalProps) {
  if (!visible || !awards) return null;

  const gk = awards.teamOfTheSeason.filter((p) => p.position === "GK").slice(0, 1);
  const def = awards.teamOfTheSeason.filter((p) => p.position === "DEF").slice(0, 4);
  const mid = awards.teamOfTheSeason.filter((p) => p.position === "MID").slice(0, 3);
  const fwd = awards.teamOfTheSeason.filter((p) => p.position === "FWD").slice(0, 3);

  const renderRow = (slots: TeamOfSeasonSlot[]) => (
    <View style={styles.pitchRow}>
      {slots.map((s, idx) => (
        <View
          key={`${s.playerName}_${idx}`}
          style={[styles.slotChip, s.isUserClub && styles.slotChipUser]}
        >
          <Text style={[styles.slotOvr, s.isUserClub && { color: "#090B10" }]}>{s.ovr}</Text>
          <Text style={[styles.slotName, s.isUserClub && { color: "#090B10" }]} numberOfLines={1}>
            {shortLastName(s.playerName)}
          </Text>
          <Text style={[styles.slotClub, s.isUserClub && { color: "#1E293B" }]} numberOfLines={1}>
            {s.clubName}
          </Text>
        </View>
      ))}
    </View>
  );

  const showWc = worldCup && worldCup.year === awards.season;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <LinearGradient colors={["#171429", "#0B1222", "#070B14"]} style={styles.sheet}>
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.title}>🏆 حفل جوائز موسم {awards.season}/{awards.season + 1}</Text>
              <Text style={styles.sub}>أفضل نجوم الموسم وتشكيلة الدوري المثالية</Text>
            </View>
          </View>

          <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 6 }} showsVerticalScrollIndicator={false}>
            {/* Top 4 Individual Awards */}
            <View style={styles.awardsGrid}>
              <LinearGradient colors={["#78350F", "#451A03"]} style={styles.awardCard}>
                <Text style={styles.awardEmoji}>🏅</Text>
                <Text style={styles.awardLabel}>الكرة الذهبية</Text>
                <Text style={styles.awardWinner} numberOfLines={1}>{formatPlayerName(awards.ballonDor.playerName)}</Text>
                <Text style={styles.awardMeta} numberOfLines={1}>
                  {awards.ballonDor.clubName} · {awards.ballonDor.ovr} OVR
                </Text>
              </LinearGradient>

              <LinearGradient colors={["#7F1D1D", "#450A0A"]} style={styles.awardCard}>
                <Text style={styles.awardEmoji}>👟</Text>
                <Text style={styles.awardLabel}>الحذاء الذهبي</Text>
                <Text style={styles.awardWinner} numberOfLines={1}>{formatPlayerName(awards.goldenBoot.playerName)}</Text>
                <Text style={styles.awardMeta} numberOfLines={1}>
                  {awards.goldenBoot.clubName} · ⚽ {awards.goldenBoot.goals}
                </Text>
              </LinearGradient>

              <LinearGradient colors={["#064E3B", "#022C22"]} style={styles.awardCard}>
                <Text style={styles.awardEmoji}>🎯</Text>
                <Text style={styles.awardLabel}>أفضل صانع ألعاب</Text>
                <Text style={styles.awardWinner} numberOfLines={1}>{formatPlayerName(awards.playmaker.playerName)}</Text>
                <Text style={styles.awardMeta} numberOfLines={1}>
                  {awards.playmaker.clubName} · 🎯 {awards.playmaker.assists}
                </Text>
              </LinearGradient>

              <LinearGradient colors={["#1E3A8A", "#172554"]} style={styles.awardCard}>
                <Text style={styles.awardEmoji}>🌟</Text>
                <Text style={styles.awardLabel}>الفتى الذهبي (U21)</Text>
                <Text style={styles.awardWinner} numberOfLines={1}>{formatPlayerName(awards.goldenBoy.playerName)}</Text>
                <Text style={styles.awardMeta} numberOfLines={1}>
                  {awards.goldenBoy.clubName} · {awards.goldenBoy.ovr} OVR
                </Text>
              </LinearGradient>
            </View>

            {/* World Cup Special Card (if World Cup year) */}
            {showWc && worldCup && (
              <LinearGradient colors={["#1E1B4B", "#0F172A"]} style={styles.wcBox}>
                <Text style={styles.wcTitle}>
                  🌍 كأس العالم للمنتخبات {worldCup.year}
                </Text>
                <Text style={styles.wcChamp}>
                  🏆 البطل: {worldCup.winnerFlag} {worldCup.winnerAr} ({worldCup.finalScore} ضد {worldCup.runnerUpFlag} {worldCup.runnerUpAr})
                </Text>
                <Text style={styles.wcMeta}>
                  ⭐ أفضل لاعب في المونديال: {formatPlayerName(worldCup.mvpName)} ({worldCup.mvpCountryAr})
                </Text>
                {worldCup.userClubStarsBoosted.length > 0 && (
                  <Text style={styles.wcBoost}>
                    🚀 تطور نجومك بعد المونديال (+2 OVR): {worldCup.userClubStarsBoosted.map(formatPlayerName).join(" · ")}
                  </Text>
                )}
              </LinearGradient>
            )}

            {/* Team of the Season Pitch (11) */}
            <View style={styles.totsHeader}>
              <Text style={styles.totsLegend}>🟨 لاعب من ناديك</Text>
              <Text style={styles.totsTitle}>🟩 تشكيلة الموسم المثالية (11)</Text>
            </View>
            <LinearGradient colors={["#0F5132", "#146C43", "#0B3D24"]} style={styles.pitch}>
              {renderRow(fwd)}
              {renderRow(mid)}
              {renderRow(def)}
              {renderRow(gk)}
            </LinearGradient>
          </ScrollView>

          <TouchableOpacity onPress={onClose} style={styles.doneBtn}>
            <Text style={styles.doneBtnText}>رائع! متابعة 👑</Text>
          </TouchableOpacity>
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(3,7,18,0.88)",
    justifyContent: "center",
    padding: 12,
  },
  sheet: {
    borderRadius: 22,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "#F5C451",
    maxHeight: "92%",
    gap: 10,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.09)",
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: { color: "#CBD5E1", fontWeight: "900", fontSize: 13 },
  title: { color: "#FDE68A", fontWeight: "900", fontSize: 15.5 },
  sub: { color: "#94A3B8", fontWeight: "700", fontSize: 11 },
  awardsGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 8,
  },
  awardCard: {
    width: "48.8%",
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.4)",
    alignItems: "center",
    gap: 2,
  },
  awardEmoji: { fontSize: 20 },
  awardLabel: { color: "#FDE68A", fontWeight: "900", fontSize: 10.5 },
  awardWinner: { color: "#FFFFFF", fontWeight: "900", fontSize: 13, textAlign: "center" },
  awardMeta: { color: "#CBD5E1", fontWeight: "700", fontSize: 10, textAlign: "center" },
  wcBox: {
    borderRadius: 14,
    padding: 11,
    borderWidth: 1.2,
    borderColor: "#38BDF8",
    gap: 4,
  },
  wcTitle: { color: "#7DD3FC", fontWeight: "900", fontSize: 13, textAlign: "right" },
  wcChamp: { color: "#FDE68A", fontWeight: "900", fontSize: 12, textAlign: "right" },
  wcMeta: { color: "#E2E8F0", fontWeight: "700", fontSize: 11, textAlign: "right" },
  wcBoost: { color: "#6EE7B7", fontWeight: "800", fontSize: 10.5, textAlign: "right", marginTop: 2 },
  totsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 2,
  },
  totsTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 12.5 },
  totsLegend: { color: "#CBD5E1", fontWeight: "700", fontSize: 10 },
  pitch: {
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.28)",
    gap: 8,
  },
  pitchRow: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    gap: 4,
  },
  slotChip: {
    flex: 1,
    maxWidth: 82,
    backgroundColor: "rgba(15,23,42,0.88)",
    borderRadius: 10,
    paddingVertical: 5,
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
  },
  slotChipUser: {
    backgroundColor: "#F5C451",
    borderColor: "#FEF08A",
  },
  slotOvr: { color: "#F5C451", fontWeight: "900", fontSize: 11.5 },
  slotName: { color: "#FFFFFF", fontWeight: "900", fontSize: 10 },
  slotClub: { color: "#94A3B8", fontWeight: "700", fontSize: 8.5 },
  doneBtn: {
    backgroundColor: "#F5C451",
    borderRadius: 13,
    paddingVertical: 11,
    alignItems: "center",
  },
  doneBtnText: { color: "#090B10", fontWeight: "900", fontSize: 14 },
});
