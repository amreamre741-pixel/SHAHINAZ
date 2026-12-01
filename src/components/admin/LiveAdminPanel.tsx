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

export default function LiveAdminPanel({
  adminPin,
  onToast,
}: {
  adminPin: string;
  onToast: (msg: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [rooms, setRooms] = useState<AdminRoomItem[]>([]);

  async function loadRooms() {
    setLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; rooms: AdminRoomItem[] }>("/api/admin/rooms", null, {
        headers: { "x-admin-pin": adminPin },
      });
      if (Array.isArray(res?.rooms)) setRooms(res.rooms);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر جلب البثوث والغرف النشطة");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadRooms();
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

  const liveCount = rooms.filter((r) => r.kind === "LIVE").length;
  const audioCount = rooms.filter((r) => r.kind === "AUDIO").length;

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={loadRooms} style={styles.refreshBtn}>
          {loading ? (
            <ActivityIndicator size="small" color="#F59E0B" />
          ) : (
            <Ionicons name="refresh" size={16} color="#F59E0B" />
          )}
          <Text style={{ color: "#F59E0B", fontWeight: "900", fontSize: 12 }}>تحديث</Text>
        </TouchableOpacity>
        <Text style={{ color: "#F8FAFC", fontWeight: "900", fontSize: 14 }}>
          🎥 مراقبة اللايفات والغرف الصوتية
        </Text>
      </View>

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
  kpiVal: { fontSize: 18, fontWeight: "900" },
  kpiLbl: { color: "#94A3B8", fontSize: 11.5, marginTop: 2 },
  emptyBox: { backgroundColor: "#141827", borderRadius: 14, padding: 24, alignItems: "center" },
  card: { backgroundColor: "#141827", borderColor: "#262E47", borderWidth: 1, borderRadius: 16, padding: 12 },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 10 },
});
