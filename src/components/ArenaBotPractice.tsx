import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { AppTheme } from "../theme";
import CanvasGameStage, { type CanvasGameId } from "./CanvasGameStage";
import { gameSounds } from "../services/ludoSounds";

const ARCADE_GAMES: { id: CanvasGameId; emoji: string; title: string; sub: string; grad: [string, string] }[] = [
  { id: "airhockey", emoji: "🏒", title: "هوكي النيون 60fps", sub: "فيزياء حقيقية · تصادم", grad: ["#0E7490", "#1D4ED8"] },
  { id: "ludo", emoji: "🎲", title: "لودو كلاسيك Pro", sub: "لوحة 15×15 · صوت · دردشة", grad: ["#7C2D12", "#B45309"] },
  { id: "domino", emoji: "🀄", title: "دومينو الكافيه VIP", sub: "طاولة خضراء 3D · دردشة", grad: ["#064E3B", "#047857"] },
  { id: "penalty", emoji: "⚽", title: "ركلات الترجيح Pro", sub: "ملعب ليلي · جمهور", grad: ["#0F766E", "#0369A1"] },
  { id: "connect4", emoji: "🔴🟡", title: "4 على التوالي Pro", sub: "فيزياء سقوط · ليزر", grad: ["#1E3A8A", "#4338CA"] },
  { id: "mines", emoji: "💣", title: "تحدي الألغام Pro", sub: "خزنات · انفجار + اهتزاز", grad: ["#991B1B", "#7F1D1D"] },
  { id: "memory", emoji: "🃏", title: "ذاكرة البطاقات 3D", sub: "قلب ثلاثي الأبعاد", grad: ["#4C1D95", "#7E22CE"] },
  { id: "xo", emoji: "❌⭕", title: "إكس-أو نيون", sub: "شرارات ليزر · سريع", grad: ["#1E293B", "#0F172A"] },
];

export default function ArenaBotPractice({
  theme,
  onClose,
}: {
  theme: AppTheme;
  token?: string | null;
  onPointsUpdated?: (pts: number) => void;
  onClose: () => void;
}) {
  const [activeCanvasGame, setActiveCanvasGame] = useState<CanvasGameId | null>(null);

  return (
    <View style={[styles.wrap, { backgroundColor: theme.surface, borderColor: theme.borderGlow }]}>
      <View style={styles.topRow}>
        <TouchableOpacity onPress={onClose} style={[styles.exitPill, { backgroundColor: theme.surface2 }]}>
          <Text style={{ color: theme.muted, fontSize: 11.5, fontWeight: "800" }}>✕ إغلاق</Text>
        </TouchableOpacity>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 14.5 }}>🎮 صالة الألعاب 3D الفورية</Text>
          <Text style={{ color: theme.success, fontSize: 11, fontWeight: "800" }}>شاشة كاملة · جرافيك 60fps · بدون عملات ✨</Text>
        </View>
      </View>

      <View style={styles.grid}>
        {ARCADE_GAMES.map((g) => (
          <TouchableOpacity
            key={g.id}
            activeOpacity={0.86}
            style={{ width: "48.5%" }}
            onPress={() => {
              gameSounds.tap();
              setActiveCanvasGame(g.id);
            }}
          >
            <LinearGradient colors={g.grad} style={styles.card}>
              <Text style={{ fontSize: 32 }}>{g.emoji}</Text>
              <Text style={styles.cardTitle}>{g.title}</Text>
              <Text style={styles.cardSub}>{g.sub}</Text>
              <View style={styles.playPill}>
                <Text style={{ color: "#111", fontWeight: "900", fontSize: 11 }}>العب الآن ▶</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        ))}
      </View>

      <CanvasGameStage
        visible={Boolean(activeCanvasGame)}
        gameId={activeCanvasGame || "ludo"}
        onClose={() => setActiveCanvasGame(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 12 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  exitPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  grid: { flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 },
  card: {
    borderRadius: 16,
    padding: 12,
    alignItems: "center",
    gap: 5,
    borderWidth: 1.2,
    borderColor: "rgba(245,196,81,0.45)",
  },
  cardTitle: { color: "#fff", fontWeight: "900", fontSize: 13, textAlign: "center" },
  cardSub: { color: "rgba(255,255,255,0.8)", fontSize: 10, fontWeight: "700", textAlign: "center" },
  playPill: {
    marginTop: 4,
    backgroundColor: "#F5C451",
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
  },
});
