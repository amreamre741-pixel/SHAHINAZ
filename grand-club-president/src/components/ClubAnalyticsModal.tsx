import React, { useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import ClubCrest from "./ClubCrest";
import PlayerAvatar from "./PlayerAvatar";
import {
  formatSeasonDate,
  getAllClubMap,
  getClubMatchAnalytics,
} from "../engine/gameEngine";
import { formatPlayerName } from "../utils/playerNames";
import type { CareerState, MatchCompetition, MatchFixture } from "../types/game";

interface ClubAnalyticsModalProps {
  visible: boolean;
  career: CareerState;
  onClose: () => void;
}

const COMP_META: Record<MatchCompetition, { label: string; color: string }> = {
  league: { label: "🏆 الدوري", color: "#F5C451" },
  cup: { label: "🏅 الكأس", color: "#38BDF8" },
  ucl: { label: "🌟 الأبطال", color: "#818CF8" },
  uel: { label: "🟠 الأوروبي", color: "#FB923C" },
  super_cup: { label: "⚡ السوبر", color: "#FACC15" },
  euro_super: { label: "⚡ السوبر الأوروبي", color: "#A78BFA" },
  cwc: { label: "🌍 المونديال", color: "#34D399" },
};

export default function ClubAnalyticsModal({
  visible,
  career,
  onClose,
}: ClubAnalyticsModalProps) {
  const [tab, setTab] = useState<"upcoming" | "results" | "stats">("upcoming");
  if (!visible) return null;

  const club = career.clubs.find((c) => c.id === career.userClubId)!;
  const clubMap = getAllClubMap(career);
  const stats = getClubMatchAnalytics(career);

  const activePlayers = club.players.filter((p) => !p.onLoanTo);
  const topScorer = activePlayers.slice().sort((a, b) => b.goals - a.goals || b.ovr - a.ovr)[0];
  const topAssister = activePlayers.slice().sort((a, b) => b.assists - a.assists || b.ovr - a.ovr)[0];
  const mvpPlayer = activePlayers.slice().sort((a, b) => b.ovr - a.ovr)[0];

  const renderFixtureRow = (fx: MatchFixture, isPast: boolean) => {
    const isHome = fx.homeId === club.id;
    const oppId = isHome ? fx.awayId : fx.homeId;
    const opp = clubMap.get(oppId);
    const comp = COMP_META[fx.competition] || { label: fx.competition, color: "#CBD5E1" };

    let resBadge: { text: string; bg: string; fg: string } | null = null;
    if (isPast) {
      const myG = isHome ? (fx.homeGoals ?? 0) : (fx.awayGoals ?? 0);
      const oppG = isHome ? (fx.awayGoals ?? 0) : (fx.homeGoals ?? 0);
      const isWin = myG > oppG || (myG === oppG && fx.penaltiesWinnerId === club.id);
      const isLoss = myG < oppG || (myG === oppG && Boolean(fx.penaltiesWinnerId && fx.penaltiesWinnerId !== club.id));
      resBadge = isWin
        ? { text: `${myG} - ${oppG}`, bg: "#34D399", fg: "#052E16" }
        : isLoss
        ? { text: `${myG} - ${oppG}`, bg: "#F43F5E", fg: "#FFFFFF" }
        : { text: `${myG} - ${oppG}`, bg: "#F59E0B", fg: "#090B10" };
    }

    return (
      <View key={fx.id} style={styles.fxRow}>
        {isPast && resBadge ? (
          <View style={[styles.scorePill, { backgroundColor: resBadge.bg }]}>
            <Text style={[styles.scorePillTxt, { color: resBadge.fg }]}>{resBadge.text}</Text>
          </View>
        ) : (
          <View style={styles.dateBadge}>
            <Text style={styles.dateBadgeTxt}>{formatSeasonDate(career.season, fx.dayOfSeason)}</Text>
            <Text style={styles.haTxt}>{isHome ? "🏠 أرضك" : "✈️ خارج"}</Text>
          </View>
        )}

        <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={[styles.compTag, { color: comp.color }]}>
              {fx.roundLabel || comp.label}
            </Text>
            <Text style={styles.oppName} numberOfLines={1}>
              {opp?.nameAr || oppId}
            </Text>
          </View>
          <Text style={styles.fxSub}>
            {isPast
              ? `${formatSeasonDate(career.season, fx.dayOfSeason)} · ${isHome ? "🏠 أرضك" : "✈️ خارج"}${
                  fx.penaltiesWinnerId ? " · ترجيح" : ""
                }`
              : `الجولة ${fx.round} · ${comp.label}`}
          </Text>
        </View>

        {opp && (
          <ClubCrest
            clubId={opp.id}
            shortName={opp.shortName}
            primaryColor={opp.primaryColor}
            secondaryColor={opp.secondaryColor}
            accentColor={opp.accentColor}
            size={34}
          />
        )}
      </View>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <LinearGradient colors={["#0F172A", "#0B1222", "#070B14"]} style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeTxt}>✕</Text>
            </TouchableOpacity>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.title}>📅 جدول المباريات والإحصائيات</Text>
              <Text style={styles.sub}>
                {club.nameAr} · موسم {career.season}/{career.season + 1}
              </Text>
            </View>
          </View>

          {/* Streak & Recent Form Banner */}
          <View style={styles.formBanner}>
            <View style={styles.formPills}>
              {stats.recentForm.length === 0 ? (
                <Text style={styles.mutedTxt}>لم تُلعب مباريات بعد</Text>
              ) : (
                stats.recentForm.map((r, i) => (
                  <View
                    key={i}
                    style={[
                      styles.fPill,
                      {
                        backgroundColor:
                          r === "W" ? "#34D399" : r === "D" ? "#F59E0B" : "#F43F5E",
                      },
                    ]}
                  >
                    <Text style={styles.fPillTxt}>{r}</Text>
                  </View>
                ))
              )}
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.streakTitle}>
                {stats.winStreak >= 2
                  ? `🔥 ${stats.winStreak} انتصارات متتالية`
                  : stats.unbeatenStreak >= 3
                  ? `🛡️ ${stats.unbeatenStreak} مباريات بلا هزيمة`
                  : "📊 آخر 5 مباريات"}
              </Text>
              <Text style={styles.streakSub}>
                أطول سلسلة انتصارات بالموسم: {stats.bestWinStreak}
              </Text>
            </View>
          </View>

          {/* 3 Sub-Tabs */}
          <View style={styles.tabRow}>
            <TouchableOpacity
              onPress={() => setTab("stats")}
              style={[styles.tabBtn, tab === "stats" && styles.tabBtnActive]}
            >
              <Text style={[styles.tabTxt, tab === "stats" && styles.tabTxtActive]}>
                📊 الإحصائيات
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setTab("results")}
              style={[styles.tabBtn, tab === "results" && styles.tabBtnActive]}
            >
              <Text style={[styles.tabTxt, tab === "results" && styles.tabTxtActive]}>
                ✅ السابقة ({stats.pastFixtures.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setTab("upcoming")}
              style={[styles.tabBtn, tab === "upcoming" && styles.tabBtnActive]}
            >
              <Text style={[styles.tabTxt, tab === "upcoming" && styles.tabTxtActive]}>
                📅 القادمة ({stats.upcomingFixtures.length})
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ gap: 8, paddingBottom: 10 }} showsVerticalScrollIndicator={false}>
            {tab === "upcoming" && (
              stats.upcomingFixtures.length === 0 ? (
                <Text style={styles.emptyTxt}>انتهت جميع مباريات هذا الموسم 🏆</Text>
              ) : (
                stats.upcomingFixtures.slice(0, 25).map((fx) => renderFixtureRow(fx, false))
              )
            )}

            {tab === "results" && (
              stats.pastFixtures.length === 0 ? (
                <Text style={styles.emptyTxt}>لم تُلعب أي مباراة بعد هذا الموسم.</Text>
              ) : (
                stats.pastFixtures.slice(0, 30).map((fx) => renderFixtureRow(fx, true))
              )
            )}

            {tab === "stats" && (
              <View style={{ gap: 10 }}>
                {/* Season Numbers Grid */}
                <View style={styles.kpiGrid}>
                  <View style={styles.kpiBox}>
                    <Text style={[styles.kpiVal, { color: "#34D399" }]}>{stats.winRatePct}%</Text>
                    <Text style={styles.kpiLbl}>نسبة الفوز</Text>
                  </View>
                  <View style={styles.kpiBox}>
                    <Text style={styles.kpiVal}>
                      {stats.wins}ف · {stats.draws}ت · {stats.losses}خ
                    </Text>
                    <Text style={styles.kpiLbl}>السجل ({stats.playedCount})</Text>
                  </View>
                  <View style={styles.kpiBox}>
                    <Text style={[styles.kpiVal, { color: "#F5C451" }]}>
                      {stats.goalsFor} / {stats.goalsAgainst}
                    </Text>
                    <Text style={styles.kpiLbl}>أهداف له / عليه</Text>
                  </View>
                  <View style={styles.kpiBox}>
                    <Text style={[styles.kpiVal, { color: "#38BDF8" }]}>🧤 {stats.cleanSheets}</Text>
                    <Text style={styles.kpiLbl}>شباك نظيفة</Text>
                  </View>
                </View>

                {/* Line Ratings */}
                <View style={styles.cardBox}>
                  <Text style={styles.secTitle}>⚡ تقييم خطوط الفريق</Text>
                  {[
                    { label: "⚔️ الهجوم", val: stats.lineRatings.atk, color: "#F43F5E" },
                    { label: "🧠 خط الوسط", val: stats.lineRatings.mid, color: "#34D399" },
                    { label: "🛡️ خط الدفاع", val: stats.lineRatings.def, color: "#38BDF8" },
                    { label: "🧤 حراسة المرمى", val: stats.lineRatings.gk, color: "#F59E0B" },
                  ].map((line) => (
                    <View key={line.label} style={{ gap: 4 }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                        <Text style={[styles.lineVal, { color: line.color }]}>{line.val} OVR</Text>
                        <Text style={styles.lineLbl}>{line.label}</Text>
                      </View>
                      <View style={styles.barTrack}>
                        <View
                          style={[
                            styles.barFill,
                            { width: `${Math.min(100, line.val)}%`, backgroundColor: line.color },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                </View>

                {/* Team Leaders */}
                <View style={styles.cardBox}>
                  <Text style={styles.secTitle}>⭐ نجوم الفريق هذا الموسم</Text>
                  {[
                    { title: "⚽ هدّاف الفريق", pl: topScorer, stat: `${topScorer?.goals ?? 0} هدفاً` },
                    { title: "🎯 أفضل صانع ألعاب", pl: topAssister, stat: `${topAssister?.assists ?? 0} أسيست` },
                    { title: "👑 أعلى تقييم", pl: mvpPlayer, stat: `${mvpPlayer?.ovr ?? 0} OVR` },
                  ].map((item) =>
                    item.pl ? (
                      <View key={item.title} style={styles.leaderRow}>
                        <Text style={styles.leaderStat}>{item.stat}</Text>
                        <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 10 }}>
                          <Text style={styles.leaderName}>{formatPlayerName(item.pl.name)}</Text>
                          <Text style={styles.leaderTitle}>{item.title}</Text>
                        </View>
                        <PlayerAvatar
                          name={item.pl.name}
                          nationality={item.pl.nationality}
                          ovr={item.pl.ovr}
                          jerseyColor={club.primaryColor}
                          jerseyAccent={club.accentColor}
                          size={34}
                        />
                      </View>
                    ) : null
                  )}
                </View>
              </View>
            )}
          </ScrollView>
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(3,7,18,0.86)",
    justifyContent: "center",
    padding: 12,
  },
  sheet: {
    borderRadius: 22,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "rgba(245,196,81,0.55)",
    maxHeight: "90%",
    gap: 10,
  },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.09)",
    alignItems: "center",
    justifyContent: "center",
  },
  closeTxt: { color: "#CBD5E1", fontWeight: "900", fontSize: 13 },
  title: { color: "#FDE68A", fontWeight: "900", fontSize: 15.5 },
  sub: { color: "#94A3B8", fontWeight: "700", fontSize: 11 },
  formBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 13,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
  },
  formPills: { flexDirection: "row", gap: 4 },
  fPill: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  fPillTxt: { color: "#090B10", fontWeight: "900", fontSize: 10.5 },
  mutedTxt: { color: "#64748B", fontWeight: "700", fontSize: 11 },
  streakTitle: { color: "#FFFFFF", fontWeight: "900", fontSize: 12 },
  streakSub: { color: "#94A3B8", fontWeight: "700", fontSize: 10 },
  tabRow: { flexDirection: "row", gap: 6 },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "rgba(30,41,59,0.8)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
  },
  tabBtnActive: { backgroundColor: "rgba(245,196,81,0.2)", borderColor: "#F5C451" },
  tabTxt: { color: "#94A3B8", fontWeight: "800", fontSize: 11 },
  tabTxtActive: { color: "#FDE68A", fontWeight: "900" },
  fxRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(15,23,42,0.9)",
    borderRadius: 12,
    padding: 9,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  scorePill: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minWidth: 54,
    alignItems: "center",
  },
  scorePillTxt: { fontWeight: "900", fontSize: 12 },
  dateBadge: {
    backgroundColor: "rgba(30,41,59,0.85)",
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 4,
    alignItems: "center",
    minWidth: 70,
  },
  dateBadgeTxt: { color: "#E2E8F0", fontWeight: "800", fontSize: 9.5 },
  haTxt: { color: "#94A3B8", fontWeight: "700", fontSize: 9 },
  compTag: { fontWeight: "900", fontSize: 9.5 },
  oppName: { color: "#FFFFFF", fontWeight: "900", fontSize: 13 },
  fxSub: { color: "#94A3B8", fontWeight: "700", fontSize: 10, marginTop: 2 },
  emptyTxt: { color: "#94A3B8", fontWeight: "800", fontSize: 12, textAlign: "center", paddingVertical: 20 },
  kpiGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 8,
  },
  kpiBox: {
    width: "48.8%",
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    gap: 2,
  },
  kpiVal: { color: "#FFFFFF", fontWeight: "900", fontSize: 14.5 },
  kpiLbl: { color: "#94A3B8", fontWeight: "700", fontSize: 10 },
  cardBox: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 8,
  },
  secTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 12.5, textAlign: "right" },
  lineLbl: { color: "#E2E8F0", fontWeight: "800", fontSize: 11 },
  lineVal: { fontWeight: "900", fontSize: 11.5 },
  barTrack: {
    height: 6,
    borderRadius: 99,
    backgroundColor: "rgba(148,163,184,0.2)",
    overflow: "hidden",
  },
  barFill: { height: "100%", borderRadius: 99 },
  leaderRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(7,11,20,0.65)",
    borderRadius: 10,
    padding: 8,
  },
  leaderStat: { color: "#34D399", fontWeight: "900", fontSize: 12 },
  leaderName: { color: "#FFFFFF", fontWeight: "900", fontSize: 12.5 },
  leaderTitle: { color: "#94A3B8", fontWeight: "700", fontSize: 10 },
});
