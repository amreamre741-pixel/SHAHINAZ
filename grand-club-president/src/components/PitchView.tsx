import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { getFormationCounts } from "../engine/gameEngine";
import { getExactRole, getFormationRowRoles, ROLE_COLORS, sortRowForFormation } from "../utils/playerRoles";
import type { Player, PlayerRole, TacticalFormation } from "../types/game";

interface PitchViewProps {
  formation: TacticalFormation;
  allPlayers: Player[];
  startingXIIds: string[];
  onSwapStarter: (outPlayerId: string, inPlayerId: string) => void;
  onAutoPick: () => void;
}

function shortLabel(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? parts[parts.length - 1] : parts[0];
}

export default function PitchView({
  formation,
  allPlayers,
  startingXIIds,
  onSwapStarter,
  onAutoPick,
}: PitchViewProps) {
  const [selectedStarterId, setSelectedStarterId] = useState<string | null>(null);

  const playerMap = new Map(allPlayers.map((p) => [p.id, p]));
  const starters = startingXIIds
    .map((id) => playerMap.get(id))
    .filter((p): p is Player => Boolean(p && !p.onLoanTo));

  const starterSet = new Set(starters.map((p) => p.id));
  const bench = allPlayers
    .filter((p) => !starterSet.has(p.id) && !p.onLoanTo)
    .sort((a, b) => b.ovr - a.ovr);

  const counts = getFormationCounts(formation);
  const rowRoles = getFormationRowRoles(formation);
  const gks = starters.filter((p) => p.position === "GK").slice(0, 1);
  const defs = starters.filter((p) => p.position === "DEF").slice(0, counts.DEF);
  const mids = starters.filter((p) => p.position === "MID").slice(0, counts.MID);
  const fwds = starters.filter((p) => p.position === "FWD").slice(0, counts.FWD);

  // Fill any leftover starters into rows if user swapped out-of-position
  const placed = new Set([...gks, ...defs, ...mids, ...fwds].map((p) => p.id));
  const extras = starters.filter((p) => !placed.has(p.id));
  for (const ex of extras) {
    if (gks.length < 1) gks.push(ex);
    else if (defs.length < counts.DEF) defs.push(ex);
    else if (mids.length < counts.MID) mids.push(ex);
    else fwds.push(ex);
  }

  const sortedFwds = sortRowForFormation(fwds, rowRoles.FWD);
  const sortedMids = sortRowForFormation(mids, rowRoles.MID);
  const sortedDefs = sortRowForFormation(defs, rowRoles.DEF);
  const sortedGks = sortRowForFormation(gks, rowRoles.GK);

  const renderNode = ({ player: pl, slotRole }: { player: Player; slotRole: PlayerRole }) => {
    const selected = selectedStarterId === pl.id;
    const roleColor = ROLE_COLORS[slotRole];
    return (
      <TouchableOpacity
        key={pl.id}
        activeOpacity={0.85}
        onPress={() => setSelectedStarterId(selected ? null : pl.id)}
        style={[styles.node, selected && styles.nodeSelected]}
      >
        <View style={[styles.ovrCircle, selected && styles.ovrCircleSel]}>
          <Text style={[styles.ovrText, selected && { color: "#090B10" }]}>{pl.ovr}</Text>
        </View>
        <View style={{ backgroundColor: roleColor, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1 }}>
          <Text style={{ color: "#090B10", fontWeight: "900", fontSize: 8.5 }}>{slotRole}</Text>
        </View>
        <Text style={styles.nodeName} numberOfLines={1}>
          {shortLabel(pl.name)}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={onAutoPick} style={styles.autoBtn}>
          <Text style={styles.autoBtnText}>⚡ تلقائي</Text>
        </TouchableOpacity>
        <Text style={styles.title}>🟩 التشكيلة الأساسية ({formation}) · اضغط على لاعب لتبديله</Text>
      </View>

      <LinearGradient colors={["#0B4F30", "#0E6B3E", "#0B4F30"]} style={styles.pitch}>
        {/* Pitch Markings */}
        <View style={styles.halfLine} />
        <View style={styles.centerCircle} />
        <View style={styles.topBox} />
        <View style={styles.botBox} />

        {/* Attackers */}
        <View style={styles.lineRow}>{sortedFwds.map(renderNode)}</View>
        {/* Midfielders */}
        <View style={styles.lineRow}>{sortedMids.map(renderNode)}</View>
        {/* Defenders */}
        <View style={styles.lineRow}>{sortedDefs.map(renderNode)}</View>
        {/* Goalkeeper */}
        <View style={styles.lineRow}>{sortedGks.map(renderNode)}</View>
      </LinearGradient>

      {selectedStarterId && (
        <View style={styles.swapTray}>
          <Text style={styles.swapTitle}>
            🔄 اختر بديلاً مكان {playerMap.get(selectedStarterId)?.name}:
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {bench.map((bp) => {
              const role = getExactRole(bp);
              return (
                <TouchableOpacity
                  key={bp.id}
                  onPress={() => {
                    onSwapStarter(selectedStarterId, bp.id);
                    setSelectedStarterId(null);
                  }}
                  style={styles.benchChip}
                >
                  <Text style={styles.benchName}>{shortLabel(bp.name)}</Text>
                  <Text style={styles.benchMeta}>
                    {role} · {bp.ovr}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  title: { flex: 1, color: "#A7F3D0", fontWeight: "900", fontSize: 11.5, textAlign: "right" },
  autoBtn: {
    backgroundColor: "rgba(245,196,81,0.2)",
    borderWidth: 1,
    borderColor: "#F5C451",
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  autoBtnText: { color: "#FDE68A", fontWeight: "900", fontSize: 10.5 },
  pitch: {
    borderRadius: 16,
    borderWidth: 1.6,
    borderColor: "rgba(255,255,255,0.28)",
    paddingVertical: 14,
    paddingHorizontal: 6,
    minHeight: 265,
    justifyContent: "space-between",
    overflow: "hidden",
    position: "relative",
  },
  halfLine: {
    position: "absolute",
    top: "50%",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  centerCircle: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: 64,
    height: 64,
    marginLeft: -32,
    marginTop: -32,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
  },
  topBox: {
    position: "absolute",
    top: 0,
    left: "26%",
    right: "26%",
    height: 36,
    borderBottomWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  botBox: {
    position: "absolute",
    bottom: 0,
    left: "26%",
    right: "26%",
    height: 36,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  lineRow: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "center",
    zIndex: 2,
  },
  node: {
    alignItems: "center",
    width: 62,
    gap: 2,
  },
  nodeSelected: {
    transform: [{ scale: 1.08 }],
  },
  ovrCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(15,23,42,0.92)",
    borderWidth: 1.8,
    borderColor: "#F5C451",
    alignItems: "center",
    justifyContent: "center",
  },
  ovrCircleSel: {
    backgroundColor: "#F5C451",
    borderColor: "#FFFFFF",
  },
  ovrText: { color: "#FDE68A", fontWeight: "900", fontSize: 12.5 },
  nodeName: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 9.5,
    backgroundColor: "rgba(7,11,20,0.75)",
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    overflow: "hidden",
    maxWidth: 62,
    textAlign: "center",
  },
  swapTray: {
    backgroundColor: "rgba(15,23,42,0.95)",
    borderWidth: 1,
    borderColor: "#34D399",
    borderRadius: 12,
    padding: 9,
    gap: 6,
  },
  swapTitle: { color: "#A7F3D0", fontWeight: "900", fontSize: 11, textAlign: "right" },
  benchChip: {
    backgroundColor: "rgba(30,41,59,0.95)",
    borderWidth: 1,
    borderColor: "rgba(52,211,153,0.45)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "center",
  },
  benchName: { color: "#FFFFFF", fontWeight: "900", fontSize: 11 },
  benchMeta: { color: "#34D399", fontWeight: "800", fontSize: 9.5 },
});
