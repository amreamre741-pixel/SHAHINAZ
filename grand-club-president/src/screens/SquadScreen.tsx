import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { formatMoneyM, getWeeklyWagesM } from "../engine/gameEngine";
import { t } from "../i18n";
import type { CareerState, PlayerPosition } from "../types/game";

interface SquadScreenProps {
  career: CareerState;
  onSellPlayer: (playerId: string) => void;
  onGoToCoachMarket: () => void;
}

const POS_COLORS: Record<PlayerPosition, string> = {
  GK: "#F59E0B",
  DEF: "#38BDF8",
  MID: "#34D399",
  FWD: "#F43F5E",
};

export default function SquadScreen({ career, onSellPlayer, onGoToCoachMarket }: SquadScreenProps) {
  const [filter, setFilter] = useState<"ALL" | PlayerPosition>("ALL");
  const club = career.clubs.find((c) => c.id === career.userClubId)!;

  const list = club.players
    .filter((p) => (filter === "ALL" ? true : p.position === filter))
    .sort((a, b) => b.ovr - a.ovr);

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Head Coach Card */}
      <View style={styles.coachCard}>
        <View style={styles.coachTop}>
          <TouchableOpacity onPress={onGoToCoachMarket} style={styles.changeCoachBtn}>
            <Text style={styles.changeCoachText}>تغيير المدرب</Text>
          </TouchableOpacity>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.coachLabel}>👔 المدير الفني الحالي</Text>
            <Text style={styles.coachName}>{club.coach.name}</Text>
            <Text style={styles.coachSub}>
              {club.coach.nationality} · تقييم {club.coach.ovr} · أسلوب {club.coach.style} ({club.coach.formation})
            </Text>
          </View>
        </View>
      </View>

      {/* Squad Summary & Position Filters */}
      <View style={styles.summaryRow}>
        <Text style={styles.summaryMeta}>
          الرواتب: {formatMoneyM(getWeeklyWagesM(club))}/أسبوع
        </Text>
        <Text style={styles.summaryTitle}>قائمة الفريق ({club.players.length} لاعباً)</Text>
      </View>

      <View style={styles.filterRow}>
        {(["ALL", "GK", "DEF", "MID", "FWD"] as const).map((pos) => (
          <TouchableOpacity
            key={pos}
            onPress={() => setFilter(pos)}
            style={[styles.filterChip, filter === pos && styles.filterChipActive]}
          >
            <Text style={[styles.filterText, filter === pos && styles.filterTextActive]}>
              {t.positions[pos]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Players List */}
      <View style={{ gap: 8 }}>
        {list.map((pl) => {
          const sellVal = Math.round(pl.valueM * 0.92 * 10) / 10;
          return (
            <View key={pl.id} style={styles.playerRow}>
              <TouchableOpacity onPress={() => onSellPlayer(pl.id)} style={styles.sellBtn}>
                <Text style={styles.sellBtnText}>بيع {formatMoneyM(sellVal)}</Text>
              </TouchableOpacity>

              <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 10 }}>
                <View style={styles.nameLine}>
                  {pl.injuredDays > 0 && <Text style={styles.injTag}>🏥 {pl.injuredDays}ي</Text>}
                  <Text style={styles.playerName}>{pl.name}</Text>
                </View>
                <Text style={styles.playerMeta}>
                  {pl.nationality} · {pl.age} سنة · راتب €{pl.wageK}K · ⚽ {pl.goals}
                </Text>
              </View>

              <View style={styles.ovrCol}>
                <View style={[styles.posBadge, { backgroundColor: POS_COLORS[pl.position] }]}>
                  <Text style={styles.posText}>{pl.position}</Text>
                </View>
                <Text style={styles.ovrNum}>{pl.ovr}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 12, gap: 10, paddingBottom: 28 },
  coachCard: {
    backgroundColor: "rgba(20,30,52,0.95)",
    borderRadius: 16,
    padding: 13,
    borderWidth: 1.4,
    borderColor: "rgba(245,196,81,0.4)",
  },
  coachTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  coachLabel: { color: "#FDE68A", fontWeight: "800", fontSize: 11 },
  coachName: { color: "#FFFFFF", fontWeight: "900", fontSize: 17, marginTop: 2 },
  coachSub: { color: "#CBD5E1", fontWeight: "700", fontSize: 11, marginTop: 3 },
  changeCoachBtn: {
    backgroundColor: "#F5C451",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  changeCoachText: { color: "#090B10", fontWeight: "900", fontSize: 11.5 },
  summaryRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 },
  summaryTitle: { color: "#FFFFFF", fontWeight: "900", fontSize: 14 },
  summaryMeta: { color: "#FCA5A5", fontWeight: "800", fontSize: 11.5 },
  filterRow: { flexDirection: "row-reverse", gap: 6 },
  filterChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
  },
  filterChipActive: { backgroundColor: "#F5C451", borderColor: "#F5C451" },
  filterText: { color: "#CBD5E1", fontWeight: "800", fontSize: 11.5 },
  filterTextActive: { color: "#090B10", fontWeight: "900" },
  playerRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(15,23,42,0.9)",
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  ovrCol: { alignItems: "center", width: 42, gap: 3 },
  posBadge: { borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1.5 },
  posText: { color: "#090B10", fontWeight: "900", fontSize: 9 },
  ovrNum: { color: "#FFFFFF", fontWeight: "900", fontSize: 16 },
  nameLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  playerName: { color: "#FFFFFF", fontWeight: "900", fontSize: 13.5 },
  injTag: { color: "#F87171", fontWeight: "900", fontSize: 10.5 },
  playerMeta: { color: "#94A3B8", fontWeight: "700", fontSize: 10.5, marginTop: 2 },
  sellBtn: {
    backgroundColor: "rgba(239,68,68,0.16)",
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.45)",
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  sellBtnText: { color: "#FCA5A5", fontWeight: "900", fontSize: 10.5 },
});
