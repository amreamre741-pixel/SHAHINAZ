import React, { useEffect, useState } from "react";
import { Alert, Image, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "../store/AppContext";
import { apiFetch } from "../services/api";
import type { User } from "../types";

const TRANSFER_AMOUNTS = [25, 50, 100, 250, 500];

export default function WalletModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const {
    currentUser,
    token,
    allUsers,
    codOrders,
    walletTransactions,
    theme,
    transferCoins,
    setMyPoints,
  } = useApp();

  const [cloudUsers, setCloudUsers] = useState<User[]>([]);
  const [selectedRecipientId, setSelectedRecipientId] = useState<string>("");
  const [amount, setAmount] = useState<number>(50);
  const [sending, setSending] = useState(false);

  const TOPUP_PACKAGES = [
    { id: "p1", label: "100 🪙", coins: 100, amountUsd: 1 },
    { id: "p2", label: "500 🪙", coins: 500, amountUsd: 5 },
    { id: "p3", label: "1,200 🪙", coins: 1200, amountUsd: 10 },
    { id: "p4", label: "3,000 🪙", coins: 3000, amountUsd: 25 },
    { id: "p5", label: "7,000 🪙", coins: 7000, amountUsd: 50 },
  ];
  const TOPUP_METHODS = ["بطاقة بنكية 💳", "PayPal 🅿️", "USDT ₮", "تحويل بنكي 🏦"];
  const [selectedPkgId, setSelectedPkgId] = useState("p2");
  const [selectedMethod, setSelectedMethod] = useState(TOPUP_METHODS[0]);
  const [topupRef, setTopupRef] = useState("");
  const [submittingTopup, setSubmittingTopup] = useState(false);
  const [topupRequests, setTopupRequests] = useState<any[]>([]);

  const loadTopups = () => {
    if (!token) return;
    apiFetch<{ ok: boolean; requests?: any[] }>("/api/wallet/topup-requests", token)
      .then((res) => {
        if (Array.isArray(res?.requests)) setTopupRequests(res.requests);
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!visible || !token) return;
    loadTopups();
    apiFetch<{ ok: boolean; wallet?: { points: number } }>("/api/arena/wallet/sync", token, {
      method: "POST",
      body: JSON.stringify({ points: currentUser?.points ?? 150 }),
    })
      .then((res) => {
        if (typeof res?.wallet?.points === "number") {
          setMyPoints(res.wallet.points);
        }
      })
      .catch(() => {});
    apiFetch<{ ok: boolean; users?: any[] }>("/api/users", token)
      .then((data) => {
        if (Array.isArray(data?.users)) {
          setCloudUsers(
            data.users.map((u) => ({
              id: u.id,
              name: u.name,
              username: u.username,
              bio: u.bio || "",
              avatarEmoji: "👤",
              avatarUri: u.avatarUrl || undefined,
              verified: Boolean(u.verified),
              followers: 0,
              following: 0,
            }))
          );
        }
      })
      .catch(() => {});
  }, [visible, token]);

  async function handleRequestTopup() {
    if (!token) {
      Alert.alert("تسجيل الدخول", "سجّل الدخول بحسابك السحابي لطلب شحن الرصيد.");
      return;
    }
    setSubmittingTopup(true);
    try {
      const res = await apiFetch<{ ok: boolean; message?: string }>("/api/wallet/topup-request", token, {
        method: "POST",
        body: JSON.stringify({
          packageId: selectedPkgId,
          method: selectedMethod,
          reference: topupRef.trim(),
        }),
      });
      setTopupRef("");
      loadTopups();
      Alert.alert("تم إرسال طلب الشحن 💳", res?.message || "طلبك قيد المراجعة وسيتم شحن رصيدك فوراً عند التأكيد.");
    } catch (err) {
      Alert.alert("تعذر إرسال الطلب", err instanceof Error ? err.message : "حاول مجدداً");
    } finally {
      setSubmittingTopup(false);
    }
  }

  const coins = currentUser?.points ?? 150;
  const estDzdValue = Math.round(coins * 1.5);
  const totalCodVolume = codOrders.reduce((sum, o) => sum + o.priceDzd, 0);

  const mergedRecipients = React.useMemo(() => {
    const map = new Map<string, User>();
    for (const cu of cloudUsers) {
      if (cu.id !== currentUser?.id) map.set(cu.id, cu);
    }
    for (const lu of allUsers) {
      if (lu.id !== currentUser?.id && !map.has(lu.id)) map.set(lu.id, lu);
    }
    return Array.from(map.values());
  }, [cloudUsers, allUsers, currentUser?.id]);

  const recipients = mergedRecipients;
  const activeRecipientId = selectedRecipientId || recipients[0]?.id || "";

  async function handleSendCoins() {
    if (!activeRecipientId) {
      Alert.alert("تنبيه", "اختر مستلماً للتحويل أولاً.");
      return;
    }
    if (sending) return;
    if (coins < amount) {
      Alert.alert("تعذر التحويل", `رصيدك الحالي (${coins} 🪙) لا يكفي لتحويل ${amount} 🪙.`);
      return;
    }
    setSending(true);
    try {
      if (token) {
        const res = await apiFetch<{ ok: boolean; recipientName?: string; wallet?: { points: number } }>(
          "/api/arena/transfer",
          token,
          {
            method: "POST",
            body: JSON.stringify({ recipientId: activeRecipientId, amount, senderPoints: coins }),
          }
        );
        if (res?.ok && res.wallet) {
          setMyPoints(res.wallet.points);
          Alert.alert("💸 تم التحويل بنجاح!", `تم تحويل ${amount} 🪙 إلى ${res.recipientName || "الصديق"} وحفظها على السيرفر!`);
          return;
        }
      }
      const res = transferCoins(activeRecipientId, amount);
      Alert.alert(res.ok ? "💸 تم التحويل بنجاح!" : "تعذر التحويل", res.message);
    } catch (err) {
      Alert.alert("تعذر التحويل", err instanceof Error ? err.message : "حدث خطأ أثناء التحويل");
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.bgAlt, borderColor: theme.borderGlow }]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 9 }}>
              <LinearGradient colors={theme.btnGrad} style={styles.headerBadge}>
                <Ionicons name="card" size={17} color={theme.btnText} />
              </LinearGradient>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={[styles.title, { color: theme.text }]}>محفظة SHAHINAZ Pay</Text>
                <Text style={{ color: theme.muted, fontSize: 11 }}>بطاقتك الملكية · شحن الرصيد والتحويلات</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: theme.surface2 }]}>
              <Ionicons name="close" size={20} color={theme.text} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 26 }}>
            {/* Luxury Metallic SHAHINAZ BLACK VIP Card */}
            <LinearGradient
              colors={theme.isLight ? ["#1E1B16", "#3A2C14", "#12100C"] : theme.coverGrad}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.vipCard, { borderColor: theme.borderGlow }]}
            >
              <View style={styles.cardGlowOrb} />
              <View style={styles.vipCardTop}>
                <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 6 }}>
                  <Ionicons name="diamond" size={16} color="#FDE68A" />
                  <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 12, letterSpacing: 1.8 }}>
                    SHAHINAZ BLACK
                  </Text>
                </View>
                <View style={styles.chipMetal}>
                  <View style={styles.chipInnerLine} />
                </View>
              </View>

              <View style={{ alignItems: "flex-end", marginVertical: 14 }}>
                <Text style={{ color: "rgba(255,255,255,0.68)", fontSize: 11, fontWeight: "700" }}>الرصيد المتاح</Text>
                <Text style={{ color: "#FFFFFF", fontSize: 30, fontWeight: "900", marginTop: 2 }}>
                  🪙 {coins.toLocaleString("en-US")}
                </Text>
                <Text style={{ color: "#FDE68A", fontSize: 12, fontWeight: "700", marginTop: 2 }}>
                  القيمة التقديرية: ≈ {estDzdValue.toLocaleString("en-US")} $
                </Text>
              </View>

              <View style={styles.vipCardBottom}>
                <Text style={{ color: "rgba(255,255,255,0.72)", fontSize: 11, letterSpacing: 1.5, fontWeight: "700" }}>
                  SHZ • 1994 • {(currentUser?.username || "USER").slice(0, 6).toUpperCase()}
                </Text>
                <Text style={{ color: "#FFFFFF", fontSize: 12.5, fontWeight: "800" }}>
                  {currentUser?.name || "عضو SHAHINAZ"}
                </Text>
              </View>
            </LinearGradient>

            {/* Wallet Top-Up & Activity Summary */}
            <View style={{ flexDirection: "row-reverse", gap: 10 }}>
              <View style={[styles.statMini, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Text style={{ color: theme.muted, fontSize: 11, fontWeight: "700" }}>حالة الشحن</Text>
                <Text style={{ color: theme.success, fontSize: 16, fontWeight: "900", marginTop: 4 }}>💳 شحن فوري</Text>
                <Text style={{ color: theme.muted, fontSize: 10.5 }}>العمولة عبر الشحن فقط</Text>
              </View>
              <View style={[styles.statMini, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Text style={{ color: theme.muted, fontSize: 11, fontWeight: "700" }}>سجل العمليات</Text>
                <Text style={{ color: theme.primary, fontSize: 20, fontWeight: "900", marginTop: 4 }}>
                  {walletTransactions.length}
                </Text>
                <Text style={{ color: theme.muted, fontSize: 10.5 }}>محدّث تلقائياً</Text>
              </View>
            </View>

            {/* Wallet Top-Up Section (الشحن) */}
            <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.borderGlow }]}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>💳 شحن رصيد الكوينز (Top-Up)</Text>
              <Text style={{ color: theme.muted, fontSize: 11.5, textAlign: "right" }}>
                اختر الباقة وطريقة الدفع لإرسال طلب شحن فوري لحسابك:
              </Text>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {TOPUP_PACKAGES.map((pkg) => {
                  const active = selectedPkgId === pkg.id;
                  return (
                    <TouchableOpacity
                      key={pkg.id}
                      onPress={() => setSelectedPkgId(pkg.id)}
                      style={{
                        borderRadius: 14,
                        borderWidth: 1,
                        backgroundColor: active ? theme.primarySoft : theme.surface2,
                        borderColor: active ? theme.primary : theme.border,
                        paddingHorizontal: 14,
                        paddingVertical: 10,
                        alignItems: "center",
                      }}
                    >
                      <Text style={{ color: active ? theme.primary : theme.text, fontWeight: "900", fontSize: 13 }}>
                        {pkg.label}
                      </Text>
                      <Text style={{ color: "#22C55E", fontWeight: "900", fontSize: 11.5, marginTop: 2 }}>
                        ${pkg.amountUsd}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {TOPUP_METHODS.map((m) => {
                  const active = selectedMethod === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      onPress={() => setSelectedMethod(m)}
                      style={[
                        styles.friendChip,
                        {
                          backgroundColor: active ? theme.primarySoft : theme.surface2,
                          borderColor: active ? theme.primary : theme.border,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? theme.primary : theme.text, fontSize: 11.5, fontWeight: "800" }}>
                        {m}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <TextInput
                value={topupRef}
                onChangeText={setTopupRef}
                placeholder="رقم العملية أو ملاحظة الدفع (اختياري)..."
                placeholderTextColor={theme.muted}
                style={{
                  backgroundColor: theme.surface2,
                  borderColor: theme.border,
                  borderWidth: 1,
                  borderRadius: 12,
                  color: theme.text,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  textAlign: "right",
                  fontSize: 12.5,
                }}
              />

              <TouchableOpacity activeOpacity={0.9} disabled={submittingTopup} onPress={() => void handleRequestTopup()}>
                <LinearGradient colors={["#10B981", "#059669"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.sendBtn}>
                  <Ionicons name="card" size={16} color="#fff" />
                  <Text style={{ color: "#fff", fontWeight: "900", fontSize: 13 }}>
                    {submittingTopup ? "جاري الإرسال..." : "⚡ إرسال طلب الشحن الآن"}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>

              {topupRequests.length > 0 ? (
                <View style={{ gap: 6, marginTop: 4 }}>
                  <Text style={{ color: theme.muted, fontSize: 11, fontWeight: "800", textAlign: "right" }}>
                    آخر طلبات الشحن الخاصة بك:
                  </Text>
                  {topupRequests.slice(0, 4).map((r) => (
                    <View
                      key={r.id}
                      style={{
                        flexDirection: "row-reverse",
                        justifyContent: "space-between",
                        alignItems: "center",
                        backgroundColor: theme.surface2,
                        borderRadius: 10,
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                      }}
                    >
                      <Text style={{ color: theme.text, fontSize: 12, fontWeight: "800" }}>
                        {r.packageLabel} (${r.amountUsd}) · {r.method}
                      </Text>
                      <Text
                        style={{
                          color: r.status === "تم الشحن" ? "#22C55E" : r.status === "مرفوض" ? "#EF4444" : "#F59E0B",
                          fontSize: 11,
                          fontWeight: "900",
                        }}
                      >
                        {r.status}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>

            {/* Instant Coin Transfer to Friend */}
            <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>💸 تحويل فوري لصديق</Text>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {recipients.map((u) => {
                  const active = activeRecipientId === u.id;
                  return (
                    <TouchableOpacity
                      key={u.id}
                      style={[
                        styles.friendChip,
                        {
                          backgroundColor: active ? theme.primarySoft : theme.surface2,
                          borderColor: active ? theme.primary : theme.border,
                        },
                      ]}
                      onPress={() => setSelectedRecipientId(u.id)}
                    >
                      {u.avatarUri ? (
                        <Image source={{ uri: u.avatarUri }} style={{ width: 26, height: 26, borderRadius: 10 }} />
                      ) : (
                        <Text style={{ fontSize: 15 }}>{u.avatarEmoji}</Text>
                      )}
                      <Text style={{ color: active ? theme.primary : theme.text, fontSize: 11.5, fontWeight: "800" }}>
                        {u.name.split(" ")[0]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={{ flexDirection: "row-reverse", gap: 8 }}>
                {TRANSFER_AMOUNTS.map((val) => {
                  const active = amount === val;
                  return (
                    <TouchableOpacity
                      key={val}
                      style={[
                        styles.amtChip,
                        {
                          backgroundColor: active ? theme.primarySoft : theme.surface2,
                          borderColor: active ? theme.primary : theme.border,
                        },
                      ]}
                      onPress={() => setAmount(val)}
                    >
                      <Text style={{ color: active ? theme.primary : theme.text, fontWeight: "900", fontSize: 12.5 }}>
                        {val} 🪙
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity activeOpacity={0.9} onPress={handleSendCoins}>
                <LinearGradient colors={theme.btnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.sendBtn}>
                  <Ionicons name="paper-plane" size={16} color={theme.btnText} />
                  <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 13.5 }}>
                    إرسال {amount} نقطة فوراً
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>

            {/* Live Transaction Ledger */}
            <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>🧾 سجل العمليات المالية</Text>
              {walletTransactions.length === 0 ? (
                <Text style={{ color: theme.muted, fontSize: 12.5, textAlign: "center", paddingVertical: 12 }}>
                  لا توجد عمليات مسجلة بعد
                </Text>
              ) : (
                walletTransactions.slice(0, 12).map((tx) => (
                  <View key={tx.id} style={[styles.txRow, { borderBottomColor: theme.border }]}>
                    <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 10, flex: 1 }}>
                      <View style={[styles.txEmojiBox, { backgroundColor: theme.surface2 }]}>
                        <Text style={{ fontSize: 16 }}>{tx.emoji}</Text>
                      </View>
                      <View style={{ alignItems: "flex-end", flex: 1 }}>
                        <Text style={{ color: theme.text, fontSize: 12.5, fontWeight: "800", textAlign: "right" }}>
                          {tx.title}
                        </Text>
                        <Text style={{ color: theme.muted, fontSize: 10.5 }}>{tx.time}</Text>
                      </View>
                    </View>
                    <Text
                      style={{
                        color: tx.deltaCoins >= 0 ? theme.success : theme.danger,
                        fontWeight: "900",
                        fontSize: 13,
                      }}
                    >
                      {tx.deltaCoins >= 0 ? `+${tx.deltaCoins}` : tx.deltaCoins} 🪙
                    </Text>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.82)", justifyContent: "flex-end" },
  sheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 16,
    paddingTop: 10,
    maxHeight: "90%",
    borderTopWidth: 1.2,
  },
  handle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignSelf: "center",
    marginBottom: 10,
  },
  header: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  headerBadge: { width: 38, height: 38, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 16.5, fontWeight: "900" },
  closeBtn: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  vipCard: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.2,
    overflow: "hidden",
    position: "relative",
  },
  cardGlowOrb: {
    position: "absolute",
    top: -50,
    left: -40,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: "rgba(253,230,138,0.14)",
  },
  vipCardTop: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" },
  chipMetal: {
    width: 36,
    height: 26,
    borderRadius: 6,
    backgroundColor: "#E5C16C",
    borderWidth: 1,
    borderColor: "#FEF08A",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  chipInnerLine: { height: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  vipCardBottom: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" },
  statMini: { flex: 1, borderRadius: 18, padding: 13, borderWidth: 1, alignItems: "flex-end" },
  sectionCard: { borderRadius: 22, padding: 15, borderWidth: 1, gap: 11 },
  sectionTitle: { fontSize: 14, fontWeight: "900", textAlign: "right" },
  friendChip: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
  },
  amtChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: "center",
  },
  sendBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderRadius: 15,
    paddingVertical: 13,
  },
  txRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 9,
    borderBottomWidth: 0.5,
  },
  txEmojiBox: { width: 34, height: 34, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
