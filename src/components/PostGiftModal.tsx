import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  Vibration,
  View,
} from "react-native";
import { useApp } from "../store/AppContext";
import { apiFetch } from "../services/api";

const GIFTS = [
  { id: "rose", emoji: "🌹", name: "وردة ملكية", coins: 15, accent: "#F43F5E" },
  { id: "coffee", emoji: "☕", name: "قهوة جزائرية", coins: 30, accent: "#D97706" },
  { id: "fire", emoji: "🔥", name: "شعلة حماس", coins: 60, accent: "#F97316" },
  { id: "crown", emoji: "👑", name: "تاج الإمبراطور", coins: 150, accent: "#EAB308" },
  { id: "diamond", emoji: "💎", name: "ماسة شاهيناز", coins: 300, accent: "#38BDF8" },
];

interface PostGiftModalProps {
  visible: boolean;
  postId: string | null;
  authorName: string;
  onClose: () => void;
  onGiftSent: (postId: string, giftEmoji: string, coins: number) => void;
}

export function PostGiftModal({
  visible,
  postId,
  authorName,
  onClose,
  onGiftSent,
}: PostGiftModalProps) {
  const { theme, token, currentUser, setMyPoints } = useApp();
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const walletCoins = currentUser?.points ?? 0;

  const handleSend = async (gift: (typeof GIFTS)[number]) => {
    if (!postId || !token || sendingId) return;
    if (walletCoins < gift.coins) {
      setFeedback({ ok: false, msg: `رصيدك الحالي (${walletCoins} 🪙) لا يكفي لهذه الهدية` });
      return;
    }
    setSendingId(gift.id);
    setFeedback(null);
    if (Platform.OS !== "web") {
      Vibration.vibrate(30);
    }
    try {
      const res = await apiFetch<any>(`/api/posts/${postId}/gift`, token, {
        method: "POST",
        body: JSON.stringify({ giftId: gift.id }),
      });
      if (typeof res?.points === "number") {
        setMyPoints(res.points);
      }
      onGiftSent(postId, gift.emoji, gift.coins);
      setFeedback({
        ok: true,
        msg: `${gift.emoji} تم إرسال ${gift.name} إلى ${authorName} (+20 XP لك!)`,
      });
      if (Platform.OS !== "web") {
        Vibration.vibrate([0, 30, 40, 50]);
      }
      setTimeout(() => {
        setFeedback(null);
        onClose();
      }, 1100);
    } catch (err) {
      setFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : "تعذر إرسال الهدية",
      });
    } finally {
      setSendingId(null);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.card, { backgroundColor: theme.bg, borderColor: theme.border }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.topRow}>
            <View style={[styles.walletPill, { backgroundColor: "#F59E0B22", borderColor: "#F59E0B55" }]}>
              <Text style={{ color: "#F59E0B", fontWeight: "900", fontSize: 13 }}>
                🪙 {walletCoins}
              </Text>
            </View>
            <View style={{ flex: 1, alignItems: "flex-end" }}>
              <Text style={[styles.title, { color: theme.text }]}>🎁 إرسال هدية ملكية</Text>
              <Text style={{ color: theme.muted, fontSize: 12 }}>
                إلى منشور {authorName} · تكسب +20 XP
              </Text>
            </View>
          </View>

          {feedback ? (
            <View
              style={[
                styles.feedback,
                {
                  backgroundColor: feedback.ok ? "#10B98122" : "#EF444422",
                  borderColor: feedback.ok ? "#10B98166" : "#EF444466",
                },
              ]}
            >
              <Text
                style={{
                  color: feedback.ok ? "#10B981" : "#F87171",
                  fontWeight: "800",
                  textAlign: "center",
                  fontSize: 13,
                }}
              >
                {feedback.msg}
              </Text>
            </View>
          ) : null}

          <View style={styles.grid}>
            {GIFTS.map((g) => {
              const busy = sendingId === g.id;
              return (
                <Pressable
                  key={g.id}
                  disabled={Boolean(sendingId)}
                  onPress={() => handleSend(g)}
                  style={[
                    styles.giftItem,
                    { backgroundColor: theme.surface, borderColor: `${g.accent}55` },
                  ]}
                >
                  <Text style={{ fontSize: 30 }}>{g.emoji}</Text>
                  <Text style={{ color: theme.text, fontWeight: "800", fontSize: 12, marginTop: 4 }}>
                    {g.name}
                  </Text>
                  {busy ? (
                    <ActivityIndicator size="small" color={g.accent} style={{ marginTop: 6 }} />
                  ) : (
                    <View style={[styles.priceTag, { backgroundColor: `${g.accent}22` }]}>
                      <Text style={{ color: g.accent, fontWeight: "900", fontSize: 12 }}>
                        {g.coins} 🪙
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={onClose}
            style={[styles.cancelBtn, { backgroundColor: theme.surface }]}
          >
            <Text style={{ color: theme.muted, fontWeight: "800" }}>إغلاق</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "center",
    padding: 18,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  walletPill: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
  },
  title: {
    fontSize: 17,
    fontWeight: "900",
  },
  feedback: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "center",
  },
  giftItem: {
    width: "30%",
    minWidth: 94,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: "center",
  },
  priceTag: {
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  cancelBtn: {
    marginTop: 14,
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: "center",
  },
});
