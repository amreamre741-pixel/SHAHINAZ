import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import PitchView from "../components/PitchView";
import PlayerAvatar from "../components/PlayerAvatar";
import PlayerCardModal, { getMoraleInfo } from "../components/PlayerCardModal";
import { getMaxScoutSlots, SCOUT_REGIONS } from "../data/scoutingRegions";
import { autoPickStartingXI, formatMoneyM, getWeeklyWagesM } from "../engine/gameEngine";
import { L, t, useLocale } from "../i18n";
import { formatPlayerName } from "../utils/playerNames";
import { getPlayerMythicTrait, getPlayerPlayStyles } from "../utils/playStyles";
import { getExactRole, getRoleLabel, ROLE_AR_LABELS, ROLE_COLORS } from "../utils/playerRoles";
import type {
  CareerState,
  ClubTactics,
  PlayerPosition,
  PlayerRole,
  ScoutRegionId,
  TacticalFormation,
  TacticalMentality,
  YouthProspect,
} from "../types/game";

interface SquadScreenProps {
  career: CareerState;
  onSellPlayer: (playerId: string) => void;
  onGoToCoachMarket: () => void;
  onStartScout: (regionId: ScoutRegionId, targetRole?: PlayerRole) => void;
  onPromoteYouth: (prospectId: string) => void;
  onSellYouth: (prospectId: string) => void;
  onUpdateTactics: (tactics: ClubTactics) => void;
  onSwapStarter: (outId: string, inId: string) => void;
  onAutoPickXI: () => void;
  onRenewContract: (playerId: string) => void;
  onLoanPlayer: (playerId: string) => void;
  onPraisePlayer: (playerId: string) => void;
}

const FORMATIONS: TacticalFormation[] = ["4-3-3", "4-2-3-1", "3-5-2", "4-4-2", "5-3-2"];
const MENTALITY_OPTS: { id: TacticalMentality; label: string; emoji: string; color: string }[] = [
  { id: "attacking", label: "هجومي", emoji: "🔥", color: "#F43F5E" },
  { id: "gegenpress", label: "ضغط عالٍ", emoji: "⚡", color: "#F5C451" },
  { id: "balanced", label: "متوازن", emoji: "⚖️", color: "#34D399" },
  { id: "defensive", label: "دفاعي", emoji: "🛡️", color: "#38BDF8" },
];

const POS_COLORS: Record<PlayerPosition, string> = {
  GK: "#F59E0B",
  DEF: "#38BDF8",
  MID: "#34D399",
  FWD: "#F43F5E",
};

const TRAIT_LABELS: Record<YouthProspect["trait"], { label: string; color: string }> = {
  wonderkid: { label: "🌟 موهبة خارقة", color: "#F5C451" },
  clinical: { label: "🎯 هداف فطري", color: "#F43F5E" },
  playmaker: { label: "🧠 صانع ألعاب", color: "#34D399" },
  speedster: { label: "⚡ سريع جداً", color: "#38BDF8" },
  wall: { label: "🛡️ صخرة دفاعية", color: "#A78BFA" },
};

export default function SquadScreen({
  career,
  onSellPlayer,
  onGoToCoachMarket,
  onStartScout,
  onPromoteYouth,
  onSellYouth,
  onUpdateTactics,
  onSwapStarter,
  onAutoPickXI,
  onRenewContract,
  onLoanPlayer,
  onPraisePlayer,
}: SquadScreenProps) {
  const [subTab, setSubTab] = useState<"pitch" | "roster" | "academy">("pitch");
  const [filter, setFilter] = useState<"ALL" | PlayerPosition>("ALL");
  const [scoutRole, setScoutRole] = useState<"ALL" | PlayerRole>("ALL");
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const club = career.clubs.find((c) => c.id === career.userClubId)!;
  const selectedPlayer = selectedPlayerId
    ? club.players.find((p) => p.id === selectedPlayerId) || null
    : null;
  const tactics: ClubTactics = career.tactics || { formation: "4-3-3", mentality: "balanced" };
  const startingXIIds =
    Array.isArray(career.startingXIIds) && career.startingXIIds.length > 0
      ? career.startingXIIds
      : autoPickStartingXI(club, tactics.formation);
  const expiringCount = club.players.filter(
    (p) => !p.onLoanTo && (p.contractYears ?? 2) <= 1
  ).length;

  const academy = career.youthAcademy || [];
  const missions = career.activeScoutMissions || [];
  const maxSlots = getMaxScoutSlots(club.facilities.youth);
  const wonderkidPct = Math.round((0.16 + Math.min(10, club.facilities.youth) * 0.032) * 100);

  const ROLE_DISPLAY_ORDER: PlayerRole[] = [
    "CF",
    "LW",
    "RW",
    "CAM",
    "CM",
    "CDM",
    "LB",
    "CB",
    "RB",
    "GK",
  ];

  const filteredPlayers = club.players.filter((p) =>
    filter === "ALL" ? true : p.position === filter
  );

  const groupedByRole = ROLE_DISPLAY_ORDER.map((role) => ({
    role,
    players: filteredPlayers
      .filter((p) => getExactRole(p) === role)
      .sort((a, b) => b.ovr - a.ovr || (b.potential || b.ovr) - (a.potential || a.ovr)),
  })).filter((g) => g.players.length > 0);

  return (
    <>
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Clean 3-Tab Switcher: Pitch/Tactics | Squad Roster | Youth Academy */}
      <View style={styles.topTabs}>
        <TouchableOpacity
          onPress={() => setSubTab("academy")}
          style={[styles.topTab, subTab === "academy" && styles.topTabActiveGreen]}
        >
          <Text style={[styles.topTabText, subTab === "academy" && styles.topTabTextActive]}>
            {L(`🌱 الأكاديمية (${academy.length})`, `🌱 Academy (${academy.length})`)}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setSubTab("roster")}
          style={[styles.topTab, subTab === "roster" && styles.topTabActive]}
        >
          <Text style={[styles.topTabText, subTab === "roster" && styles.topTabTextActive]}>
            {L(`👥 القائمة (${club.players.length})`, `👥 Roster (${club.players.length})`)}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setSubTab("pitch")}
          style={[styles.topTab, subTab === "pitch" && styles.topTabActive]}
        >
          <Text style={[styles.topTabText, subTab === "pitch" && styles.topTabTextActive]}>
            {L("🟩 التشكيلة", "🟩 Lineup")}
          </Text>
        </TouchableOpacity>
      </View>

      {subTab === "pitch" ? (
        <>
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
                  {club.coach.nationality} · تقييم {club.coach.ovr} · أسلوب {club.coach.style}
                </Text>
              </View>
            </View>
          </View>

          {/* Tactics & Formation Card */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>🎯 التكتيك والخطة ({tactics.formation})</Text>
            <View style={styles.filterRow}>
              {FORMATIONS.map((f) => {
                const active = tactics.formation === f;
                return (
                  <TouchableOpacity
                    key={f}
                    onPress={() => onUpdateTactics({ ...tactics, formation: f })}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterText, active && styles.filterTextActive]}>{f}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.filterRow}>
              {MENTALITY_OPTS.map((m) => {
                const active = tactics.mentality === m.id;
                return (
                  <TouchableOpacity
                    key={m.id}
                    onPress={() => onUpdateTactics({ ...tactics, mentality: m.id })}
                    style={[
                      styles.filterChip,
                      active && { backgroundColor: m.color, borderColor: m.color },
                    ]}
                  >
                    <Text style={[styles.filterText, { fontSize: 10.5 }, active && { color: "#090B10" }]}>
                      {m.emoji} {m.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* SM27 Deep Tactical Instructions (Passing / Defense Line / Tempo) */}
            <View style={{ gap: 6, marginTop: 4, paddingTop: 6, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.08)" }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View style={{ flexDirection: "row", gap: 5 }}>
                  {(
                    [
                      { id: "short" as const, lbl: "قصير" },
                      { id: "mixed" as const, lbl: "متوازن" },
                      { id: "direct" as const, lbl: "مباشر" },
                    ] as const
                  ).map((opt) => {
                    const active = (tactics.passingStyle || "mixed") === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => onUpdateTactics({ ...tactics, passingStyle: opt.id })}
                        style={[styles.filterChip, { paddingHorizontal: 9, paddingVertical: 4 }, active && styles.filterChipActive]}
                      >
                        <Text style={[styles.filterText, { fontSize: 10 }, active && styles.filterTextActive]}>{opt.lbl}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={{ color: "#94A3B8", fontWeight: "900", fontSize: 10.5 }}>🎯 أسلوب التمرير</Text>
              </View>

              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View style={{ flexDirection: "row", gap: 5 }}>
                  {(
                    [
                      { id: "high" as const, lbl: "متقدم" },
                      { id: "balanced" as const, lbl: "متوازن" },
                      { id: "deep" as const, lbl: "متأخر" },
                    ] as const
                  ).map((opt) => {
                    const active = (tactics.defensiveLine || "balanced") === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => onUpdateTactics({ ...tactics, defensiveLine: opt.id })}
                        style={[
                          styles.filterChip,
                          { paddingHorizontal: 9, paddingVertical: 4 },
                          active && { backgroundColor: "#38BDF8", borderColor: "#38BDF8" },
                        ]}
                      >
                        <Text style={[styles.filterText, { fontSize: 10 }, active && { color: "#090B10" }]}>{opt.lbl}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={{ color: "#94A3B8", fontWeight: "900", fontSize: 10.5 }}>🛡️ خط الدفاع</Text>
              </View>

              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View style={{ flexDirection: "row", gap: 5 }}>
                  {(
                    [
                      { id: "fast" as const, lbl: "سريع ⚡" },
                      { id: "normal" as const, lbl: "عادي" },
                      { id: "slow" as const, lbl: "بطيء 🧊" },
                    ] as const
                  ).map((opt) => {
                    const active = (tactics.tempo || "normal") === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => onUpdateTactics({ ...tactics, tempo: opt.id })}
                        style={[
                          styles.filterChip,
                          { paddingHorizontal: 9, paddingVertical: 4 },
                          active && { backgroundColor: "#34D399", borderColor: "#34D399" },
                        ]}
                      >
                        <Text style={[styles.filterText, { fontSize: 10 }, active && { color: "#090B10" }]}>{opt.lbl}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={{ color: "#94A3B8", fontWeight: "900", fontSize: 10.5 }}>⏱️ إيقاع اللعب</Text>
              </View>
            </View>
          </View>

          {/* Interactive Starting XI Pitch View */}
          <PitchView
            allPlayers={club.players}
            startingXIIds={startingXIIds}
            formation={tactics.formation}
            jerseyColor={club.primaryColor}
            jerseyAccent={club.accentColor}
            onSwapStarter={onSwapStarter}
            onAutoPick={onAutoPickXI}
          />
        </>
      ) : subTab === "roster" ? (
        <>
          {/* Expiring Contracts Notice Banner */}
          {expiringCount > 0 && (
            <View style={styles.contractWarnBanner}>
              <Text style={styles.contractWarnText}>
                📝 لديك {expiringCount} لاعبين تنتهي عقودهم بنهاية الموسم (يمكنك التجديد الآن أو سيتم تجديدهم تلقائياً إن نسيت).
              </Text>
            </View>
          )}

          {/* Squad Summary & Position Filters */}
          <View style={styles.summaryRow}>
            <Text style={styles.summaryMeta}>
              الرواتب: {formatMoneyM(getWeeklyWagesM(club))}/أسبوع
            </Text>
            <Text style={styles.summaryTitle}>🃏 اضغط أي لاعب لبطاقته ({club.players.length})</Text>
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

          {/* Players List Grouped by Exact Role (CF -> LW -> RW -> CAM -> CM -> CDM -> LB -> CB -> RB -> GK) */}
          <View style={{ gap: 14 }}>
            {groupedByRole.map(({ role, players }) => (
              <View key={role} style={{ gap: 8 }}>
                <View style={styles.roleSectionHeader}>
                  <Text style={styles.roleSectionCount}>
                    {players.length} {players.length === 1 ? "لاعب" : "لاعبين"}
                  </Text>
                  <View style={styles.roleSectionLine} />
                  <View style={styles.roleSectionTitleWrap}>
                    <Text style={styles.roleSectionTitle}>{ROLE_AR_LABELS[role]}</Text>
                    <View style={[styles.roleSectionPill, { backgroundColor: ROLE_COLORS[role] }]}>
                      <Text style={styles.roleSectionPillText}>{role}</Text>
                    </View>
                  </View>
                </View>

                {players.map((pl) => {
                  const sellVal = Math.round(pl.valueM * 0.92 * 10) / 10;
                  const yearsLeft = typeof pl.contractYears === "number" ? pl.contractYears : 2;
                  const isExpiring = !pl.onLoanTo && yearsLeft <= 1;
                  const canLoan = !pl.onLoanTo && pl.age <= 23;
                  const morale = getMoraleInfo(pl.morale);
                  return (
                    <View
                      key={pl.id}
                      style={[
                        styles.playerRow,
                        isExpiring && styles.playerRowExpiring,
                        pl.onLoanTo ? styles.playerRowLoaned : null,
                      ]}
                    >
                      <View style={styles.actionCol}>
                        {!pl.onLoanTo && (
                          <TouchableOpacity onPress={() => onSellPlayer(pl.id)} style={styles.sellBtn}>
                            <Text style={styles.sellBtnText}>بيع {formatMoneyM(sellVal)}</Text>
                          </TouchableOpacity>
                        )}
                        {isExpiring && (
                          <TouchableOpacity onPress={() => onRenewContract(pl.id)} style={styles.renewBtn}>
                            <Text style={styles.renewBtnText}>📝 تجديد</Text>
                          </TouchableOpacity>
                        )}
                        {canLoan && (
                          <TouchableOpacity onPress={() => onLoanPlayer(pl.id)} style={styles.loanBtn}>
                            <Text style={styles.loanBtnText}>✈️ إعارة</Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setSelectedPlayerId(pl.id)}
                        style={{ flex: 1, flexDirection: "row", alignItems: "center" }}
                      >
                        <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 8 }}>
                          <View style={styles.nameLine}>
                            <Text style={{ fontSize: 11 }}>{morale.emoji}</Text>
                            {pl.injuredDays > 0 && <Text style={styles.injTag}>🏥 {pl.injuredDays}ي</Text>}
                            {pl.onLoanTo ? (
                              <View style={styles.loanBadge}>
                                <Text style={styles.loanBadgeText}>✈️ معار: {pl.onLoanTo}</Text>
                              </View>
                            ) : (
                              <View style={[styles.contractPill, isExpiring && styles.contractPillWarn]}>
                                <Text style={[styles.contractPillText, isExpiring && styles.contractPillWarnText]}>
                                  📝 {yearsLeft} {yearsLeft === 1 ? "سنة" : "سنوات"}
                                </Text>
                              </View>
                            )}
                            {pl.potential && pl.potential > pl.ovr && (
                              <View style={styles.potMiniBadge}>
                                <Text style={styles.potMiniText}>🌱⭐{pl.potential}</Text>
                              </View>
                            )}
                            {(() => {
                              const mt = getPlayerMythicTrait(pl);
                              if (!mt) return null;
                              return (
                                <View
                                  style={{
                                    backgroundColor: "rgba(192,38,211,0.3)",
                                    borderColor: mt.color,
                                    borderWidth: 1.2,
                                    borderRadius: 6,
                                    paddingHorizontal: 5,
                                    paddingVertical: 1,
                                  }}
                                >
                                  <Text style={{ color: "#F5C451", fontSize: 9, fontWeight: "900" }}>
                                    {mt.shortBadge}
                                  </Text>
                                </View>
                              );
                            })()}
                            {getPlayerPlayStyles(pl).map((ps) => (
                              <View
                                key={ps.meta.id}
                                style={{
                                  backgroundColor:
                                    ps.tier === "gold" ? "rgba(245,196,81,0.22)" : "rgba(148,163,184,0.16)",
                                  borderColor: ps.tier === "gold" ? "#F5C451" : "rgba(148,163,184,0.45)",
                                  borderWidth: 1,
                                  borderRadius: 6,
                                  paddingHorizontal: 4,
                                  paddingVertical: 1,
                                }}
                              >
                                <Text
                                  style={{
                                    color: ps.tier === "gold" ? "#FDE68A" : "#E2E8F0",
                                    fontSize: 9,
                                    fontWeight: "900",
                                  }}
                                >
                                  {ps.meta.emoji}
                                  {ps.tier === "gold" ? "+" : ""}
                                </Text>
                              </View>
                            ))}
                            <Text style={styles.playerName}>{formatPlayerName(pl.name)}</Text>
                          </View>
                          <View style={styles.metaRow}>
                            <Text style={styles.statChip}>🎯 {pl.assists}</Text>
                            <Text style={styles.statChip}>⚽ {pl.goals}</Text>
                            <Text style={styles.wageChip}>€{pl.wageK}K</Text>
                            <Text style={styles.playerMeta}>
                              {pl.nationality} · {pl.age} سنة
                            </Text>
                          </View>
                        </View>

                        <View style={styles.ovrCol}>
                          <PlayerAvatar
                            name={pl.name}
                            nationality={pl.nationality}
                            ovr={pl.ovr}
                            jerseyColor={club.primaryColor}
                            jerseyAccent={club.accentColor}
                            size={38}
                          />
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                            <View style={[styles.posBadge, { backgroundColor: ROLE_COLORS[role] }]}>
                              <Text style={styles.posText}>{role}</Text>
                            </View>
                            <Text style={[styles.ovrNum, { fontSize: 13 }]}>{pl.ovr}</Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        </>
      ) : (
        <>
          {/* Academy Level & Scouting Power Banner */}
          <View style={styles.academyHero}>
            <View style={styles.academyHeroTop}>
              <View style={styles.slotPill}>
                <Text style={styles.slotPillText}>
                  🔭 البعثات: {missions.length} / {maxSlots}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.academyHeroTitle}>🌱 أكاديمية {club.nameAr}</Text>
                <Text style={styles.academyHeroSub}>
                  مستوى الأكاديمية: {club.facilities.youth}/10 · فرصة موهبة خارقة: {wonderkidPct}%
                </Text>
              </View>
            </View>
            <Text style={styles.academyTip}>
              💡 طوّر «أكاديمية الناشئين» في المنشآت لزيادة عدد الكشافين (حتى 3) واكتشاف مواهب بإمكانية ⭐94+!
            </Text>
          </View>

          {/* Active Scout Missions */}
          {missions.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>✈️ بعثات الكشافين النشطة ({missions.length})</Text>
              <View style={{ gap: 8 }}>
                {missions.map((m) => {
                  const pct = Math.min(100, Math.round(((m.totalDays - m.daysRemaining) / m.totalDays) * 100));
                  return (
                    <View key={m.id} style={styles.missionRow}>
                      <View style={styles.missionTop}>
                        <Text style={styles.missionDays}>متبقي {m.daysRemaining} يوم</Text>
                        <Text style={styles.missionTitle}>
                          {m.flag} كشاف في {m.regionNameAr}
                          {m.targetRole ? ` · 🎯 ${m.targetRole}` : ""}
                        </Text>
                      </View>
                      <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${Math.max(8, pct)}%` }]} />
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {/* Youth Academy Discovered Prospects */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>🌟 مواهب الأكاديمية الجاهزة ({academy.length}/10)</Text>
            {academy.length === 0 ? (
              <Text style={styles.emptyText}>
                لا توجد مواهب في الأكاديمية حالياً — أرسل كشافاً لأحد البلدان بالأسفل!
              </Text>
            ) : (
              <View style={{ gap: 9 }}>
                {academy.map((yp) => {
                  const tr = TRAIT_LABELS[yp.trait];
                  const mythic = getPlayerMythicTrait(yp);
                  const sellPrice = Math.max(0.5, Math.round(yp.valueM * 0.95 * 10) / 10);
                  return (
                    <View
                      key={yp.id}
                      style={[
                        styles.prospectCard,
                        mythic && { borderColor: mythic.color, borderWidth: 1.5, backgroundColor: "rgba(88,28,135,0.28)" },
                      ]}
                    >
                      <View style={styles.prospectTop}>
                        <View style={styles.potBadge}>
                          <Text style={styles.potLabel}>إمكانية</Text>
                          <Text style={styles.potNum}>⭐ {yp.potential}</Text>
                        </View>
                        <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 10 }}>
                          <Text style={styles.prospectName}>
                            {yp.flag} {formatPlayerName(yp.name)}
                          </Text>
                          <Text style={styles.prospectMeta}>
                            {yp.age} سنة · {yp.nationality} · قيمة {formatMoneyM(yp.valueM)} · راتب €{yp.wageK}K
                          </Text>
                          <View style={{ flexDirection: "row", gap: 5, flexWrap: "wrap", justifyContent: "flex-end" }}>
                            {mythic && (
                              <View
                                style={[
                                  styles.traitPill,
                                  { borderColor: mythic.color, backgroundColor: "rgba(192,38,211,0.28)" },
                                ]}
                              >
                                <Text style={[styles.traitText, { color: "#F5C451" }]}>
                                  {mythic.emoji} ظاهرة نادرة ({mythic.nameEn})
                                </Text>
                              </View>
                            )}
                            <View style={[styles.traitPill, { borderColor: tr.color }]}>
                              <Text style={[styles.traitText, { color: tr.color }]}>{tr.label}</Text>
                            </View>
                          </View>
                        </View>
                        <View style={styles.ovrCol}>
                          {(() => {
                            const role = getExactRole({
                              name: yp.name,
                              position: yp.position,
                              role: yp.role,
                            });
                            return (
                              <View style={[styles.posBadge, { backgroundColor: ROLE_COLORS[role] }]}>
                                <Text style={styles.posText}>{role}</Text>
                              </View>
                            );
                          })()}
                          <Text style={styles.ovrNum}>{yp.ovr}</Text>
                        </View>
                      </View>

                      <View style={styles.prospectActions}>
                        <TouchableOpacity
                          onPress={() => onSellYouth(yp.id)}
                          style={styles.sellYouthBtn}
                        >
                          <Text style={styles.sellYouthText}>💰 بيع ({formatMoneyM(sellPrice)})</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => onPromoteYouth(yp.id)}
                          style={styles.promoteBtn}
                        >
                          <Text style={styles.promoteText}>⬆️ تصعيد للفريق الأول (مجاناً)</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* 9-Country Global Scouting Map with Target Role Selector */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>🌍 إرسال كشاف عالمي (حدّد المركز ثم اختر دولة)</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
            >
              {(["ALL", ...ROLE_DISPLAY_ORDER] as const).map((r) => {
                const active = scoutRole === r;
                const badgeColor = r === "ALL" ? "#F5C451" : ROLE_COLORS[r];
                return (
                  <TouchableOpacity
                    key={r}
                    onPress={() => setScoutRole(r)}
                    style={[
                      styles.filterChip,
                      { flex: 0, paddingHorizontal: 10 },
                      active && { backgroundColor: badgeColor, borderColor: badgeColor },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        { fontSize: 10.5 },
                        active && { color: "#090B10" },
                      ]}
                    >
                      {r === "ALL" ? "🎲 الكل" : `${r} · ${ROLE_AR_LABELS[r]}`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <View style={styles.regionsGrid}>
              {SCOUT_REGIONS.map((reg) => {
                const activeHere = missions.some((m) => m.region === reg.id);
                const disabled = activeHere || missions.length >= maxSlots;
                return (
                  <TouchableOpacity
                    key={reg.id}
                    activeOpacity={0.85}
                    disabled={disabled}
                    onPress={() => onStartScout(reg.id, scoutRole === "ALL" ? undefined : scoutRole)}
                    style={[
                      styles.regionCard,
                      activeHere && styles.regionCardBusy,
                      disabled && !activeHere && { opacity: 0.55 },
                    ]}
                  >
                    <Text style={styles.regionFlag}>{reg.flag}</Text>
                    <Text style={styles.regionName}>{reg.nameAr}</Text>
                    <Text style={styles.regionSpec}>
                      {scoutRole === "ALL" ? reg.specialtyAr : `🎯 ${scoutRole} (${ROLE_AR_LABELS[scoutRole]})`}
                    </Text>
                    <View style={styles.regionCostPill}>
                      <Text style={styles.regionCostText}>
                        {activeHere ? "✈️ جاري البحث" : `${formatMoneyM(reg.costM)} · ${reg.days}ي`}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </>
      )}
    </ScrollView>
    <PlayerCardModal
      player={selectedPlayer}
      club={club}
      isUserPlayer
      onClose={() => setSelectedPlayerId(null)}
      onPraise={(id) => onPraisePlayer(id)}
      onRenew={(id) => onRenewContract(id)}
      onLoan={(id) => {
        onLoanPlayer(id);
        setSelectedPlayerId(null);
      }}
    />
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 12, gap: 10, paddingBottom: 28 },
  topTabs: { flexDirection: "row-reverse", gap: 8 },
  topTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 13,
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
  },
  topTabActive: { backgroundColor: "#F5C451", borderColor: "#F5C451" },
  topTabActiveGreen: { backgroundColor: "#34D399", borderColor: "#34D399" },
  topTabText: { color: "#CBD5E1", fontWeight: "900", fontSize: 12 },
  topTabTextActive: { color: "#090B10" },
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
  potMiniBadge: {
    backgroundColor: "rgba(52,211,153,0.18)",
    borderWidth: 1,
    borderColor: "rgba(52,211,153,0.5)",
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  potMiniText: { color: "#34D399", fontWeight: "900", fontSize: 9.5 },
  metaRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end", gap: 6, marginTop: 3 },
  playerMeta: { color: "#94A3B8", fontWeight: "700", fontSize: 10.5 },
  wageChip: { color: "#FDE68A", fontWeight: "800", fontSize: 10 },
  statChip: { color: "#34D399", fontWeight: "800", fontSize: 10 },
  sellBtn: {
    backgroundColor: "rgba(239,68,68,0.16)",
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.45)",
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  sellBtnText: { color: "#FCA5A5", fontWeight: "900", fontSize: 10.5 },
  academyHero: {
    backgroundColor: "rgba(6,78,59,0.42)",
    borderRadius: 16,
    padding: 13,
    borderWidth: 1.4,
    borderColor: "rgba(52,211,153,0.5)",
    gap: 8,
  },
  academyHeroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  academyHeroTitle: { color: "#FFFFFF", fontWeight: "900", fontSize: 16 },
  academyHeroSub: { color: "#A7F3D0", fontWeight: "800", fontSize: 11, marginTop: 2 },
  slotPill: {
    backgroundColor: "rgba(15,23,42,0.85)",
    borderWidth: 1,
    borderColor: "#34D399",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  slotPillText: { color: "#34D399", fontWeight: "900", fontSize: 11 },
  academyTip: { color: "#CBD5E1", fontWeight: "700", fontSize: 10.5, textAlign: "right" },
  card: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
    gap: 9,
  },
  sectionTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 13.5, textAlign: "right" },
  emptyText: { color: "#94A3B8", fontWeight: "700", fontSize: 12, textAlign: "center", paddingVertical: 10 },
  missionRow: {
    backgroundColor: "rgba(30,41,59,0.65)",
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  missionTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  missionTitle: { color: "#FFFFFF", fontWeight: "900", fontSize: 12.5 },
  missionDays: { color: "#38BDF8", fontWeight: "900", fontSize: 11 },
  progressTrack: { height: 6, borderRadius: 99, backgroundColor: "rgba(15,23,42,0.9)", overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 99, backgroundColor: "#34D399" },
  prospectCard: {
    backgroundColor: "rgba(20,30,52,0.92)",
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(52,211,153,0.32)",
    gap: 9,
  },
  prospectTop: { flexDirection: "row", alignItems: "center" },
  potBadge: {
    backgroundColor: "rgba(245,196,81,0.16)",
    borderWidth: 1,
    borderColor: "#F5C451",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
    alignItems: "center",
  },
  potLabel: { color: "#FDE68A", fontSize: 8.5, fontWeight: "800" },
  potNum: { color: "#F5C451", fontSize: 13, fontWeight: "900" },
  prospectName: { color: "#FFFFFF", fontWeight: "900", fontSize: 14 },
  prospectMeta: { color: "#94A3B8", fontWeight: "700", fontSize: 10.5, marginTop: 2 },
  traitPill: {
    marginTop: 4,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: "rgba(15,23,42,0.7)",
  },
  traitText: { fontWeight: "900", fontSize: 10 },
  prospectActions: { flexDirection: "row", gap: 8 },
  promoteBtn: {
    flex: 1.5,
    backgroundColor: "#34D399",
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: "center",
  },
  promoteText: { color: "#052E16", fontWeight: "900", fontSize: 11.5 },
  sellYouthBtn: {
    flex: 1,
    backgroundColor: "rgba(245,196,81,0.16)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.5)",
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: "center",
  },
  sellYouthText: { color: "#FDE68A", fontWeight: "900", fontSize: 11 },
  regionsGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 8,
  },
  regionCard: {
    width: "31.8%",
    backgroundColor: "rgba(30,41,59,0.75)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.28)",
    borderRadius: 13,
    paddingVertical: 9,
    paddingHorizontal: 6,
    alignItems: "center",
    gap: 3,
  },
  regionCardBusy: {
    borderColor: "#34D399",
    backgroundColor: "rgba(6,78,59,0.4)",
  },
  regionFlag: { fontSize: 22 },
  regionName: { color: "#FFFFFF", fontWeight: "900", fontSize: 12 },
  regionSpec: { color: "#94A3B8", fontWeight: "700", fontSize: 9.5, textAlign: "center" },
  regionCostPill: {
    marginTop: 2,
    backgroundColor: "rgba(15,23,42,0.85)",
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  regionCostText: { color: "#FDE68A", fontWeight: "900", fontSize: 9.5 },
  tacticsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pitchToggleBtn: {
    backgroundColor: "rgba(52,211,153,0.16)",
    borderWidth: 1,
    borderColor: "rgba(52,211,153,0.45)",
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  pitchToggleText: { color: "#6EE7B7", fontWeight: "900", fontSize: 10.5 },
  contractWarnBanner: {
    backgroundColor: "rgba(245,158,11,0.14)",
    borderWidth: 1,
    borderColor: "rgba(245,158,11,0.5)",
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  contractWarnText: {
    color: "#FDE68A",
    fontWeight: "800",
    fontSize: 11,
    textAlign: "right",
    lineHeight: 16,
  },
  actionCol: {
    gap: 5,
    alignItems: "stretch",
    minWidth: 74,
  },
  playerRowExpiring: {
    borderColor: "rgba(245,158,11,0.55)",
  },
  playerRowLoaned: {
    borderColor: "rgba(56,189,248,0.45)",
    opacity: 0.88,
  },
  renewBtn: {
    backgroundColor: "rgba(52,211,153,0.2)",
    borderWidth: 1,
    borderColor: "rgba(52,211,153,0.6)",
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 5,
    alignItems: "center",
  },
  renewBtnText: { color: "#6EE7B7", fontWeight: "900", fontSize: 10 },
  loanBtn: {
    backgroundColor: "rgba(56,189,248,0.18)",
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.55)",
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 5,
    alignItems: "center",
  },
  loanBtnText: { color: "#7DD3FC", fontWeight: "900", fontSize: 10 },
  contractPill: {
    backgroundColor: "rgba(148,163,184,0.14)",
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  contractPillText: { color: "#CBD5E1", fontWeight: "800", fontSize: 9 },
  contractPillWarn: {
    backgroundColor: "rgba(245,158,11,0.22)",
    borderWidth: 1,
    borderColor: "rgba(245,158,11,0.6)",
  },
  contractPillWarnText: { color: "#FDE68A" },
  loanBadge: {
    backgroundColor: "rgba(56,189,248,0.2)",
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.5)",
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  loanBadgeText: { color: "#7DD3FC", fontWeight: "900", fontSize: 9 },
  roleSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 2,
    marginTop: 2,
  },
  roleSectionCount: {
    color: "#64748B",
    fontSize: 10.5,
    fontWeight: "800",
  },
  roleSectionLine: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(148,163,184,0.16)",
  },
  roleSectionTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  roleSectionTitle: {
    color: "#E2E8F0",
    fontSize: 12,
    fontWeight: "900",
  },
  roleSectionPill: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    minWidth: 34,
    alignItems: "center",
  },
  roleSectionPillText: {
    color: "#090B10",
    fontSize: 10,
    fontWeight: "900",
  },
});
