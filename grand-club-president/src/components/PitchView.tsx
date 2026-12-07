import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Svg, { Circle, Defs, Line, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { formatPlayerName, formatShortPlayerName } from "../utils/playerNames";
import { getExactRole, getFormationRowRoles, ROLE_COLORS } from "../utils/playerRoles";
import type { Player, PlayerRole, TacticalFormation } from "../types/game";

interface PitchViewProps {
  formation: TacticalFormation;
  allPlayers: Player[];
  startingXIIds: string[];
  jerseyColor?: string;
  jerseyAccent?: string;
  onSwapStarter: (outPlayerId: string, inPlayerId: string) => void;
  onAutoPick: () => void;
}

function shortLabel(name: string): string {
  return formatShortPlayerName(name);
}

function JerseyIcon({
  fill,
  accent,
  selected,
}: {
  fill: string;
  accent: string;
  selected: boolean;
}) {
  return (
    <Svg width={44} height={42} viewBox="0 0 44 42">
      {/* Jersey torso & sleeves */}
      <Path
        d="M14 4 L22 8 L30 4 L40 12 L35 20 L31 17 L31 38 L13 38 L13 17 L9 20 L4 12 Z"
        fill={selected ? "#F5C451" : fill}
        stroke={selected ? "#FFFFFF" : accent}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {/* Collar */}
      <Path d="M17 5 Q22 11 27 5" fill="none" stroke={selected ? "#090B10" : accent} strokeWidth={1.8} />
    </Svg>
  );
}

export default function PitchView({
  formation,
  allPlayers,
  startingXIIds,
  jerseyColor = "#1D4ED8",
  jerseyAccent = "#F5C451",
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

  const rowRoles = getFormationRowRoles(formation);

  // Assign starters into formation rows by exact role first, then coarse position fallback
  const remainingStarters = [...starters];
  const takeMatch = (pred: (p: Player) => boolean): Player | null => {
    const idx = remainingStarters.findIndex(pred);
    if (idx === -1) return null;
    return remainingStarters.splice(idx, 1)[0];
  };

  const rowDefs: { key: "GK" | "DEF" | "MID" | "FWD"; roles: PlayerRole[] }[] = [
    { key: "GK", roles: rowRoles.GK },
    { key: "DEF", roles: rowRoles.DEF },
    { key: "MID", roles: rowRoles.MID },
    { key: "FWD", roles: rowRoles.FWD },
  ];

  const rowAssigned: Record<"GK" | "DEF" | "MID" | "FWD", (Player | null)[]> = {
    GK: rowRoles.GK.map(() => null),
    DEF: rowRoles.DEF.map(() => null),
    MID: rowRoles.MID.map(() => null),
    FWD: rowRoles.FWD.map(() => null),
  };

  for (const row of rowDefs) {
    for (let i = 0; i < row.roles.length; i++) {
      const target = row.roles[i];
      const match = takeMatch((p) => getExactRole(p) === target);
      if (match) rowAssigned[row.key][i] = match;
    }
  }

  for (const row of rowDefs) {
    for (let i = 0; i < row.roles.length; i++) {
      if (rowAssigned[row.key][i]) continue;
      const match = takeMatch((p) => p.position === row.key);
      if (match) rowAssigned[row.key][i] = match;
    }
  }

  for (const row of rowDefs) {
    for (let i = 0; i < row.roles.length; i++) {
      if (rowAssigned[row.key][i]) continue;
      const next = remainingStarters.shift() || null;
      if (next) rowAssigned[row.key][i] = next;
    }
  }

  const toRowNodes = (key: "GK" | "DEF" | "MID" | "FWD") =>
    rowAssigned[key]
      .map((pl, i) => (pl ? { player: pl, slotRole: rowRoles[key][i] } : null))
      .filter((x): x is { player: Player; slotRole: PlayerRole } => Boolean(x));

  const sortedFwds = toRowNodes("FWD");
  const sortedMids = toRowNodes("MID");
  const sortedDefs = toRowNodes("DEF");
  const sortedGks = toRowNodes("GK");

  const renderNode = ({ player: pl, slotRole }: { player: Player; slotRole: PlayerRole }) => {
    const selected = selectedStarterId === pl.id;
    const actualRole = getExactRole(pl);
    const outOfPos = actualRole !== slotRole;
    const roleColor = ROLE_COLORS[actualRole];
    const isGk = pl.position === "GK";
    const fit = typeof pl.fitness === "number" ? pl.fitness : 96;
    const fitColor = fit >= 82 ? "#34D399" : fit >= 68 ? "#F59E0B" : "#F43F5E";

    return (
      <TouchableOpacity
        key={pl.id}
        activeOpacity={0.85}
        onPress={() => setSelectedStarterId(selected ? null : pl.id)}
        style={[styles.node, selected && styles.nodeSelected]}
      >
        <View style={{ position: "relative", alignItems: "center", justifyContent: "center" }}>
          <JerseyIcon
            fill={isGk ? "#F59E0B" : jerseyColor}
            accent={isGk ? "#111827" : jerseyAccent}
            selected={selected}
          />
          <Text
            style={[
              styles.ovrText,
              {
                position: "absolute",
                top: 13,
                color: selected ? "#090B10" : "#FFFFFF",
                textShadowColor: "rgba(0,0,0,0.85)",
                textShadowRadius: 3,
              },
            ]}
          >
            {pl.ovr}
          </Text>
        </View>
        <View
          style={{
            backgroundColor: roleColor,
            borderRadius: 5,
            paddingHorizontal: 5,
            paddingVertical: 1,
            borderWidth: outOfPos ? 1 : 0,
            borderColor: "#F5C451",
          }}
        >
          <Text style={{ color: "#090B10", fontWeight: "900", fontSize: 8.5 }}>
            {outOfPos ? `${actualRole}·${slotRole}` : actualRole}
          </Text>
        </View>
        <Text style={styles.nodeName} numberOfLines={1}>
          {shortLabel(pl.name)}
        </Text>
        {/* Mini Fitness Bar */}
        <View style={{ width: 34, height: 3, borderRadius: 2, backgroundColor: "rgba(0,0,0,0.5)", overflow: "hidden" }}>
          <View style={{ width: `${Math.max(12, Math.min(100, fit))}%`, height: "100%", backgroundColor: fitColor }} />
        </View>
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

      <View style={styles.pitch}>
        {/* EA FC Style Striped SVG Stadium Pitch */}
        <Svg width="100%" height="100%" viewBox="0 0 320 380" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="pitchGlow" cx="50%" cy="45%" r="65%">
              <Stop offset="0%" stopColor="#34D399" stopOpacity="0.16" />
              <Stop offset="100%" stopColor="#02190F" stopOpacity="0.45" />
            </RadialGradient>
          </Defs>
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => (
            <Rect
              key={s}
              x={0}
              y={s * 38}
              width={320}
              height={38}
              fill={s % 2 === 0 ? "#0B5332" : "#0F663E"}
            />
          ))}
          <Rect x={0} y={0} width={320} height={380} fill="url(#pitchGlow)" />
          <Rect x={10} y={10} width={300} height={360} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={1.4} />
          <Line x1={10} y1={190} x2={310} y2={190} stroke="rgba(255,255,255,0.35)" strokeWidth={1.3} />
          <Circle cx={160} cy={190} r={34} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={1.3} />
          <Circle cx={160} cy={190} r={2.5} fill="rgba(255,255,255,0.7)" />
          <Rect x={78} y={10} width={164} height={54} fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth={1.3} />
          <Rect x={118} y={10} width={84} height={20} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth={1.1} />
          <Rect x={78} y={316} width={164} height={54} fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth={1.3} />
          <Rect x={118} y={350} width={84} height={20} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth={1.1} />
        </Svg>

        {/* Attackers */}
        <View style={styles.lineRow}>{sortedFwds.map(renderNode)}</View>
        {/* Midfielders */}
        <View style={styles.lineRow}>{sortedMids.map(renderNode)}</View>
        {/* Defenders */}
        <View style={styles.lineRow}>{sortedDefs.map(renderNode)}</View>
        {/* Goalkeeper */}
        <View style={styles.lineRow}>{sortedGks.map(renderNode)}</View>
      </View>

      {selectedStarterId && (
        <View style={styles.swapTray}>
          <Text style={styles.swapTitle}>
            🔄 اختر بديلاً مكان {formatPlayerName(playerMap.get(selectedStarterId)?.name || "")}:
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
