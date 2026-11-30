import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  Vibration,
  View,
} from "react-native";
import { useApp } from "../store/AppContext";
import { apiFetch } from "../services/api";

interface QuestItem {
  id: string;
  title: string;
  desc: string;
  emoji: string;
  target: number;
  current: number;
  completed: boolean;
  claimed: boolean;
  rewardCoins: number;
  rewardXp: number;
}

export interface XpProfile {
  xp: number;
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  rankTitle: string;
}

interface QuestsModalProps {
  visible: boolean;
  onClose: () => void;
  onXpUpdated?: (xp: XpProfile) => void;
}

export function QuestsModal({ visible, onClose, onXpUpdated }: QuestsModalProps) {
  const { theme, token, setMyPoints } = useApp();
  const [loading, setLoading] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [quests, setQuests] = useState<QuestItem[]>([]);
  const [xpProfile, setXpProfile] = useState<XpProfile>({
    xp: 0,
    level: 1,
    currentLevelXp: 0,
    nextLevelXp: 200,
    rankTitle: "عضو صاعد 🌱",
  });
  const [banner, setBanner] = useState<string | null>(null);

  const loadQuests = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await apiFetch<any>("/api/quests/me", token);
      if (data?.quests) setQuests(data.quests);
      if (data?.xpProfile) {
        setXpProfile(data.xpProfile);
        onXpUpdated?.(data.xpProfile);
      }
    } catch {
      // keep existing state
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      setBanner(null);
      void loadQuests();
    }
  }, [visible, token]);

  const handleClaim = async (quest: QuestItem) => {
    if (!token || claimingId || !quest.completed || quest.claimed) return;
    setClaimingId(quest.id);
    setBanner(null);
    if (Platform.OS !== "web") {
      Vibration.vibrate(25);
    }
    try {
      const res = await apiFetch<any>("/api/quests/claim", token, {
        method: "POST",
        body: JSON.stringify({ questId: quest.id }),
      });
      if (typeof res?.points === "number") {
        setMyPoints(res.points);
      }
      if (res?.xpProfile) {
        setXpProfile(res.xpProfile);
        onXpUpdated?.(res.xpProfile);
      }
      setQuests((prev) =>
        prev.map((q) => (q.id === quest.id ? { ...q, claimed: true } : q))
      );
      setBanner(`🎉 استلمت +${quest.rewardCoins} 🪙 و +${quest.rewardXp} XP!`);
      if (Platform.OS !== "web") {
        Vibration.vibrate([0, 30, 40, 50]);
      }
    } catch (err) {
      setBanner(err instanceof Error ? err.message : "تعذر استلام المكافأة");
    } finally {
      setClaimingId(null);
    }
  };

  const completedCount = quests.filter((q) => q.completed).length;
  const claimedCount = quests.filter((q) => q.claimed).length;
  const xpPct = Math.min(
    100,
    Math.round((xpProfile.currentLevelXp / Math.max(1, xpProfile.nextLevelXp)) * 100)
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.bg, borderColor: theme.border }]}>
          <View style={styles.header}>
            <Pressable onPress={onClose} style={[styles.closeBtn, { backgroundColor: theme.surface }]}>
              <Text style={{ color: theme.text, fontWeight: "800", fontSize: 16 }}>✕</Text>
            </Pressable>
            <View style={{ flex: 1, alignItems: "flex-end" }}>
              <Text style={[styles.title, { color: theme.text }]}>🎯 المهام اليومية والرتب</Text>
              <Text style={{ color: theme.muted, fontSize: 12 }}>
                أنجز المهام واجمع الكوينز ونقاط الخبرة XP
              </Text>
            </View>
          </View>

          <View style={[styles.levelCard, { backgroundColor: theme.surface, borderColor: "#F59E0B55" }]}>
            <View style={styles.levelTopRow}>
              <View style={styles.levelBadge}>
                <Text style={styles.levelBadgeText}>Lv.{xpProfile.level}</Text>
              </View>
              <View style={{ flex: 1, alignItems: "flex-end" }}>
                <Text style={{ color: theme.text, fontWeight: "900", fontSize: 16 }}>
                  {xpProfile.rankTitle}
                </Text>
                <Text style={{ color: "#F59E0B", fontWeight: "700", fontSize: 12 }}>
                  {xpProfile.xp} XP إجمالي · {xpProfile.currentLevelXp}/{xpProfile.nextLevelXp} للمستوى القادم
                </Text>
              </View>
            </View>
            <View style={[styles.xpTrack, { backgroundColor: theme.bg }]}>
              <View style={[styles.xpFill, { width: `${xpPct}%` }]} />
            </View>
            <View style={styles.summaryRow}>
              <Text style={{ color: theme.muted, fontSize: 12 }}>
                المستلمة اليوم: {claimedCount}/{quests.length || 6}
              </Text>
              <Text style={{ color: "#22C55E", fontWeight: "800", fontSize: 12 }}>
                المكتملة: {completedCount}/{quests.length || 6}
              </Text>
            </View>
          </View>

          {banner ? (
            <View style={[styles.banner, { backgroundColor: "#10B98122", borderColor: "#10B98166" }]}>
              <Text style={{ color: "#10B981", fontWeight: "800", textAlign: "center" }}>{banner}</Text>
            </View>
          ) : null}

          {loading && quests.length === 0 ? (
            <View style={{ padding: 40, alignItems: "center" }}>
              <ActivityIndicator color={theme.accent} size="large" />
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 24 }}>
              {quests.map((q) => {
                const pct = Math.min(100, Math.round((q.current / Math.max(1, q.target)) * 100));
                const canClaim = q.completed && !q.claimed;
                return (
                  <View
                    key={q.id}
                    style={[
                      styles.questCard,
                      {
                        backgroundColor: theme.surface,
                        borderColor: canClaim ? "#22C55E88" : theme.border,
                      },
                    ]}
                  >
                    <View style={styles.questTop}>
                      <Pressable
                        disabled={!canClaim || claimingId === q.id}
                        onPress={() => handleClaim(q)}
                        style={[
                          styles.claimBtn,
                          {
                            backgroundColor: q.claimed
                              ? theme.bg
                              : canClaim
                              ? "#22C55E"
                              : theme.border,
                          },
                        ]}
                      >
                        {claimingId === q.id ? (
                          <ActivityIndicator size="small" color="#FFF" />
                        ) : (
                          <Text
                            style={{
                              color: q.claimed ? theme.muted : canClaim ? "#052E16" : theme.muted,
                              fontWeight: "900",
                              fontSize: 12,
                            }}
                          >
                            {q.claimed ? "✅ تم" : canClaim ? "استلم 🎁" : `${q.current}/${q.target}`}
                          </Text>
                        )}
                      </Pressable>

                      <View style={{ flex: 1, alignItems: "flex-end", marginHorizontal: 10 }}>
                        <Text style={{ color: theme.text, fontWeight: "800", fontSize: 14 }}>
                          {q.title}
                        </Text>
                        <Text style={{ color: theme.muted, fontSize: 12, marginTop: 2 }}>
                          {q.desc}
                        </Text>
                        <Text style={{ color: "#F59E0B", fontWeight: "800", fontSize: 11, marginTop: 4 }}>
                          +{q.rewardCoins} 🪙  ·  +{q.rewardXp} XP
                        </Text>
                      </View>

                      <View style={[styles.emojiBox, { backgroundColor: theme.bg }]}>
                        <Text style={{ fontSize: 22 }}>{q.emoji}</Text>
                      </View>
                    </View>

                    <View style={[styles.progressTrack, { backgroundColor: theme.bg }]}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            width: `${pct}%`,
                            backgroundColor: q.claimed ? "#64748B" : q.completed ? "#22C55E" : theme.accent,
                          },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    padding: 16,
    maxHeight: "88%",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 18,
    fontWeight: "900",
  },
  levelCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  levelTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 10,
  },
  levelBadge: {
    backgroundColor: "#F59E0B",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  levelBadgeText: {
    color: "#111827",
    fontWeight: "900",
    fontSize: 16,
  },
  xpTrack: {
    height: 10,
    borderRadius: 99,
    overflow: "hidden",
  },
  xpFill: {
    height: "100%",
    backgroundColor: "#F59E0B",
    borderRadius: 99,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  banner: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    marginBottom: 10,
  },
  questCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  questTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  emojiBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  claimBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    minWidth: 74,
    alignItems: "center",
  },
  progressTrack: {
    height: 6,
    borderRadius: 99,
    overflow: "hidden",
    marginTop: 10,
  },
  progressFill: {
    height: "100%",
    borderRadius: 99,
  },
});
