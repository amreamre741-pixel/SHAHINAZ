import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "../store/AppContext";
import { apiFetch } from "../services/api";

interface WheelSlice {
  index: number;
  label: string;
  rewardCoins: number;
  color: string;
}

const DEFAULT_SLICES: WheelSlice[] = [
  { index: 0, label: "30 🪙", rewardCoins: 30, color: "#334155" },
  { index: 1, label: "75 🪙", rewardCoins: 75, color: "#0284C7" },
  { index: 2, label: "150 🪙", rewardCoins: 150, color: "#7C3AED" },
  { index: 3, label: "300 🪙", rewardCoins: 300, color: "#D97706" },
  { index: 4, label: "10 🪙", rewardCoins: 10, color: "#475569" },
  { index: 5, label: "500 🪙", rewardCoins: 500, color: "#059669" },
  { index: 6, label: "200 🪙", rewardCoins: 200, color: "#DB2777" },
  { index: 7, label: "1000 👑", rewardCoins: 1000, color: "#F59E0B" },
];

export default function LuckyWheelModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { currentUser, token, theme, setMyPoints } = useApp();
  const [slices, setSlices] = useState<WheelSlice[]>(DEFAULT_SLICES);
  const [canFreeSpin, setCanFreeSpin] = useState(true);
  const [paidCost, setPaidCost] = useState(100);
  const [recentSpins, setRecentSpins] = useState<{ label: string; rewardCoins: number; isFree: boolean }[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [wonBanner, setWonBanner] = useState<{ label: string; rewardCoins: number } | null>(null);

  const spinAnim = useRef(new Animated.Value(0)).current;
  const totalDegRef = useRef(0);

  async function loadStatus() {
    if (!token) return;
    try {
      const data = await apiFetch<any>("/api/wheel/status", token);
      if (Array.isArray(data?.slices) && data.slices.length === 8) setSlices(data.slices);
      if (typeof data?.canFreeSpinToday === "boolean") setCanFreeSpin(data.canFreeSpinToday);
      if (typeof data?.paidSpinCost === "number") setPaidCost(data.paidSpinCost);
      if (typeof data?.points === "number") setMyPoints(data.points);
      if (Array.isArray(data?.recentSpins)) setRecentSpins(data.recentSpins);
    } catch {}
  }

  useEffect(() => {
    if (visible) {
      setWonBanner(null);
      loadStatus();
    }
  }, [visible, token]);

  async function handleSpin(paid = false) {
    if (spinning) return;
    if (!token) {
      Alert.alert("تسجيل الدخول", "سجّل الدخول بحسابك لتدوير العجلة وكسب نقاط حقيقية!");
      return;
    }
    if (paid && (currentUser?.points ?? 0) < paidCost) {
      Alert.alert("رصيد غير كافٍ", `تحتاج ${paidCost} 🪙 لدورة إضافية، أو عد غداً لدورتك المجانية!`);
      return;
    }

    setSpinning(true);
    setWonBanner(null);
    try {
      const res = await apiFetch<any>("/api/wheel/spin", token, {
        method: "POST",
        body: JSON.stringify({ paid }),
      });

      const idx = Number(res?.sliceIndex) || 0;
      const targetAngleMod = (360 - idx * 45) % 360;
      const curMod = ((totalDegRef.current % 360) + 360) % 360;
      const deltaMod = (targetAngleMod - curMod + 360) % 360;
      const nextDeg = totalDegRef.current + 360 * 5 + deltaMod;
      totalDegRef.current = nextDeg;

      Animated.timing(spinAnim, {
        toValue: nextDeg,
        duration: 4100,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        setSpinning(false);
        setCanFreeSpin(false);
        if (typeof res?.points === "number") setMyPoints(res.points);
        setWonBanner({ label: res.label, rewardCoins: res.rewardCoins });
        setRecentSpins((prev) => [{ label: res.label, rewardCoins: res.rewardCoins, isFree: !paid }, ...prev.slice(0, 7)]);
      });
    } catch (err) {
      setSpinning(false);
      Alert.alert("تنبيه", err instanceof Error ? err.message : "تعذر تدوير العجلة الآن");
    }
  }

  const rotateInterpolate = spinAnim.interpolate({
    inputRange: [0, 360],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.bgAlt, borderColor: theme.borderGlow }]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: theme.surface2 }]}>
              <Ionicons name="close" size={20} color={theme.text} />
            </TouchableOpacity>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ color: theme.text, fontWeight: "900", fontSize: 16 }}>🎡 عجلة الحظ الملكية</Text>
              <Text style={{ color: theme.primary, fontWeight: "800", fontSize: 12 }}>
                🪙 رصيدك: {(currentUser?.points ?? 150).toLocaleString("fr-DZ")} نقطة
              </Text>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ alignItems: "center", gap: 14, paddingBottom: 24 }}>
            {/* Top Golden Pointer */}
            <View style={styles.pointerWrap}>
              <View style={[styles.pointerTriangle, { borderTopColor: "#F5C65C" }]} />
            </View>

            {/* Animated Royal 8-Segment Orbital Wheel */}
            <View style={[styles.wheelOuterRim, { borderColor: "#F5C65C", shadowColor: theme.primary }]}>
              <Animated.View
                style={[
                  styles.wheelDisc,
                  {
                    backgroundColor: theme.surface,
                    transform: [{ rotate: rotateInterpolate }],
                  },
                ]}
              >
                {/* Radial Dividers */}
                {[22.5, 67.5, 112.5, 157.5].map((deg) => (
                  <View
                    key={deg}
                    style={[
                      styles.spokeLine,
                      {
                        backgroundColor: "rgba(245,198,92,0.38)",
                        transform: [{ rotate: `${deg}deg` }],
                      },
                    ]}
                  />
                ))}

                {/* 8 Prize Wedges */}
                {slices.map((sl, i) => (
                  <View
                    key={sl.index}
                    style={[
                      styles.sliceHolder,
                      { transform: [{ rotate: `${i * 45}deg` }] },
                    ]}
                  >
                    <View style={[styles.prizePill, { backgroundColor: sl.color, borderColor: "rgba(255,255,255,0.45)" }]}>
                      <Text style={styles.prizeText}>{sl.label}</Text>
                    </View>
                  </View>
                ))}
              </Animated.View>

              {/* Center Royal Core Hub */}
              <LinearGradient colors={theme.btnGrad} style={styles.centerHub}>
                <Ionicons name="diamond" size={24} color={theme.btnText} />
              </LinearGradient>
            </View>

            {/* Celebration Result Banner */}
            {wonBanner && (
              <LinearGradient
                colors={["rgba(16,185,129,0.28)", "rgba(245,198,92,0.18)"]}
                style={[styles.wonCard, { borderColor: "#10B981" }]}
              >
                <Text style={{ color: "#6EE7B7", fontWeight: "900", fontSize: 16 }}>
                  🎉 مبروك! ربحت {wonBanner.label} (+{wonBanner.rewardCoins} نقطة)!
                </Text>
                <Text style={{ color: "#fff", fontSize: 11.5, marginTop: 2 }}>
                  تمت إضافة الجائزة فوراً إلى محفظتك في SHAHINAZ!
                </Text>
              </LinearGradient>
            )}

            {/* Spin Action Buttons */}
            <View style={{ width: "100%", gap: 10 }}>
              {canFreeSpin ? (
                <TouchableOpacity activeOpacity={0.9} disabled={spinning} onPress={() => handleSpin(false)}>
                  <LinearGradient colors={["#FDE68A", "#F59E0B"]} style={styles.spinBtn}>
                    {spinning ? (
                      <ActivityIndicator color="#090A0F" />
                    ) : (
                      <>
                        <Ionicons name="sparkles" size={18} color="#090A0F" />
                        <Text style={{ color: "#090A0F", fontWeight: "900", fontSize: 15 }}>
                          🎁 أدر العجلة مجاناً الآن! (هدية يومية)
                        </Text>
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity activeOpacity={0.9} disabled={spinning} onPress={() => handleSpin(true)}>
                  <LinearGradient colors={theme.btnGrad} style={styles.spinBtn}>
                    {spinning ? (
                      <ActivityIndicator color={theme.btnText} />
                    ) : (
                      <>
                        <Ionicons name="refresh" size={18} color={theme.btnText} />
                        <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 14 }}>
                          🎡 دورة إضافية الآن ({paidCost} 🪙 · الجائزة الكبرى 1000 👑)
                        </Text>
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              )}
            </View>

            {/* Recent Wins Strip */}
            {recentSpins.length > 0 && (
              <View style={[styles.historyBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Text style={{ color: theme.text, fontWeight: "900", fontSize: 13, textAlign: "right", marginBottom: 6 }}>
                  📜 آخر دوراتك على العجلة
                </Text>
                <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 6 }}>
                  {recentSpins.map((sp, i) => (
                    <View key={i} style={[styles.histPill, { backgroundColor: theme.surface2, borderColor: theme.borderGlow }]}>
                      <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 11.5 }}>
                        {sp.label} {sp.isFree ? "(مجانية)" : ""}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const WHEEL_SIZE = 286;

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.82)", justifyContent: "flex-end" },
  sheet: {
    maxHeight: "90%",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1.3,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  handle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignSelf: "center",
    marginBottom: 8,
  },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  pointerWrap: { alignItems: "center", marginBottom: -14, zIndex: 10 },
  pointerTriangle: {
    width: 0,
    height: 0,
    borderLeftWidth: 13,
    borderRightWidth: 13,
    borderTopWidth: 22,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
  },
  wheelOuterRim: {
    width: WHEEL_SIZE + 14,
    height: WHEEL_SIZE + 14,
    borderRadius: (WHEEL_SIZE + 14) / 2,
    borderWidth: 5,
    padding: 2,
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 16,
  },
  wheelDisc: {
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    borderRadius: WHEEL_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
  },
  spokeLine: {
    position: "absolute",
    width: 1.5,
    height: WHEEL_SIZE,
  },
  sliceHolder: {
    position: "absolute",
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    alignItems: "center",
    justifyContent: "flex-start",
    paddingTop: 14,
  },
  prizePill: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    minWidth: 58,
    alignItems: "center",
  },
  prizeText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 11.5,
  },
  centerHub: {
    position: "absolute",
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#FFFBEB",
  },
  wonCard: {
    width: "100%",
    padding: 13,
    borderRadius: 16,
    borderWidth: 1.2,
    alignItems: "center",
  },
  spinBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 16,
  },
  historyBox: { width: "100%", padding: 12, borderRadius: 16, borderWidth: 1 },
  histPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
});
