import React, { useMemo, useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { getAllWorldClubsSnapshot } from "../data/leagues";
import { formatMoneyM } from "../engine/gameEngine";
import { t } from "../i18n";
import { getExactRole, ROLE_COLORS } from "../utils/playerRoles";
import type { CareerState, Player, PlayerPosition } from "../types/game";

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

const POS_COLORS: Record<PlayerPosition, string> = {
  GK: "#F59E0B",
  DEF: "#38BDF8",
  MID: "#34D399",
  FWD: "#F43F5E",
};

export default function TransfersScreen({
  career,
  initialSubTab = "global",
  onBuyPlayer,
  onSignFreeAgent,
  onHireCoach,
  onNegotiateGlobal,
}: TransfersScreenProps) {
  const [subTab, setSubTab] = useState<"global" | "players" | "free" | "coaches">(initialSubTab);
  const [posFilter, setPosFilter] = useState<"ALL" | PlayerPosition>("ALL");
  const [query, setQuery] = useState("");
  const [negTarget, setNegTarget] = useState<{ player: Player; clubName: string; flag: string } | null>(null);
  const [offerMult, setOfferMult] = useState<number>(1.0);
  const [negFeedback, setNegFeedback] = useState<string>("");
  const [counterOfferM, setCounterOfferM] = useState<number | null>(null);

  const club = career.clubs.find((c) => c.id === career.userClubId)!;
  const myPlayerNames = useMemo(() => new Set(club.players.map((p) => p.name)), [club.players]);

  const worldPlayers = useMemo(() => {
    const snap = getAllWorldClubsSnapshot();
    const list: { player: Player; clubName: string; flag: string }[] = [];
    for (const item of snap) {
      if (item.club.id === club.id) continue;
      for (const pl of item.club.players) {
        if (pl.ovr >= 78) {
          list.push({ player: pl, clubName: item.club.nameAr, flag: item.league.flag });
        }
      }
    }
    return list.sort((a, b) => b.player.ovr - a.player.ovr);
  }, [club.id]);

  const filteredWorld = useMemo(() => {
    const q = query.trim().toLowerCase();
    return worldPlayers
      .filter((x) => !myPlayerNames.has(x.player.name))
      .filter((x) => (posFilter === "ALL" ? true : x.player.position === posFilter))
      .filter((x) => !q || x.player.name.toLowerCase().includes(q) || x.clubName.toLowerCase().includes(q))
      .slice(0, 45);
  }, [worldPlayers, myPlayerNames, posFilter, query]);

  const players = career.transferMarket
    .filter((p) => (posFilter === "ALL" ? true : p.position === posFilter))
    .sort((a, b) => b.ovr - a.ovr);

  const freeAgents = (career.freeAgents || [])
    .filter((p) => (posFilter === "ALL" ? true : p.position === posFilter))
    .sort((a, b) => b.ovr - a.ovr);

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

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Budget Strip */}
      <View style={styles.budgetBar}>
        <Text style={styles.budgetVal}>{formatMoneyM(club.budgetM)}</Text>
        <Text style={styles.budgetLabel}>💰 ميزانية الانتقالات المتاحة</Text>
      </View>

      {/* 4 Sub-tabs */}
      <View style={styles.segRow}>
        <TouchableOpacity onPress={() => setSubTab("coaches")} style={[styles.segBtn, subTab === "coaches" && styles.segBtnActive]}>
          <Text style={[styles.segText, subTab === "coaches" && styles.segTextActive]}>👔 المدربون</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setSubTab("free")} style={[styles.segBtn, subTab === "free" && styles.segBtnActive]}>
          <Text style={[styles.segText, subTab === "free" && styles.segTextActive]}>🆓 حر ({(career.freeAgents || []).length})</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setSubTab("players")} style={[styles.segBtn, subTab === "players" && styles.segBtnActive]}>
          <Text style={[styles.segText, subTab === "players" && styles.segTextActive]}>⚡ فوري</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setSubTab("global")} style={[styles.segBtn, subTab === "global" && styles.segBtnActive]}>
          <Text style={[styles.segText, subTab === "global" && styles.segTextActive]}>🔍 تفاوض</Text>
        </TouchableOpacity>
      </View>

      {subTab !== "coaches" && (
        <View style={styles.filterRow}>
          {(["ALL", "GK", "DEF", "MID", "FWD"] as const).map((pos) => (
            <TouchableOpacity
              key={pos}
              onPress={() => setPosFilter(pos)}
              style={[styles.filterChip, posFilter === pos && styles.filterChipActive]}
            >
              <Text style={[styles.filterText, posFilter === pos && styles.filterTextActive]}>
                {t.positions[pos]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* TAB 1: GLOBAL 96-CLUB NEGOTIATION */}
      {subTab === "global" && (
        <View style={{ gap: 8 }}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="🔍 ابحث باسم اللاعب أو النادي (مبابي، صلاح، بايرن...)"
            placeholderTextColor="#64748B"
            style={styles.searchInput}
          />
          {filteredWorld.map((item) => (
            <View key={`${item.clubName}_${item.player.id}`} style={styles.rowCard}>
              <TouchableOpacity onPress={() => openNegotiation(item)} style={styles.negBtn}>
                <Text style={styles.negBtnText}>🤝 تفاوض</Text>
              </TouchableOpacity>

              <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 10 }}>
                <Text style={styles.nameText}>{item.player.name}</Text>
                <Text style={styles.metaText}>
                  {item.flag} {item.clubName} · {item.player.age} سنة · القيمة {formatMoneyM(item.player.valueM)}
                </Text>
              </View>

              <View style={styles.ovrCol}>
                {(() => {
                  const role = getExactRole(item.player);
                  return (
                    <View style={[styles.posBadge, { backgroundColor: ROLE_COLORS[role] }]}>
                      <Text style={styles.posText}>{role}</Text>
                    </View>
                  );
                })()}
                <Text style={styles.ovrNum}>{item.player.ovr}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* TAB 2: INSTANT MARKET */}
      {subTab === "players" && (
        <View style={{ gap: 8 }}>
          {players.map((pl) => {
            const canAfford = club.budgetM >= pl.valueM;
            const role = getExactRole(pl);
            return (
              <View key={pl.id} style={styles.rowCard}>
                <TouchableOpacity disabled={!canAfford} onPress={() => onBuyPlayer(pl.id)} style={[styles.buyBtn, !canAfford && styles.buyBtnDisabled]}>
                  <Text style={[styles.buyBtnText, !canAfford && { color: "#64748B" }]}>
                    شراء {formatMoneyM(pl.valueM)}
                  </Text>
                </TouchableOpacity>

                <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 10 }}>
                  <Text style={styles.nameText}>{pl.name}</Text>
                  <Text style={styles.metaText}>
                    {pl.nationality} · {pl.age} سنة · راتب €{pl.wageK}K/أسبوع
                  </Text>
                </View>

                <View style={styles.ovrCol}>
                  <View style={[styles.posBadge, { backgroundColor: ROLE_COLORS[role] }]}>
                    <Text style={styles.posText}>{role}</Text>
                  </View>
                  <Text style={styles.ovrNum}>{pl.ovr}</Text>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* TAB 3: FREE AGENTS (€0 TRANSFER FEE) */}
      {subTab === "free" && (
        <View style={{ gap: 8 }}>
          {freeAgents.length === 0 ? (
            <Text style={[styles.metaText, { textAlign: "center", paddingVertical: 18 }]}>
              لا يوجد لاعبون أحرار بهذا المركز حالياً. سيتجدد السوق بداية الموسم القادم!
            </Text>
          ) : (
            freeAgents.map((pl) => {
              const role = getExactRole(pl);
              return (
                <View key={pl.id} style={[styles.rowCard, { borderColor: "rgba(52,211,153,0.35)" }]}>
                  <TouchableOpacity onPress={() => onSignFreeAgent(pl.id)} style={styles.buyBtn}>
                    <Text style={styles.buyBtnText}>✅ توقيع مجاني (€0)</Text>
                  </TouchableOpacity>

                  <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 10 }}>
                    <Text style={styles.nameText}>{pl.name}</Text>
                    <Text style={styles.metaText}>
                      🆓 انتقال حر · {pl.nationality} · {pl.age} سنة · راتب €{pl.wageK}K/أسبوع
                    </Text>
                  </View>

                  <View style={styles.ovrCol}>
                    <View style={[styles.posBadge, { backgroundColor: ROLE_COLORS[role] }]}>
                      <Text style={styles.posText}>{role}</Text>
                    </View>
                    <Text style={styles.ovrNum}>{pl.ovr}</Text>
                  </View>
                </View>
              );
            })
          )}
        </View>
      )}

      {/* TAB 3: COACHES */}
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
              <Text style={styles.modalTitle}>🤝 مفاوضات ضم {negTarget.player.name}</Text>
              <Text style={styles.modalSub}>
                {negTarget.flag} {negTarget.clubName} · {negTarget.player.ovr} OVR · القيمة السوقية {formatMoneyM(negTarget.player.valueM)}
              </Text>

              <Text style={styles.offerPreview}>
                عرضك الحالي: {formatMoneyM(Math.round(negTarget.player.valueM * offerMult * 10) / 10)}
              </Text>

              <View style={styles.multRow}>
                {[
                  { label: "-10%", val: 0.9 },
                  { label: "السوق", val: 1.0 },
                  { label: "+10%", val: 1.1 },
                  { label: "+20%", val: 1.2 },
                  { label: "+30%", val: 1.3 },
                ].map((m) => (
                  <TouchableOpacity
                    key={m.label}
                    onPress={() => setOfferMult(m.val)}
                    style={[styles.multChip, offerMult === m.val && styles.multChipActive]}
                  >
                    <Text style={[styles.multTxt, offerMult === m.val && { color: "#090B10" }]}>{m.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {negFeedback !== "" && <Text style={styles.feedbackTxt}>{negFeedback}</Text>}

              {counterOfferM !== null ? (
                <TouchableOpacity onPress={() => submitOffer(counterOfferM)} style={[styles.submitBtn, { backgroundColor: "#34D399" }]}>
                  <Text style={styles.submitBtnTxt}>✅ قبول السعر المطلوب ({formatMoneyM(counterOfferM)})</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity onPress={() => submitOffer()} style={styles.submitBtn}>
                  <Text style={styles.submitBtnTxt}>📩 إرسال العرض الرسمي</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity onPress={() => setNegTarget(null)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnTxt}>إغلاق</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 12, gap: 10, paddingBottom: 28 },
  budgetBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(6,78,59,0.38)",
    borderWidth: 1,
    borderColor: "rgba(52,211,153,0.45)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  budgetLabel: { color: "#A7F3D0", fontWeight: "900", fontSize: 12.5 },
  budgetVal: { color: "#34D399", fontWeight: "900", fontSize: 16 },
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
  searchInput: {
    backgroundColor: "rgba(15,23,42,0.95)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.35)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#FFFFFF",
    fontSize: 12.5,
    textAlign: "right",
  },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  ovrCol: { alignItems: "center", width: 42, gap: 3 },
  posBadge: { borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1.5 },
  posText: { color: "#090B10", fontWeight: "900", fontSize: 9 },
  ovrNum: { color: "#FFFFFF", fontWeight: "900", fontSize: 16 },
  nameText: { color: "#FFFFFF", fontWeight: "900", fontSize: 13.5 },
  metaText: { color: "#94A3B8", fontWeight: "700", fontSize: 10.5, marginTop: 2 },
  negBtn: { backgroundColor: "#F5C451", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  negBtnText: { color: "#090B10", fontWeight: "900", fontSize: 11 },
  buyBtn: { backgroundColor: "#34D399", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  buyBtnDisabled: { backgroundColor: "rgba(30,41,59,0.8)", borderWidth: 1, borderColor: "rgba(148,163,184,0.2)" },
  buyBtnText: { color: "#052E16", fontWeight: "900", fontSize: 11 },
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
