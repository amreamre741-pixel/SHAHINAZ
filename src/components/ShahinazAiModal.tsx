import React, { useState } from "react";
import { ActivityIndicator, Modal, ScrollView, Share, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "../store/AppContext";
import { apiFetch } from "../services/api";

type AiTool = "chat" | "ad" | "reels" | "hashtags" | "profit" | "bio";

const TONES = ["فخم", "حماسي", "مقنع"];

export default function ShahinazAiModal({
  visible,
  onClose,
  onPublishToFeed,
}: {
  visible: boolean;
  onClose: () => void;
  onPublishToFeed?: (text: string) => void;
}) {
  const { token, theme, setAiDraftForPost, setPendingNavTab } = useApp();
  const [tool, setTool] = useState<AiTool>("ad");
  const [tone, setTone] = useState("فخم");
  const [topic, setTopic] = useState("");
  const [buyPrice, setBuyPrice] = useState("");
  const [sellPrice, setSellPrice] = useState("");
  const [deliveryCost, setDeliveryCost] = useState("600");
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);

  async function generateAi() {
    const clean = topic.trim() || "ساعة ذكية Ultra";
    setLoading(true);
    try {
      if (token) {
        const res = await apiFetch<{ ok: boolean; reply?: string }>("/api/ai/assist", token, {
          method: "POST",
          body: JSON.stringify({
            tool,
            prompt: clean,
            tone,
            buyPrice: Number(buyPrice) || 0,
            sellPrice: Number(sellPrice) || 0,
            deliveryCost: Number(deliveryCost) || 600,
          }),
        });
        if (res?.reply) {
          setOutput(res.reply);
          return;
        }
      }
      // Graceful offline fallback
      if (tool === "profit") {
        const buy = Number(buyPrice) || 0;
        const sell = Number(sellPrice) || 0;
        const ship = Number(deliveryCost) || 600;
        const net = sell - buy - ship;
        const margin = sell > 0 ? Math.round((net / sell) * 100) : 0;
        setOutput(
          `💰 تحليل الربح لمنتج «${clean}»:\n• الشراء: ${buy.toLocaleString("fr-DZ")} دج\n• البيع: ${sell.toLocaleString("fr-DZ")} دج\n• التوصيل: ${ship.toLocaleString("fr-DZ")} دج\n✅ الصافي: ${net.toLocaleString("fr-DZ")} دج (${margin}%)`
        );
      } else {
        setOutput(
          `✨ إعلان جاهز لـ «${clean}» (${tone}):\n🔥 عرض حصري في الجزائر 🇩🇿!\n🚚 توصيل سريع لـ 58 ولاية مع الدفع عند الاستلام 💵\n👇 راسلنا أو اطلب مباشرة!\n#SHAHINAZ #الجزائر`
        );
      }
    } catch {
      setOutput(`✨ عرض خاص لـ «${clean}» — توصيل سريع لـ 58 ولاية مع SHAHINAZ 🇩🇿`);
    } finally {
      setLoading(false);
    }
  }

  function handleSendToPost() {
    if (!output.trim()) return;
    setAiDraftForPost(output.trim());
    onClose();
    if (onPublishToFeed) {
      onPublishToFeed(output.trim());
    } else {
      setPendingNavTab("create");
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.bgAlt, borderColor: theme.borderGlow }]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 8 }}>
              <LinearGradient colors={theme.btnGrad} style={styles.aiIcon}>
                <Ionicons name="sparkles" size={16} color={theme.btnText} />
              </LinearGradient>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={[styles.title, { color: theme.text }]}>SHAHINAZ AI Pro الذكي 🤖</Text>
                <Text style={{ color: theme.muted, fontSize: 10.5 }}>مساعدك للمحتوى والتجارة الإلكترونية</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: theme.surface2 }]}>
              <Ionicons name="close" size={20} color={theme.text} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 26 }}>
            <View style={styles.toolsGrid}>
              {[
                { key: "ad", label: "✍️ إعلان 58 ولاية" },
                { key: "chat", label: "💬 استشارة ذكية" },
                { key: "reels", label: "🎬 سيناريو ريلز" },
                { key: "profit", label: "💰 حاسبة ربح" },
                { key: "hashtags", label: "🏷️ هاشتاقات" },
                { key: "bio", label: "✨ بايو VIP" },
              ].map((t) => {
                const active = tool === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    style={[
                      styles.toolChip,
                      {
                        backgroundColor: active ? theme.primarySoft : theme.surface,
                        borderColor: active ? theme.primary : theme.border,
                      },
                    ]}
                    onPress={() => {
                      setTool(t.key as AiTool);
                      setOutput("");
                    }}
                  >
                    <Text style={{ color: active ? theme.primary : theme.muted, fontSize: 12, fontWeight: "800" }}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {tool === "ad" && (
              <View style={{ flexDirection: "row-reverse", gap: 7, alignItems: "center" }}>
                <Text style={{ color: theme.muted, fontSize: 11.5, fontWeight: "800" }}>الأسلوب:</Text>
                {TONES.map((tn) => {
                  const act = tone === tn;
                  return (
                    <TouchableOpacity
                      key={tn}
                      onPress={() => setTone(tn)}
                      style={[
                        styles.tonePill,
                        {
                          backgroundColor: act ? theme.primarySoft : theme.surface,
                          borderColor: act ? theme.primary : theme.border,
                        },
                      ]}
                    >
                      <Text style={{ color: act ? theme.primary : theme.muted, fontSize: 11.5, fontWeight: "800" }}>{tn}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <TextInput
              style={[styles.input, { backgroundColor: theme.surface, color: theme.text, borderColor: theme.border }]}
              placeholder={
                tool === "chat"
                  ? "اسأل أي سؤال (مثال: كيف أزيد مبيعاتي أو نقاطي؟)"
                  : tool === "profit"
                  ? "اسم المنتج (مثال: مدفأة شتوية / ساعة ذكية)"
                  : tool === "bio"
                  ? "مجالك أو اسم متجرك (مثال: مصور من وهران)"
                  : "اكتب اسم المنتج أو الفكرة هنا..."
              }
              placeholderTextColor={theme.muted}
              value={topic}
              onChangeText={setTopic}
            />

            {tool === "profit" && (
              <View style={{ gap: 8 }}>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.surface, color: theme.text, borderColor: theme.border }]}
                  placeholder="سعر الشراء بالجملة (دج)"
                  placeholderTextColor={theme.muted}
                  keyboardType="number-pad"
                  value={buyPrice}
                  onChangeText={setBuyPrice}
                />
                <TextInput
                  style={[styles.input, { backgroundColor: theme.surface, color: theme.text, borderColor: theme.border }]}
                  placeholder="سعر البيع للزبون (دج)"
                  placeholderTextColor={theme.muted}
                  keyboardType="number-pad"
                  value={sellPrice}
                  onChangeText={setSellPrice}
                />
                <TextInput
                  style={[styles.input, { backgroundColor: theme.surface, color: theme.text, borderColor: theme.border }]}
                  placeholder="تكلفة التوصيل / الإعلان للطلب (دج)"
                  placeholderTextColor={theme.muted}
                  keyboardType="number-pad"
                  value={deliveryCost}
                  onChangeText={setDeliveryCost}
                />
              </View>
            )}

            <TouchableOpacity onPress={generateAi} disabled={loading} activeOpacity={0.88}>
              <LinearGradient colors={theme.btnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.genBtn}>
                {loading ? (
                  <ActivityIndicator color={theme.btnText} />
                ) : (
                  <>
                    <Ionicons name="sparkles" size={17} color={theme.btnText} />
                    <Text style={{ color: theme.btnText, fontWeight: "900", fontSize: 13.5 }}>توليد النتيجة الآن ⚡</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            {!!output && (
              <View style={[styles.outCard, { backgroundColor: theme.surface, borderColor: theme.borderGlow }]}>
                <Text style={[styles.outText, { color: theme.text }]}>{output}</Text>
                <View style={{ flexDirection: "row-reverse", gap: 8 }}>
                  <TouchableOpacity
                    style={[styles.shareBtn, { flex: 1, backgroundColor: theme.primarySoft, borderColor: theme.borderGlow }]}
                    onPress={handleSendToPost}
                  >
                    <Ionicons name="rocket-outline" size={16} color={theme.primary} />
                    <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 12 }}>انشر في الرئيسية 🚀</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.shareBtn, { flex: 1, backgroundColor: theme.surface2, borderColor: theme.border }]}
                    onPress={() => Share.share({ message: output })}
                  >
                    <Ionicons name="share-social-outline" size={16} color={theme.text} />
                    <Text style={{ color: theme.text, fontWeight: "800", fontSize: 12 }}>مشاركة / نسخ</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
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
    maxHeight: "88%",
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
    marginBottom: 12,
  },
  aiIcon: { width: 34, height: 34, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 15.5, fontWeight: "900" },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  toolsGrid: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 7 },
  toolChip: {
    width: "31.8%",
    paddingVertical: 10,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: "center",
  },
  tonePill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  input: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    textAlign: "right",
    borderWidth: 1,
  },
  genBtn: {
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    borderRadius: 15,
    padding: 14,
  },
  outCard: {
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    gap: 12,
  },
  outText: { fontSize: 13.5, lineHeight: 22, textAlign: "right" },
  shareBtn: {
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
  },
});
