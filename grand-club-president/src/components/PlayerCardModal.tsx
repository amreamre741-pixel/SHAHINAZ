import React from "react";
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Line, Polygon, Text as SvgText } from "react-native-svg";
import PlayerAvatar from "./PlayerAvatar";
import { formatMoneyM } from "../engine/gameEngine";
import { formatPlayerName } from "../utils/playerNames";
import { getPlayerMythicTrait, getPlayerPlayStyles } from "../utils/playStyles";
import { getExactRole, getRoleLabel } from "../utils/playerRoles";
import { clubLabel, isEn, L, useLocale } from "../i18n";
import type { Club, Player } from "../types/game";

interface PlayerCardModalProps {
  player: Player | null;
  club?: Club;
  isUserPlayer?: boolean;
  onClose: () => void;
  onPraise?: (playerId: string) => void;
  onRenew?: (playerId: string) => void;
  onLoan?: (playerId: string) => void;
  onCompare?: (player: Player) => void;
}

function hashSeed(s: string): number {
  let h = 1337;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function clampStat(v: number): number {
  return Math.max(38, Math.min(99, Math.round(v)));
}

function computeAttributes(pl: Player) {
  const h = hashSeed(pl.name);
  const jitter = (shift: number) => ((h >> shift) % 9) - 4;
  const o = pl.ovr;
  const ageSpeedMod = pl.age <= 24 ? 3 : pl.age >= 33 ? -6 : 0;

  if (pl.position === "GK") {
    return [
      { key: "DIV", label: L("ارتماء", "Diving"), val: clampStat(o + 2 + jitter(1)) },
      { key: "HAN", label: L("إمساك", "Handling"), val: clampStat(o + 1 + jitter(3)) },
      { key: "KIC", label: L("ركل", "Kicking"), val: clampStat(o - 3 + jitter(5)) },
      { key: "REF", label: L("ردة فعل", "Reflexes"), val: clampStat(o + 3 + jitter(7)) },
      { key: "SPD", label: L("سرعة", "Speed"), val: clampStat(52 + jitter(9)) },
      { key: "POS", label: L("تمركز", "Position"), val: clampStat(o + 1 + jitter(11)) },
    ];
  }
  if (pl.position === "FWD") {
    return [
      { key: "PAC", label: L("السرعة", "Pace"), val: clampStat(o + 2 + ageSpeedMod + jitter(1)) },
      { key: "SHO", label: L("التسديد", "Shooting"), val: clampStat(o + 3 + jitter(3)) },
      { key: "PAS", label: L("التمرير", "Passing"), val: clampStat(o - 5 + jitter(5)) },
      { key: "DRI", label: L("المراوغة", "Dribbling"), val: clampStat(o + 1 + jitter(7)) },
      { key: "DEF", label: L("الدفاع", "Defending"), val: clampStat(o - 34 + jitter(9)) },
      { key: "PHY", label: L("البدنية", "Physical"), val: clampStat(o - 6 + jitter(11)) },
    ];
  }
  if (pl.position === "MID") {
    return [
      { key: "PAC", label: L("السرعة", "Pace"), val: clampStat(o - 2 + ageSpeedMod + jitter(1)) },
      { key: "SHO", label: L("التسديد", "Shooting"), val: clampStat(o - 4 + jitter(3)) },
      { key: "PAS", label: L("التمرير", "Passing"), val: clampStat(o + 4 + jitter(5)) },
      { key: "DRI", label: L("المراوغة", "Dribbling"), val: clampStat(o + 2 + jitter(7)) },
      { key: "DEF", label: L("الدفاع", "Defending"), val: clampStat(o - 9 + jitter(9)) },
      { key: "PHY", label: L("البدنية", "Physical"), val: clampStat(o - 3 + jitter(11)) },
    ];
  }
  return [
    { key: "PAC", label: L("السرعة", "Pace"), val: clampStat(o - 4 + ageSpeedMod + jitter(1)) },
    { key: "SHO", label: L("التسديد", "Shooting"), val: clampStat(o - 24 + jitter(3)) },
    { key: "PAS", label: L("التمرير", "Passing"), val: clampStat(o - 6 + jitter(5)) },
    { key: "DRI", label: L("المراوغة", "Dribbling"), val: clampStat(o - 11 + jitter(7)) },
    { key: "DEF", label: L("الدفاع", "Defending"), val: clampStat(o + 4 + jitter(9)) },
    { key: "PHY", label: L("البدنية", "Physical"), val: clampStat(o + 3 + jitter(11)) },
  ];
}

function getCardTier(ovr: number): {
  label: string;
  colors: [string, string, string];
  border: string;
  text: string;
} {
  if (ovr >= 90) {
    return {
      label: L("👑 ICON · أسطورة عالمية", "👑 ICON · World Legend"),
      colors: ["#1E3A8A", "#0F172A", "#92400E"],
      border: "#F5C451",
      text: "#FDE68A",
    };
  }
  if (ovr >= 85) {
    return {
      label: L("✨ GOLD RARE · نجم سوبر", "✨ GOLD RARE · Superstar"),
      colors: ["#78350F", "#451A03", "#1E1B18"],
      border: "#F5C451",
      text: "#FEF08A",
    };
  }
  if (ovr >= 80) {
    return {
      label: L("⚡ GOLD · لاعب أساسي", "⚡ GOLD · Key Starter"),
      colors: ["#422006", "#1C1917", "#0F172A"],
      border: "#D97706",
      text: "#FDE68A",
    };
  }
  if (ovr >= 75) {
    return {
      label: L("🥈 SILVER · موهبة صاعدة", "🥈 SILVER · Rising Talent"),
      colors: ["#334155", "#1E293B", "#0F172A"],
      border: "#94A3B8",
      text: "#E2E8F0",
    };
  }
  return {
    label: L("🥉 BRONZE · لاعب شاب", "🥉 BRONZE · Young Prospect"),
    colors: ["#431407", "#1C1917", "#0F172A"],
    border: "#B45309",
    text: "#FDBA74",
  };
}

export function getMoraleInfo(morale?: number): { emoji: string; label: string; color: string } {
  const m = typeof morale === "number" ? morale : 78;
  if (m >= 85) return { emoji: "🔥", label: L("متألق", "On Fire"), color: "#34D399" };
  if (m >= 65) return { emoji: "🙂", label: L("سعيد", "Happy"), color: "#38BDF8" };
  if (m >= 45) return { emoji: "😐", label: L("عادي", "Normal"), color: "#F59E0B" };
  return { emoji: "😠", label: L("غاضب", "Unhappy"), color: "#F43F5E" };
}

export default function PlayerCardModal({
  player,
  club,
  isUserPlayer = false,
  onClose,
  onPraise,
  onRenew,
  onLoan,
  onCompare,
}: PlayerCardModalProps) {
  useLocale();
  const en = isEn();
  if (!player) return null;
  const mythic = getPlayerMythicTrait(player);
  const baseTier = getCardTier(player.ovr);
  const tier = mythic
    ? {
        label: `${mythic.emoji} MYTHIC GOAT`,
        colors: ["#581C87", "#2E1065", "#090B10"] as const,
        border: mythic.color,
        text: "#F5C451",
      }
    : baseTier;
  const attrs = computeAttributes(player);
  const morale = getMoraleInfo(player.morale);
  const moraleVal = typeof player.morale === "number" ? player.morale : 78;
  const yearsLeft = typeof player.contractYears === "number" ? player.contractYears : 2;

  return (
    <Modal visible={Boolean(player)} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <ScrollView contentContainerStyle={styles.scrollCenter} showsVerticalScrollIndicator={false}>
          <LinearGradient
            colors={tier.colors}
            style={[styles.card, { borderColor: tier.border }]}
          >
            {/* Tier Pill & Close */}
            <View style={styles.topBar}>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Text style={styles.closeText}>✕</Text>
              </TouchableOpacity>
              <View style={[styles.tierPill, { borderColor: tier.border }]}>
                <Text style={[styles.tierText, { color: tier.text }]}>{tier.label}</Text>
              </View>
            </View>

            {/* Hero FUT Top: OVR/POS + Large Avatar */}
            <View style={styles.heroRow}>
              <View style={styles.ovrStack}>
                <Text style={[styles.bigOvr, { color: tier.text }]}>{player.ovr}</Text>
                <Text style={styles.bigPos}>{getExactRole(player)}</Text>
                <Text style={{ color: "#CBD5E1", fontSize: 10, fontWeight: "800" }}>
                  {getRoleLabel(getExactRole(player))}
                </Text>
                {player.potential && player.potential > player.ovr && (
                  <View style={styles.potBadge}>
                    <Text style={styles.potText}>⭐ {player.potential}</Text>
                  </View>
                )}
              </View>
              <PlayerAvatar
                name={player.name}
                nationality={player.nationality}
                ovr={player.ovr}
                jerseyColor={club?.primaryColor || "#1D4ED8"}
                jerseyAccent={club?.accentColor || "#F5C451"}
                size={96}
              />
            </View>

            {/* Name & Bio */}
            <Text style={styles.playerName}>{formatPlayerName(player.name)}</Text>
            <Text style={styles.playerBio}>
              {club ? `${clubLabel(club)} · ` : ""}
              {player.nationality} · {player.age} {L("سنة", "yrs")}
            </Text>

            {/* Morale & Contract Strip */}
            <View style={styles.pillsRow}>
              <View style={[styles.infoPill, { borderColor: morale.color }]}>
                <Text style={[styles.infoPillText, { color: morale.color }]}>
                  {morale.emoji} {morale.label} ({moraleVal}%)
                </Text>
              </View>
              {player.onLoanTo ? (
                <View style={[styles.infoPill, { borderColor: "#38BDF8" }]}>
                  <Text style={[styles.infoPillText, { color: "#7DD3FC" }]}>
                    {L("✈️ معار:", "✈️ On Loan:")} {player.onLoanTo}
                  </Text>
                </View>
              ) : (
                <View style={[styles.infoPill, { borderColor: yearsLeft <= 1 ? "#F59E0B" : "rgba(255,255,255,0.2)" }]}>
                  <Text style={styles.infoPillText}>
                    {en
                      ? `📝 Contract: ${yearsLeft} ${yearsLeft === 1 ? "yr" : "yrs"}`
                      : `📝 عقد: ${yearsLeft} ${yearsLeft === 1 ? "سنة" : "سنوات"}`}
                  </Text>
                </View>
              )}
            </View>

            {/* MYTHIC GOAT PHENOMENON BANNER */}
            {mythic && (
              <LinearGradient
                colors={["rgba(192,38,211,0.32)", "rgba(245,196,81,0.22)"]}
                style={{
                  borderRadius: 13,
                  padding: 10,
                  borderWidth: 1.5,
                  borderColor: mythic.color,
                  gap: 3,
                  marginTop: 2,
                }}
              >
                <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 12, textAlign: en ? "left" : "right" }}>
                  {mythic.emoji} {L("خاصية نادرة:", "Mythic Trait:")} {en ? mythic.nameEn : mythic.nameAr}
                </Text>
                <Text style={{ color: "#F5D0FE", fontWeight: "800", fontSize: 10, textAlign: en ? "left" : "right" }}>
                  {en
                    ? `Mythic Boost · Goals x${mythic.goalMult} · Assists x${mythic.assistMult} · Team Aura +${mythic.teamOvrAura} · 99 OVR Cap`
                    : mythic.effectAr}
                </Text>
              </LinearGradient>
            )}

            {/* PlayStyles+ Special Skills Showcase */}
            {(() => {
              const stylesList = getPlayerPlayStyles(player);
              if (stylesList.length === 0) return null;
              return (
                <View style={{ gap: 5, marginTop: 2 }}>
                  <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 10.5, textAlign: en ? "left" : "right" }}>
                    {L("✨ المهارات الخاصة (PlayStyles)", "✨ Special Skills (PlayStyles)")}
                  </Text>
                  <View style={{ gap: 5 }}>
                    {stylesList.map((ps) => {
                      const isGold = ps.tier === "gold";
                      return (
                        <View
                          key={ps.meta.id}
                          style={{
                            flexDirection: en ? "row" : "row-reverse",
                            alignItems: "center",
                            gap: 8,
                            backgroundColor: isGold ? "rgba(245,196,81,0.16)" : "rgba(148,163,184,0.12)",
                            borderRadius: 11,
                            paddingHorizontal: 9,
                            paddingVertical: 6,
                            borderWidth: 1.2,
                            borderColor: isGold ? "#F5C451" : "rgba(148,163,184,0.45)",
                          }}
                        >
                          <View
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 14,
                              backgroundColor: isGold ? "#F5C451" : "#334155",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Text style={{ fontSize: 14 }}>{ps.meta.emoji}</Text>
                          </View>
                          <View style={{ flex: 1, alignItems: en ? "flex-start" : "flex-end" }}>
                            <Text
                              style={{
                                color: isGold ? "#FDE68A" : "#E2E8F0",
                                fontWeight: "900",
                                fontSize: 11.5,
                              }}
                            >
                              {en ? ps.meta.nameEn : `${ps.meta.nameAr} · ${ps.meta.nameEn}`}
                              {isGold ? " +" : ""}
                            </Text>
                            {!en && (
                              <Text style={{ color: "#CBD5E1", fontWeight: "700", fontSize: 9.5, textAlign: "right" }}>
                                {ps.meta.effectAr}
                              </Text>
                            )}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              );
            })()}

            {/* 6-Axis Hexagonal Football Radar Chart */}
            <View style={{ alignItems: "center", marginVertical: 2 }}>
              {(() => {
                const cx = 92;
                const cy = 66;
                const R = 44;
                const angles = [-90, -30, 30, 90, 150, 210].map((deg) => (deg * Math.PI) / 180);
                const ring = (scale: number) =>
                  angles
                    .map((a) => `${(cx + Math.cos(a) * R * scale).toFixed(1)},${(cy + Math.sin(a) * R * scale).toFixed(1)}`)
                    .join(" ");
                const dataPoly = attrs
                  .map((at, i) => {
                    const ratio = Math.max(0.25, Math.min(1, at.val / 99));
                    const a = angles[i];
                    return `${(cx + Math.cos(a) * R * ratio).toFixed(1)},${(cy + Math.sin(a) * R * ratio).toFixed(1)}`;
                  })
                  .join(" ");
                return (
                  <Svg width={184} height={132} viewBox="0 0 184 132">
                    {[0.35, 0.68, 1].map((sc) => (
                      <Polygon
                        key={sc}
                        points={ring(sc)}
                        fill="none"
                        stroke="rgba(255,255,255,0.14)"
                        strokeWidth={1}
                      />
                    ))}
                    {angles.map((a, i) => (
                      <Line
                        key={`ax_${i}`}
                        x1={cx}
                        y1={cy}
                        x2={cx + Math.cos(a) * R}
                        y2={cy + Math.sin(a) * R}
                        stroke="rgba(255,255,255,0.12)"
                        strokeWidth={0.9}
                      />
                    ))}
                    <Polygon
                      points={dataPoly}
                      fill="rgba(245,196,81,0.32)"
                      stroke={tier.border}
                      strokeWidth={2}
                    />
                    {attrs.map((at, i) => {
                      const a = angles[i];
                      const lx = cx + Math.cos(a) * (R + 15);
                      const ly = cy + Math.sin(a) * (R + 13) + 3;
                      return (
                        <SvgText
                          key={at.key}
                          x={lx}
                          y={ly}
                          fill="#E2E8F0"
                          fontSize={8.5}
                          fontWeight="900"
                          textAnchor="middle"
                        >
                          {at.key} {at.val}
                        </SvgText>
                      );
                    })}
                  </Svg>
                );
              })()}
            </View>

            {/* 6 FUT Attributes Grid */}
            <View style={styles.attrsGrid}>
              {attrs.map((a) => {
                const barColor =
                  a.val >= 85 ? "#34D399" : a.val >= 75 ? "#F5C451" : a.val >= 65 ? "#38BDF8" : "#94A3B8";
                return (
                  <View key={a.key} style={styles.attrBox}>
                    <View style={styles.attrTop}>
                      <Text style={[styles.attrVal, { color: barColor }]}>{a.val}</Text>
                      <Text style={styles.attrLabel}>
                        {a.label} ({a.key})
                      </Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { width: `${a.val}%`, backgroundColor: barColor }]} />
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Season Stats & Financials */}
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statVal}>⚽ {player.goals}</Text>
                <Text style={styles.statLbl}>{L("أهداف", "Goals")}</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statVal}>🎯 {player.assists}</Text>
                <Text style={styles.statLbl}>{L("صناعة", "Assists")}</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statVal}>{formatMoneyM(player.valueM)}</Text>
                <Text style={styles.statLbl}>{L("القيمة", "Value")}</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statVal}>€{player.wageK}K</Text>
                <Text style={styles.statLbl}>{L("أسبوعي", "Weekly")}</Text>
              </View>
            </View>

            {/* Quick President Actions (for user players) */}
            {isUserPlayer && !player.onLoanTo && (
              <View style={styles.actionsRow}>
                {onPraise && (
                  <TouchableOpacity
                    onPress={() => onPraise(player.id)}
                    style={[styles.actBtn, { backgroundColor: "rgba(52,211,153,0.2)", borderColor: "#34D399" }]}
                  >
                    <Text style={[styles.actTxt, { color: "#6EE7B7" }]}>{L("💬 تحفيز اللاعب", "💬 Praise")}</Text>
                  </TouchableOpacity>
                )}
                {onRenew && (
                  <TouchableOpacity
                    onPress={() => onRenew(player.id)}
                    style={[styles.actBtn, { backgroundColor: "rgba(245,196,81,0.2)", borderColor: "#F5C451" }]}
                  >
                    <Text style={[styles.actTxt, { color: "#FDE68A" }]}>{L("📝 تجديد +3س", "📝 Renew +3y")}</Text>
                  </TouchableOpacity>
                )}
                {onLoan && player.age <= 23 && (
                  <TouchableOpacity
                    onPress={() => onLoan(player.id)}
                    style={[styles.actBtn, { backgroundColor: "rgba(56,189,248,0.2)", borderColor: "#38BDF8" }]}
                  >
                    <Text style={[styles.actTxt, { color: "#7DD3FC" }]}>{L("✈️ إعارة", "✈️ Loan Out")}</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
            {onCompare && (
              <TouchableOpacity
                onPress={() => onCompare(player)}
                style={[styles.actBtn, { backgroundColor: "rgba(56,189,248,0.2)", borderColor: "#38BDF8" }]}
              >
                <Text style={[styles.actTxt, { color: "#7DD3FC" }]}>
                  {L("⚖️ مقارنة مع لاعبي فريقي (FUT Compare)", "⚖️ Compare with Squad (FUT Compare)")}
                </Text>
              </TouchableOpacity>
            )}
          </LinearGradient>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(3,7,18,0.86)",
    justifyContent: "center",
    padding: 16,
  },
  scrollCenter: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  card: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 24,
    padding: 16,
    borderWidth: 2,
    gap: 10,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(15,23,42,0.75)",
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: { color: "#CBD5E1", fontWeight: "900", fontSize: 13 },
  tierPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    backgroundColor: "rgba(15,23,42,0.65)",
  },
  tierText: { fontWeight: "900", fontSize: 10.5 },
  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 22,
    marginTop: 4,
  },
  ovrStack: {
    alignItems: "center",
  },
  bigOvr: { fontSize: 42, fontWeight: "900", lineHeight: 46 },
  bigPos: { color: "#FFFFFF", fontSize: 15, fontWeight: "900", letterSpacing: 1 },
  potBadge: {
    marginTop: 4,
    backgroundColor: "rgba(52,211,153,0.2)",
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  potText: { color: "#6EE7B7", fontWeight: "900", fontSize: 11 },
  playerName: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "900",
    textAlign: "center",
  },
  playerBio: {
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
    marginTop: -4,
  },
  pillsRow: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  infoPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: "rgba(15,23,42,0.7)",
  },
  infoPillText: { color: "#E2E8F0", fontWeight: "800", fontSize: 11 },
  attrsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 8,
    backgroundColor: "rgba(7,11,20,0.65)",
    borderRadius: 16,
    padding: 11,
  },
  attrBox: { width: "48%", gap: 4 },
  attrTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  attrVal: { fontWeight: "900", fontSize: 13.5 },
  attrLabel: { color: "#CBD5E1", fontWeight: "700", fontSize: 10 },
  barTrack: {
    height: 5,
    borderRadius: 99,
    backgroundColor: "rgba(148,163,184,0.2)",
    overflow: "hidden",
  },
  barFill: { height: "100%", borderRadius: 99 },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "rgba(15,23,42,0.7)",
    borderRadius: 14,
    paddingVertical: 9,
    paddingHorizontal: 8,
  },
  statItem: { flex: 1, alignItems: "center", gap: 2 },
  statVal: { color: "#FFFFFF", fontWeight: "900", fontSize: 12.5 },
  statLbl: { color: "#94A3B8", fontWeight: "700", fontSize: 9.5 },
  actionsRow: {
    flexDirection: "row",
    gap: 7,
    marginTop: 2,
  },
  actBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 11,
    paddingVertical: 9,
    alignItems: "center",
  },
  actTxt: { fontWeight: "900", fontSize: 11 },
});
