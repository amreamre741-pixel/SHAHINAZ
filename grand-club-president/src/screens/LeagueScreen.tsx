import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import ClubCrest from "../components/ClubCrest";
import { getLeagueMeta } from "../data/leagues";
import { formatMoneyM, getAllClubMap } from "../engine/gameEngine";
import type { CareerState, MatchFixture } from "../types/game";

interface LeagueScreenProps {
  career: CareerState;
}

type LeagueSubTab = "league" | "cups" | "europe" | "trophies";

export default function LeagueScreen({ career }: LeagueScreenProps) {
  const [subTab, setSubTab] = useState<LeagueSubTab>("league");
  const meta = getLeagueMeta(career.leagueId || "la_liga");
  const clubMap = getAllClubMap(career);

  const cupFixtures = career.fixtures
    .filter((f) => f.competition === "cup")
    .sort((a, b) => b.round - a.round);
  const superFixtures = career.fixtures.filter(
    (f) => f.competition === "super_cup" || f.competition === "euro_super"
  );
  const uclKoFixtures = career.fixtures
    .filter((f) => f.competition === "ucl" && !f.groupName)
    .sort((a, b) => b.round - a.round);
  const uelFixtures = career.fixtures
    .filter((f) => f.competition === "uel")
    .sort((a, b) => b.round - a.round);
  const cwcFixtures = career.fixtures
    .filter((f) => f.competition === "cwc")
    .sort((a, b) => b.round - a.round);

  const topScorers = career.clubs
    .flatMap((c) => c.players.map((p) => ({ player: p, club: c })))
    .sort((a, b) => b.player.goals - a.player.goals || b.player.ovr - a.player.ovr)
    .slice(0, 12);

  const renderFixtureRow = (fx: MatchFixture) => {
    const h = clubMap.get(fx.homeId);
    const a = clubMap.get(fx.awayId);
    if (!h || !a) return null;
    const involvesUser = h.id === career.userClubId || a.id === career.userClubId;
    return (
      <View key={fx.id} style={[styles.cupRow, involvesUser && styles.trUser]}>
        <Text style={styles.cupRoundTag}>{fx.roundLabel || `الدور ${fx.round}`}</Text>
        <View style={styles.cupMatchLine}>
          <View style={styles.teamSide}>
            <Text style={styles.cupTeam} numberOfLines={1}>{a.nameAr}</Text>
            <ClubCrest clubId={a.id} shortName={a.shortName} primaryColor={a.primaryColor} secondaryColor={a.secondaryColor} accentColor={a.accentColor} size={20} />
          </View>
          <Text style={styles.cupScore}>
            {fx.played ? `${fx.awayGoals} - ${fx.homeGoals}` : "VS"}
          </Text>
          <View style={styles.teamSide}>
            <ClubCrest clubId={h.id} shortName={h.shortName} primaryColor={h.primaryColor} secondaryColor={h.secondaryColor} accentColor={h.accentColor} size={20} />
            <Text style={styles.cupTeam} numberOfLines={1}>{h.nameAr}</Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* 4 Competition Sub-Tabs */}
      <View style={styles.segRow}>
        {[
          { id: "trophies" as const, label: "🏛️ الكؤوس" },
          { id: "europe" as const, label: "🌟 أوروبا" },
          { id: "cups" as const, label: "🏅 الكأس" },
          { id: "league" as const, label: `${meta.flag} الدوري` },
        ].map((tb) => {
          const active = subTab === tb.id;
          return (
            <TouchableOpacity
              key={tb.id}
              onPress={() => setSubTab(tb.id)}
              style={[styles.segBtn, active && styles.segBtnActive]}
            >
              <Text style={[styles.segText, active && styles.segTextActive]}>{tb.label}</Text>
            </TouchableOpacity>
          );
        })}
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

      {/* TAB 1: DOMESTIC LEAGUE TABLE */}
      {subTab === "league" && (
        <View style={styles.tableCard}>
          <View style={styles.legendRow}>
            <Text style={[styles.legendTxt, { color: "#F87171" }]}>● هبوط</Text>
            <Text style={[styles.legendTxt, { color: "#FB923C" }]}>● الدوري الأوروبي (5-6)</Text>
            <Text style={[styles.legendTxt, { color: "#38BDF8" }]}>● دوري الأبطال (1-4)</Text>
          </View>
          <View style={styles.tableHeader}>
            <Text style={[styles.th, { width: 32 }]}>نقاط</Text>
            <Text style={[styles.th, { width: 34 }]}>فارق</Text>
            <Text style={[styles.th, { width: 28 }]}>ف</Text>
            <Text style={[styles.th, { width: 28 }]}>ل</Text>
            <Text style={[styles.th, { flex: 1, textAlign: "right" }]}>النادي</Text>
            <Text style={[styles.th, { width: 24 }]}>#</Text>
          </View>

          {career.table.map((row, idx) => {
            const c = clubMap.get(row.clubId);
            if (!c) return null;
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
                  <ClubCrest clubId={c.id} shortName={c.shortName} primaryColor={c.primaryColor} secondaryColor={c.secondaryColor} accentColor={c.accentColor} size={22} />
                </View>
                <Text
                  style={[
                    styles.rankTxt,
                    idx === 0 && { color: "#F5C451" },
                    idx > 0 && idx < 4 && { color: "#38BDF8" },
                    idx >= 4 && idx < 6 && { color: "#FB923C" },
                    idx >= career.clubs.length - 3 && { color: "#F87171" },
                  ]}
                >
                  {idx + 1}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      {/* TAB 2: DOMESTIC CUP + SUPER CUPS */}
      {subTab === "cups" && (
        <View style={{ gap: 8 }}>
          <Text style={styles.secTitle}>⚡ بطولات السوبر (المحلي والأوروبي)</Text>
          {superFixtures.map(renderFixtureRow)}

          <Text style={[styles.secTitle, { marginTop: 6 }]}>🏅 {meta.cupNameAr}</Text>
          {career.cupWinnerId && (
            <View style={styles.champBanner}>
              <Text style={styles.champText}>
                🏆 بطل {meta.cupNameAr}: {clubMap.get(career.cupWinnerId)?.nameAr}
              </Text>
            </View>
          )}
          {cupFixtures.map(renderFixtureRow)}
        </View>
      )}

      {/* TAB 3: UEFA CHAMPIONS LEAGUE + EUROPA LEAGUE */}
      {subTab === "europe" && (
        <View style={{ gap: 10 }}>
          <Text style={styles.secTitle}>🌟 دوري أبطال أوروبا (16 عملاقاً · الجائزة €85M)</Text>
          {career.uclWinnerId && (
            <View style={styles.champBanner}>
              <Text style={styles.champText}>
                👑 بطل دوري أبطال أوروبا: {clubMap.get(career.uclWinnerId)?.nameAr}
              </Text>
            </View>
          )}

          {uclKoFixtures.length > 0 && (
            <View style={{ gap: 7 }}>
              <Text style={styles.subSecTitle}>الأدوار الإقصائية</Text>
              {uclKoFixtures.map(renderFixtureRow)}
            </View>
          )}

          {(career.uclGroups || []).map((grp) => (
            <View key={grp.name} style={styles.tableCard}>
              <Text style={styles.groupTitle}>المجموعة {grp.name}</Text>
              {grp.rows.map((r, i) => {
                const c = clubMap.get(r.clubId);
                if (!c) return null;
                const isUser = c.id === career.userClubId;
                return (
                  <View key={r.clubId} style={[styles.tr, isUser && styles.trUser]}>
                    <Text style={[styles.tdPts, { width: 30 }]}>{r.points}</Text>
                    <Text style={[styles.td, { width: 26 }]}>{r.played}</Text>
                    <View style={styles.clubCell}>
                      <Text style={[styles.clubTxt, isUser && { color: "#FDE68A" }]} numberOfLines={1}>
                        {c.nameAr}
                      </Text>
                      <ClubCrest clubId={c.id} shortName={c.shortName} primaryColor={c.primaryColor} secondaryColor={c.secondaryColor} accentColor={c.accentColor} size={20} />
                    </View>
                    <Text style={[styles.rankTxt, i < 2 && { color: "#34D399" }]}>{i + 1}</Text>
                  </View>
                );
              })}
            </View>
          ))}

          <Text style={[styles.secTitle, { marginTop: 6 }]}>🔥 الدوري الأوروبي (الجائزة €35M)</Text>
          {career.uelWinnerId && (
            <View style={styles.champBanner}>
              <Text style={styles.champText}>
                🔥 بطل الدوري الأوروبي: {clubMap.get(career.uelWinnerId)?.nameAr}
              </Text>
            </View>
          )}
          {uelFixtures.map(renderFixtureRow)}

          <Text style={[styles.secTitle, { marginTop: 6 }]}>🌍 كأس العالم للأندية (الجائزة €50M)</Text>
          {career.cwcWinnerId && (
            <View style={styles.champBanner}>
              <Text style={styles.champText}>
                🌍👑 بطل العالم للأندية: {clubMap.get(career.cwcWinnerId)?.nameAr}
              </Text>
            </View>
          )}
          {cwcFixtures.length === 0 ? (
            <View style={styles.tableCard}>
              <Text style={styles.emptyTxt}>تنطلق في نهاية الموسم بمشاركة أبطال أوروبا والهلال وفلامنغو 🌍</Text>
            </View>
          ) : (
            cwcFixtures.map(renderFixtureRow)
          )}
        </View>
      )}

      {/* TAB 4: TROPHY CABINET + TOP SCORERS + BALLON D'OR */}
      {subTab === "trophies" && (
        <View style={{ gap: 10 }}>
          <Text style={styles.secTitle}>🏛️ خزينة كؤوس الرئيس</Text>
          <View style={styles.trophyGrid}>
            {[
              { em: "🏆", title: "الدوري", val: career.trophiesLeague || 0 },
              { em: "🌟", title: "دوري الأبطال", val: career.trophiesUcl || 0 },
              { em: "🌍", title: "كأس العالم", val: career.trophiesCwc || 0 },
              { em: "🔥", title: "اليوروبا ليغ", val: career.trophiesUel || 0 },
              { em: "🏅", title: "الكأس المحلية", val: career.trophiesCup || 0 },
              { em: "⚡", title: "السوبر", val: (career.trophiesSuperCup || 0) + (career.trophiesEuroSuper || 0) },
            ].map((tr) => (
              <View key={tr.title} style={styles.trophyBox}>
                <Text style={{ fontSize: 22 }}>{tr.em}</Text>
                <Text style={styles.trophyNum}>{tr.val}</Text>
                <Text style={styles.trophyLbl}>{tr.title}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.secTitle}>⚽ هدّافو {meta.nameAr}</Text>
          <View style={styles.tableCard}>
            {topScorers.map(({ player, club }, idx) => (
              <View key={player.id} style={[styles.tr, club.id === career.userClubId && styles.trUser]}>
                <Text style={[styles.tdPts, { width: 42, color: "#34D399" }]}>{player.goals} ⚽</Text>
                <View style={{ flex: 1, alignItems: "flex-end", marginRight: 8 }}>
                  <Text style={styles.clubTxt}>{player.name}</Text>
                  <Text style={{ color: "#94A3B8", fontSize: 10, fontWeight: "700" }}>{club.nameAr}</Text>
                </View>
                <Text style={[styles.rankTxt, idx === 0 && { color: "#F5C451" }]}>{idx + 1}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.secTitle}>🏅 سجل الكرة الذهبية (Ballon d'Or)</Text>
          {(!career.ballonDorHistory || career.ballonDorHistory.length === 0) ? (
            <View style={styles.tableCard}>
              <Text style={styles.emptyTxt}>تُمنح جائزة الكرة الذهبية في نهاية كل موسم 🏆</Text>
            </View>
          ) : (
            career.ballonDorHistory.map((b) => (
              <View key={b.season} style={styles.champBanner}>
                <Text style={styles.champText}>
                  🏅 {b.season}/{b.season + 1}: {b.playerName} ({b.clubName}) · {b.goals} هدفاً
                </Text>
              </View>
            ))
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 12, gap: 10, paddingBottom: 28 },
  segRow: { flexDirection: "row", gap: 6 },
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: "rgba(15,23,42,0.92)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
  },
  segBtnActive: { backgroundColor: "rgba(245,196,81,0.18)", borderColor: "#F5C451" },
  segText: { color: "#94A3B8", fontWeight: "800", fontSize: 11 },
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
  legendRow: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 4, paddingBottom: 6 },
  legendTxt: { fontSize: 9.5, fontWeight: "800" },
  secTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 13.5, textAlign: "right" },
  subSecTitle: { color: "#38BDF8", fontWeight: "800", fontSize: 11.5, textAlign: "right" },
  groupTitle: { color: "#38BDF8", fontWeight: "900", fontSize: 12, textAlign: "right", paddingBottom: 5 },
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
  trUser: { backgroundColor: "rgba(245,196,81,0.14)", borderRadius: 8 },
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
    padding: 11,
    alignItems: "center",
  },
  champText: { color: "#FDE68A", fontWeight: "900", fontSize: 13, textAlign: "center" },
  cupRow: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 5,
  },
  cupRoundTag: { color: "#F5C451", fontWeight: "800", fontSize: 10.5, textAlign: "right" },
  cupMatchLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  teamSide: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, width: "40%" },
  cupTeam: { color: "#FFFFFF", fontWeight: "800", fontSize: 11.5, flexShrink: 1 },
  cupScore: { color: "#34D399", fontWeight: "900", fontSize: 13.5 },
  trophyGrid: { flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 },
  trophyBox: {
    width: "31.5%",
    backgroundColor: "rgba(15,23,42,0.92)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.3)",
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: "center",
    gap: 2,
  },
  trophyNum: { color: "#FDE68A", fontWeight: "900", fontSize: 18 },
  trophyLbl: { color: "#CBD5E1", fontWeight: "800", fontSize: 10, textAlign: "center" },
  emptyTxt: { color: "#94A3B8", fontWeight: "700", fontSize: 12, textAlign: "center", padding: 10 },
});
