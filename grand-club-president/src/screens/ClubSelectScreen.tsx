import React, { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import ClubCrest from "../components/ClubCrest";
import { createInitialLaLigaClubs } from "../data/laLigaClubs";
import { formatMoneyM, getClubOvr } from "../engine/gameEngine";
import { t } from "../i18n";
import type { Club } from "../types/game";

interface ClubSelectScreenProps {
  onBack: () => void;
  onSelectClub: (clubId: string) => void;
}

export default function ClubSelectScreen({ onBack, onSelectClub }: ClubSelectScreenProps) {
  const clubs = useMemo(() => createInitialLaLigaClubs(), []);
  const [selectedId, setSelectedId] = useState<string>("real_madrid");

  const featured = clubs.slice(0, 2); // Real Madrid & FC Barcelona
  const rest = clubs.slice(2);
  const selectedClub = clubs.find((c) => c.id === selectedId) || clubs[0];

  const renderClubCard = (club: Club, isFeatured = false) => {
    const active = club.id === selectedId;
    const ovr = getClubOvr(club);
    const stars = club.players
      .slice()
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, 3)
      .map((p) => p.name)
      .join(" · ");

    return (
      <TouchableOpacity
        key={club.id}
        activeOpacity={0.88}
        onPress={() => setSelectedId(club.id)}
        style={[
          styles.clubCard,
          isFeatured && styles.featuredCard,
          active && styles.clubCardActive,
        ]}
      >
        <View style={styles.rowRev}>
          <ClubCrest
            clubId={club.id}
            shortName={club.shortName}
            primaryColor={club.primaryColor}
            secondaryColor={club.secondaryColor}
            accentColor={club.accentColor}
            size={isFeatured ? 58 : 44}
          />
          <View style={{ flex: 1, alignItems: "flex-end", marginRight: 10 }}>
            <View style={styles.nameRow}>
              <View style={styles.ovrBadge}>
                <Text style={styles.ovrText}>{ovr} OVR</Text>
              </View>
              <Text style={[styles.clubName, isFeatured && { fontSize: 17 }]}>{club.nameAr}</Text>
            </View>
            <Text style={styles.clubSub}>
              🏟️ {club.stadiumNameAr} ({club.stadiumCapacity.toLocaleString("en-US")}) · 👔 {club.coach.name}
            </Text>
            <Text style={styles.starsLine} numberOfLines={1}>
              ⭐ {stars}
            </Text>
          </View>
          <View style={styles.budgetCol}>
            <Text style={styles.budgetLabel}>{t.clubSelect.budget}</Text>
            <Text style={styles.budgetVal}>{formatMoneyM(club.budgetM)}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <LinearGradient colors={["#070B14", "#0B1626"]} style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backText}>✕ {t.clubSelect.back}</Text>
        </TouchableOpacity>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={styles.headerTitle}>{t.clubSelect.title}</Text>
          <Text style={styles.headerSub}>{t.clubSelect.subtitle}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionTitle}>👑 {t.clubSelect.featured}</Text>
        {featured.map((c) => renderClubCard(c, true))}

        <Text style={[styles.sectionTitle, { marginTop: 10 }]}>🇪🇸 {t.clubSelect.allClubs}</Text>
        {rest.map((c) => renderClubCard(c, false))}
      </ScrollView>

      {/* Bottom Sticky Confirm Bar */}
      <View style={styles.footer}>
        <TouchableOpacity activeOpacity={0.9} onPress={() => onSelectClub(selectedClub.id)}>
          <LinearGradient colors={["#F5C451", "#D97706"]} style={styles.confirmBtn}>
            <Text style={styles.confirmBtnText}>
              👑 {t.clubSelect.startBtn}: {selectedClub.nameAr}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
  },
  backBtn: {
    backgroundColor: "rgba(30,41,59,0.9)",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  backText: { color: "#CBD5E1", fontWeight: "800", fontSize: 12 },
  headerTitle: { color: "#FFFFFF", fontWeight: "900", fontSize: 16 },
  headerSub: { color: "#FDE68A", fontWeight: "700", fontSize: 11.5 },
  scroll: { padding: 14, gap: 10, paddingBottom: 24 },
  sectionTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 13.5, textAlign: "right", marginBottom: 2 },
  clubCard: {
    backgroundColor: "rgba(15,23,42,0.9)",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1.2,
    borderColor: "rgba(148,163,184,0.22)",
  },
  featuredCard: {
    backgroundColor: "rgba(20,28,48,0.96)",
    borderColor: "rgba(245,196,81,0.4)",
    paddingVertical: 14,
  },
  clubCardActive: {
    borderColor: "#F5C451",
    borderWidth: 2,
    backgroundColor: "rgba(42,32,12,0.94)",
  },
  rowRev: { flexDirection: "row-reverse", alignItems: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  clubName: { color: "#FFFFFF", fontWeight: "900", fontSize: 15 },
  ovrBadge: {
    backgroundColor: "rgba(52,211,153,0.18)",
    borderColor: "rgba(52,211,153,0.45)",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  ovrText: { color: "#34D399", fontWeight: "900", fontSize: 10 },
  clubSub: { color: "#CBD5E1", fontSize: 11, fontWeight: "700", marginTop: 3, textAlign: "right" },
  starsLine: { color: "#94A3B8", fontSize: 10.5, fontWeight: "700", marginTop: 3, textAlign: "right" },
  budgetCol: { alignItems: "center", minWidth: 62 },
  budgetLabel: { color: "#94A3B8", fontSize: 9.5, fontWeight: "700" },
  budgetVal: { color: "#F5C451", fontSize: 13, fontWeight: "900", marginTop: 2 },
  footer: {
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
    backgroundColor: "#070B14",
  },
  confirmBtn: {
    borderRadius: 15,
    paddingVertical: 14,
    alignItems: "center",
  },
  confirmBtnText: { color: "#090B10", fontWeight: "900", fontSize: 15 },
});
