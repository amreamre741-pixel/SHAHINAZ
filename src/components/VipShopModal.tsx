import React, { useEffect, useState } from "react";
import { Alert, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "../store/AppContext";
import { apiFetch } from "../services/api";

export interface VipFrame {
  id: string;
  label: string;
  emoji: string;
  cost: number;
  colors: [string, string, string];
}

export interface VipTitle {
  id: string;
  label: string;
  cost: number;
  bg: string;
  color: string;
}

export const VIP_FRAMES: VipFrame[] = [
  { id: "royal", label: "تاج ملكي 👑", emoji: "👑", cost: 500, colors: ["#FEF08A", "#F59E0B", "#B45309"] },
  { id: "fire", label: "هالة نارية 🔥", emoji: "🔥", cost: 350, colors: ["#FDE047", "#F97316", "#DC2626"] },
  { id: "diamond", label: "ماسي فاخر 💎", emoji: "💎", cost: 400, colors: ["#E0F2FE", "#38BDF8", "#6366F1"] },
  { id: "cyber", label: "نيون سيبر ⚡", emoji: "⚡", cost: 300, colors: ["#F472B6", "#A855F7", "#22D3EE"] },
  { id: "emerald", label: "زمردي 🌙", emoji: "🌙", cost: 250, colors: ["#6EE7B7", "#10B981", "#047857"] },
  { id: "dz", label: "فخر الجزائر 🇩🇿", emoji: "🇩🇿", cost: 200, colors: ["#10B981", "#FFFFFF", "#EF4444"] },
];

export const VIP_TITLES: VipTitle[] = [
  { id: "king", label: "👑 ملك الساحة", cost: 450, bg: "rgba(245,158,11,0.22)", color: "#FDE68A" },
  { id: "legend", label: "🔥 أسطورة 1v1", cost: 350, bg: "rgba(239,68,68,0.22)", color: "#FCA5A5" },
  { id: "vip", label: "💎 نخبة VIP", cost: 400, bg: "rgba(168,85,247,0.22)", color: "#D8B4FE" },
  { id: "striker", label: "⚽ هداف الجزائر", cost: 250, bg: "rgba(16,185,129,0.22)", color: "#6EE7B7" },
  { id: "domino", label: "🀄 زعيم الدومينو", cost: 250, bg: "rgba(56,189,248,0.22)", color: "#7DD3FC" },
  { id: "creator", label: "✨ مبدع شاهيناز", cost: 200, bg: "rgba(236,72,153,0.22)", color: "#F9A8D4" },
];

const STORAGE_KEY = "shahinaz_vip_cosmetics_v1";

export interface EquippedCosmetics {
  ownedFrames: string[];
  ownedTitles: string[];
  activeFrameId: string;
  activeTitleId: string;
}

const DEFAULT_COSMETICS: EquippedCosmetics = {
  ownedFrames: [],
  ownedTitles: [],
  activeFrameId: "",
  activeTitleId: "",
};

export async function loadVipCosmetics(): Promise<EquippedCosmetics> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_COSMETICS;
    return { ...DEFAULT_COSMETICS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_COSMETICS;
  }
}

export default function VipShopModal({
  visible,
  onClose,
  onEquippedChange,
}: {
  visible: boolean;
  onClose: () => void;
  onEquippedChange?: (next: EquippedCosmetics) => void;
}) {
  const { currentUser, token, theme, setMyPoints, refreshCosmetics } = useApp();
  const [cosmetics, setCosmetics] = useState<EquippedCosmetics>(DEFAULT_COSMETICS);
  const [tab, setTab] = useState<"frames" | "titles">("frames");

  const coins = currentUser?.points ?? 150;

  useEffect(() => {
    if (!visible) return;
    loadVipCosmetics().then(setCosmetics);
    if (token) {
      apiFetch<{ ok: boolean; cosmetics?: EquippedCosmetics }>("/api/cosmetics/me", token)
        .then((res) => {
          if (res?.cosmetics) {
            const merged = { ...DEFAULT_COSMETICS, ...res.cosmetics };
            setCosmetics(merged);
            onEquippedChange?.(merged);
            AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(merged)).catch(() => {});
          }
        })
        .catch(() => {});
    }
  }, [visible, token]);

  async function saveCosmetics(next: EquippedCosmetics) {
    setCosmetics(next);
    onEquippedChange?.(next);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
    if (token) {
      await apiFetch("/api/cosmetics/save", token, {
        method: "POST",
        body: JSON.stringify(next),
      }).catch(() => {});
      refreshCosmetics();
    }
  }

  async function purchaseCloud(kind: "frame" | "title", itemId: string, cost: number): Promise<boolean> {
    if (!token) {
      setMyPoints(Math.max(0, coins - cost));
      return true;
    }
    try {
      const res = await apiFetch<{ ok: boolean; points?: number; cosmetics?: EquippedCosmetics }>(
        "/api/cosmetics/purchase",
        token,
        {
          method: "POST",
          body: JSON.stringify({ kind, itemId, cost }),
        }
      );
      if (typeof res?.points === "number") setMyPoints(res.points);
      if (res?.cosmetics) {
        setCosmetics(res.cosmetics);
        onEquippedChange?.(res.cosmetics);
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(res.cosmetics)).catch(() => {});
      }
      refreshCosmetics();
      return true;
    } catch (err) {
      Alert.alert("تعذر الشراء", err instanceof Error ? err.message : "تحقق من رصيدك");
      return false;
    }
  }

  async function handleFrameAction(f: VipFrame) {
    const owned = cosmetics.ownedFrames.includes(f.id);
    if (owned) {
      const activeFrameId = cosmetics.activeFrameId === f.id ? "" : f.id;
      await saveCosmetics({ ...cosmetics, activeFrameId });
      return;
    }
    if (coins < f.cost) {
      Alert.alert("رصيد غير كافٍ", `تحتاج ${f.cost} 🪙 لشراء إطار "${f.label}". العب في ساحة 1v1 أو عجلة الحظ لكسب المزيد!`);
      return;
    }
    const ok = await purchaseCloud("frame", f.id, f.cost);
    if (!ok) return;
    if (!token) {
      await saveCosmetics({
        ...cosmetics,
        ownedFrames: [...cosmetics.ownedFrames, f.id],
        activeFrameId: f.id,
      });
    }
    Alert.alert("🎉 مبروك!", `تم شراء وتفعيل إطار "${f.label}" ليظهر لكل المستخدمين!`);
  }

  async function handleTitleAction(t: VipTitle) {
    const owned = cosmetics.ownedTitles.includes(t.id);
    if (owned) {
      const activeTitleId = cosmetics.activeTitleId === t.id ? "" : t.id;
      await saveCosmetics({ ...cosmetics, activeTitleId });
      return;
    }
    if (coins < t.cost) {
      Alert.alert("رصيد غير كافٍ", `تحتاج ${t.cost} 🪙 لشراء لقب "${t.label}".`);
      return;
    }
    const ok = await purchaseCloud("title", t.id, t.cost);
    if (!ok) return;
    if (!token) {
      await saveCosmetics({
        ...cosmetics,
        ownedTitles: [...cosmetics.ownedTitles, t.id],
        activeTitleId: t.id,
      });
    }
    Alert.alert("👑 مبروك!", `تم شراء وتفعيل لقب "${t.label}" ليظهر في ملفك الشخصي ومنشوراتك!`);
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.bgAlt, borderColor: theme.borderGlow }]}>
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: theme.surface2 }]}>
              <Ionicons name="close" size={20} color={theme.text} />
            </TouchableOpacity>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ color: theme.text, fontWeight: "900", fontSize: 16 }}>👑 متجر الإطارات والألقاب VIP</Text>
              <Text style={{ color: theme.primary, fontWeight: "800", fontSize: 12 }}>
                رصيدك المتاح: 🪙 {coins.toLocaleString("fr-DZ")}
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: "row-reverse", gap: 8, marginBottom: 12 }}>
            <TouchableOpacity
              onPress={() => setTab("frames")}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: tab === "frames" ? theme.primarySoft : theme.surface,
                  borderColor: tab === "frames" ? theme.primary : theme.border,
                },
              ]}
            >
              <Text style={{ color: tab === "frames" ? theme.primary : theme.text, fontWeight: "900", fontSize: 13 }}>
                🖼️ إطارات الأفاتار ({VIP_FRAMES.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setTab("titles")}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: tab === "titles" ? theme.primarySoft : theme.surface,
                  borderColor: tab === "titles" ? theme.primary : theme.border,
                },
              ]}
            >
              <Text style={{ color: tab === "titles" ? theme.primary : theme.text, fontWeight: "900", fontSize: 13 }}>
                🏷️ الألقاب الملونة ({VIP_TITLES.length})
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 24 }}>
            {tab === "frames"
              ? VIP_FRAMES.map((f) => {
                  const owned = cosmetics.ownedFrames.includes(f.id);
                  const active = cosmetics.activeFrameId === f.id;
                  return (
                    <View key={f.id} style={[styles.itemRow, { backgroundColor: theme.surface, borderColor: active ? theme.primary : theme.border }]}>
                      <TouchableOpacity
                        onPress={() => handleFrameAction(f)}
                        style={[
                          styles.buyBtn,
                          {
                            backgroundColor: active ? "#10B981" : owned ? theme.primarySoft : theme.surface2,
                            borderColor: active ? "#10B981" : theme.primary,
                          },
                        ]}
                      >
                        <Text style={{ color: active ? "#fff" : theme.primary, fontWeight: "900", fontSize: 12 }}>
                          {active ? "مُفعّل ✓" : owned ? "تفعيل" : `شراء ${f.cost} 🪙`}
                        </Text>
                      </TouchableOpacity>
                      <View style={{ flex: 1, alignItems: "flex-end" }}>
                        <Text style={{ color: theme.text, fontWeight: "900", fontSize: 14 }}>{f.label}</Text>
                        <Text style={{ color: theme.muted, fontSize: 11 }}>
                          {owned ? "مملوك في خزانتك ✓" : "إطار فاخر يظهر حول صورتك"}
                        </Text>
                      </View>
                      <LinearGradient colors={f.colors} style={styles.previewRing}>
                        <View style={[styles.previewInner, { backgroundColor: theme.bg }]}>
                          <Text style={{ fontSize: 18 }}>{f.emoji}</Text>
                        </View>
                      </LinearGradient>
                    </View>
                  );
                })
              : VIP_TITLES.map((t) => {
                  const owned = cosmetics.ownedTitles.includes(t.id);
                  const active = cosmetics.activeTitleId === t.id;
                  return (
                    <View key={t.id} style={[styles.itemRow, { backgroundColor: theme.surface, borderColor: active ? theme.primary : theme.border }]}>
                      <TouchableOpacity
                        onPress={() => handleTitleAction(t)}
                        style={[
                          styles.buyBtn,
                          {
                            backgroundColor: active ? "#10B981" : owned ? theme.primarySoft : theme.surface2,
                            borderColor: active ? "#10B981" : theme.primary,
                          },
                        ]}
                      >
                        <Text style={{ color: active ? "#fff" : theme.primary, fontWeight: "900", fontSize: 12 }}>
                          {active ? "مُفعّل ✓" : owned ? "تفعيل" : `شراء ${t.cost} 🪙`}
                        </Text>
                      </TouchableOpacity>
                      <View style={{ flex: 1, alignItems: "flex-end" }}>
                        <View style={{ backgroundColor: t.bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                          <Text style={{ color: t.color, fontWeight: "900", fontSize: 12.5 }}>{t.label}</Text>
                        </View>
                        <Text style={{ color: theme.muted, fontSize: 10.5, marginTop: 3 }}>
                          {owned ? "مملوك في خزانتك ✓" : "يظهر كشارة فاخرة في ملفك الشخصي"}
                        </Text>
                      </View>
                    </View>
                  );
                })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.72)", justifyContent: "flex-end" },
  sheet: { maxHeight: "86%", borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, padding: 16 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: 14, borderWidth: 1, alignItems: "center" },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 16, borderWidth: 1 },
  buyBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 11, borderWidth: 1 },
  previewRing: { width: 46, height: 46, borderRadius: 23, padding: 3, alignItems: "center", justifyContent: "center" },
  previewInner: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
});
