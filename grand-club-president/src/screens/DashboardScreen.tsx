import React, { useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import ClubCrest from "../components/ClubCrest";
import ClubAnalyticsModal from "../components/ClubAnalyticsModal";
import LiveMatchModal, { type LiveMatchResultPayload } from "../components/LiveMatchModal";
import SeasonAwardsModal from "../components/SeasonAwardsModal";
import { getLeagueMeta } from "../data/leagues";
import {
  formatMoneyM,
  formatSeasonDate,
  getAllClubMap,
  getClubMatchAnalytics,
  getClubOvr,
  getPresidentRank,
  getSquadMorale,
  getWeeklyWagesM,
} from "../engine/gameEngine";
import { clubLabel, isEn, L, t, useLocale } from "../i18n";
import { computeTacticalEdge, getClubLineRatings } from "../engine/tacticalMatchEngine";
import { formatPlayerName } from "../utils/playerNames";
import type { CareerState } from "../types/game";

interface DashboardScreenProps {
  career: CareerState;
  onAdvance: (days: number) => void;
  onStartNextSeason: () => void;
  onBackToMenu: () => void;
  onOpenOnline: () => void;
  onOpenDevCenter?: () => void;
  isDevLoggedIn?: boolean;
  onRespondOffer: (offerId: string, action: "accept" | "counter" | "reject") => void;
  onResolveDecision: (optionId: string) => void;
  onCommitLiveMatch: (result: LiveMatchResultPayload) => void;
  onResolvePress: (optionId: string) => void;
  onAcceptJobOffer: () => void;
  onDeclineJobOffer: () => void;
  onTeamTalk: (style: "pep" | "bonus") => void;
}

export default function DashboardScreen({
  career,
  onAdvance,
  onStartNextSeason,
  onBackToMenu,
  onOpenOnline,
  onOpenDevCenter,
  isDevLoggedIn,
  onRespondOffer,
  onResolveDecision,
  onCommitLiveMatch,
  onResolvePress,
  onAcceptJobOffer,
  onDeclineJobOffer,
  onTeamTalk,
}: DashboardScreenProps) {
  useLocale();
  const en = isEn();
  const [bigMatchOpen, setBigMatchOpen] = useState(false);
  const [liveOpen, setLiveOpen] = useState(false);
  const [awardsOpen, setAwardsOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [dressingOpen, setDressingOpen] = useState(false);
  const meta = getLeagueMeta(career.leagueId || "la_liga");
  const club = career.clubs.find((c) => c.id === career.userClubId)!;
  const clubMap = getAllClubMap(career);
  const rank = career.table.findIndex((r) => r.clubId === club.id) + 1;
  const myRow = career.table.find((r) => r.clubId === club.id);
  const ovr = getClubOvr(club, career.startingXIIds);
  const wages = getWeeklyWagesM(club);
  const fans = career.fanHappiness ?? 78;
  const board = career.boardConfidence ?? 78;
  const morale = getSquadMorale(club);
  const presRank = getPresidentRank(career);
  const analytics = getClubMatchAnalytics(career);

  const nextMatch = career.fixtures
    .filter((f) => !f.played && (f.homeId === club.id || f.awayId === club.id))
    .sort((a, b) => a.dayOfSeason - b.dayOfSeason)[0];

  const homeClub = nextMatch ? clubMap.get(nextMatch.homeId) : null;
  const awayClub = nextMatch ? clubMap.get(nextMatch.awayId) : null;

  const bm = career.lastBigMatch;
  const bmHome = bm ? clubMap.get(bm.homeId) : null;
  const bmAway = bm ? clubMap.get(bm.awayId) : null;

  const clubAccent = club.primaryColor === "#FFFFFF" ? "#F5C451" : club.primaryColor;

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Club Executive Header Card (Dynamic Club Theme) */}
      <LinearGradient
        colors={["#142038", "#0B1222"]}
        style={[styles.heroCard, { borderColor: clubAccent, overflow: "hidden" }]}
      >
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, height: 4, backgroundColor: clubAccent }} />
        <View style={styles.topRow}>
          <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
            <TouchableOpacity onPress={onBackToMenu} style={styles.menuBtn}>
              <Text style={styles.menuBtnText}>{L("القائمة", "Menu")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onOpenOnline}
              style={[
                styles.menuBtn,
                { borderColor: "#38BDF8", backgroundColor: "rgba(56,189,248,0.16)" },
              ]}
            >
              <Text style={[styles.menuBtnText, { color: "#7DD3FC" }]}>{L("🌐 أونلاين", "🌐 Online")}</Text>
            </TouchableOpacity>
            {isDevLoggedIn && onOpenDevCenter && (
              <TouchableOpacity
                onPress={onOpenDevCenter}
                style={[
                  styles.menuBtn,
                  { borderColor: "#F5C451", backgroundColor: "rgba(245,196,81,0.24)" },
                ]}
              >
                <Text style={[styles.menuBtnText, { color: "#FDE68A" }]}>👑 DEV</Text>
              </TouchableOpacity>
            )}
          </View>
          <View style={styles.datePill}>
            <Text style={styles.dateText}>
              📅 {formatSeasonDate(career.season, career.dayOfSeason)} · {career.season}/{career.season + 1}
            </Text>
          </View>
        </View>

        <View style={styles.clubRow}>
          <ClubCrest
            clubId={club.id}
            shortName={club.shortName}
            primaryColor={club.primaryColor}
            secondaryColor={club.secondaryColor}
            accentColor={club.accentColor}
            size={62}
          />
          <View style={{ flex: 1, alignItems: "flex-end", marginRight: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View
                style={{
                  borderWidth: 1,
                  borderColor: presRank.badgeColor,
                  backgroundColor: "rgba(15,23,42,0.85)",
                  borderRadius: 999,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                }}
              >
                <Text style={{ color: presRank.badgeColor, fontSize: 10, fontWeight: "900" }}>
                  {presRank.titleAr}
                </Text>
              </View>
              <Text style={styles.clubName}>{clubLabel(club)}</Text>
            </View>
            <Text style={styles.clubMeta}>
              🏟️ {club.stadiumNameAr} · 👔 {club.coach.name}
            </Text>
            <Text style={styles.trophyLine}>
              {en
                ? `🏆 League: ${career.trophiesLeague} · 🌟 UCL: ${career.trophiesUcl || 0} · 🌍 CWC: ${career.trophiesCwc || 0}`
                : `🏆 الدوري: ${career.trophiesLeague} · 🌟 الأبطال: ${career.trophiesUcl || 0} · 🌍 المونديال: ${career.trophiesCwc || 0}`}
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>{L("الميزانية", "Budget")}</Text>
            <Text style={[styles.statVal, { color: club.budgetM >= 0 ? "#34D399" : "#F87171" }]}>
              {formatMoneyM(club.budgetM)}
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>{L("الترتيب", "Rank")}</Text>
            <Text style={[styles.statVal, { color: "#F5C451" }]}>
              #{rank} ({myRow?.points ?? 0})
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>{L("الجماهير / المجلس", "Fans / Board")}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
              <Text style={{ color: fans >= 70 ? "#34D399" : fans >= 45 ? "#FACC15" : "#F87171", fontSize: 10, fontWeight: "900" }}>
                ❤️{fans}%
              </Text>
              <Text style={{ color: board >= 70 ? "#38BDF8" : board >= 45 ? "#FACC15" : "#F87171", fontSize: 10, fontWeight: "900" }}>
                🏛️{board}%
              </Text>
            </View>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>{L("قوة / رواتب", "OVR / Wages")}</Text>
            <Text style={styles.statVal}>{ovr} · {formatMoneyM(wages)}</Text>
          </View>
        </View>

        {/* Clean 2-Button Quick Strip: Dressing Room + Fixtures/Form */}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TouchableOpacity
            activeOpacity={0.86}
            onPress={() => setAnalyticsOpen(true)}
            style={[styles.dressingBar, { flex: 1.15, justifyContent: "center", gap: 6 }]}
          >
            <Text style={{ color: "#7DD3FC", fontWeight: "900", fontSize: 11 }}>
              {L("📅 المباريات", "📅 Fixtures")} {analytics.winStreak >= 2 ? `· 🔥${analytics.winStreak}` : ""}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.86}
            onPress={() => setDressingOpen((v) => !v)}
            style={[styles.dressingBar, { flex: 1, justifyContent: "center" }]}
          >
            <Text style={styles.moraleLabel}>
              🔥 الغرفة:{" "}
              <Text style={{ color: morale >= 80 ? "#34D399" : morale >= 60 ? "#F5C451" : "#F43F5E" }}>
                {morale}%
              </Text>
            </Text>
          </TouchableOpacity>
        </View>

        {dressingOpen && (
          <View style={styles.dressingBar}>
            <TouchableOpacity onPress={() => onTeamTalk("bonus")} style={[styles.bonusTalkBtn, { flex: 1, alignItems: "center", paddingVertical: 6 }]}>
              <Text style={styles.bonusTalkText}>💰 مكافأة €2M (+16%)</Text>
            </TouchableOpacity>
            <View style={{ width: 8 }} />
            <TouchableOpacity onPress={() => onTeamTalk("pep")} style={[styles.pepTalkBtn, { flex: 1, alignItems: "center", paddingVertical: 6 }]}>
              <Text style={styles.pepTalkText}>🗣️ خطاب تحفيزي (+8%)</Text>
            </TouchableOpacity>
          </View>
        )}
      </LinearGradient>

      {/* Fast Simulation Controls: Daily / Weekly / Monthly */}
      <View style={styles.simCard}>
        <Text style={styles.sectionTitle}>⚡ المحاكاة السريعة (التقدّم في الزمن)</Text>
        {career.seasonFinished ? (
          <TouchableOpacity activeOpacity={0.9} onPress={onStartNextSeason}>
            <LinearGradient colors={["#34D399", "#059669"]} style={styles.nextSeasonBtn}>
              <Text style={styles.nextSeasonText}>{t.sim.nextSeason}</Text>
            </LinearGradient>
          </TouchableOpacity>
        ) : (
          <View style={styles.simBtnRow}>
            <TouchableOpacity activeOpacity={0.88} onPress={() => onAdvance(1)} style={styles.simBtnWrap}>
              <LinearGradient colors={["#1E3A8A", "#1D4ED8"]} style={styles.simBtn}>
                <Text style={styles.simBtnTitle}>{t.sim.day}</Text>
                <Text style={styles.simBtnSub}>يومي</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity activeOpacity={0.88} onPress={() => onAdvance(7)} style={styles.simBtnWrap}>
              <LinearGradient colors={["#D97706", "#B45309"]} style={styles.simBtn}>
                <Text style={styles.simBtnTitle}>{t.sim.week}</Text>
                <Text style={styles.simBtnSub}>أسبوعي</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity activeOpacity={0.88} onPress={() => onAdvance(30)} style={styles.simBtnWrap}>
              <LinearGradient colors={["#059669", "#047857"]} style={styles.simBtn}>
                <Text style={styles.simBtnTitle}>{t.sim.month}</Text>
                <Text style={styles.simBtnSub}>شهري</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}
        {career.lastSeasonAwards && (
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() => setAwardsOpen(true)}
            style={{ marginTop: 4 }}
          >
            <LinearGradient
              colors={["#F5C451", "#D97706"]}
              style={{ borderRadius: 12, paddingVertical: 10, alignItems: "center" }}
            >
              <Text style={{ color: "#090B10", fontWeight: "900", fontSize: 12.5 }}>
                🏆 حفل جوائز موسم {career.lastSeasonAwards.season}/{career.lastSeasonAwards.season + 1} وتشكيلة الدوري
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        )}
      </View>

      {/* Giant Club Job Offer Card */}
      {career.pendingJobOffer && (
        <View style={styles.jobOfferCard}>
          <Text style={styles.jobOfferTitle}>
            📩 عرض رئاسة تاريخي: {career.pendingJobOffer.flag} {career.pendingJobOffer.clubNameAr}!
          </Text>
          <Text style={styles.decDesc}>{career.pendingJobOffer.messageAr}</Text>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
            <TouchableOpacity onPress={onDeclineJobOffer} style={styles.jobDeclineBtn}>
              <Text style={styles.jobDeclineText}>❤️ رفض والبقاء (+5% ولاء)</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onAcceptJobOffer} style={styles.jobAcceptBtn}>
              <Text style={styles.jobAcceptText}>👑 قبول الرئاسة!</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Press Conference Card */}
      {career.pendingPressConference && (
        <View style={styles.pressCard}>
          <Text style={styles.pressTitle}>{career.pendingPressConference.contextAr}</Text>
          <Text style={styles.decDesc}>{career.pendingPressConference.questionAr}</Text>
          <View style={{ gap: 7, marginTop: 6 }}>
            {career.pendingPressConference.options.map((opt) => (
              <TouchableOpacity
                key={opt.id}
                activeOpacity={0.85}
                onPress={() => onResolvePress(opt.id)}
                style={styles.pressBtn}
              >
                <Text style={styles.decBtnText}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Interactive President Decision Card */}
      {career.pendingDecision && (
        <View style={styles.decisionCard}>
          <Text style={styles.decTitle}>👑 قرار رئاسي عاجل: {career.pendingDecision.title}</Text>
          <Text style={styles.decDesc}>{career.pendingDecision.description}</Text>
          <View style={{ gap: 7, marginTop: 6 }}>
            {career.pendingDecision.options.map((opt) => (
              <TouchableOpacity
                key={opt.id}
                activeOpacity={0.85}
                onPress={() => onResolveDecision(opt.id)}
                style={styles.decBtn}
              >
                <Text style={styles.decBtnText}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Incoming Transfer Offers on Your Stars */}
      {(career.incomingOffers || []).length > 0 && (
        <View style={styles.offerCard}>
          <Text style={styles.sectionTitle}>💰 عروض شراء رسمية على لاعبيك</Text>
          {career.incomingOffers.map((off) => (
            <View key={off.id} style={styles.offerItem}>
              <Text style={styles.offerHeadline}>
                {off.buyerClubName} يعرض {formatMoneyM(off.offerM)} لضم {formatPlayerName(off.playerName)} ({off.playerOvr} OVR)
              </Text>
              <View style={styles.offerBtns}>
                <TouchableOpacity onPress={() => onRespondOffer(off.id, "reject")} style={[styles.offActBtn, { backgroundColor: "rgba(239,68,68,0.22)" }]}>
                  <Text style={[styles.offActTxt, { color: "#FCA5A5" }]}>❌ رفض</Text>
                </TouchableOpacity>
                {!off.negotiated && (
                  <TouchableOpacity onPress={() => onRespondOffer(off.id, "counter")} style={[styles.offActBtn, { backgroundColor: "rgba(245,196,81,0.22)" }]}>
                    <Text style={[styles.offActTxt, { color: "#FDE68A" }]}>📈 طلب +15%</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => onRespondOffer(off.id, "accept")} style={[styles.offActBtn, { backgroundColor: "#34D399" }]}>
                  <Text style={[styles.offActTxt, { color: "#052E16" }]}>✅ بيع الآن</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Last Big Match Report Banner */}
      {bm && bmHome && bmAway && (
        <TouchableOpacity activeOpacity={0.9} onPress={() => setBigMatchOpen(true)} style={styles.bigMatchBanner}>
          <View style={styles.cardHeader}>
            <Text style={{ color: "#34D399", fontWeight: "900", fontSize: 11 }}>عرض التفاصيل 📊</Text>
            <Text style={styles.sectionTitle}>⭐ ملخص آخر مباراة كبرى · {bm.competitionLabel}</Text>
          </View>
          <View style={styles.bmScoreRow}>
            <Text style={styles.bmTeam} numberOfLines={1}>{bmAway.nameAr}</Text>
            <Text style={styles.bmScore}>{bm.awayGoals} - {bm.homeGoals}</Text>
            <Text style={styles.bmTeam} numberOfLines={1}>{bmHome.nameAr}</Text>
          </View>
          <Text style={styles.bmMotm}>🏅 نجم المباراة: {formatPlayerName(bm.manOfTheMatch)}</Text>
        </TouchableOpacity>
      )}

      {/* Next Fixture TV Broadcast Card */}
      {nextMatch && homeClub && awayClub && (() => {
        const hOvr = getClubOvr(homeClub, homeClub.id === club.id ? career.startingXIIds : undefined);
        const aOvr = getClubOvr(awayClub, awayClub.id === club.id ? career.startingXIIds : undefined);
        const totalOvr = Math.max(1, hOvr + aOvr);
        const hPct = Math.round((hOvr / totalOvr) * 100);
        const hCol = homeClub.primaryColor === "#FFFFFF" ? "#F5C451" : homeClub.primaryColor;
        const aCol = awayClub.primaryColor === "#FFFFFF" ? "#38BDF8" : awayClub.primaryColor;
        return (
          <LinearGradient colors={["#101B33", "#090F1E"]} style={[styles.card, { borderColor: "rgba(245,196,81,0.42)", overflow: "hidden" }]}>
            <View style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, flexDirection: "row" }}>
              <View style={{ flex: 1, backgroundColor: hCol }} />
              <View style={{ flex: 1, backgroundColor: aCol }} />
            </View>
            <View style={styles.cardHeader}>
              <View style={{ backgroundColor: "rgba(245,196,81,0.16)", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                <Text style={styles.fixtureMeta}>
                  بعد {Math.max(1, nextMatch.dayOfSeason - career.dayOfSeason)} أيام
                </Text>
              </View>
              <Text style={styles.sectionTitle}>
                📺 يوم المباراة · {nextMatch.competition === "league" ? `${meta.shortAr} · ج${nextMatch.round}` : (nextMatch.roundLabel || meta.cupNameAr)}
              </Text>
            </View>

            <View style={styles.matchBox}>
              <View style={styles.teamCol}>
                <ClubCrest clubId={homeClub.id} shortName={homeClub.shortName} primaryColor={homeClub.primaryColor} secondaryColor={homeClub.secondaryColor} accentColor={homeClub.accentColor} size={52} />
                <Text style={styles.teamName} numberOfLines={1}>{homeClub.nameAr}</Text>
                <Text style={[styles.teamOvr, { color: "#FDE68A" }]}>{hOvr} OVR · 🏠</Text>
              </View>
              <View style={{ alignItems: "center", gap: 3 }}>
                <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(245,196,81,0.18)", borderWidth: 1.5, borderColor: "#F5C451", alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 13 }}>VS</Text>
                </View>
                <Text style={{ color: "#64748B", fontWeight: "800", fontSize: 9 }}>
                  {homeClub.stadiumNameAr.slice(0, 14)}
                </Text>
              </View>
              <View style={styles.teamCol}>
                <ClubCrest clubId={awayClub.id} shortName={awayClub.shortName} primaryColor={awayClub.primaryColor} secondaryColor={awayClub.secondaryColor} accentColor={awayClub.accentColor} size={52} />
                <Text style={styles.teamName} numberOfLines={1}>{awayClub.nameAr}</Text>
                <Text style={styles.teamOvr}>{aOvr} OVR · ✈️</Text>
              </View>
            </View>

            {/* Power Comparison Bar + v13.0 Pre-Match Tactical Line Preview */}
            <View style={{ gap: 5, marginTop: 2 }}>
              <View style={{ height: 6, borderRadius: 99, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden", flexDirection: "row" }}>
                <View style={{ width: `${hPct}%`, backgroundColor: hCol }} />
                <View style={{ flex: 1, backgroundColor: aCol }} />
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ color: "#94A3B8", fontWeight: "800", fontSize: 9.5 }}>{homeClub.shortName} ({hPct}%)</Text>
                <Text style={{ color: "#64748B", fontWeight: "800", fontSize: 9.5 }}>مقارنة القوة</Text>
                <Text style={{ color: "#94A3B8", fontWeight: "800", fontSize: 9.5 }}>{awayClub.shortName} ({100 - hPct}%)</Text>
              </View>

              {(() => {
                const hLines = getClubLineRatings(homeClub, homeClub.id === club.id ? career.startingXIIds : undefined);
                const aLines = getClubLineRatings(awayClub, awayClub.id === club.id ? career.startingXIIds : undefined);
                const oppClub = homeClub.id === club.id ? awayClub : homeClub;
                const tactRep = computeTacticalEdge(career.tactics, oppClub.coach.style);
                return (
                  <View
                    style={{
                      backgroundColor: "rgba(15,23,42,0.78)",
                      borderRadius: 10,
                      paddingHorizontal: 9,
                      paddingVertical: 7,
                      borderWidth: 1,
                      borderColor: "rgba(255,255,255,0.08)",
                      gap: 4,
                      marginTop: 2,
                    }}
                  >
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <Text style={{ color: "#CBD5E1", fontWeight: "900", fontSize: 9.5 }}>
                        ⚔️{hLines.attack} · 🎯{hLines.midfield} · 🛡️{hLines.defense} · 🧤{hLines.goalkeeper}
                      </Text>
                      <Text style={{ color: "#64748B", fontWeight: "900", fontSize: 9 }}>الخطوط</Text>
                      <Text style={{ color: "#CBD5E1", fontWeight: "900", fontSize: 9.5 }}>
                        ⚔️{aLines.attack} · 🎯{aLines.midfield} · 🛡️{aLines.defense} · 🧤{aLines.goalkeeper}
                      </Text>
                    </View>
                    <Text style={{ color: tactRep.color, fontWeight: "900", fontSize: 10, textAlign: "right" }}>
                      {tactRep.summaryAr} (أسلوب {oppClub.shortName}: {oppClub.coach.style})
                    </Text>
                    {(hLines.mythicLabels.length > 0 || aLines.mythicLabels.length > 0) && (
                      <Text style={{ color: "#E879F9", fontWeight: "900", fontSize: 9.5, textAlign: "right" }}>
                        ✨ مواهب أسطورية في الملعب: {[...hLines.mythicLabels, ...aLines.mythicLabels].join(" · ")}
                      </Text>
                    )}
                  </View>
                );
              })()}
            </View>

            <TouchableOpacity activeOpacity={0.9} onPress={() => setLiveOpen(true)} style={{ marginTop: 4 }}>
              <LinearGradient colors={["#34D399", "#059669"]} style={{ borderRadius: 12, paddingVertical: 10, alignItems: "center" }}>
                <Text style={{ color: "#052E16", fontWeight: "900", fontSize: 13 }}>
                  📺 البث المباشر (رادار 2D + تكتيك وتبديلات)
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </LinearGradient>
        );
      })()}

      <LiveMatchModal
        visible={liveOpen && Boolean(nextMatch && homeClub && awayClub)}
        fixture={nextMatch || null}
        homeClub={homeClub || null}
        awayClub={awayClub || null}
        userClubId={club.id}
        competitionLabel={
          nextMatch
            ? nextMatch.competition === "league"
              ? `${meta.shortAr} · الجولة ${nextMatch.round}`
              : nextMatch.roundLabel || meta.cupNameAr
            : ""
        }
        initialTactics={career.tactics || { formation: "4-3-3", mentality: "balanced" }}
        onFinish={(res) => {
          setLiveOpen(false);
          onCommitLiveMatch(res);
        }}
        onCancel={() => setLiveOpen(false)}
      />

      {/* Sponsor Summary */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>🤝 الراعي الرسمي للنادي</Text>
        <View style={styles.sponsorRow}>
          <Text style={styles.sponsorMoney}>+{formatMoneyM(career.sponsor.weeklyIncomeM)} / أسبوع</Text>
          <Text style={styles.sponsorName}>{career.sponsor.name}</Text>
        </View>
        <Text style={styles.sponsorSub}>
          مكافأة الفوز بالدوري: +{formatMoneyM(career.sponsor.titleBonusM)}
        </Text>
      </View>

      {/* President's Inbox */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>📩 تقارير مكتب الرئيس</Text>
        <View style={{ gap: 8, marginTop: 6 }}>
          {career.news.slice(0, 8).map((n) => (
            <View key={n.id} style={styles.newsItem}>
              <View style={styles.newsTop}>
                <Text style={styles.newsDate}>{n.dateLabel}</Text>
                <Text style={styles.newsTitle}>{n.title}</Text>
              </View>
              <Text style={styles.newsBody}>{n.body}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Big Match Detailed Summary Modal */}
      <Modal visible={bigMatchOpen && Boolean(bm && bmHome && bmAway)} transparent animationType="fade" onRequestClose={() => setBigMatchOpen(false)}>
        <View style={styles.modalOverlay}>
          {bm && bmHome && bmAway && (
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>⭐ {bm.competitionLabel}</Text>
              <View style={styles.matchBox}>
                <View style={styles.teamCol}>
                  <ClubCrest clubId={bmHome.id} shortName={bmHome.shortName} primaryColor={bmHome.primaryColor} secondaryColor={bmHome.secondaryColor} accentColor={bmHome.accentColor} size={48} />
                  <Text style={styles.teamName}>{bmHome.nameAr}</Text>
                </View>
                <Text style={{ color: "#F5C451", fontSize: 28, fontWeight: "900" }}>
                  {bm.homeGoals} - {bm.awayGoals}
                </Text>
                <View style={styles.teamCol}>
                  <ClubCrest clubId={bmAway.id} shortName={bmAway.shortName} primaryColor={bmAway.primaryColor} secondaryColor={bmAway.secondaryColor} accentColor={bmAway.accentColor} size={48} />
                  <Text style={styles.teamName}>{bmAway.nameAr}</Text>
                </View>
              </View>

              <View style={styles.statBarBox}>
                <Text style={styles.statLine}>الاستحواذ: {bm.homePossession}% — {100 - bm.homePossession}%</Text>
                <Text style={styles.statLine}>التسديدات: {bm.homeShots} — {bm.awayShots}</Text>
                <Text style={[styles.statLine, { color: "#FDE68A" }]}>🏅 نجم المباراة: {formatPlayerName(bm.manOfTheMatch)}</Text>
              </View>

              {bm.goals.length > 0 && (
                <View style={{ gap: 4 }}>
                  <Text style={styles.sectionTitle}>⚽ مسجلو الأهداف</Text>
                  {bm.goals.map((g, idx) => (
                    <Text key={idx} style={styles.goalLine}>
                      {g.minute}&apos; · {formatPlayerName(g.playerName)} ({g.isHome ? bmHome.shortName : bmAway.shortName})
                    </Text>
                  ))}
                </View>
              )}

              <TouchableOpacity onPress={() => setBigMatchOpen(false)} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseText}>إغلاق</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>
      <SeasonAwardsModal
        visible={awardsOpen}
        awards={career.lastSeasonAwards ?? null}
        worldCup={career.lastWorldCup ?? null}
        onClose={() => setAwardsOpen(false)}
      />
      <ClubAnalyticsModal
        visible={analyticsOpen}
        career={career}
        onClose={() => setAnalyticsOpen(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 12, gap: 11, paddingBottom: 28 },
  heroCard: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "rgba(245,196,81,0.38)",
    gap: 11,
  },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  menuBtn: { backgroundColor: "rgba(255,255,255,0.08)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  menuBtnText: { color: "#CBD5E1", fontSize: 11, fontWeight: "800" },
  datePill: { backgroundColor: "rgba(245,196,81,0.14)", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  dateText: { color: "#FDE68A", fontSize: 11, fontWeight: "800" },
  clubRow: { flexDirection: "row-reverse", alignItems: "center" },
  clubName: { color: "#FFFFFF", fontSize: 20, fontWeight: "900" },
  clubMeta: { color: "#CBD5E1", fontSize: 11.5, fontWeight: "700", marginTop: 2 },
  trophyLine: { color: "#F5C451", fontSize: 11, fontWeight: "800", marginTop: 3 },
  statsRow: { flexDirection: "row-reverse", justifyContent: "space-between", gap: 5 },
  statBox: {
    flex: 1,
    backgroundColor: "rgba(7,11,20,0.72)",
    borderRadius: 11,
    paddingVertical: 7,
    paddingHorizontal: 3,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  statLabel: { color: "#94A3B8", fontSize: 9, fontWeight: "700" },
  statVal: { color: "#FFFFFF", fontSize: 11.5, fontWeight: "900", marginTop: 2 },
  simCard: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.28)",
    gap: 8,
  },
  simBtnRow: { flexDirection: "row-reverse", gap: 8 },
  simBtnWrap: { flex: 1 },
  simBtn: { borderRadius: 13, paddingVertical: 11, alignItems: "center", justifyContent: "center" },
  simBtnTitle: { color: "#FFFFFF", fontWeight: "900", fontSize: 14.5 },
  simBtnSub: { color: "rgba(255,255,255,0.85)", fontWeight: "700", fontSize: 10.5, marginTop: 1 },
  nextSeasonBtn: { borderRadius: 14, paddingVertical: 14, alignItems: "center" },
  nextSeasonText: { color: "#052E16", fontWeight: "900", fontSize: 15 },
  decisionCard: {
    backgroundColor: "rgba(42,28,10,0.94)",
    borderRadius: 16,
    padding: 13,
    borderWidth: 1.5,
    borderColor: "#F5C451",
  },
  decTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 13.5, textAlign: "right" },
  decDesc: { color: "#E2E8F0", fontWeight: "700", fontSize: 11.5, textAlign: "right", marginTop: 4, lineHeight: 17 },
  decBtn: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.45)",
    borderRadius: 11,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: "flex-end",
  },
  decBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 12 },
  offerCard: {
    backgroundColor: "rgba(6,44,36,0.92)",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1.4,
    borderColor: "#34D399",
    gap: 8,
  },
  offerItem: { backgroundColor: "rgba(7,11,20,0.65)", borderRadius: 12, padding: 10, gap: 8 },
  offerHeadline: { color: "#FFFFFF", fontWeight: "900", fontSize: 12.5, textAlign: "right" },
  offerBtns: { flexDirection: "row", gap: 6 },
  offActBtn: { flex: 1, borderRadius: 9, paddingVertical: 8, alignItems: "center" },
  offActTxt: { fontWeight: "900", fontSize: 11 },
  bigMatchBanner: {
    backgroundColor: "rgba(23,37,84,0.88)",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1.3,
    borderColor: "#38BDF8",
  },
  bmScoreRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 },
  bmTeam: { color: "#FFFFFF", fontWeight: "900", fontSize: 13, width: "38%", textAlign: "center" },
  bmScore: { color: "#F5C451", fontWeight: "900", fontSize: 19 },
  bmMotm: { color: "#BAE6FD", fontWeight: "800", fontSize: 11, textAlign: "center", marginTop: 4 },
  card: {
    backgroundColor: "rgba(15,23,42,0.9)",
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
  },
  cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  sectionTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 13, textAlign: "right" },
  fixtureMeta: { color: "#38BDF8", fontWeight: "800", fontSize: 11 },
  matchBox: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-around" },
  teamCol: { alignItems: "center", width: "36%", gap: 4 },
  teamName: { color: "#FFFFFF", fontWeight: "900", fontSize: 13, textAlign: "center" },
  teamOvr: { color: "#94A3B8", fontWeight: "800", fontSize: 11 },
  vsText: { color: "#F5C451", fontWeight: "900", fontSize: 18 },
  sponsorRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 },
  sponsorName: { color: "#FFFFFF", fontWeight: "900", fontSize: 14 },
  sponsorMoney: { color: "#34D399", fontWeight: "900", fontSize: 13 },
  sponsorSub: { color: "#94A3B8", fontSize: 11, fontWeight: "700", textAlign: "right", marginTop: 3 },
  newsItem: {
    backgroundColor: "rgba(7,11,20,0.68)",
    borderRadius: 11,
    padding: 9,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  newsTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  newsTitle: { color: "#F8FAFC", fontWeight: "900", fontSize: 12, flex: 1, textAlign: "right" },
  newsDate: { color: "#64748B", fontWeight: "700", fontSize: 10 },
  newsBody: { color: "#CBD5E1", fontSize: 11, fontWeight: "600", textAlign: "right", marginTop: 3 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.78)",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#0F172A",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#F5C451",
    gap: 12,
  },
  modalTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 15, textAlign: "center" },
  statBarBox: {
    backgroundColor: "rgba(7,11,20,0.72)",
    borderRadius: 12,
    padding: 10,
    gap: 4,
    alignItems: "center",
  },
  statLine: { color: "#CBD5E1", fontWeight: "800", fontSize: 12 },
  goalLine: { color: "#E2E8F0", fontWeight: "700", fontSize: 12, textAlign: "right" },
  modalCloseBtn: { backgroundColor: "#F5C451", borderRadius: 12, paddingVertical: 11, alignItems: "center" },
  modalCloseText: { color: "#090B10", fontWeight: "900", fontSize: 14 },
  dressingBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(7,11,20,0.68)",
    borderRadius: 11,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  dressingBtns: { flexDirection: "row", gap: 6 },
  pepTalkBtn: {
    backgroundColor: "rgba(56,189,248,0.18)",
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.5)",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  pepTalkText: { color: "#7DD3FC", fontWeight: "900", fontSize: 10 },
  bonusTalkBtn: {
    backgroundColor: "rgba(245,196,81,0.18)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.5)",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  bonusTalkText: { color: "#FDE68A", fontWeight: "900", fontSize: 10 },
  moraleLabel: { color: "#E2E8F0", fontWeight: "900", fontSize: 11 },
  jobOfferCard: {
    backgroundColor: "rgba(30,27,75,0.92)",
    borderRadius: 16,
    padding: 13,
    borderWidth: 1.5,
    borderColor: "#F5C451",
    gap: 6,
  },
  jobOfferTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 14, textAlign: "right" },
  jobAcceptBtn: {
    flex: 1,
    backgroundColor: "#F5C451",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  jobAcceptText: { color: "#090B10", fontWeight: "900", fontSize: 12 },
  jobDeclineBtn: {
    flex: 1,
    backgroundColor: "rgba(244,63,94,0.16)",
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.5)",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  jobDeclineText: { color: "#FDA4AF", fontWeight: "900", fontSize: 11 },
  pressCard: {
    backgroundColor: "rgba(15,23,42,0.95)",
    borderRadius: 16,
    padding: 13,
    borderWidth: 1.5,
    borderColor: "rgba(56,189,248,0.55)",
    gap: 6,
  },
  pressTitle: { color: "#7DD3FC", fontWeight: "900", fontSize: 13.5, textAlign: "right" },
  pressBtn: {
    backgroundColor: "rgba(56,189,248,0.12)",
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.4)",
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
});
