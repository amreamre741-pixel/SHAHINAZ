import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { apiFetch } from "../../services/api";

interface AdminRoomItem {
  id: string;
  title: string;
  topic: string;
  kind: string;
  viewers: number;
  host?: { id: string; name: string; username: string };
}

interface TopUpReqItem {
  id: string;
  userId: string;
  userName?: string;
  username?: string;
  packageLabel: string;
  coins: number;
  amountUsd: number;
  method: string;
  reference: string;
  status: string;
}

export default function LiveAdminPanel({
  adminPin,
  onToast,
}: {
  adminPin: string;
  onToast: (msg: string) => void;
}) {
  const [subTab, setSubTab] = useState<"live" | "topups" | "commissions">("live");
  const [loading, setLoading] = useState(false);
  const [rooms, setRooms] = useState<AdminRoomItem[]>([]);
  const [topups, setTopups] = useState<TopUpReqItem[]>([]);
  const [commSummary, setCommSummary] = useState<{ gross: number; fee: number; host: number; count: number }>({
    gross: 0,
    fee: 0,
    host: 0,
    count: 0,
  });
  const [recentComm, setRecentComm] = useState<any[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    try {
      const [rmRes, topRes, comRes] = await Promise.all([
        apiFetch<{ ok: boolean; rooms: AdminRoomItem[] }>("/api/admin/rooms", null, {
          headers: { "x-admin-pin": adminPin },
        }),
        apiFetch<{ ok: boolean; requests: TopUpReqItem[] }>("/api/admin/topups", null, {
          headers: { "x-admin-pin": adminPin },
        }),
        apiFetch<{ ok: boolean; summary: any; recent: any[] }>("/api/admin/commissions", null, {
          headers: { "x-admin-pin": adminPin },
        }),
      ]);
      if (Array.isArray(rmRes?.rooms)) setRooms(rmRes.rooms);
      if (Array.isArray(topRes?.requests)) setTopups(topRes.requests);
      if (comRes?.summary) setCommSummary(comRes.summary);
      if (Array.isArray(comRes?.recent)) setRecentComm(comRes.recent);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر جلب البيانات السحابية");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  function closeRoom(room: AdminRoomItem) {
    Alert.alert("إغلاق البث / الغرفة", `هل تريد إنهاء «${room.title}» فوراً؟`, [
      { text: "إلغاء", style: "cancel" },
      {
        text: "إنهاء",
        style: "destructive",
        onPress: async () => {
          try {
            await apiFetch(`/api/admin/rooms/${room.id}`, null, {
              method: "DELETE",
              headers: { "x-admin-pin": adminPin },
            });
            setRooms((prev) => prev.filter((r) => r.id !== room.id));
            onToast("🔴 تم إغلاق الغرفة بنجاح");
          } catch (err) {
            onToast(err instanceof Error ? err.message : "تعذر الإغلاق");
          }
        },
      },
    ]);
  }

  async function handleTopupAction(item: TopUpReqItem, action: "approve" | "reject") {
    setBusyId(item.id);
    try {
      await apiFetch(`/api/admin/topups/${item.id}/${action}`, null, {
        method: "POST",
        headers: { "x-admin-pin": adminPin },
      });
      setTopups((prev) =>
        prev.map((t) =>
          t.id === item.id ? { ...t, status: action === "approve" ? "تم الشحن" : "مرفوض" } : t
        )
      );
      onToast(
        action === "approve"
          ? `✅ تم شحن +${item.coins} 🪙 لحساب ${item.userName || "العضو"}`
          : "❌ تم رفض طلب الشحن"
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر تنفيذ العملية");
    } finally {
      setBusyId(null);
    }
  }

  const liveCount = rooms.filter((r) => r.kind === "LIVE").length;
  const audioCount = rooms.filter((r) => r.kind === "AUDIO").length;
  const pendingTopups = topups.filter((t) => t.status === "قيد المراجعة").length;

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={loadAll} style={styles.refreshBtn}>
          {loading ? (
            <ActivityIndicator size="small" color="#F59E0B" />
          ) : (
            <Ionicons name="refresh" size={16} color="#F59E0B" />
          )}
          <Text style={{ color: "#F59E0B", fontWeight: "900", fontSize: 12 }}>تحديث</Text>
        </TouchableOpacity>

        <View style={{ flexDirection: "row-reverse", gap: 6 }}>
          <TouchableOpacity
            onPress={() => setSubTab("live")}
            style={[styles.subPill, subTab === "live" && styles.subPillActive]}
          >
            <Text style={[styles.subTxt, subTab === "live" && styles.subTxtActive]}>
              🎥 لايف ({rooms.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setSubTab("topups")}
            style={[styles.subPill, subTab === "topups" && styles.subPillActive]}
          >
            <Text style={[styles.subTxt, subTab === "topups" && styles.subTxtActive]}>
              💳 شحن ({pendingTopups})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setSubTab("commissions")}
            style={[styles.subPill, subTab === "commissions" && styles.subPillActive]}
          >
            <Text style={[styles.subTxt, subTab === "commissions" && styles.subTxtActive]}>
              💰 عمولة 20%
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {subTab === "live" && (
        <>
          <View style={styles.kpiRow}>
            <View style={styles.kpiBox}>
              <Text style={[styles.kpiVal, { color: "#EF4444" }]}>{liveCount}</Text>
              <Text style={styles.kpiLbl}>🔴 بثوث فيديو حية</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={[styles.kpiVal, { color: "#38BDF8" }]}>{audioCount}</Text>
              <Text style={styles.kpiLbl}>🎙️ غرف صوتية نشطة</Text>
            </View>
          </View>

          {rooms.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={{ color: "#94A3B8", fontSize: 13 }}>لا توجد بثوث أو غرف نشطة حالياً</Text>
            </View>
          ) : (
            rooms.map((r) => (
              <View key={r.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <TouchableOpacity
                    onPress={() => closeRoom(r)}
                    style={{ backgroundColor: "rgba(239,68,68,0.18)", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 }}
                  >
                    <Text style={{ color: "#F87171", fontWeight: "900", fontSize: 11.5 }}>إنهاء 🔴</Text>
                  </TouchableOpacity>
                  <View style={{ flex: 1, alignItems: "flex-end" }}>
                    <Text style={{ color: "#F8FAFC", fontWeight: "900", fontSize: 14 }}>
                      {r.kind === "LIVE" ? "🎥" : "🎙️"} {r.title}
                    </Text>
                    <Text style={{ color: "#94A3B8", fontSize: 12 }}>
                      👤 {r.host?.name || "مذيع"} · #{r.topic} · 👁️ {r.viewers}
                    </Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </>
      )}

      {subTab === "topups" && (
        <View style={{ gap: 10 }}>
          {topups.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={{ color: "#94A3B8", fontSize: 13 }}>لا توجد طلبات شحن حالياً</Text>
            </View>
          ) : (
            topups.map((t) => (
              <View key={t.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text
                    style={{
                      color: t.status === "تم الشحن" ? "#22C55E" : t.status === "مرفوض" ? "#EF4444" : "#F59E0B",
                      fontWeight: "900",
                      fontSize: 12,
                    }}
                  >
                    {t.status}
                  </Text>
                  <View style={{ flex: 1, alignItems: "flex-end" }}>
                    <Text style={{ color: "#F8FAFC", fontWeight: "900", fontSize: 14 }}>
                      💳 {t.packageLabel} (${t.amountUsd}) — {t.userName || "عضو"}
                    </Text>
                    <Text style={{ color: "#94A3B8", fontSize: 12 }}>
                      {t.method} {t.reference ? `· مرجع: ${t.reference}` : ""}
                    </Text>
                  </View>
                </View>
                {t.status === "قيد المراجعة" ? (
                  <View style={{ flexDirection: "row-reverse", gap: 8, marginTop: 8 }}>
                    <TouchableOpacity
                      disabled={busyId === t.id}
                      onPress={() => void handleTopupAction(t, "approve")}
                      style={{ flex: 1, backgroundColor: "#22C55E", borderRadius: 10, paddingVertical: 8, alignItems: "center" }}
                    >
                      <Text style={{ color: "#052E16", fontWeight: "900", fontSize: 12 }}>✅ موافقة وشحن</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={busyId === t.id}
                      onPress={() => void handleTopupAction(t, "reject")}
                      style={{ flex: 1, backgroundColor: "rgba(239,68,68,0.2)", borderRadius: 10, paddingVertical: 8, alignItems: "center" }}
                    >
                      <Text style={{ color: "#F87171", fontWeight: "900", fontSize: 12 }}>❌ رفض</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            ))
          )}
        </View>
      )}

      {subTab === "commissions" && (
        <View style={{ gap: 10 }}>
          <View style={styles.kpiRow}>
            <View style={styles.kpiBox}>
              <Text style={[styles.kpiVal, { color: "#22C55E" }]}>{commSummary.fee} 🪙</Text>
              <Text style={styles.kpiLbl}>🏦 ربح التطبيق (20%)</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={[styles.kpiVal, { color: "#F59E0B" }]}>{commSummary.host} 🪙</Text>
              <Text style={styles.kpiLbl}>🎙️ نصيب المذيعين (80%)</Text>
            </View>
          </View>
          {recentComm.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={{ color: "#94A3B8", fontSize: 13 }}>لم تُرسل هدايا بث مباشر بعد</Text>
            </View>
          ) : (
            recentComm.map((c) => (
              <View key={c.id} style={styles.card}>
                <Text style={{ color: "#F8FAFC", fontWeight: "900", fontSize: 13, textAlign: "right" }}>
                  {c.giftEmoji} {c.giftName} — الإجمالي: {c.grossCoins} 🪙
                </Text>
                <Text style={{ color: "#94A3B8", fontSize: 12, textAlign: "right", marginTop: 2 }}>
                  🏦 عمولة التطبيق (20%): <Text style={{ color: "#22C55E", fontWeight: "900" }}>{c.appFeeCoins} 🪙</Text> · المذيع (80%): {c.hostShareCoins} 🪙
                </Text>
              </View>
            ))
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  refreshBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(245,158,11,0.15)",
    borderColor: "rgba(245,158,11,0.4)",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
  },
  subPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: "#141827",
    borderWidth: 1,
    borderColor: "#262E47",
  },
  subPillActive: { backgroundColor: "#F59E0B", borderColor: "#F59E0B" },
  subTxt: { color: "#CBD5E1", fontWeight: "800", fontSize: 11 },
  subTxtActive: { color: "#090A0F" },
  kpiRow: { flexDirection: "row-reverse", gap: 8 },
  kpiBox: {
    flex: 1,
    backgroundColor: "#141827",
    borderColor: "#262E47",
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    alignItems: "center",
  },
  kpiVal: { fontSize: 17, fontWeight: "900" },
  kpiLbl: { color: "#94A3B8", fontSize: 11, marginTop: 2 },
  emptyBox: { backgroundColor: "#141827", borderRadius: 14, padding: 24, alignItems: "center" },
  card: { backgroundColor: "#141827", borderColor: "#262E47", borderWidth: 1, borderRadius: 16, padding: 12 },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 10 },
});
