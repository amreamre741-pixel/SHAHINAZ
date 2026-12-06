import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import ClubCrest from "../components/ClubCrest";
import { getLeagueMeta } from "../data/leagues";
import { formatMoneyM } from "../engine/gameEngine";
import type { CareerState } from "../types/game";

interface LeagueScreenProps {
  career: CareerState;
}

export default function LeagueScreen({ career }: LeagueScreenProps) {
  const [subTab, setSubTab] = useState<"league" | "cup">("league");
  const meta = getLeagueMeta(career.leagueId || "la_liga");
  const clubMap = new Map(career.clubs.map((c) => [c.id, c]));
  const cupFixtures = career.fixtures
    .filter((f) => f.competition === "cup")
    .sort((a, b) => b.round - a.round);

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Sub-Tabs */}
      <View style={styles.segRow}>
        <TouchableOpacity
          onPress={() => setSubTab("cup")}
          style={[styles.segBtn, subTab === "cup" && styles.segBtnActive]}
        >
          <Text style={[styles.segText, subTab === "cup" && styles.segTextActive]}>
            🏅 {meta.cupNameAr}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setSubTab("league")}
          style={[styles.segBtn, subTab === "league" && styles.segBtnActive]}
        >
          <Text style={[styles.segText, subTab === "league" && styles.segTextActive]}>
            {meta.flag} {meta.shortAr} ({career.clubs.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Season Finance Summary */}
      <View style={styles.finBar}>
        <Text style={[styles.finVal, { color: "#FCA5A5" }]}>
          المصاريف: {formatMoneyM(career.totalExpenseM)}
        </Text>
        <Text style={[styles.finVal, { color: "#34D399" }]}>
          المداخيل: {formatMoneyM(career.totalIncomeM)}
        </Text>
      </View>

      {subTab === "league" ? (
        <View style={styles.tableCard}>
          <View style={styles.tableHeader}>
            <Text style={[styles.th, { width: 32 }]}>نقاط</Text>
            <Text style={[styles.th, { width: 34 }]}>فارق</Text>
            <Text style={[styles.th, { width: 28 }]}>ف</Text>
            <Text style={[styles.th, { width: 28 }]}>ل</Text>
            <Text style={[styles.th, { flex: 1, textAlign: "right" }]}>النادي</Text>
            <Text style={[styles.th, { width: 24 }]}>#</Text>
          </View>

          {career.table.map((row, idx) => {
            const c = clubMap.get(row.clubId)!;
            const isUser = c.id === career.userClubId;
            const gd = row.gf - row.ga;
            return (
              <View key={row.clubId} style={[styles.tr, isUser && styles.trUser]}>
                <Text style={[styles.tdPts, { width: 32 }]}>{row.points}</Text>
                <Text style={[styles.td, { width: 34 }]}>{gd > 0 ? `+${gd}` : gd}</Text>
                <Text style={[styles.td, { width: 28 }]}>{row.won}</Text>
                <Text style={[styles.td, { width: 28 }]}>{row.played}</Text>
                <View style={styles.clubCell}>
                  <Text style={[styles.clubTxt, isUser && { color: "#FDE68A" }]} numberOfLines={1}>
                    {c.nameAr}
                  </Text>
                  <ClubCrest
                    clubId={c.id}
                    shortName={c.shortName}
                    primaryColor={c.primaryColor}
                    secondaryColor={c.secondaryColor}
                    accentColor={c.accentColor}
                    size={22}
                  />
                </View>
                <Text
                  style={[
                    styles.rankTxt,
                    idx === 0 && { color: "#F5C451" },
                    idx >= career.clubs.length - 3 && { color: "#F87171" },
                  ]}
                >
                  {idx + 1}
                </Text>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {career.cupWinnerId && (
            <View style={styles.champBanner}>
              <Text style={styles.champText}>
                🏆 بطل {meta.cupNameAr}: {clubMap.get(career.cupWinnerId)?.nameAr}
              </Text>
            </View>
          )}
          {cupFixtures.map((fx) => {
            const h = clubMap.get(fx.homeId)!;
            const a = clubMap.get(fx.awayId)!;
            const involvesUser = h.id === career.userClubId || a.id === career.userClubId;
            return (
              <View key={fx.id} style={[styles.cupRow, involvesUser && styles.trUser]}>
                <Text style={styles.cupRoundTag}>{fx.roundLabel || `الدور ${fx.round}`}</Text>
                <View style={styles.cupMatchLine}>
                  <Text style={styles.cupTeam} numberOfLines={1}>{a.nameAr}</Text>
                  <Text style={styles.cupScore}>
                    {fx.played ? `${fx.awayGoals} - ${fx.homeGoals}` : "VS"}
                  </Text>
                  <Text style={styles.cupTeam} numberOfLines={1}>{h.nameAr}</Text>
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
  finBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "rgba(15,23,42,0.9)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  finVal: { fontWeight: "900", fontSize: 12 },
  tableCard: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  tableHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.1)",
  },
  th: { color: "#94A3B8", fontWeight: "900", fontSize: 10.5, textAlign: "center" },
  tr: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.04)",
  },
  trUser: {
    backgroundColor: "rgba(245,196,81,0.14)",
    borderRadius: 8,
  },
  td: { color: "#CBD5E1", fontWeight: "700", fontSize: 11.5, textAlign: "center" },
  tdPts: { color: "#FFFFFF", fontWeight: "900", fontSize: 12.5, textAlign: "center" },
  clubCell: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 6 },
  clubTxt: { color: "#F8FAFC", fontWeight: "800", fontSize: 12, textAlign: "right" },
  rankTxt: { width: 24, color: "#94A3B8", fontWeight: "900", fontSize: 11.5, textAlign: "center" },
  champBanner: {
    backgroundColor: "rgba(245,196,81,0.18)",
    borderColor: "#F5C451",
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 12,
    alignItems: "center",
  },
  champText: { color: "#FDE68A", fontWeight: "900", fontSize: 14 },
  cupRow: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 4,
  },
  cupRoundTag: { color: "#F5C451", fontWeight: "800", fontSize: 10.5, textAlign: "right" },
  cupMatchLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cupTeam: { color: "#FFFFFF", fontWeight: "800", fontSize: 12.5, width: "38%", textAlign: "center" },
  cupScore: { color: "#34D399", fontWeight: "900", fontSize: 14 },
});
