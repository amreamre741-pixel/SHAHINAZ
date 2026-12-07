import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import ClubCrest from "../components/ClubCrest";
import { getLeagueMeta } from "../data/leagues";
import { ACHIEVEMENT_CATALOG, formatMoneyM, getAllClubMap, getMergedClubLegends, getPresidentRank } from "../engine/gameEngine";
import { getExactRole } from "../utils/playerRoles";
import type { CareerState, MatchFixture } from "../types/game";

interface LeagueScreenProps {
  career: CareerState;
}

type LeagueSubTab = "league" | "cups" | "europe" | "trophies";

export default function LeagueScreen({ career }: LeagueScreenProps) {
  const [subTab, setSubTab] = useState<LeagueSubTab>("league");
  const meta = getLeagueMeta(career.leagueId || "la_liga");
  const clubMap = getAllClubMap(career);
  const presRank = getPresidentRank(career);
  const clubLegends = getMergedClubLegends(career);
  const totalGames = (career.careerWins || 0) + (career.careerDraws || 0) + (career.careerLosses || 0);
  const winRate = totalGames > 0 ? Math.round(((career.careerWins || 0) / totalGames) * 100) : 0;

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
          { id: "trophies" as const, label: "🏛️ الأساطير" },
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

          {/* All-Time Club Legends */}
          <Text style={styles.secTitle}>🐐 الهدافون التاريخيون وأساطير النادي</Text>
          <View style={styles.tableCard}>
            {clubLegends.length === 0 ? (
              <Text style={styles.emptyTxt}>ابدأ المباريات لتسجيل أسماء أساطير ناديك هنا ⚽</Text>
            ) : (
              clubLegends.map((lg, idx) => (
                <View key={lg.playerName} style={[styles.tr, idx === 0 && styles.trUser]}>
                  <Text style={[styles.tdPts, { width: 50, color: "#F5C451" }]}>{lg.careerGoals} ⚽</Text>
                  <View style={{ flex: 1, alignItems: "flex-end", marginRight: 8 }}>
                    <Text style={styles.clubTxt}>
                      {idx === 0 ? "👑 " : ""}{lg.playerName}
                    </Text>
                    <Text style={{ color: "#94A3B8", fontSize: 10, fontWeight: "700" }}>
                      {getExactRole({ name: lg.playerName, position: lg.position })} · {lg.nationality} · أعلى تقييم {lg.peakOvr} · {lg.seasonsPlayed} موسم
                    </Text>
                  </View>
                  <Text style={[styles.rankTxt, idx === 0 && { color: "#F5C451" }]}>{idx + 1}</Text>
                </View>
              ))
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
                    فوز {sh.won} · تعادل {sh.drawn} · خسارة {sh.lost} · أهداف {sh.gf}:{sh.ga} · هدّاف الفريق: {sh.topScorerName} ({sh.topScorerGoals})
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

          <Text style={styles.secTitle}>⚽ هدّافو {meta.nameAr} (الموسم الحالي)</Text>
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
                  🌍 مونديال {wc.year}: {wc.winnerFlag} {wc.winnerAr} ({wc.finalScore} ضد {wc.runnerUpFlag} {wc.runnerUpAr}) · ⭐ {wc.mvpName}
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
