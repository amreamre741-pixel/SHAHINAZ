import React, { useMemo, useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import PlayerAvatar from "./PlayerAvatar";
import { formatMoneyM } from "../engine/gameEngine";
import { formatPlayerName, formatShortPlayerName } from "../utils/playerNames";
import { getExactRole } from "../utils/playerRoles";
import type { Club, Player } from "../types/game";

interface PlayerCompareModalProps {
  visible: boolean;
  playerA: Player | null;
  clubA?: Club;
  userClub: Club;
  onClose: () => void;
}

function hashSeed(s: string): number {
  let h = 1337;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function clampStat(v: number): number {
  return Math.max(38, Math.min(99, Math.round(v)));
}

function getSixStats(pl: Player) {
  const h = hashSeed(pl.name);
  const j = (shift: number) => ((h >> shift) % 9) - 4;
  const o = pl.ovr;
  const ageMod = pl.age <= 24 ? 3 : pl.age >= 33 ? -6 : 0;
  if (pl.position === "GK") {
    return [
      { label: "ارتماء (DIV)", val: clampStat(o + 2 + j(1)) },
      { label: "إمساك (HAN)", val: clampStat(o + 1 + j(3)) },
      { label: "ركل (KIC)", val: clampStat(o - 3 + j(5)) },
      { label: "ردة فعل (REF)", val: clampStat(o + 3 + j(7)) },
      { label: "سرعة (SPD)", val: clampStat(52 + j(9)) },
      { label: "تمركز (POS)", val: clampStat(o + 1 + j(11)) },
    ];
  }
  if (pl.position === "FWD") {
    return [
      { label: "السرعة (PAC)", val: clampStat(o + 2 + ageMod + j(1)) },
      { label: "التسديد (SHO)", val: clampStat(o + 3 + j(3)) },
      { label: "التمرير (PAS)", val: clampStat(o - 5 + j(5)) },
      { label: "المراوغة (DRI)", val: clampStat(o + 1 + j(7)) },
      { label: "الدفاع (DEF)", val: clampStat(o - 34 + j(9)) },
      { label: "البدنية (PHY)", val: clampStat(o - 6 + j(11)) },
    ];
  }
  if (pl.position === "MID") {
    return [
      { label: "السرعة (PAC)", val: clampStat(o - 2 + ageMod + j(1)) },
      { label: "التسديد (SHO)", val: clampStat(o - 4 + j(3)) },
      { label: "التمرير (PAS)", val: clampStat(o + 4 + j(5)) },
      { label: "المراوغة (DRI)", val: clampStat(o + 2 + j(7)) },
      { label: "الدفاع (DEF)", val: clampStat(o - 9 + j(9)) },
      { label: "البدنية (PHY)", val: clampStat(o - 3 + j(11)) },
    ];
  }
  return [
    { label: "السرعة (PAC)", val: clampStat(o - 4 + ageMod + j(1)) },
    { label: "التسديد (SHO)", val: clampStat(o - 24 + j(3)) },
    { label: "التمرير (PAS)", val: clampStat(o - 6 + j(5)) },
    { label: "المراوغة (DRI)", val: clampStat(o - 11 + j(7)) },
    { label: "الدفاع (DEF)", val: clampStat(o + 4 + j(9)) },
    { label: "البدنية (PHY)", val: clampStat(o + 3 + j(11)) },
  ];
}

export default function PlayerCompareModal({
  visible,
  playerA,
  clubA,
  userClub,
  onClose,
}: PlayerCompareModalProps) {
  const candidates = useMemo(() => {
    const active = userClub.players.filter((p) => !p.onLoanTo && p.id !== playerA?.id);
    if (!playerA) return active.sort((a, b) => b.ovr - a.ovr);
    return active.sort((a, b) => {
      const sameA = a.position === playerA.position ? 1 : 0;
      const sameB = b.position === playerA.position ? 1 : 0;
      if (sameB !== sameA) return sameB - sameA;
      return b.ovr - a.ovr;
    });
  }, [userClub.players, playerA]);

  const [selectedBId, setSelectedBId] = useState<string | null>(null);
  if (!visible || !playerA) return null;

  const playerB =
    (selectedBId ? candidates.find((p) => p.id === selectedBId) : null) || candidates[0];
  if (!playerB) return null;

  const statsA = getSixStats(playerA);
  const statsB = getSixStats(playerB);
  const ovrDiff = playerA.ovr - playerB.ovr;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <LinearGradient colors={["#0F172A", "#0B1222", "#070B14"]} style={styles.sheet}>
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeTxt}>✕</Text>
            </TouchableOpacity>
            <Text style={styles.title}>⚖️ مقارنة اللاعبين (FUT Compare)</Text>
          </View>

          <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 6 }} showsVerticalScrollIndicator={false}>
            {/* Side-by-Side Headers */}
            <View style={styles.vsRow}>
              {/* Player B (Your Squad) */}
              <View style={styles.playerCol}>
                <PlayerAvatar
                  name={playerB.name}
                  nationality={playerB.nationality}
                  ovr={playerB.ovr}
                  jerseyColor={userClub.primaryColor}
                  jerseyAccent={userClub.accentColor}
                  size={54}
                />
                <Text style={styles.pName} numberOfLines={1}>{formatPlayerName(playerB.name)}</Text>
                <Text style={styles.pSub}>
                  {getExactRole(playerB)} · {playerB.ovr} OVR · {playerB.age}س
                </Text>
                <Text style={styles.pMoney}>{formatMoneyM(playerB.valueM)}</Text>
              </View>

              <View style={styles.vsBadge}>
                <Text style={styles.vsTxt}>VS</Text>
                <Text
                  style={[
                    styles.diffPill,
                    { color: ovrDiff > 0 ? "#34D399" : ovrDiff < 0 ? "#F43F5E" : "#F5C451" },
                  ]}
                >
                  {ovrDiff > 0 ? `+${ovrDiff}` : ovrDiff} OVR
                </Text>
              </View>

              {/* Player A (Target) */}
              <View style={styles.playerCol}>
                <PlayerAvatar
                  name={playerA.name}
                  nationality={playerA.nationality}
                  ovr={playerA.ovr}
                  jerseyColor={clubA?.primaryColor || "#F5C451"}
                  jerseyAccent={clubA?.accentColor || "#FFFFFF"}
                  size={54}
                />
                <Text style={styles.pName} numberOfLines={1}>{formatPlayerName(playerA.name)}</Text>
                <Text style={styles.pSub}>
                  {getExactRole(playerA)} · {playerA.ovr} OVR · {playerA.age}س
                </Text>
                <Text style={[styles.pMoney, { color: "#F5C451" }]}>{formatMoneyM(playerA.valueM)}</Text>
              </View>
            </View>

            {/* 6 Attributes Comparison Bars */}
            <View style={styles.statsCard}>
              {statsA.map((stA, idx) => {
                const stB = statsB[idx];
                const aWins = stA.val > stB.val;
                const bWins = stB.val > stA.val;
                return (
                  <View key={stA.label} style={styles.cmpRow}>
                    <Text style={[styles.cmpNum, bWins && { color: "#34D399" }]}>{stB.val}</Text>
                    <View style={styles.cmpMid}>
                      <Text style={styles.cmpLbl}>{stA.label}</Text>
                      <View style={styles.dualTrack}>
                        <View style={styles.halfLeft}>
                          <View
                            style={[
                              styles.fillBar,
                              { width: `${stB.val}%`, backgroundColor: bWins ? "#34D399" : "#64748B" },
                            ]}
                          />
                        </View>
                        <View style={styles.halfRight}>
                          <View
                            style={[
                              styles.fillBar,
                              { width: `${stA.val}%`, backgroundColor: aWins ? "#F5C451" : "#64748B" },
                            ]}
                          />
                        </View>
                      </View>
                    </View>
                    <Text style={[styles.cmpNum, aWins && { color: "#F5C451" }]}>{stA.val}</Text>
                  </View>
                );
              })}
            </View>

            {/* Switch Player B Picker */}
            <Text style={styles.pickLabel}>🔄 قارن مع لاعب آخر من فريقك ({userClub.nameAr}):</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {candidates.slice(0, 14).map((cp) => {
                const active = cp.id === playerB.id;
                return (
                  <TouchableOpacity
                    key={cp.id}
                    onPress={() => setSelectedBId(cp.id)}
                    style={[styles.pickChip, active && styles.pickChipActive]}
                  >
                    <Text style={[styles.pickName, active && { color: "#090B10" }]} numberOfLines={1}>
                      {formatShortPlayerName(cp.name)}
                    </Text>
                    <Text style={[styles.pickMeta, active && { color: "#1E293B" }]}>
                      {getExactRole(cp)} · {cp.ovr}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </ScrollView>
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(3,7,18,0.88)", justifyContent: "center", padding: 12 },
  sheet: {
    borderRadius: 22,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "#38BDF8",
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
  title: { color: "#7DD3FC", fontWeight: "900", fontSize: 15 },
  vsRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  playerCol: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "rgba(15,23,42,0.85)",
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 3,
  },
  pName: { color: "#FFFFFF", fontWeight: "900", fontSize: 12.5, textAlign: "center" },
  pSub: { color: "#94A3B8", fontWeight: "800", fontSize: 10 },
  pMoney: { color: "#34D399", fontWeight: "900", fontSize: 11 },
  vsBadge: { alignItems: "center", gap: 3 },
  vsTxt: { color: "#F5C451", fontWeight: "900", fontSize: 15 },
  diffPill: { fontWeight: "900", fontSize: 11 },
  statsCard: {
    backgroundColor: "rgba(7,11,20,0.75)",
    borderRadius: 14,
    padding: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  cmpRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  cmpNum: { color: "#CBD5E1", fontWeight: "900", fontSize: 13, width: 26, textAlign: "center" },
  cmpMid: { flex: 1, gap: 3 },
  cmpLbl: { color: "#94A3B8", fontWeight: "800", fontSize: 10, textAlign: "center" },
  dualTrack: { flexDirection: "row", gap: 4, height: 6 },
  halfLeft: {
    flex: 1,
    backgroundColor: "rgba(148,163,184,0.18)",
    borderRadius: 99,
    overflow: "hidden",
    alignItems: "flex-end",
  },
  halfRight: {
    flex: 1,
    backgroundColor: "rgba(148,163,184,0.18)",
    borderRadius: 99,
    overflow: "hidden",
    alignItems: "flex-start",
  },
  fillBar: { height: "100%", borderRadius: 99 },
  pickLabel: { color: "#CBD5E1", fontWeight: "800", fontSize: 11, textAlign: "right" },
  pickChip: {
    backgroundColor: "rgba(30,41,59,0.85)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
  },
  pickChipActive: { backgroundColor: "#38BDF8", borderColor: "#38BDF8" },
  pickName: { color: "#FFFFFF", fontWeight: "900", fontSize: 11 },
  pickMeta: { color: "#94A3B8", fontWeight: "800", fontSize: 9.5 },
});
