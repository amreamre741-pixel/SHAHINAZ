import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { formatMoneyM, getFacilityUpgradeCostM } from "../engine/gameEngine";
import { t } from "../i18n";
import type { CareerState, FacilityLevels } from "../types/game";

interface FacilitiesScreenProps {
  career: CareerState;
  onUpgrade: (key: keyof FacilityLevels) => void;
}

const ITEMS: { key: keyof FacilityLevels; emoji: string }[] = [
  { key: "stadium", emoji: "🏟️" },
  { key: "training", emoji: "🏋️" },
  { key: "youth", emoji: "🌱" },
  { key: "medical", emoji: "🏥" },
  { key: "marketing", emoji: "📣" },
];

export default function FacilitiesScreen({ career, onUpgrade }: FacilitiesScreenProps) {
  const club = career.clubs.find((c) => c.id === career.userClubId)!;

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.headerCard}>
        <Text style={styles.headerTitle}>🏟️ {club.stadiumNameAr}</Text>
        <Text style={styles.headerSub}>
          السعة الحالية: {club.stadiumCapacity.toLocaleString("en-US")} متفرج · الميزانية: {formatMoneyM(club.budgetM)}
        </Text>
      </View>

      {ITEMS.map((item) => {
        const lvl = club.facilities[item.key];
        const max = lvl >= 10;
        const cost = getFacilityUpgradeCostM(item.key, lvl);
        const canAfford = !max && club.budgetM >= cost;
        const meta = t.facilities[item.key];

        return (
          <View key={item.key} style={styles.card}>
            <View style={styles.topRow}>
              <TouchableOpacity
                disabled={!canAfford}
                onPress={() => onUpgrade(item.key)}
                style={[
                  styles.upBtn,
                  max && styles.upBtnMax,
                  !canAfford && !max && styles.upBtnDisabled,
                ]}
              >
                <Text
                  style={[
                    styles.upBtnText,
                    max && { color: "#FDE68A" },
                    !canAfford && !max && { color: "#64748B" },
                  ]}
                >
                  {max ? "الحد الأقصى ★" : `تطوير ${formatMoneyM(cost)}`}
                </Text>
              </TouchableOpacity>

              <View style={{ flex: 1, alignItems: "flex-end", marginRight: 10 }}>
                <Text style={styles.title}>
                  {item.emoji} {meta.name}
                </Text>
                <Text style={styles.lvlTag}>المستوى {lvl} / 10</Text>
              </View>
            </View>

            <Text style={styles.desc}>{meta.desc}</Text>

            {/* Level Progress Bar */}
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${lvl * 10}%` }]} />
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 12, gap: 10, paddingBottom: 28 },
  headerCard: {
    backgroundColor: "rgba(20,30,52,0.95)",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.3,
    borderColor: "rgba(245,196,81,0.4)",
    alignItems: "flex-end",
  },
  headerTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 16.5 },
  headerSub: { color: "#CBD5E1", fontWeight: "700", fontSize: 12, marginTop: 4 },
  card: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 8,
  },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { color: "#FFFFFF", fontWeight: "900", fontSize: 14.5 },
  lvlTag: { color: "#34D399", fontWeight: "800", fontSize: 11.5, marginTop: 2 },
  desc: { color: "#94A3B8", fontWeight: "600", fontSize: 11.5, textAlign: "right", lineHeight: 17 },
  barTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)",
    overflow: "hidden",
  },
  barFill: { height: "100%", backgroundColor: "#F5C451", borderRadius: 999 },
  upBtn: {
    backgroundColor: "#F5C451",
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  upBtnMax: {
    backgroundColor: "rgba(245,196,81,0.14)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.4)",
  },
  upBtnDisabled: {
    backgroundColor: "rgba(30,41,59,0.8)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.2)",
  },
  upBtnText: { color: "#090B10", fontWeight: "900", fontSize: 11 },
});
