import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Svg, { Circle, Defs, Line, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { formatPlayerName, formatShortPlayerName } from "../utils/playerNames";
import {
  computeSquadChemistry,
  getPairChemistry,
  getPlayerPlayStyles,
  getTeamPlayStyleBonus,
} from "../utils/playStyles";
import { getExactRole, getFormationRowRoles, ROLE_COLORS } from "../utils/playerRoles";
import { L } from "../i18n";
import type { Player, PlayerRole, TacticalFormation } from "../types/game";

const CUSTOM_MID_ROLES_KEY = "@gcp_custom_mid_roles_v1";
const MID_ROLE_OPTIONS: ("CDM" | "CM" | "CAM")[] = ["CDM", "CM", "CAM"];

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
  const [customMidByForm, setCustomMidByForm] = useState<Record<string, PlayerRole[]>>({});

  useEffect(() => {
    AsyncStorage.getItem(CUSTOM_MID_ROLES_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") setCustomMidByForm(parsed);
      })
      .catch(() => {});
  }, []);

  const updateMidSlotRole = (slotIdx: number, nextRole: "CDM" | "CM" | "CAM") => {
    const baseMid = getFormationRowRoles(formation).MID;
    const currentMid =
      customMidByForm[formation] && customMidByForm[formation].length === baseMid.length
        ? [...customMidByForm[formation]]
        : [...baseMid];
    currentMid[slotIdx] = nextRole;
    const updated = { ...customMidByForm, [formation]: currentMid };
    setCustomMidByForm(updated);
    AsyncStorage.setItem(CUSTOM_MID_ROLES_KEY, JSON.stringify(updated)).catch(() => {});
  };

  const resetMidRoles = () => {
    const updated = { ...customMidByForm };
    delete updated[formation];
    setCustomMidByForm(updated);
    AsyncStorage.setItem(CUSTOM_MID_ROLES_KEY, JSON.stringify(updated)).catch(() => {});
  };

  const playerMap = new Map(allPlayers.map((p) => [p.id, p]));
  const starters = startingXIIds
    .map((id) => playerMap.get(id))
    .filter((p): p is Player => Boolean(p && !p.onLoanTo));

  const starterSet = new Set(starters.map((p) => p.id));
  const bench = allPlayers
    .filter((p) => !starterSet.has(p.id) && !p.onLoanTo)
    .sort((a, b) => b.ovr - a.ovr);

  const rowRoles = getFormationRowRoles(formation, customMidByForm[formation]);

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

  const chem = computeSquadChemistry(starters);
  const psBonus = getTeamPlayStyleBonus(starters);

  // Compute SVG anchor coordinates for Chemistry Link Lines between starters
  const rowArrays = [sortedFwds, sortedMids, sortedDefs, sortedGks];
  const rowYs = [52, 142, 232, 326];
  const positionedRows = rowArrays.map((arr, rIdx) => {
    const n = arr.length;
    return arr.map((item, i) => ({
      player: item.player,
      x: n === 1 ? 160 : (320 / (n + 1)) * (i + 1),
      y: rowYs[rIdx],
    }));
  });

  const chemLines: { x1: number; y1: number; x2: number; y2: number; strength: "gold" | "green" }[] = [];
  // Horizontal links within each row
  for (const row of positionedRows) {
    for (let i = 0; i < row.length - 1; i++) {
      const st = getPairChemistry(row[i].player, row[i + 1].player);
      if (st !== "none") {
        chemLines.push({ x1: row[i].x, y1: row[i].y, x2: row[i + 1].x, y2: row[i + 1].y, strength: st });
      }
    }
  }
  // Vertical links between neighboring rows (closest horizontal match)
  for (let r = 0; r < positionedRows.length - 1; r++) {
    const upper = positionedRows[r];
    const lower = positionedRows[r + 1];
    for (const u of upper) {
      let best = lower[0];
      let bestDist = Infinity;
      for (const l of lower) {
        const d = Math.abs(l.x - u.x);
        if (d < bestDist) {
          bestDist = d;
          best = l;
        }
      }
      if (best) {
        const st = getPairChemistry(u.player, best.player);
        if (st !== "none") {
          chemLines.push({ x1: u.x, y1: u.y, x2: best.x, y2: best.y, strength: st });
        }
      }
    }
  }

  const renderNode = ({ player: pl, slotRole }: { player: Player; slotRole: PlayerRole }) => {
    const selected = selectedStarterId === pl.id;
    const isMythic = Boolean(pl.mythicTrait);
    const actualRole = getExactRole(pl);
    const outOfPos = actualRole !== slotRole;
    const roleColor = ROLE_COLORS[actualRole];
    const isGk = pl.position === "GK";
    const fit = typeof pl.fitness === "number" ? pl.fitness : 96;
    const fitColor = fit >= 82 ? "#34D399" : fit >= 68 ? "#F59E0B" : "#F43F5E";
    const topStyle = getPlayerPlayStyles(pl)[0];

    return (
      <TouchableOpacity
        key={pl.id}
        activeOpacity={0.85}
        onPress={() => setSelectedStarterId(selected ? null : pl.id)}
        style={[
          styles.node,
          isMythic && {
            backgroundColor: "rgba(126,34,206,0.28)",
            borderRadius: 12,
            borderWidth: 1,
            borderColor: "rgba(245,196,81,0.7)",
            paddingVertical: 2,
          },
          selected && styles.nodeSelected,
        ]}
      >
        <View style={{ position: "relative", alignItems: "center", justifyContent: "center" }}>
          <JerseyIcon
            fill={isMythic ? "#581C87" : isGk ? "#F59E0B" : jerseyColor}
            accent={isMythic ? "#F5C451" : isGk ? "#111827" : jerseyAccent}
            selected={selected}
          />
          <Text
            style={[
              styles.ovrText,
              {
                position: "absolute",
                top: 13,
                color: selected ? "#090B10" : isMythic ? "#FDE68A" : "#FFFFFF",
                textShadowColor: "rgba(0,0,0,0.9)",
                textShadowRadius: 3,
              },
            ]}
          >
            {pl.ovr}
          </Text>
          {isMythic && (
            <View
              style={{
                position: "absolute",
                top: -4,
                left: -5,
                width: 18,
                height: 18,
                borderRadius: 9,
                backgroundColor: "#4C1D95",
                borderWidth: 1.3,
                borderColor: "#F5C451",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 9.5 }}>👑</Text>
            </View>
          )}
          {topStyle && (
            <View
              style={{
                position: "absolute",
                top: -3,
                right: -5,
                width: 18,
                height: 18,
                borderRadius: 9,
                backgroundColor: topStyle.tier === "gold" ? "#0F172A" : "#1E293B",
                borderWidth: 1.5,
                borderColor: topStyle.tier === "gold" ? "#F5C451" : "#94A3B8",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 9.5 }}>{topStyle.meta.emoji}</Text>
            </View>
          )}
          {(pl.injuredDays || 0) > 0 && (
            <View
              style={{
                position: "absolute",
                bottom: -2,
                left: -5,
                width: 18,
                height: 18,
                borderRadius: 9,
                backgroundColor: "#9F1239",
                borderWidth: 1.3,
                borderColor: "#FDA4AF",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 9 }}>🏥</Text>
            </View>
          )}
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
        <Text
          style={[
            styles.nodeName,
            isMythic && { color: "#FDE68A", borderWidth: 1, borderColor: "rgba(245,196,81,0.65)" },
          ]}
          numberOfLines={1}
        >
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
          <Text style={styles.autoBtnText}>{L("⚡ تلقائي", "⚡ Auto XI")}</Text>
        </TouchableOpacity>
        <Text style={styles.title}>
          {L(`🟩 التشكيلة (${formation}) · اضغط للتبديل`, `🟩 Lineup (${formation}) · Tap to swap`)}
        </Text>
      </View>

      {/* Chemistry & PlayStyles+ Live Strip */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          backgroundColor: "rgba(15,23,42,0.85)",
          borderRadius: 10,
          paddingHorizontal: 10,
          paddingVertical: 6,
          borderWidth: 1,
          borderColor: chem.score >= 85 ? "rgba(245,196,81,0.45)" : "rgba(52,211,153,0.3)",
        }}
      >
        <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 10.5 }}>
          🏅 {psBonus.goldCount} PlayStyle+ ({psBonus.totalOvrBonus > 0 ? `+${psBonus.totalOvrBonus}` : "0"} OVR)
        </Text>
        <Text style={{ color: chem.score >= 85 ? "#F5C451" : "#34D399", fontWeight: "900", fontSize: 10.5 }}>
          {L("⚡ التناغم", "⚡ Chemistry")} {chem.score}/100 {chem.ovrBonus > 0 ? `(+${chem.ovrBonus} OVR)` : ""}
        </Text>
      </View>

      {(() => {
        const mythicSet = new Set(starters.map((s) => s.mythicTrait).filter(Boolean));
        if ((mythicSet.has("goat_pulga") || mythicSet.has("goat_joga")) && mythicSet.has("goat_cr7") && mythicSet.has("goat_maestro")) {
          return (
            <View
              style={{
                backgroundColor: "rgba(88,28,135,0.65)",
                borderColor: "#E879F9",
                borderWidth: 1.3,
                borderRadius: 10,
                paddingVertical: 5,
                paddingHorizontal: 10,
                alignItems: "center",
              }}
            >
              <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 11 }}>
                {L(
                  "🔥👑 ثلاثي القرن مكتمل! (La Pulga · CR7 · Maestro — GOAT TRIO)",
                  "🔥👑 GOAT TRIO COMPLETE! (La Pulga · CR7 · Maestro)"
                )}
              </Text>
            </View>
          );
        }
        return null;
      })()}

      <View style={styles.pitch}>
        {/* Pro Night Stadium SVG Pitch: Dual Floodlights + Mowed Stripes + Chemistry Links */}
        <Svg width="100%" height="100%" viewBox="0 0 320 380" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="pitchGlow" cx="50%" cy="45%" r="65%">
              <Stop offset="0%" stopColor="#34D399" stopOpacity="0.18" />
              <Stop offset="100%" stopColor="#02190F" stopOpacity="0.5" />
            </RadialGradient>
            <RadialGradient id="floodLeft" cx="0%" cy="0%" r="55%">
              <Stop offset="0%" stopColor="#FEF08A" stopOpacity="0.22" />
              <Stop offset="55%" stopColor="#38BDF8" stopOpacity="0.06" />
              <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="floodRight" cx="100%" cy="0%" r="55%">
              <Stop offset="0%" stopColor="#FEF08A" stopOpacity="0.22" />
              <Stop offset="55%" stopColor="#38BDF8" stopOpacity="0.06" />
              <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => (
            <Rect
              key={s}
              x={0}
              y={s * 38}
              width={320}
              height={38}
              fill={s % 2 === 0 ? "#0A4F2F" : "#0F6840"}
            />
          ))}
          <Rect x={0} y={0} width={320} height={380} fill="url(#pitchGlow)" />
          <Rect x={0} y={0} width={320} height={380} fill="url(#floodLeft)" />
          <Rect x={0} y={0} width={320} height={380} fill="url(#floodRight)" />
          <Rect x={10} y={10} width={300} height={360} fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth={1.4} />
          <Line x1={10} y1={190} x2={310} y2={190} stroke="rgba(255,255,255,0.38)" strokeWidth={1.3} />
          <Circle cx={160} cy={190} r={34} fill="none" stroke="rgba(255,255,255,0.38)" strokeWidth={1.3} />
          <Circle cx={160} cy={190} r={2.8} fill="rgba(255,255,255,0.8)" />
          <Rect x={78} y={10} width={164} height={54} fill="none" stroke="rgba(255,255,255,0.36)" strokeWidth={1.3} />
          <Rect x={118} y={10} width={84} height={20} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth={1.1} />
          <Circle cx={160} cy={46} r={1.8} fill="rgba(255,255,255,0.65)" />
          <Rect x={78} y={316} width={164} height={54} fill="none" stroke="rgba(255,255,255,0.36)" strokeWidth={1.3} />
          <Rect x={118} y={350} width={84} height={20} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth={1.1} />
          <Circle cx={160} cy={334} r={1.8} fill="rgba(255,255,255,0.65)" />
          {/* Corner Arcs */}
          <Circle cx={10} cy={10} r={8} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={1.1} />
          <Circle cx={310} cy={10} r={8} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={1.1} />
          <Circle cx={10} cy={370} r={8} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={1.1} />
          <Circle cx={310} cy={370} r={8} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={1.1} />

          {/* Glowing Tactical Chemistry Links */}
          {chemLines.map((ln, idx) => (
            <Line
              key={`chem_${idx}`}
              x1={ln.x1}
              y1={ln.y1}
              x2={ln.x2}
              y2={ln.y2}
              stroke={ln.strength === "gold" ? "#F5C451" : "#34D399"}
              strokeWidth={ln.strength === "gold" ? 2.8 : 1.9}
              strokeOpacity={ln.strength === "gold" ? 0.78 : 0.52}
              strokeDasharray={ln.strength === "gold" ? undefined : "5,3"}
            />
          ))}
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

      {/* Interactive Midfield Role Customizer (CDM / CM / CAM per central midfield slot) */}
      {(() => {
        const centralMidSlots = rowRoles.MID
          .map((role, idx) => ({ role, idx, player: sortedMids[idx]?.player || null }))
          .filter((s) => s.role !== "LW" && s.role !== "RW");
        if (centralMidSlots.length === 0) return null;
        const slotPosLabels =
          centralMidSlots.length === 3
            ? [L("يسار الوسط", "Left Mid"), L("قلب الوسط", "Center Mid"), L("يمين الوسط", "Right Mid")]
            : centralMidSlots.length === 2
            ? [L("يسار الوسط", "Left Mid"), L("يمين الوسط", "Right Mid")]
            : centralMidSlots.map((_, i) => L(`وسط ${i + 1}`, `Mid ${i + 1}`));
        return (
          <View
            style={{
              backgroundColor: "rgba(15,23,42,0.88)",
              borderRadius: 12,
              padding: 10,
              borderWidth: 1,
              borderColor: "rgba(245,196,81,0.28)",
              gap: 8,
            }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              {customMidByForm[formation] ? (
                <TouchableOpacity
                  onPress={resetMidRoles}
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: 8,
                    backgroundColor: "rgba(255,255,255,0.08)",
                  }}
                >
                  <Text style={{ color: "#94A3B8", fontSize: 10.5, fontWeight: "800" }}>
                    {L("↺ افتراضي", "↺ Reset")}
                  </Text>
                </TouchableOpacity>
              ) : (
                <View />
              )}
              <Text style={{ color: "#FDE68A", fontSize: 11.5, fontWeight: "900" }}>
                {L(`🎛️ تخصيص أدوار الوسط (${formation})`, `🎛️ Midfield Roles (${formation})`)}
              </Text>
            </View>

            <View style={{ flexDirection: "row", gap: 6 }}>
              {centralMidSlots.map((slot, cIdx) => (
                <View
                  key={`mid_slot_${slot.idx}`}
                  style={{
                    flex: 1,
                    backgroundColor: "rgba(30,41,59,0.7)",
                    borderRadius: 10,
                    padding: 6,
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.08)",
                    alignItems: "center",
                    gap: 5,
                  }}
                >
                  <Text numberOfLines={1} style={{ color: "#CBD5E1", fontSize: 10, fontWeight: "800" }}>
                    {slot.player ? shortLabel(slot.player.name) : slotPosLabels[cIdx]}
                  </Text>
                  <View style={{ flexDirection: "row", gap: 3 }}>
                    {MID_ROLE_OPTIONS.map((opt) => {
                      const active = slot.role === opt;
                      const col = ROLE_COLORS[opt] || "#34D399";
                      return (
                        <TouchableOpacity
                          key={opt}
                          onPress={() => updateMidSlotRole(slot.idx, opt)}
                          style={{
                            paddingHorizontal: 5,
                            paddingVertical: 4,
                            borderRadius: 6,
                            backgroundColor: active ? col : "rgba(15,23,42,0.8)",
                            borderWidth: 1,
                            borderColor: active ? col : "rgba(255,255,255,0.12)",
                          }}
                        >
                          <Text
                            style={{
                              color: active ? "#090B10" : "#94A3B8",
                              fontSize: 9.5,
                              fontWeight: "900",
                            }}
                          >
                            {opt}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          </View>
        );
      })()}

      {selectedStarterId && (
        <View style={styles.swapTray}>
          <Text style={styles.swapTitle}>
            {L("🔄 اختر بديلاً مكان", "🔄 Pick substitute for")} {formatPlayerName(playerMap.get(selectedStarterId)?.name || "")}:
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
    paddingTop: 12,
    paddingBottom: 18,
    paddingHorizontal: 6,
    minHeight: 295,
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
