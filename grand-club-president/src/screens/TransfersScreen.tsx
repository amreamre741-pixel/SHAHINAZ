import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { formatMoneyM } from "../engine/gameEngine";
import { t } from "../i18n";
import type { CareerState, PlayerPosition } from "../types/game";

interface TransfersScreenProps {
  career: CareerState;
  initialSubTab?: "players" | "coaches";
  onBuyPlayer: (playerId: string) => void;
  onHireCoach: (coachId: string) => void;
}

const POS_COLORS: Record<PlayerPosition, string> = {
  GK: "#F59E0B",
  DEF: "#38BDF8",
  MID: "#34D399",
  FWD: "#F43F5E",
};

export default function TransfersScreen({
  career,
  initialSubTab = "players",
  onBuyPlayer,
  onHireCoach,
}: TransfersScreenProps) {
  const [subTab, setSubTab] = useState<"players" | "coaches">(initialSubTab);
  const [posFilter, setPosFilter] = useState<"ALL" | PlayerPosition>("ALL");
  const club = career.clubs.find((c) => c.id === career.userClubId)!;

  const players = career.transferMarket
    .filter((p) => (posFilter === "ALL" ? true : p.position === posFilter))
    .sort((a, b) => b.ovr - a.ovr);

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Budget Strip */}
      <View style={styles.budgetBar}>
        <Text style={styles.budgetVal}>{formatMoneyM(club.budgetM)}</Text>
        <Text style={styles.budgetLabel}>💰 ميزانية الانتقالات المتاحة</Text>
      </View>

      {/* Switch Players / Coaches */}
      <View style={styles.segRow}>
        <TouchableOpacity
          onPress={() => setSubTab("coaches")}
          style={[styles.segBtn, subTab === "coaches" && styles.segBtnActive]}
        >
          <Text style={[styles.segText, subTab === "coaches" && styles.segTextActive]}>
            👔 سوق المدربين ({career.coachMarket.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setSubTab("players")}
          style={[styles.segBtn, subTab === "players" && styles.segBtnActive]}
        >
          <Text style={[styles.segText, subTab === "players" && styles.segTextActive]}>
            ⚽ سوق اللاعبين ({career.transferMarket.length})
          </Text>
        </TouchableOpacity>
      </View>

      {subTab === "players" ? (
        <>
          <View style={styles.filterRow}>
            {(["ALL", "GK", "DEF", "MID", "FWD"] as const).map((pos) => (
              <TouchableOpacity
                key={pos}
                onPress={() => setPosFilter(pos)}
                style={[styles.filterChip, posFilter === pos && styles.filterChipActive]}
              >
                <Text style={[styles.filterText, posFilter === pos && styles.filterTextActive]}>
                  {t.positions[pos]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ gap: 8 }}>
            {players.map((pl) => {
              const canAfford = club.budgetM >= pl.valueM;
              return (
                <View key={pl.id} style={styles.rowCard}>
                  <TouchableOpacity
                    disabled={!canAfford}
                    onPress={() => onBuyPlayer(pl.id)}
                    style={[styles.buyBtn, !canAfford && styles.buyBtnDisabled]}
                  >
                    <Text style={[styles.buyBtnText, !canAfford && { color: "#64748B" }]}>
                      شراء {formatMoneyM(pl.valueM)}
                    </Text>
                  </TouchableOpacity>

                  <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 10 }}>
                    <Text style={styles.nameText}>{pl.name}</Text>
                    <Text style={styles.metaText}>
                      {pl.nationality} · {pl.age} سنة · راتب €{pl.wageK}K/أسبوع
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
        </>
      ) : (
        <View style={{ gap: 8 }}>
          {career.coachMarket
            .slice()
            .sort((a, b) => b.ovr - a.ovr)
            .map((co) => {
              const canAfford = club.budgetM >= co.feeM;
              return (
                <View key={co.id} style={styles.rowCard}>
                  <TouchableOpacity
                    disabled={!canAfford}
                    onPress={() => onHireCoach(co.id)}
                    style={[styles.buyBtn, !canAfford && styles.buyBtnDisabled]}
                  >
                    <Text style={[styles.buyBtnText, !canAfford && { color: "#64748B" }]}>
                      تعاقد {formatMoneyM(co.feeM)}
                    </Text>
                  </TouchableOpacity>

                  <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 10 }}>
                    <Text style={styles.nameText}>{co.name}</Text>
                    <Text style={styles.metaText}>
                      {co.nationality} · {co.style} ({co.formation}) · راتب €{co.wageK}K
                    </Text>
                  </View>

                  <View style={styles.ovrCol}>
                    <View style={[styles.posBadge, { backgroundColor: "#F5C451" }]}>
                      <Text style={styles.posText}>مدرب</Text>
                    </View>
                    <Text style={styles.ovrNum}>{co.ovr}</Text>
                  </View>
                </View>
              );
            })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 12, gap: 10, paddingBottom: 28 },
  budgetBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(6,78,59,0.38)",
    borderWidth: 1,
    borderColor: "rgba(52,211,153,0.45)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  budgetLabel: { color: "#A7F3D0", fontWeight: "900", fontSize: 12.5 },
  budgetVal: { color: "#34D399", fontWeight: "900", fontSize: 16 },
  segRow: { flexDirection: "row", gap: 8 },
  segBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
  },
  segBtnActive: { backgroundColor: "rgba(245,196,81,0.18)", borderColor: "#F5C451" },
  segText: { color: "#94A3B8", fontWeight: "800", fontSize: 12 },
  segTextActive: { color: "#FDE68A", fontWeight: "900" },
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
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  ovrCol: { alignItems: "center", width: 42, gap: 3 },
  posBadge: { borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1.5 },
  posText: { color: "#090B10", fontWeight: "900", fontSize: 9 },
  ovrNum: { color: "#FFFFFF", fontWeight: "900", fontSize: 16 },
  nameText: { color: "#FFFFFF", fontWeight: "900", fontSize: 13.5 },
  metaText: { color: "#94A3B8", fontWeight: "700", fontSize: 10.5, marginTop: 2 },
  buyBtn: {
    backgroundColor: "#34D399",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  buyBtnDisabled: {
    backgroundColor: "rgba(30,41,59,0.8)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.2)",
  },
  buyBtnText: { color: "#052E16", fontWeight: "900", fontSize: 11 },
});
