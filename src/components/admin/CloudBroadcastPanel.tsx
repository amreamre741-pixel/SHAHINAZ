import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { apiFetch } from "../../services/api";

interface AuditEntry {
  id: string;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

interface CloudStoryItem {
  id: string;
  text: string;
  imageUrl?: string;
  userName?: string;
  username?: string;
}

export default function CloudBroadcastPanel({
  adminPin,
  onToast,
}: {
  adminPin: string;
  onToast: (msg: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  const [emoji, setEmoji] = useState("📢");
  const [broadcastText, setBroadcastText] = useState("");

  const [announcement, setAnnouncement] = useState("");
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [allowRegistration, setAllowRegistration] = useState(true);
  const [marketEnabled, setMarketEnabled] = useState(true);
  const [audioRoomsEnabled, setAudioRoomsEnabled] = useState(true);

  const [stories, setStories] = useState<CloudStoryItem[]>([]);
  const [audits, setAudits] = useState<AuditEntry[]>([]);

  async function loadAll() {
    setLoading(true);
    try {
      const [cfgRes, audRes, stoRes] = await Promise.all([
        apiFetch<{ ok: boolean; config: any }>("/api/app/config"),
        apiFetch<{ ok: boolean; logs: AuditEntry[] }>("/api/admin/audit", null, {
          headers: { "x-admin-pin": adminPin },
        }),
        apiFetch<{ ok: boolean; stories: CloudStoryItem[] }>("/api/admin/stories", null, {
          headers: { "x-admin-pin": adminPin },
        }),
      ]);
      if (cfgRes?.config) {
        setAnnouncement(cfgRes.config.announcement || "");
        setMaintenanceMode(Boolean(cfgRes.config.maintenanceMode));
        setAllowRegistration(cfgRes.config.allowRegistration !== false);
        setMarketEnabled(cfgRes.config.marketEnabled !== false);
        setAudioRoomsEnabled(cfgRes.config.audioRoomsEnabled !== false);
      }
      if (Array.isArray(audRes?.logs)) setAudits(audRes.logs);
      if (Array.isArray(stoRes?.stories)) setStories(stoRes.stories);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر جلب إعدادات السحابة");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function saveCloudConfig(patch?: Record<string, any>) {
    setSavingConfig(true);
    try {
      const body = patch || {
        announcement,
        maintenanceMode,
        allowRegistration,
        marketEnabled,
        audioRoomsEnabled,
      };
      await apiFetch("/api/admin/config", null, {
        method: "PUT",
        headers: { "x-admin-pin": adminPin },
        body: JSON.stringify(body),
      });
      onToast("☁️ تم حفظ الإعدادات السحابية وتعميمها على جميع المستخدمين");
      void loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر حفظ الإعدادات");
    } finally {
      setSavingConfig(false);
    }
  }

  async function sendBroadcast() {
    const clean = broadcastText.trim();
    if (!clean) {
      onToast("اكتب رسالة الإشعار أولاً");
      return;
    }
    setSendingBroadcast(true);
    try {
      const res = await apiFetch<{ ok: boolean; sentCount: number }>("/api/admin/broadcast", null, {
        method: "POST",
        headers: { "x-admin-pin": adminPin },
        body: JSON.stringify({ emoji, text: clean }),
      });
      setBroadcastText("");
      onToast(`🚀 تم إرسال الإشعار السحابي إلى ${res.sentCount} عضو!`);
      void loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر إرسال البث");
    } finally {
      setSendingBroadcast(false);
    }
  }

  function deleteStory(st: CloudStoryItem) {
    Alert.alert("حذف قصة", `حذف قصة ${st.userName || "العضو"} نهائياً؟`, [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف",
        style: "destructive",
        onPress: async () => {
          try {
            await apiFetch(`/api/admin/stories/${st.id}`, null, {
              method: "DELETE",
              headers: { "x-admin-pin": adminPin },
            });
            setStories((prev) => prev.filter((x) => x.id !== st.id));
            onToast("🗑️ تم حذف القصة");
          } catch (err) {
            onToast(err instanceof Error ? err.message : "تعذر الحذف");
          }
        },
      },
    ]);
  }

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <TouchableOpacity onPress={loadAll} style={styles.refreshBtn}>
            {loading ? (
              <ActivityIndicator size="small" color="#F59E0B" />
            ) : (
              <Ionicons name="refresh" size={15} color="#F59E0B" />
            )}
          </TouchableOpacity>
          <Text style={styles.sectionTitle}>📢 بث إشعار سحابي لجميع الأعضاء</Text>
        </View>
        <View style={{ flexDirection: "row-reverse", gap: 6, flexWrap: "wrap" }}>
          {["📢", "🔥", "🎉", "⚠️", "🎁", "👑"].map((em) => (
            <TouchableOpacity
              key={em}
              onPress={() => setEmoji(em)}
              style={[styles.emojiBtn, emoji === em && styles.emojiBtnActive]}
            >
              <Text style={{ fontSize: 16 }}>{em}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TextInput
          value={broadcastText}
          onChangeText={setBroadcastText}
          placeholder="اكتب رسالة الإشعار الجماعي التي ستصل لكل مستخدم..."
          placeholderTextColor="#64748B"
          multiline
          style={styles.textArea}
        />
        <TouchableOpacity
          disabled={sendingBroadcast}
          onPress={sendBroadcast}
          style={[styles.primaryBtn, sendingBroadcast && { opacity: 0.6 }]}
        >
          {sendingBroadcast ? (
            <ActivityIndicator color="#090A0F" />
          ) : (
            <Text style={styles.primaryBtnTxt}>🚀 إرسال للجميع الآن</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>⚙️ التحكم السحابي المباشر بالتطبيق</Text>
        <TextInput
          value={announcement}
          onChangeText={setAnnouncement}
          placeholder="شريط الإعلان العلوي في الرئيسية..."
          placeholderTextColor="#64748B"
          style={styles.input}
        />

        <View style={styles.toggleRow}>
          <Switch
            value={maintenanceMode}
            onValueChange={(v) => {
              setMaintenanceMode(v);
              void saveCloudConfig({ maintenanceMode: v });
            }}
          />
          <Text style={styles.toggleLbl}>🛠️ وضع الصيانة الشامل</Text>
        </View>
        <View style={styles.toggleRow}>
          <Switch
            value={allowRegistration}
            onValueChange={(v) => {
              setAllowRegistration(v);
              void saveCloudConfig({ allowRegistration: v });
            }}
          />
          <Text style={styles.toggleLbl}>📝 السماح بتسجيل حسابات جديدة</Text>
        </View>
        <View style={styles.toggleRow}>
          <Switch
            value={marketEnabled}
            onValueChange={(v) => {
              setMarketEnabled(v);
              void saveCloudConfig({ marketEnabled: v });
            }}
          />
          <Text style={styles.toggleLbl}>🛍️ تفعيل السوق العالمي</Text>
        </View>
        <View style={styles.toggleRow}>
          <Switch
            value={audioRoomsEnabled}
            onValueChange={(v) => {
              setAudioRoomsEnabled(v);
              void saveCloudConfig({ audioRoomsEnabled: v });
            }}
          />
          <Text style={styles.toggleLbl}>🎙️ تفعيل الغرف الصوتية</Text>
        </View>

        <TouchableOpacity
          disabled={savingConfig}
          onPress={() => saveCloudConfig()}
          style={[styles.secondaryBtn, savingConfig && { opacity: 0.6 }]}
        >
          <Text style={styles.secondaryBtnTxt}>💾 حفظ نص الإعلان السحابي</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>✨ مراقبة القصص النشطة ({stories.length})</Text>
        {stories.length === 0 ? (
          <Text style={{ color: "#94A3B8", fontSize: 12, textAlign: "right" }}>لا توجد قصص نشطة حالياً</Text>
        ) : (
          stories.slice(0, 12).map((st) => (
            <View key={st.id} style={styles.rowItem}>
              <TouchableOpacity
                onPress={() => deleteStory(st)}
                style={{ backgroundColor: "rgba(239,68,68,0.18)", paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8 }}
              >
                <Text style={{ color: "#F87171", fontWeight: "800", fontSize: 11 }}>حذف</Text>
              </TouchableOpacity>
              <View style={{ flex: 1, alignItems: "flex-end" }}>
                <Text style={{ color: "#F8FAFC", fontWeight: "800", fontSize: 12.5 }}>
                  {st.userName || "عضو"} (@{st.username || "user"})
                </Text>
                <Text style={{ color: "#94A3B8", fontSize: 11.5 }} numberOfLines={1}>
                  {st.text || "📷 قصة مصورة"}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>

      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>📜 سجل الرقابة الإداري السحابي ({audits.length})</Text>
        {audits.length === 0 ? (
          <Text style={{ color: "#94A3B8", fontSize: 12, textAlign: "right" }}>لا توجد عمليات مسجلة بعد</Text>
        ) : (
          audits.slice(0, 20).map((a) => (
            <View key={a.id} style={styles.auditRow}>
              <Text style={{ color: "#F59E0B", fontWeight: "900", fontSize: 12, textAlign: "right" }}>
                • {a.action} {a.target ? `(${a.target})` : ""}
              </Text>
              {a.details ? (
                <Text style={{ color: "#94A3B8", fontSize: 11, textAlign: "right" }}>{a.details}</Text>
              ) : null}
            </View>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionCard: {
    backgroundColor: "#141827",
    borderColor: "#262E47",
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    color: "#F8FAFC",
    fontWeight: "900",
    fontSize: 14,
    textAlign: "right",
  },
  refreshBtn: {
    backgroundColor: "rgba(245,158,11,0.16)",
    padding: 7,
    borderRadius: 10,
  },
  emojiBtn: {
    backgroundColor: "#0B0E17",
    borderColor: "#262E47",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  emojiBtnActive: {
    borderColor: "#F59E0B",
    backgroundColor: "rgba(245,158,11,0.22)",
  },
  textArea: {
    backgroundColor: "#0B0E17",
    borderColor: "#262E47",
    borderWidth: 1,
    borderRadius: 12,
    color: "#F8FAFC",
    padding: 10,
    minHeight: 72,
    textAlign: "right",
    fontSize: 13,
  },
  input: {
    backgroundColor: "#0B0E17",
    borderColor: "#262E47",
    borderWidth: 1,
    borderRadius: 12,
    color: "#F8FAFC",
    padding: 10,
    textAlign: "right",
    fontSize: 13,
  },
  primaryBtn: {
    backgroundColor: "#F59E0B",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  primaryBtnTxt: {
    color: "#090A0F",
    fontWeight: "900",
    fontSize: 13.5,
  },
  secondaryBtn: {
    backgroundColor: "rgba(56,189,248,0.18)",
    borderColor: "#38BDF8",
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
  },
  secondaryBtnTxt: {
    color: "#BAE6FD",
    fontWeight: "900",
    fontSize: 13,
  },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
  },
  toggleLbl: {
    color: "#E2E8F0",
    fontWeight: "800",
    fontSize: 13,
  },
  rowItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: "#1E253B",
  },
  auditRow: {
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: "#1E253B",
    gap: 2,
  },
});
