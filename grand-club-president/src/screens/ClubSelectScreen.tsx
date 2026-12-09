import React, { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import ClubCrest from "../components/ClubCrest";
import CreateClubModal from "../components/CreateClubModal";
import { createClubsForLeague, getLeagueMeta, LEAGUES } from "../data/leagues";
import { type CustomClubOptions, formatMoneyM, getClubOvr } from "../engine/gameEngine";
import { clubLabel, isEn, L, leagueLabel, t, useLocale } from "../i18n";
import { formatPlayerName } from "../utils/playerNames";
import type { Club, LeagueId, PlayerPosition } from "../types/game";

interface ClubSelectScreenProps {
  onBack: () => void;
  onSelectClub: (leagueId: LeagueId, clubId: string) => void;
  onCreateCustomClub: (opts: CustomClubOptions) => void;
}

function getLineAvg(club: Club, pos: PlayerPosition, count: number): number {
  const arr = club.players
    .filter((p) => p.position === pos)
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, count);
  if (!arr.length) return 72;
  return Math.round(arr.reduce((s, p) => s + p.ovr, 0) / arr.length);
}

export default function ClubSelectScreen({
  onBack,
  onSelectClub,
  onCreateCustomClub,
}: ClubSelectScreenProps) {
  useLocale();
  const en = isEn();
  const [leagueId, setLeagueId] = useState<LeagueId>("la_liga");
  const [createOpen, setCreateOpen] = useState(false);
  const clubs = useMemo(() => createClubsForLeague(leagueId), [leagueId]);
  const meta = getLeagueMeta(leagueId);
  const [selectedId, setSelectedId] = useState<string>(clubs[0].id);

  const handleChangeLeague = (nextLeague: LeagueId) => {
    setLeagueId(nextLeague);
    const nextClubs = createClubsForLeague(nextLeague);
    setSelectedId(nextClubs[0].id);
  };

  const featuredSet = new Set(meta.featuredIds);
  const featured = clubs.filter((c) => featuredSet.has(c.id));
  const rest = clubs.filter((c) => !featuredSet.has(c.id));
  const selectedClub = clubs.find((c) => c.id === selectedId) || clubs[0];

  const renderClubCard = (club: Club, isFeatured = false) => {
    const active = club.id === selectedClub.id;
    const ovr = getClubOvr(club);
    const atk = getLineAvg(club, "FWD", 3);
    const mid = getLineAvg(club, "MID", 3);
    const def = getLineAvg(club, "DEF", 4);
    const stripeColor = club.primaryColor === "#FFFFFF" ? "#F5C451" : club.primaryColor;
    const stars = club.players
      .slice()
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, 3)
      .map((p) => formatPlayerName(p.name))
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
        {/* Club Color Accent Edge */}
        <View style={[styles.clubEdge, { backgroundColor: stripeColor }]} />

        <View style={styles.rowRev}>
          <ClubCrest
            clubId={club.id}
            shortName={club.shortName}
            primaryColor={club.primaryColor}
            secondaryColor={club.secondaryColor}
            accentColor={club.accentColor}
            size={isFeatured ? 58 : 46}
          />
          <View style={{ flex: 1, alignItems: en ? "flex-start" : "flex-end", marginRight: 10 }}>
            <View style={styles.nameRow}>
              <View style={styles.ovrBadge}>
                <Text style={styles.ovrText}>{ovr} OVR</Text>
              </View>
              <Text style={[styles.clubName, isFeatured && { fontSize: 16.5 }]}>{clubLabel(club)}</Text>
            </View>

            {/* Line Ratings Mini Pills */}
            <View style={styles.linePills}>
              <Text style={[styles.linePill, { color: "#38BDF8" }]}>🛡️ {def}</Text>
              <Text style={[styles.linePill, { color: "#34D399" }]}>🧠 {mid}</Text>
              <Text style={[styles.linePill, { color: "#FB7185" }]}>⚔️ {atk}</Text>
            </View>

            <Text style={styles.clubSub} numberOfLines={1}>
              🏟️ {club.stadiumNameAr} · 👔 {club.coach.name}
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
    <LinearGradient colors={["#050811", "#0B1626"]} style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backText}>✕ {t.clubSelect.back}</Text>
        </TouchableOpacity>
        <View style={{ alignItems: en ? "flex-start" : "flex-end" }}>
          <Text style={styles.headerTitle}>{t.clubSelect.title}</Text>
          <Text style={styles.headerSub}>
            {meta.flag} {leagueLabel(meta)} · {meta.clubCount} {L("نادياً", "Clubs")}
          </Text>
        </View>
      </View>

      {/* 8-League European Switcher Bar */}
      <View style={styles.leagueBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.leagueBar}
        >
          {LEAGUES.map((lg) => {
            const active = lg.id === leagueId;
            return (
              <TouchableOpacity
                key={lg.id}
                activeOpacity={0.85}
                onPress={() => handleChangeLeague(lg.id)}
                style={[styles.leagueTab, active && styles.leagueTabActive]}
              >
                <Text style={styles.leagueFlag}>{lg.flag}</Text>
                <Text style={[styles.leagueName, active && styles.leagueNameActive]}>
                  {leagueLabel(lg, true)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Create Your Own Club Studio Banner */}
        <TouchableOpacity activeOpacity={0.9} onPress={() => setCreateOpen(true)}>
          <LinearGradient
            colors={["#1E1B4B", "#0F172A"]}
            style={{
              borderRadius: 16,
              padding: 13,
              borderWidth: 1.5,
              borderColor: "#38BDF8",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View style={{ backgroundColor: "#38BDF8", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 }}>
              <Text style={{ color: "#082F49", fontWeight: "900", fontSize: 11.5 }}>{L("تأسيس ◀", "Create ▶")}</Text>
            </View>
            <View style={{ flex: 1, alignItems: en ? "flex-start" : "flex-end", marginLeft: 10 }}>
              <Text style={{ color: "#7DD3FC", fontWeight: "900", fontSize: 14 }}>
                {L("🏗️ أسّس ناديك الخاص (Create Your Club)", "🏗️ Create Your Own Club")}
              </Text>
              <Text style={{ color: "#CBD5E1", fontWeight: "700", fontSize: 10.5, marginTop: 2 }}>
                {L("اختر الاسم، الألوان، الشعار، الملعب، وابدأ من الصفر!", "Pick name, colors, crest, stadium & start from scratch!")}
              </Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>

        <Text style={[styles.sectionTitle, en && { textAlign: "left" }]}>
          👑 {t.clubSelect.featured} ({leagueLabel(meta, true)})
        </Text>
        {featured.map((c) => renderClubCard(c, true))}

        <Text style={[styles.sectionTitle, en && { textAlign: "left" }, { marginTop: 10 }]}>
          {meta.flag} {t.clubSelect.allClubs} ({rest.length})
        </Text>
        {rest.map((c) => renderClubCard(c, false))}
      </ScrollView>

      <CreateClubModal
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={(opts) => {
          setCreateOpen(false);
          onCreateCustomClub(opts);
        }}
      />

      {/* Sticky Luxury Confirm Bar */}
      <View style={styles.footer}>
        <TouchableOpacity activeOpacity={0.9} onPress={() => onSelectClub(leagueId, selectedClub.id)}>
          <LinearGradient colors={["#FDE047", "#F5C451", "#D97706"]} style={styles.confirmBtn}>
            <View style={{ flexDirection: en ? "row" : "row-reverse", alignItems: "center", gap: 10 }}>
              <ClubCrest
                clubId={selectedClub.id}
                shortName={selectedClub.shortName}
                primaryColor={selectedClub.primaryColor}
                secondaryColor={selectedClub.secondaryColor}
                accentColor={selectedClub.accentColor}
                size={28}
              />
              <Text style={styles.confirmBtnText}>
                👑 {t.clubSelect.startBtn}: {clubLabel(selectedClub)}
              </Text>
            </View>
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
    paddingVertical: 11,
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
  leagueBarWrap: {
    backgroundColor: "rgba(9,14,26,0.95)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(245,196,81,0.18)",
  },
  leagueBar: {
    flexDirection: "row",
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  leagueTab: {
    minWidth: 74,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    borderRadius: 11,
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    gap: 2,
  },
  leagueTabActive: {
    backgroundColor: "rgba(245,196,81,0.2)",
    borderColor: "#F5C451",
  },
  leagueFlag: { fontSize: 16 },
  leagueName: { color: "#94A3B8", fontWeight: "800", fontSize: 10 },
  leagueNameActive: { color: "#FDE68A", fontWeight: "900" },
  scroll: { padding: 14, gap: 10, paddingBottom: 24 },
  sectionTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 13.5, textAlign: "right", marginBottom: 2 },
  clubCard: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 17,
    padding: 12,
    paddingRight: 15,
    borderWidth: 1.2,
    borderColor: "rgba(148,163,184,0.2)",
    overflow: "hidden",
  },
  clubEdge: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 0,
    width: 4,
  },
  featuredCard: {
    backgroundColor: "rgba(20,28,48,0.96)",
    borderColor: "rgba(245,196,81,0.38)",
    paddingVertical: 13,
  },
  clubCardActive: {
    borderColor: "#F5C451",
    borderWidth: 2,
    backgroundColor: "rgba(38,29,12,0.95)",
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
  linePills: {
    flexDirection: "row",
    gap: 8,
    marginTop: 3,
  },
  linePill: { fontWeight: "900", fontSize: 10 },
  clubSub: { color: "#CBD5E1", fontSize: 10.5, fontWeight: "700", marginTop: 3, textAlign: "right" },
  starsLine: { color: "#94A3B8", fontSize: 10, fontWeight: "700", marginTop: 2, textAlign: "right" },
  budgetCol: { alignItems: "center", minWidth: 62 },
  budgetLabel: { color: "#94A3B8", fontSize: 9.5, fontWeight: "700" },
  budgetVal: { color: "#F5C451", fontSize: 13.5, fontWeight: "900", marginTop: 2 },
  footer: {
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(245,196,81,0.22)",
    backgroundColor: "#070B14",
  },
  confirmBtn: {
    borderRadius: 15,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#FEF08A",
  },
  confirmBtnText: { color: "#090B10", fontWeight: "900", fontSize: 15 },
});
