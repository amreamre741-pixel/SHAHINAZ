import React, { useMemo, useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import PlayerAvatar from "../components/PlayerAvatar";
import PlayerCardModal from "../components/PlayerCardModal";
import PlayerCompareModal from "../components/PlayerCompareModal";
import { getAllWorldClubsSnapshot, LEAGUES } from "../data/leagues";
import { ageForeignClubForSeason, formatMoneyM } from "../engine/gameEngine";
import { formatPlayerName } from "../utils/playerNames";
import { getPlayerPlayStyles } from "../utils/playStyles";
import { getExactRole, ROLE_COLORS } from "../utils/playerRoles";
import { clubLabel, L, useLocale } from "../i18n";
import type { CareerState, Club, LeagueId, Player, PlayerRole } from "../types/game";

interface TransfersScreenProps {
  career: CareerState;
  initialSubTab?: "players" | "coaches" | "global" | "free";
  onBuyPlayer: (playerId: string) => void;
  onSignFreeAgent: (playerId: string) => void;
  onHireCoach: (coachId: string) => void;
  onNegotiateGlobal: (
    player: Player,
    fromClubName: string,
    offerM: number
  ) => { status: "accepted" | "counter" | "rejected"; counterM?: number; message: string };
}

const ROLE_FILTERS: ("ALL" | PlayerRole)[] = [
  "ALL",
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

function normalizeText(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");
}

export default function TransfersScreen({
  career,
  initialSubTab = "global",
  onBuyPlayer,
  onSignFreeAgent,
  onHireCoach,
  onNegotiateGlobal,
}: TransfersScreenProps) {
  const [subTab, setSubTab] = useState<"global" | "players" | "free" | "coaches">(initialSubTab);
  const [roleFilter, setRoleFilter] = useState<"ALL" | PlayerRole>("ALL");
  const [leagueFilter, setLeagueFilter] = useState<"ALL" | LeagueId>("ALL");
  const [withinBudgetOnly, setWithinBudgetOnly] = useState(false);
  const [youngOnly, setYoungOnly] = useState(false);
  const [starsOnly, setStarsOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"ovr" | "price" | "age">("ovr");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [previewTarget, setPreviewTarget] = useState<{ player: Player; club?: Club } | null>(null);
  const [compareTarget, setCompareTarget] = useState<{ player: Player; club?: Club } | null>(null);
  const [negTarget, setNegTarget] = useState<{ player: Player; clubName: string; flag: string } | null>(null);
  const [offerMult, setOfferMult] = useState<number>(1.0);
  const [negFeedback, setNegFeedback] = useState<string>("");
  const [counterOfferM, setCounterOfferM] = useState<number | null>(null);

  const club = career.clubs.find((c) => c.id === career.userClubId)!;
  const myPlayerNames = useMemo(() => new Set(club.players.map((p) => p.name)), [club.players]);

  const worldPlayers = useMemo(() => {
    const snap = getAllWorldClubsSnapshot();
    const leagueByClubId = new Map<string, { leagueId: LeagueId; flag: string }>();
    for (const item of snap) {
      leagueByClubId.set(item.club.id, { leagueId: item.league.id, flag: item.league.flag });
    }
    const currentLeagueMeta = LEAGUES.find((l) => l.id === career.leagueId) || LEAGUES[0];
    const list: { player: Player; club: Club; clubName: string; flag: string; leagueId: LeagueId }[] = [];
    const seenClubIds = new Set<string>([club.id]);

    // 1. Live domestic clubs from career.clubs (reflects AI transfers, regens, retirements!)
    for (const liveClub of career.clubs) {
      if (liveClub.id === club.id) continue;
      seenClubIds.add(liveClub.id);
      for (const pl of liveClub.players) {
        if (pl.ovr >= 70 && !pl.onLoanTo) {
          list.push({
            player: pl,
            club: liveClub,
            clubName: liveClub.nameAr,
            flag: currentLeagueMeta.flag,
            leagueId: career.leagueId,
          });
        }
      }
    }

    // 2. Live European & CWC clubs from career.europeClubs (guarantees EVERY Ballon d'Or / UCL star is searchable & buyable!)
    for (const ec of career.europeClubs || []) {
      if (seenClubIds.has(ec.id)) continue;
      seenClubIds.add(ec.id);
      const info = leagueByClubId.get(ec.id);
      const flag = info?.flag || "🌍";
      const lgId = info?.leagueId || career.leagueId;
      for (const pl of ec.players) {
        if (pl.ovr >= 70 && !pl.onLoanTo) {
          list.push({
            player: pl,
            club: ec,
            clubName: ec.nameAr,
            flag,
            leagueId: lgId,
          });
        }
      }
    }

    // 3. Remaining clubs from the other 4 leagues: deterministically aged & regenerated for career.season
    for (const item of snap) {
      if (item.league.id === career.leagueId || seenClubIds.has(item.club.id)) continue;
      seenClubIds.add(item.club.id);
      const agedClub = ageForeignClubForSeason(item.club, career.season || 2026);
      for (const pl of agedClub.players) {
        if (pl.ovr >= 70 && !pl.onLoanTo) {
          list.push({
            player: pl,
            club: agedClub,
            clubName: agedClub.nameAr,
            flag: item.league.flag,
            leagueId: item.league.id,
          });
        }
      }
    }
    return list;
  }, [club.id, career.leagueId, career.clubs, career.europeClubs, career.season]);

  const normQ = useMemo(() => normalizeText(query), [query]);

  const matchesCommon = (pl: Player, extraText = "", isFree = false) => {
    const role = getExactRole(pl);
    if (roleFilter !== "ALL" && role !== roleFilter) return false;
    if (withinBudgetOnly && !isFree && pl.valueM > club.budgetM) return false;
    if (youngOnly && pl.age > 23) return false;
    if (starsOnly && pl.ovr < 85) return false;
    if (normQ) {
      const hay = normalizeText(`${pl.name} ${formatPlayerName(pl.name)} ${pl.nationality} ${role} ${extraText}`);
      if (!hay.includes(normQ)) return false;
    }
    return true;
  };

  const sortPlayers = <T extends { player: Player }>(arr: T[]): T[] => {
    return arr.slice().sort((a, b) => {
      if (sortBy === "price") return a.player.valueM - b.player.valueM || b.player.ovr - a.player.ovr;
      if (sortBy === "age") return a.player.age - b.player.age || b.player.ovr - a.player.ovr;
      return b.player.ovr - a.player.ovr || a.player.valueM - b.player.valueM;
    });
  };

  const filteredWorldAll = useMemo(() => {
    const res = worldPlayers.filter((x) => {
      if (myPlayerNames.has(x.player.name)) return false;
      if (leagueFilter !== "ALL" && x.leagueId !== leagueFilter) return false;
      return matchesCommon(x.player, x.clubName, false);
    });
    return sortPlayers(res);
  }, [worldPlayers, myPlayerNames, leagueFilter, roleFilter, withinBudgetOnly, youngOnly, starsOnly, normQ, sortBy, club.budgetM]);

  const filteredWorld = filteredWorldAll.slice(0, 60);

  const filteredMarket = useMemo(() => {
    const res = career.transferMarket
      .filter((p) => matchesCommon(p, "", false))
      .map((player) => ({ player }));
    return sortPlayers(res).map((x) => x.player);
  }, [career.transferMarket, roleFilter, withinBudgetOnly, youngOnly, starsOnly, normQ, sortBy, club.budgetM]);

  const filteredFree = useMemo(() => {
    const res = (career.freeAgents || [])
      .filter((p) => matchesCommon(p, "", true))
      .map((player) => ({ player }));
    return sortPlayers(res).map((x) => x.player);
  }, [career.freeAgents, roleFilter, withinBudgetOnly, youngOnly, starsOnly, normQ, sortBy]);

  const hasActiveFilters =
    roleFilter !== "ALL" ||
    leagueFilter !== "ALL" ||
    withinBudgetOnly ||
    youngOnly ||
    starsOnly ||
    query.trim().length > 0;

  const resetFilters = () => {
    setRoleFilter("ALL");
    setLeagueFilter("ALL");
    setWithinBudgetOnly(false);
    setYoungOnly(false);
    setStarsOnly(false);
    setQuery("");
  };

  const openNegotiation = (item: { player: Player; clubName: string; flag: string }) => {
    setNegTarget(item);
    setOfferMult(1.0);
    setNegFeedback("");
    setCounterOfferM(null);
  };

  const submitOffer = (customOffer?: number) => {
    if (!negTarget) return;
    const offerM = customOffer ?? Math.round(negTarget.player.valueM * offerMult * 10) / 10;
    const res = onNegotiateGlobal(negTarget.player, negTarget.clubName, offerM);
    setNegFeedback(res.message);
    if (res.status === "accepted") {
      setCounterOfferM(null);
      setTimeout(() => setNegTarget(null), 900);
    } else if (res.status === "counter" && res.counterM) {
      setCounterOfferM(res.counterM);
    } else {
      setCounterOfferM(null);
    }
  };

  const activeCount =
    subTab === "global"
      ? filteredWorldAll.length
      : subTab === "players"
      ? filteredMarket.length
      : subTab === "free"
      ? filteredFree.length
      : career.coachMarket.length;

  return (
    <>
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Budget Strip */}
      <View style={styles.budgetBar}>
        <Text style={styles.budgetVal}>{formatMoneyM(club.budgetM)}</Text>
        <Text style={styles.budgetLabel}>{L("💰 ميزانية الانتقالات المتاحة", "💰 Available Transfer Budget")}</Text>
      </View>

      {/* 4 Sub-tabs */}
      <View style={styles.segRow}>
        <TouchableOpacity onPress={() => setSubTab("coaches")} style={[styles.segBtn, subTab === "coaches" && styles.segBtnActive]}>
          <Text style={[styles.segText, subTab === "coaches" && styles.segTextActive]}>{L("👔 المدربون", "👔 Coaches")}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setSubTab("free")} style={[styles.segBtn, subTab === "free" && styles.segBtnActive]}>
          <Text style={[styles.segText, subTab === "free" && styles.segTextActive]}>{L(`🆓 حر (${(career.freeAgents || []).length})`, `🆓 Free (${(career.freeAgents || []).length})`)}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setSubTab("players")} style={[styles.segBtn, subTab === "players" && styles.segBtnActive]}>
          <Text style={[styles.segText, subTab === "players" && styles.segTextActive]}>{L("⚡ فوري", "⚡ Instant")}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setSubTab("global")} style={[styles.segBtn, subTab === "global" && styles.segBtnActive]}>
          <Text style={[styles.segText, subTab === "global" && styles.segTextActive]}>{L("🔍 تفاوض", "🔍 Scout")}</Text>
        </TouchableOpacity>
      </View>

      {/* Pro Smart Search & Collapsible Filters (for all player tabs) */}
      {subTab !== "coaches" && (
        <View style={styles.searchCard}>
          {/* Search Input + Clear Button */}
          <View style={styles.searchWrap}>
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery("")} style={styles.clearBtn}>
                <Text style={styles.clearBtnTxt}>✕</Text>
              </TouchableOpacity>
            )}
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="🔍 ابحث بالاسم، النادي، الجنسية، أو المركز (CF، مبابي...)"
              placeholderTextColor="#64748B"
              style={styles.searchInput}
            />
          </View>

          {/* Compact Filter Toggle Bar */}
          <View style={styles.sortRow}>
            <TouchableOpacity
              onPress={() => setFiltersOpen((v) => !v)}
              style={[styles.sortChip, (filtersOpen || hasActiveFilters) && styles.sortChipActive]}
            >
              <Text style={[styles.sortTxt, (filtersOpen || hasActiveFilters) && { color: "#090B10" }]}>
                {filtersOpen ? "▲ إخفاء الفلاتر" : "⚙️ فلاتر وترتيب"}
              </Text>
            </TouchableOpacity>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {hasActiveFilters && (
                <TouchableOpacity onPress={resetFilters}>
                  <Text style={styles.resetTxt}>مسح</Text>
                </TouchableOpacity>
              )}
              <Text style={styles.countTxt}>{activeCount} لاعب</Text>
            </View>
          </View>

          {filtersOpen && (
            <View style={{ gap: 8, paddingTop: 2 }}>
              {/* Exact Role Horizontal Filter */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hChips}>
                {ROLE_FILTERS.map((rf) => {
                  const active = roleFilter === rf;
                  const badgeCol = rf === "ALL" ? "#F5C451" : ROLE_COLORS[rf];
                  return (
                    <TouchableOpacity
                      key={rf}
                      onPress={() => setRoleFilter(rf)}
                      style={[
                        styles.roleChip,
                        active && { backgroundColor: badgeCol, borderColor: badgeCol },
                      ]}
                    >
                      <Text style={[styles.roleChipTxt, active && { color: "#090B10" }]}>
                        {rf === "ALL" ? "الكل" : rf}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* 1-Tap Quick Smart Toggles */}
              <View style={styles.quickRow}>
                <TouchableOpacity
                  onPress={() => setWithinBudgetOnly((v) => !v)}
                  style={[styles.quickChip, withinBudgetOnly && styles.quickChipGreen]}
                >
                  <Text style={[styles.quickChipTxt, withinBudgetOnly && { color: "#052E16" }]}>
                    💰 ضمن ميزانيتي
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setYoungOnly((v) => !v)}
                  style={[styles.quickChip, youngOnly && styles.quickChipSky]}
                >
                  <Text style={[styles.quickChipTxt, youngOnly && { color: "#082F49" }]}>
                    🌱 مواهب ≤23
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setStarsOnly((v) => !v)}
                  style={[styles.quickChip, starsOnly && styles.quickChipGold]}
                >
                  <Text style={[styles.quickChipTxt, starsOnly && { color: "#090B10" }]}>
                    ⭐ نجوم 85+
                  </Text>
                </TouchableOpacity>
              </View>

              {/* League Filter (Global tab only) */}
              {subTab === "global" && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hChips}>
                  <TouchableOpacity
                    onPress={() => setLeagueFilter("ALL")}
                    style={[styles.leagueChip, leagueFilter === "ALL" && styles.leagueChipActive]}
                  >
                    <Text style={[styles.leagueChipTxt, leagueFilter === "ALL" && { color: "#FDE68A" }]}>
                      🌍 كل الدوريات
                    </Text>
                  </TouchableOpacity>
                  {LEAGUES.map((lg) => {
                    const active = leagueFilter === lg.id;
                    return (
                      <TouchableOpacity
                        key={lg.id}
                        onPress={() => setLeagueFilter(lg.id)}
                        style={[styles.leagueChip, active && styles.leagueChipActive]}
                      >
                        <Text style={[styles.leagueChipTxt, active && { color: "#FDE68A" }]}>
                          {lg.flag} {lg.shortAr}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              {/* Sort Bar */}
              <View style={{ flexDirection: "row-reverse", gap: 6 }}>
                {[
                  { id: "ovr" as const, label: "⭐ الأعلى تقييماً" },
                  { id: "price" as const, label: "💰 الأرخص" },
                  { id: "age" as const, label: "🌱 الأصغر سناً" },
                ].map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    onPress={() => setSortBy(s.id)}
                    style={[styles.sortChip, { flex: 1, alignItems: "center" }, sortBy === s.id && styles.sortChipActive]}
                  >
                    <Text style={[styles.sortTxt, sortBy === s.id && { color: "#090B10" }]}>{s.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </View>
      )}

      {/* TAB 1: GLOBAL 96-CLUB NEGOTIATION */}
      {subTab === "global" && (
        <View style={{ gap: 8 }}>
          {filteredWorld.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTxt}>لا توجد نتائج مطابقة. جرّب إزالة أحد الفلاتر أو توسيع البحث 🔍</Text>
            </View>
          ) : (
            filteredWorld.map((item) => {
              const role = getExactRole(item.player);
              const affordable = club.budgetM >= item.player.valueM;
              return (
                <View key={`${item.clubName}_${item.player.id}`} style={styles.rowCard}>
                  <TouchableOpacity onPress={() => openNegotiation(item)} style={styles.negBtn}>
                    <Text style={styles.negBtnText}>🤝 تفاوض</Text>
                    <Text style={styles.negBtnPrice}>{formatMoneyM(item.player.valueM)}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setPreviewTarget({ player: item.player, club: item.club })}
                    style={{ flex: 1, flexDirection: "row", alignItems: "center" }}
                  >
                    <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 8 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, flexWrap: "wrap", justifyContent: "flex-end" }}>
                        {getPlayerPlayStyles(item.player).map((ps) => (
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
                        <Text style={styles.nameText}>{formatPlayerName(item.player.name)}</Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2, flexWrap: "wrap", justifyContent: "flex-end" }}>
                        <Text style={{ color: affordable ? "#34D399" : "#F87171", fontWeight: "900", fontSize: 10.5 }}>
                          {formatMoneyM(item.player.valueM)}
                        </Text>
                        <Text style={styles.metaText}>
                          {item.flag} {item.clubName} · {item.player.age} سنة
                        </Text>
                      </View>
                    </View>

                    <View style={styles.ovrCol}>
                      <PlayerAvatar
                        name={item.player.name}
                        nationality={item.player.nationality}
                        ovr={item.player.ovr}
                        jerseyColor={item.club.primaryColor}
                        jerseyAccent={item.club.accentColor}
                        size={36}
                      />
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                        <View style={[styles.posBadge, { backgroundColor: ROLE_COLORS[role] }]}>
                          <Text style={styles.posText}>{role}</Text>
                        </View>
                        <Text style={[styles.ovrNum, { fontSize: 13 }]}>{item.player.ovr}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                </View>
              );
            })
          )}
        </View>
      )}

      {/* TAB 2: INSTANT MARKET */}
      {subTab === "players" && (
        <View style={{ gap: 8 }}>
          {filteredMarket.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTxt}>لا يوجد لاعبون مطابقون في السوق الفوري حالياً.</Text>
            </View>
          ) : (
            filteredMarket.map((pl) => {
              const canAfford = club.budgetM >= pl.valueM;
              const role = getExactRole(pl);
              return (
                <View key={pl.id} style={styles.rowCard}>
                  <TouchableOpacity disabled={!canAfford} onPress={() => onBuyPlayer(pl.id)} style={[styles.buyBtn, !canAfford && styles.buyBtnDisabled]}>
                    <Text style={[styles.buyBtnText, !canAfford && { color: "#64748B" }]}>
                      شراء {formatMoneyM(pl.valueM)}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setPreviewTarget({ player: pl })}
                    style={{ flex: 1, flexDirection: "row", alignItems: "center" }}
                  >
                    <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 8 }}>
                      <Text style={styles.nameText}>{formatPlayerName(pl.name)}</Text>
                      <Text style={styles.metaText}>
                        {pl.nationality} · {pl.age} سنة · راتب €{pl.wageK}K/أسبوع
                      </Text>
                    </View>

                    <View style={styles.ovrCol}>
                      <PlayerAvatar name={pl.name} nationality={pl.nationality} ovr={pl.ovr} size={36} />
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
            })
          )}
        </View>
      )}

      {/* TAB 3: FREE AGENTS (€0 TRANSFER FEE) */}
      {subTab === "free" && (
        <View style={{ gap: 8 }}>
          {filteredFree.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTxt}>لا يوجد لاعبون أحرار مطابقون حالياً.</Text>
            </View>
          ) : (
            filteredFree.map((pl) => {
              const role = getExactRole(pl);
              return (
                <View key={pl.id} style={[styles.rowCard, { borderColor: "rgba(52,211,153,0.35)" }]}>
                  <TouchableOpacity onPress={() => onSignFreeAgent(pl.id)} style={styles.buyBtn}>
                    <Text style={styles.buyBtnText}>✅ توقيع (€0)</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setPreviewTarget({ player: pl })}
                    style={{ flex: 1, flexDirection: "row", alignItems: "center" }}
                  >
                    <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 8 }}>
                      <Text style={styles.nameText}>{formatPlayerName(pl.name)}</Text>
                      <Text style={styles.metaText}>
                        🆓 حر · {pl.nationality} · {pl.age} سنة · راتب €{pl.wageK}K
                      </Text>
                    </View>

                    <View style={styles.ovrCol}>
                      <PlayerAvatar name={pl.name} nationality={pl.nationality} ovr={pl.ovr} size={36} />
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
            })
          )}
        </View>
      )}

      {/* TAB 4: COACHES */}
      {subTab === "coaches" && (
        <View style={{ gap: 8 }}>
          {career.coachMarket
            .slice()
            .sort((a, b) => b.ovr - a.ovr)
            .map((co) => {
              const canAfford = club.budgetM >= co.feeM;
              return (
                <View key={co.id} style={styles.rowCard}>
                  <TouchableOpacity disabled={!canAfford} onPress={() => onHireCoach(co.id)} style={[styles.buyBtn, !canAfford && styles.buyBtnDisabled]}>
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

      {/* Interactive Negotiation Modal */}
      <Modal visible={Boolean(negTarget)} transparent animationType="fade" onRequestClose={() => setNegTarget(null)}>
        <View style={styles.modalOverlay}>
          {negTarget && (
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>🤝 مفاوضات ضم {formatPlayerName(negTarget.player.name)}</Text>
              <Text style={styles.modalSub}>
                {negTarget.flag} {negTarget.clubName} · {getExactRole(negTarget.player)} · {negTarget.player.ovr} OVR · القيمة {formatMoneyM(negTarget.player.valueM)}
              </Text>

              <Text style={styles.offerPreview}>
                عرضك الحالي: {formatMoneyM(Math.round(negTarget.player.valueM * offerMult * 10) / 10)}
              </Text>

              <View style={styles.multRow}>
                {[
                  { m: 0.9, lbl: "-10%" },
                  { m: 1.0, lbl: "السعر" },
                  { m: 1.1, lbl: "+10%" },
                  { m: 1.25, lbl: "+25%" },
                  { m: 1.4, lbl: "+40%" },
                ].map((opt) => (
                  <TouchableOpacity
                    key={opt.lbl}
                    onPress={() => setOfferMult(opt.m)}
                    style={[styles.multChip, offerMult === opt.m && styles.multChipActive]}
                  >
                    <Text style={[styles.multTxt, offerMult === opt.m && { color: "#090B10" }]}>{opt.lbl}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {negFeedback ? <Text style={styles.feedbackTxt}>{negFeedback}</Text> : null}

              {counterOfferM !== null && (
                <TouchableOpacity onPress={() => submitOffer(counterOfferM)} style={[styles.submitBtn, { backgroundColor: "#34D399" }]}>
                  <Text style={styles.submitBtnTxt}>✅ قبول العرض المضاد ({formatMoneyM(counterOfferM)})</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity onPress={() => submitOffer()} style={styles.submitBtn}>
                <Text style={styles.submitBtnTxt}>إرسال العرض الرسمي 💼</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => setNegTarget(null)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnTxt}>إغلاق</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>
    </ScrollView>

    {/* FUT Card Preview Modal */}
    <PlayerCardModal
      player={previewTarget?.player || null}
      club={previewTarget?.club}
      onClose={() => setPreviewTarget(null)}
      onCompare={(pl) => {
        const clubRef = previewTarget?.club;
        setPreviewTarget(null);
        setCompareTarget({ player: pl, club: clubRef });
      }}
    />

    {/* Side-by-Side FUT Compare Modal */}
    <PlayerCompareModal
      visible={Boolean(compareTarget)}
      playerA={compareTarget?.player || null}
      clubA={compareTarget?.club}
      userClub={club}
      onClose={() => setCompareTarget(null)}
    />
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 12, gap: 10, paddingBottom: 28 },
  budgetBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(15,23,42,0.95)",
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(52,211,153,0.35)",
  },
  budgetLabel: { color: "#CBD5E1", fontWeight: "800", fontSize: 12 },
  budgetVal: { color: "#34D399", fontWeight: "900", fontSize: 18 },
  segRow: { flexDirection: "row", gap: 6 },
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
  },
  segBtnActive: { backgroundColor: "rgba(245,196,81,0.18)", borderColor: "#F5C451" },
  segText: { color: "#94A3B8", fontWeight: "800", fontSize: 11 },
  segTextActive: { color: "#FDE68A", fontWeight: "900" },
  searchCard: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 15,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.28)",
    gap: 8,
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(7,11,20,0.85)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.35)",
    borderRadius: 11,
    paddingHorizontal: 10,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 9,
    color: "#FFFFFF",
    fontSize: 12,
    textAlign: "right",
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(148,163,184,0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
  },
  clearBtnTxt: { color: "#CBD5E1", fontWeight: "900", fontSize: 11 },
  hChips: { flexDirection: "row", gap: 5 },
  roleChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: "rgba(30,41,59,0.8)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  roleChipTxt: { color: "#CBD5E1", fontWeight: "900", fontSize: 10.5 },
  quickRow: { flexDirection: "row-reverse", gap: 6 },
  quickChip: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: "rgba(30,41,59,0.75)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
  },
  quickChipGreen: { backgroundColor: "#34D399", borderColor: "#34D399" },
  quickChipSky: { backgroundColor: "#38BDF8", borderColor: "#38BDF8" },
  quickChipGold: { backgroundColor: "#F5C451", borderColor: "#F5C451" },
  quickChipTxt: { color: "#E2E8F0", fontWeight: "900", fontSize: 10.5 },
  leagueChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: "rgba(7,11,20,0.7)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
  },
  leagueChipActive: { backgroundColor: "rgba(245,196,81,0.18)", borderColor: "#F5C451" },
  leagueChipTxt: { color: "#94A3B8", fontWeight: "800", fontSize: 10.5 },
  sortRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 2,
  },
  sortChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(30,41,59,0.8)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  sortChipActive: { backgroundColor: "#F5C451", borderColor: "#F5C451" },
  sortTxt: { color: "#CBD5E1", fontWeight: "900", fontSize: 10 },
  countTxt: { color: "#94A3B8", fontWeight: "800", fontSize: 10.5 },
  resetTxt: { color: "#FB7185", fontWeight: "900", fontSize: 10.5 },
  emptyBox: {
    backgroundColor: "rgba(15,23,42,0.85)",
    borderRadius: 14,
    padding: 18,
    alignItems: "center",
  },
  emptyTxt: { color: "#94A3B8", fontWeight: "800", fontSize: 12, textAlign: "center" },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 14,
    padding: 9,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  ovrCol: { alignItems: "center", width: 48, gap: 3 },
  posBadge: { borderRadius: 5, paddingHorizontal: 4.5, paddingVertical: 1 },
  posText: { color: "#090B10", fontWeight: "900", fontSize: 8.5 },
  ovrNum: { color: "#FFFFFF", fontWeight: "900", fontSize: 16 },
  nameText: { color: "#FFFFFF", fontWeight: "900", fontSize: 13.5 },
  metaText: { color: "#94A3B8", fontWeight: "700", fontSize: 10.5, marginTop: 2 },
  negBtn: {
    backgroundColor: "#F5C451",
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
    alignItems: "center",
  },
  negBtnText: { color: "#090B10", fontWeight: "900", fontSize: 11 },
  negBtnPrice: { color: "#1E293B", fontWeight: "900", fontSize: 9.5 },
  buyBtn: { backgroundColor: "#34D399", borderRadius: 10, paddingHorizontal: 9, paddingVertical: 8 },
  buyBtnDisabled: { backgroundColor: "rgba(30,41,59,0.8)", borderWidth: 1, borderColor: "rgba(148,163,184,0.2)" },
  buyBtnText: { color: "#052E16", fontWeight: "900", fontSize: 10.5 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.78)", alignItems: "center", justifyContent: "center", padding: 18 },
  modalCard: {
    width: "100%",
    maxWidth: 350,
    backgroundColor: "#0F172A",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#F5C451",
    gap: 10,
  },
  modalTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 16, textAlign: "center" },
  modalSub: { color: "#CBD5E1", fontWeight: "700", fontSize: 11.5, textAlign: "center" },
  offerPreview: { color: "#34D399", fontWeight: "900", fontSize: 18, textAlign: "center" },
  multRow: { flexDirection: "row", justifyContent: "space-between", gap: 5 },
  multChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: "rgba(30,41,59,0.9)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
  },
  multChipActive: { backgroundColor: "#F5C451", borderColor: "#F5C451" },
  multTxt: { color: "#CBD5E1", fontWeight: "900", fontSize: 11 },
  feedbackTxt: { color: "#FDE68A", fontWeight: "800", fontSize: 12, textAlign: "center", lineHeight: 18 },
  submitBtn: { backgroundColor: "#F5C451", borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  submitBtnTxt: { color: "#090B10", fontWeight: "900", fontSize: 13.5 },
  cancelBtn: { paddingVertical: 8, alignItems: "center" },
  cancelBtnTxt: { color: "#94A3B8", fontWeight: "800", fontSize: 12.5 },
});
