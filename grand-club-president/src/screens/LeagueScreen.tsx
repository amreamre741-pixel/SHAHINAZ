import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import ClubCrest from "../components/ClubCrest";
import { getLeagueMeta } from "../data/leagues";
import { ACHIEVEMENT_CATALOG, formatMoneyM, getAllClubMap, getMergedClubLegends, getPresidentRank } from "../engine/gameEngine";
import { formatPlayerName } from "../utils/playerNames";
import { getExactRole } from "../utils/playerRoles";
import { clubLabel, L, useLocale } from "../i18n";
import type { CareerState, CompScorerEntry, MatchCompetition, MatchFixture } from "../types/game";

interface LeagueScreenProps {
  career: CareerState;
}

type LeagueSubTab = "league" | "cups" | "europe" | "trophies";

export default function LeagueScreen({ career }: LeagueScreenProps) {
  const [subTab, setSubTab] = useState<LeagueSubTab>("league");
  const [scorerComp, setScorerComp] = useState<MatchCompetition>("league");
  const [statMode, setStatMode] = useState<"goals" | "assists">("goals");
  const [legendMode, setLegendMode] = useState<"goals" | "assists" | "ga">("goals");
  const meta = getLeagueMeta(career.leagueId || "la_liga");
  const clubMap = getAllClubMap(career);
  const presRank = getPresidentRank(career);
  const clubLegends = getMergedClubLegends(career, legendMode);
  const totalGames = (career.careerWins || 0) + (career.careerDraws || 0) + (career.careerLosses || 0);
  const winRate = totalGames > 0 ? Math.round(((career.careerWins || 0) / totalGames) * 100) : 0;

  // Legend status detection: Active in user club | Departed (active elsewhere) | Retired
  const userClubObj = career.clubs.find((c) => c.id === career.userClubId);
  const userActiveNames = new Set((userClubObj?.players || []).map((p) => p.name));
  const otherActiveNames = new Set<string>();
  for (const c of career.clubs) {
    if (c.id === career.userClubId) continue;
    for (const p of c.players) otherActiveNames.add(p.name);
  }
  for (const ec of career.europeClubs || []) {
    if (ec.id === career.userClubId) continue;
    for (const p of ec.players) otherActiveNames.add(p.name);
  }
  for (const fa of career.freeAgents || []) otherActiveNames.add(fa.name);
  for (const tm of career.transferMarket || []) otherActiveNames.add(tm.name);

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

  const getCompScorers = (
    comp: MatchCompetition,
    limit = 10,
    mode: "goals" | "assists" = statMode
  ): CompScorerEntry[] => {
    const bucket = career.compScorers?.[comp];
    if (bucket && Object.keys(bucket).length > 0) {
      const list = Object.values(bucket)
        .filter((e) => (mode === "assists" ? (e.assists || 0) > 0 : e.goals > 0))
        .sort((a, b) =>
          mode === "assists"
            ? (b.assists || 0) - (a.assists || 0) || b.goals - a.goals
            : b.goals - a.goals || (b.assists || 0) - (a.assists || 0)
        )
        .slice(0, limit);
      if (list.length > 0 || comp !== "league") return list;
    }
    if (comp === "league") {
      return career.clubs
        .flatMap((c) =>
          c.players
            .filter((p) => (mode === "assists" ? p.assists > 0 : p.goals > 0))
            .map((p) => ({
              playerName: p.name,
              clubId: c.id,
              clubName: c.nameAr,
              goals: p.goals,
              assists: p.assists,
            }))
        )
        .sort((a, b) =>
          mode === "assists"
            ? (b.assists || 0) - (a.assists || 0) || b.goals - a.goals
            : b.goals - a.goals || (b.assists || 0) - (a.assists || 0)
        )
        .slice(0, limit);
    }
    return [];
  };

  const renderScorersTable = (entries: CompScorerEntry[], emptyMsg: string) => (
    <View style={styles.tableCard}>
      <View style={{ flexDirection: "row", gap: 6, marginBottom: 8 }}>
        <TouchableOpacity
          onPress={() => setStatMode("assists")}
          style={[
            styles.segBtn,
            { paddingVertical: 5 },
            statMode === "assists" && styles.segBtnActive,
          ]}
        >
          <Text style={[styles.segText, statMode === "assists" && styles.segTextActive]}>
            🎯 أفضل الممررين
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setStatMode("goals")}
          style={[
            styles.segBtn,
            { paddingVertical: 5 },
            statMode === "goals" && styles.segBtnActive,
          ]}
        >
          <Text style={[styles.segText, statMode === "goals" && styles.segTextActive]}>
            ⚽ الهدافون
          </Text>
        </TouchableOpacity>
      </View>
      {entries.length === 0 ? (
        <Text style={styles.emptyTxt}>
          {statMode === "assists"
            ? "تظهر قائمة أفضل الممررين مع تسجيل التمريرات الحاسمة في هذه البطولة 🎯"
            : emptyMsg}
        </Text>
      ) : (
        entries.map((entry, idx) => (
          <View
            key={`${entry.clubId}_${entry.playerName}`}
            style={[styles.tr, entry.clubId === career.userClubId && styles.trUser]}
          >
            <Text
              style={[
                styles.tdPts,
                { width: 52, color: statMode === "assists" ? "#38BDF8" : "#34D399" },
              ]}
            >
              {statMode === "assists" ? `${entry.assists || 0} 🎯` : `${entry.goals} ⚽`}
            </Text>
            <View style={{ flex: 1, alignItems: "flex-end", marginRight: 8 }}>
              <Text style={styles.clubTxt}>
                {idx === 0 ? "🥇 " : ""}{formatPlayerName(entry.playerName)}
              </Text>
              <Text style={{ color: "#94A3B8", fontSize: 10, fontWeight: "700" }}>{entry.clubName}</Text>
            </View>
            <Text style={[styles.rankTxt, idx === 0 && { color: "#F5C451" }]}>{idx + 1}</Text>
          </View>
        ))
      )}
    </View>
  );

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
          { id: "trophies" as const, label: L("🏛️ الأساطير", "🏛️ Legends") },
          { id: "europe" as const, label: L("🌟 أوروبا", "🌟 Europe") },
          { id: "cups" as const, label: L("🏅 الكأس", "🏅 Cups") },
          { id: "league" as const, label: `${meta.flag} ${L("الدوري", "League")}` },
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
          {L("المصاريف:", "Expenses:")} {formatMoneyM(career.totalExpenseM)}
        </Text>
        <Text style={[styles.finVal, { color: "#34D399" }]}>
          {L("المداخيل:", "Income:")} {formatMoneyM(career.totalIncomeM)}
        </Text>
      </View>

      {/* TAB 1: DOMESTIC LEAGUE TABLE */}
      {subTab === "league" && (
        <View style={styles.tableCard}>
          <View style={styles.legendRow}>
            <Text style={[styles.legendTxt, { color: "#F87171" }]}>{L("● هبوط", "● Relegation")}</Text>
            <Text style={[styles.legendTxt, { color: "#FB923C" }]}>{L("● الدوري الأوروبي (5-6)", "● Europa (5-6)")}</Text>
            <Text style={[styles.legendTxt, { color: "#38BDF8" }]}>{L("● دوري الأبطال (1-4)", "● UCL (1-4)")}</Text>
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

          <Text style={[styles.secTitle, { marginTop: 6 }]}>⚽ هدّافو {meta.cupNameAr}</Text>
          {renderScorersTable(
            getCompScorers("cup", 8),
            "تظهر قائمة هدّافي الكأس مع انطلاق المباريات ⚽"
          )}
        </View>
      )}

      {/* TAB 3: UEFA CHAMPIONS LEAGUE (LEAGUE PHASE) + EUROPA LEAGUE + CWC */}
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

          {(career.uclGroups || []).map((grp) => {
            const isLeaguePhase = grp.name === "LEAGUE";
            const qualCut = isLeaguePhase ? 8 : 2;
            return (
              <View key={grp.name} style={styles.tableCard}>
                <Text style={styles.groupTitle}>
                  {isLeaguePhase
                    ? "🌟 جدول دوري الأبطال · نظام الدوري الموحّد (8 جولات)"
                    : `المجموعة ${grp.name}`}
                </Text>
                {isLeaguePhase && (
                  <View style={styles.legendRow}>
                    <Text style={[styles.legendTxt, { color: "#F87171" }]}>● خروج (9-16)</Text>
                    <Text style={[styles.legendTxt, { color: "#34D399" }]}>● تأهل لربع النهائي (1-8)</Text>
                  </View>
                )}
                {isLeaguePhase && (
                  <View style={styles.tableHeader}>
                    <Text style={[styles.th, { width: 32 }]}>نقاط</Text>
                    <Text style={[styles.th, { width: 34 }]}>فارق</Text>
                    <Text style={[styles.th, { width: 26 }]}>ف</Text>
                    <Text style={[styles.th, { width: 26 }]}>ل</Text>
                    <Text style={[styles.th, { flex: 1, textAlign: "right" }]}>النادي</Text>
                    <Text style={[styles.th, { width: 24 }]}>#</Text>
                  </View>
                )}
                {grp.rows.map((r, i) => {
                  const c = clubMap.get(r.clubId);
                  if (!c) return null;
                  const isUser = c.id === career.userClubId;
                  const gd = r.gf - r.ga;
                  return (
                    <View key={r.clubId} style={[styles.tr, isUser && styles.trUser]}>
                      <Text style={[styles.tdPts, { width: isLeaguePhase ? 32 : 30 }]}>{r.points}</Text>
                      {isLeaguePhase && (
                        <>
                          <Text style={[styles.td, { width: 34 }]}>{gd > 0 ? `+${gd}` : gd}</Text>
                          <Text style={[styles.td, { width: 26 }]}>{r.won}</Text>
                        </>
                      )}
                      <Text style={[styles.td, { width: 26 }]}>{r.played}</Text>
                      <View style={styles.clubCell}>
                        <Text style={[styles.clubTxt, isUser && { color: "#FDE68A" }]} numberOfLines={1}>
                          {c.nameAr}
                        </Text>
                        <ClubCrest clubId={c.id} shortName={c.shortName} primaryColor={c.primaryColor} secondaryColor={c.secondaryColor} accentColor={c.accentColor} size={20} />
                      </View>
                      <Text
                        style={[
                          styles.rankTxt,
                          i < qualCut ? { color: "#34D399" } : isLeaguePhase ? { color: "#F87171" } : null,
                        ]}
                      >
                        {i + 1}
                      </Text>
                    </View>
                  );
                })}
              </View>
            );
          })}

          <Text style={styles.secTitle}>⚽ هدّافو دوري أبطال أوروبا</Text>
          {renderScorersTable(
            getCompScorers("ucl", 8),
            "تظهر قائمة هدّافي دوري الأبطال مع انطلاق المباريات 🌟"
          )}

          <Text style={[styles.secTitle, { marginTop: 6 }]}>🔥 الدوري الأوروبي (الجائزة €35M)</Text>
          {career.uelWinnerId && (
            <View style={styles.champBanner}>
              <Text style={styles.champText}>
                🔥 بطل الدوري الأوروبي: {clubMap.get(career.uelWinnerId)?.nameAr}
              </Text>
            </View>
          )}
          {uelFixtures.map(renderFixtureRow)}
          {getCompScorers("uel", 5).length > 0 && (
            <>
              <Text style={styles.subSecTitle}>⚽ هدّافو الدوري الأوروبي</Text>
              {renderScorersTable(getCompScorers("uel", 5), "")}
            </>
          )}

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
          {getCompScorers("cwc", 5).length > 0 && (
            <>
              <Text style={styles.subSecTitle}>⚽ هدّافو كأس العالم للأندية</Text>
              {renderScorersTable(getCompScorers("cwc", 5), "")}
            </>
          )}
        </View>
      )}

      {/* TAB 4: HALL OF FAME, PRESIDENT RANK, TROPHY CABINET, LEGENDS & SEASON HISTORY */}
      {subTab === "trophies" && (
        <View style={{ gap: 10 }}>
          {/* President Rank Prestige Card */}
          <View style={styles.rankCard}>
            <View style={styles.rankTop}>
              <View style={[styles.scorePill, { borderColor: presRank.badgeColor }]}>
                <Text style={[styles.scorePillText, { color: presRank.badgeColor }]}>
                  {presRank.score} نقطة
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.rankSub}>رتبة الرئيس (المستوى {presRank.level}/6)</Text>
                <Text style={[styles.rankTitle, { color: presRank.badgeColor }]}>
                  {presRank.titleAr}
                </Text>
              </View>
            </View>

            <View style={styles.rankBarTrack}>
              <View
                style={[
                  styles.rankBarFill,
                  { width: `${presRank.progressPct}%`, backgroundColor: presRank.badgeColor },
                ]}
              />
            </View>
            <Text style={styles.rankNextTxt}>
              {presRank.nextTitleAr
                ? `التقدم نحو «${presRank.nextTitleAr}»: ${presRank.progressPct}%`
                : "👑 بلغت أعلى رتبة تاريخية في كرة القدم!"}
            </Text>

            <View style={styles.careerStatsRow}>
              <View style={styles.cStatBox}>
                <Text style={styles.cStatVal}>{presRank.totalTrophies}</Text>
                <Text style={styles.cStatLbl}>بطولات</Text>
              </View>
              <View style={styles.cStatBox}>
                <Text style={[styles.cStatVal, { color: "#34D399" }]}>{winRate}%</Text>
                <Text style={styles.cStatLbl}>نسبة الفوز</Text>
              </View>
              <View style={styles.cStatBox}>
                <Text style={styles.cStatVal}>
                  {career.careerWins || 0}-{career.careerDraws || 0}-{career.careerLosses || 0}
                </Text>
                <Text style={styles.cStatLbl}>ف - ت - خ</Text>
              </View>
              <View style={styles.cStatBox}>
                <Text style={[styles.cStatVal, { color: "#38BDF8" }]}>
                  {career.careerGoalsFor || 0}
                </Text>
                <Text style={styles.cStatLbl}>أهداف</Text>
              </View>
            </View>
          </View>

          {/* Biggest Win Record */}
          {career.biggestWin && (
            <View style={styles.recordBanner}>
              <Text style={styles.recordTitle}>🔥 أكبر انتصار تاريخي في مسيرتك</Text>
              <Text style={styles.recordVal}>
                {clubMap.get(career.userClubId)?.nameAr} {career.biggestWin.userGoals} - {career.biggestWin.opponentGoals} {career.biggestWin.opponentName}
              </Text>
              <Text style={styles.recordMeta}>
                {career.biggestWin.competitionLabel} · موسم {career.biggestWin.season}/{career.biggestWin.season + 1}
              </Text>
            </View>
          )}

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

          {/* Single-Season All-Time Records (Messi 73-Goal Benchmark!) */}
          <Text style={styles.secTitle}>👑 الأرقام القياسية لموسم واحد (تحدي ميسي 73 هدفاً)</Text>
          <View style={[styles.tableCard, { gap: 8 }]}>
            {(() => {
              // Merge live current season top scorer/assister with saved records
              let bestG = career.recordSeasonGoals;
              let bestA = career.recordSeasonAssists;
              for (const c of career.clubs) {
                for (const p of c.players) {
                  if (p.goals > (bestG?.value || 0)) {
                    bestG = { playerName: p.name, clubName: c.nameAr, season: career.season, value: p.goals, isMythic: Boolean(p.mythicTrait) };
                  }
                  if (p.assists > (bestA?.value || 0)) {
                    bestA = { playerName: p.name, clubName: c.nameAr, season: career.season, value: p.assists, isMythic: Boolean(p.mythicTrait) };
                  }
                }
              }
              const brokeMessi = (bestG?.value || 0) >= 73;
              return (
                <>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={{ color: brokeMessi ? "#E879F9" : "#F5C451", fontWeight: "900", fontSize: 13 }}>
                      {bestG ? `${bestG.value} ⚽` : "0 ⚽"} {brokeMessi ? "👑 حُطّم!" : "/ 73"}
                    </Text>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: 11.5 }}>
                        ⚽ أعلى أهداف في موسم واحد
                      </Text>
                      <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 10 }}>
                        {bestG
                          ? `${bestG.isMythic ? "👑 " : ""}${formatPlayerName(bestG.playerName)} (${bestG.clubName} · ${bestG.season}/${bestG.season + 1})`
                          : "الرقم العالمي: Lionel Messi (73 هدفاً في 2011/12)"}
                      </Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 6, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.08)" }}>
                    <Text style={{ color: "#38BDF8", fontWeight: "900", fontSize: 13 }}>
                      {bestA ? `${bestA.value} 🎯` : "0 🎯"}
                    </Text>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: 11.5 }}>
                        🎯 أعلى تمريرات حاسمة في موسم واحد
                      </Text>
                      <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 10 }}>
                        {bestA
                          ? `${bestA.isMythic ? "👑 " : ""}${formatPlayerName(bestA.playerName)} (${bestA.clubName} · ${bestA.season}/${bestA.season + 1})`
                          : "الرقم العالمي: Lionel Messi (29 تمريرة في 2011/12)"}
                      </Text>
                    </View>
                  </View>
                </>
              );
            })()}
          </View>

          {/* All-Time Club Legends with Active / Departed / Retired Color Coding + Goals / Assists / G+A */}
          <Text style={styles.secTitle}>🐐 أساطير النادي (الهدافون والممررون التاريخيون)</Text>
          <View style={styles.tableCard}>
            <View style={{ flexDirection: "row", gap: 6, marginBottom: 8 }}>
              <TouchableOpacity
                onPress={() => setLegendMode("ga")}
                style={[styles.segBtn, { paddingVertical: 5 }, legendMode === "ga" && styles.segBtnActive]}
              >
                <Text style={[styles.segText, legendMode === "ga" && styles.segTextActive]}>🔥 مساهمات (G+A)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setLegendMode("assists")}
                style={[styles.segBtn, { paddingVertical: 5 }, legendMode === "assists" && styles.segBtnActive]}
              >
                <Text style={[styles.segText, legendMode === "assists" && styles.segTextActive]}>🎯 الممررون</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setLegendMode("goals")}
                style={[styles.segBtn, { paddingVertical: 5 }, legendMode === "goals" && styles.segBtnActive]}
              >
                <Text style={[styles.segText, legendMode === "goals" && styles.segTextActive]}>⚽ الهدافون</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.legendRow}>
              <Text style={[styles.legendTxt, { color: "#F87171" }]}>● معتزل</Text>
              <Text style={[styles.legendTxt, { color: "#FB923C" }]}>● غادر الفريق</Text>
              <Text style={[styles.legendTxt, { color: "#34D399" }]}>● في الفريق</Text>
            </View>
            {clubLegends.length === 0 ? (
              <Text style={styles.emptyTxt}>ابدأ المباريات لتسجيل أسماء أساطير ناديك هنا ⚽</Text>
            ) : (
              clubLegends.map((lg, idx) => {
                const isActive = userActiveNames.has(lg.playerName);
                const isDeparted = !isActive && otherActiveNames.has(lg.playerName);
                const isRetired = !isActive && !isDeparted;
                const statusLabel = isActive ? "في الفريق" : isDeparted ? "غادر" : "معتزل";
                const statusColor = isActive ? "#34D399" : isDeparted ? "#FB923C" : "#F87171";
                const statusBg = isActive
                  ? "rgba(52,211,153,0.14)"
                  : isDeparted
                  ? "rgba(251,146,60,0.16)"
                  : "rgba(248,113,113,0.16)";
                const primaryStat =
                  legendMode === "assists"
                    ? `${lg.careerAssists} 🎯`
                    : legendMode === "ga"
                    ? `${lg.careerGoals + lg.careerAssists} 🔥`
                    : `${lg.careerGoals} ⚽`;
                const primaryColor =
                  legendMode === "assists"
                    ? "#38BDF8"
                    : legendMode === "ga"
                    ? "#FB923C"
                    : "#F5C451";
                return (
                  <View
                    key={lg.playerName}
                    style={[
                      styles.tr,
                      idx === 0 && styles.trUser,
                      isRetired && {
                        backgroundColor: "rgba(248,113,113,0.06)",
                        borderBottomColor: "rgba(248,113,113,0.14)",
                      },
                      isDeparted && {
                        backgroundColor: "rgba(251,146,60,0.06)",
                        borderBottomColor: "rgba(251,146,60,0.14)",
                      },
                    ]}
                  >
                    <View style={{ width: 64, alignItems: "flex-start" }}>
                      <Text style={[styles.tdPts, { width: 64, color: primaryColor, textAlign: "left" }]}>
                        {primaryStat}
                      </Text>
                      <Text style={{ color: "#94A3B8", fontSize: 9, fontWeight: "800" }}>
                        {lg.careerGoals}⚽ · {lg.careerAssists}🎯
                      </Text>
                    </View>
                    <View style={{ flex: 1, alignItems: "flex-end", marginRight: 8 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <View
                          style={{
                            backgroundColor: statusBg,
                            borderWidth: 1,
                            borderColor: `${statusColor}66`,
                            borderRadius: 6,
                            paddingHorizontal: 6,
                            paddingVertical: 1,
                          }}
                        >
                          <Text style={{ color: statusColor, fontSize: 9, fontWeight: "900" }}>
                            {statusLabel}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.clubTxt,
                            isRetired && { color: "#FCA5A5" },
                            isDeparted && { color: "#FDBA74" },
                          ]}
                        >
                          {idx === 0 ? "👑 " : ""}{formatPlayerName(lg.playerName)}
                        </Text>
                      </View>
                      <Text style={{ color: "#94A3B8", fontSize: 10, fontWeight: "700" }}>
                        {getExactRole({ name: lg.playerName, position: lg.position })} · {lg.nationality} · أعلى تقييم {lg.peakOvr} · {lg.seasonsPlayed} موسم
                      </Text>
                    </View>
                    <Text style={[styles.rankTxt, idx === 0 && { color: "#F5C451" }]}>{idx + 1}</Text>
                  </View>
                );
              })
            )}
          </View>

          {/* Season History Log */}
          <Text style={styles.secTitle}>📜 سجل المواسم السابقة</Text>
          {(!career.seasonHistory || career.seasonHistory.length === 0) ? (
            <View style={styles.tableCard}>
              <Text style={styles.emptyTxt}>يُسجّل أرشيف كل موسم تلقائياً عند نهايته 📜</Text>
            </View>
          ) : (
            <View style={{ gap: 7 }}>
              {career.seasonHistory.map((sh) => (
                <View key={sh.season} style={styles.histCard}>
                  <View style={styles.histTop}>
                    <Text style={styles.histPts}>
                      المركز #{sh.leaguePos} · {sh.points} نقطة
                    </Text>
                    <Text style={styles.histSeason}>
                      📅 موسم {sh.season}/{sh.season + 1}
                    </Text>
                  </View>
                  <Text style={styles.histMeta}>
                    فوز {sh.won} · تعادل {sh.drawn} · خسارة {sh.lost} · أهداف {sh.gf}:{sh.ga} · هدّاف الفريق: {formatPlayerName(sh.topScorerName)} ({sh.topScorerGoals})
                  </Text>
                  {sh.trophiesWon.length > 0 && (
                    <Text style={styles.histTrophies}>
                      الألقاب: {sh.trophiesWon.join(" · ")}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          )}

          {/* Multi-Competition Top Scorers & Top Playmakers (League / UCL / Cup / CWC / UEL) */}
          <Text style={styles.secTitle}>⚽🎯 هدّافو وممررو البطولات (الموسم الحالي)</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
          >
            {(
              [
                { id: "league" as const, label: `${meta.flag} الدوري` },
                { id: "ucl" as const, label: "🌟 الأبطال" },
                { id: "cup" as const, label: "🏅 الكأس" },
                { id: "cwc" as const, label: "🌍 المونديال" },
                { id: "uel" as const, label: "🔥 اليوروبا" },
              ] as const
            ).map((opt) => {
              const active = scorerComp === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  onPress={() => setScorerComp(opt.id)}
                  style={[
                    styles.segBtn,
                    { flex: 0, paddingHorizontal: 11, paddingVertical: 6 },
                    active && styles.segBtnActive,
                  ]}
                >
                  <Text style={[styles.segText, active && styles.segTextActive]}>{opt.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          {renderScorersTable(
            getCompScorers(scorerComp, 12),
            "لا توجد أهداف مسجلة في هذه البطولة بعد ⚽"
          )}

          <Text style={styles.secTitle}>🏅 سجل الكرة الذهبية (Ballon d'Or)</Text>
          {(!career.ballonDorHistory || career.ballonDorHistory.length === 0) ? (
            <View style={styles.tableCard}>
              <Text style={styles.emptyTxt}>تُمنح جائزة الكرة الذهبية في نهاية كل موسم 🏆</Text>
            </View>
          ) : (
            career.ballonDorHistory.map((b) => (
              <View key={b.season} style={styles.champBanner}>
                <Text style={styles.champText}>
                  🏅 {b.season}/{b.season + 1}: {formatPlayerName(b.playerName)} ({b.clubName}) · {b.goals} هدفاً
                </Text>
              </View>
            ))
          )}

          {/* World Cup History (Every 4 Years) */}
          <Text style={styles.secTitle}>🌍 سجل كأس العالم للمنتخبات (كل 4 مواسم)</Text>
          {(!career.worldCupHistory || career.worldCupHistory.length === 0) ? (
            <View style={styles.tableCard}>
              <Text style={styles.emptyTxt}>تُقام بطولة كأس العالم للمنتخبات في نهاية مواسم 2026، 2030، 2034...</Text>
            </View>
          ) : (
            career.worldCupHistory.map((wc) => (
              <View key={wc.year} style={[styles.champBanner, { borderColor: "#38BDF8" }]}>
                <Text style={styles.champText}>
                  🌍 مونديال {wc.year}: {wc.winnerFlag} {wc.winnerAr} ({wc.finalScore} ضد {wc.runnerUpFlag} {wc.runnerUpAr}) · ⭐ {formatPlayerName(wc.mvpName)}
                </Text>
              </View>
            ))
          )}

          {/* Golden Achievements Catalog */}
          <Text style={styles.secTitle}>
            🎖️ أوسمة الإنجازات ({(career.unlockedAchievements || []).length} / {ACHIEVEMENT_CATALOG.length})
          </Text>
          <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 }}>
            {ACHIEVEMENT_CATALOG.map((ach) => {
              const unlocked = (career.unlockedAchievements || []).includes(ach.id);
              return (
                <View
                  key={ach.id}
                  style={{
                    width: "48.8%",
                    backgroundColor: unlocked ? "rgba(245,196,81,0.16)" : "rgba(15,23,42,0.8)",
                    borderWidth: 1,
                    borderColor: unlocked ? "#F5C451" : "rgba(255,255,255,0.08)",
                    borderRadius: 12,
                    padding: 9,
                    alignItems: "center",
                    gap: 3,
                    opacity: unlocked ? 1 : 0.55,
                  }}
                >
                  <Text style={{ fontSize: 20 }}>{unlocked ? ach.icon : "🔒"}</Text>
                  <Text style={{ color: unlocked ? "#FDE68A" : "#94A3B8", fontWeight: "900", fontSize: 11.5, textAlign: "center" }}>
                    {ach.titleAr}
                  </Text>
                  <Text style={{ color: "#94A3B8", fontWeight: "700", fontSize: 9.5, textAlign: "center" }}>
                    {ach.descAr}
                  </Text>
                </View>
              );
            })}
          </View>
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
  rankCard: {
    backgroundColor: "rgba(20,30,52,0.96)",
    borderRadius: 16,
    padding: 13,
    borderWidth: 1.5,
    borderColor: "rgba(245,196,81,0.45)",
    gap: 8,
  },
  rankTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  rankSub: { color: "#94A3B8", fontWeight: "800", fontSize: 10.5 },
  rankTitle: { fontWeight: "900", fontSize: 18, marginTop: 2 },
  scorePill: {
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1.2,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  scorePillText: { fontWeight: "900", fontSize: 11.5 },
  rankBarTrack: { height: 7, borderRadius: 99, backgroundColor: "rgba(15,23,42,0.95)", overflow: "hidden" },
  rankBarFill: { height: "100%", borderRadius: 99 },
  rankNextTxt: { color: "#CBD5E1", fontWeight: "700", fontSize: 10.5, textAlign: "right" },
  careerStatsRow: { flexDirection: "row-reverse", gap: 6, marginTop: 2 },
  cStatBox: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.85)",
    borderRadius: 10,
    paddingVertical: 7,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  cStatVal: { color: "#FFFFFF", fontWeight: "900", fontSize: 12.5 },
  cStatLbl: { color: "#94A3B8", fontWeight: "700", fontSize: 9.5, marginTop: 2 },
  recordBanner: {
    backgroundColor: "rgba(124,45,18,0.32)",
    borderWidth: 1.2,
    borderColor: "rgba(251,146,60,0.5)",
    borderRadius: 14,
    padding: 11,
    alignItems: "center",
    gap: 2,
  },
  recordTitle: { color: "#FDBA74", fontWeight: "900", fontSize: 11.5 },
  recordVal: { color: "#FFFFFF", fontWeight: "900", fontSize: 15, textAlign: "center" },
  recordMeta: { color: "#CBD5E1", fontWeight: "700", fontSize: 10.5 },
  histCard: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 13,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
    gap: 4,
  },
  histTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  histSeason: { color: "#FDE68A", fontWeight: "900", fontSize: 12.5 },
  histPts: { color: "#34D399", fontWeight: "900", fontSize: 12 },
  histMeta: { color: "#CBD5E1", fontWeight: "700", fontSize: 10.5, textAlign: "right" },
  histTrophies: { color: "#F5C451", fontWeight: "900", fontSize: 11, textAlign: "right", marginTop: 2 },
});
