import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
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
import { startCall } from "../services/calls";
import { VIP_FRAMES, VIP_TITLES } from "./VipShopModal";

interface MemberCardData {
  id: string;
  name: string;
  username: string;
  bio: string;
  avatarUrl: string;
  verified: boolean;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  wallet: { points: number; wins: number; losses: number };
  cosmetics: { activeFrameId: string; activeTitleId: string };
  xpProfile: { xp: number; level: number; rankTitle: string };
  giftsReceived: { totalCoins: number; count: number };
}

interface MemberProfileModalProps {
  visible: boolean;
  userId: string | null;
  onClose: () => void;
  onStartChat?: (userId: string) => void;
}

export function MemberProfileModal({
  visible,
  userId,
  onClose,
  onStartChat,
}: MemberProfileModalProps) {
  const { theme, token, currentUser, toggleFollowUser, setPendingNavTab, startChatWithUser } =
    useApp();
  const [loading, setLoading] = useState(false);
  const [member, setMember] = useState<MemberCardData | null>(null);
  const [busyFollow, setBusyFollow] = useState(false);

  useEffect(() => {
    if (!visible || !userId || !token) return;
    let active = true;
    setLoading(true);
    setMember(null);
    apiFetch<any>(`/api/members/${userId}/card`, token)
      .then((res) => {
        if (active && res?.member) setMember(res.member);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [visible, userId, token]);

  const isMe = member?.id === currentUser?.id;
  const frameObj = VIP_FRAMES.find((f) => f.id === member?.cosmetics?.activeFrameId);
  const titleObj = VIP_TITLES.find((t) => t.id === member?.cosmetics?.activeTitleId);

  const handleToggleFollow = () => {
    if (!member || isMe || busyFollow) return;
    setBusyFollow(true);
    if (Platform.OS !== "web") {
      Vibration.vibrate(20);
    }
    toggleFollowUser(member.id);
    setMember((prev) =>
      prev
        ? {
            ...prev,
            isFollowing: !prev.isFollowing,
            followersCount: prev.isFollowing
              ? Math.max(0, prev.followersCount - 1)
              : prev.followersCount + 1,
          }
        : prev
    );
    setBusyFollow(false);
  };

  const handleMessage = () => {
    if (!member || isMe) return;
    onClose();
    if (onStartChat) {
      onStartChat(member.id);
    } else {
      startChatWithUser({
        id: member.id,
        name: member.name,
        username: member.username,
        bio: member.bio,
        avatarEmoji: "👤",
        avatarUri: member.avatarUrl || undefined,
        verified: member.verified,
        followers: member.followersCount,
        following: member.followingCount,
        points: member.wallet.points,
      });
      setPendingNavTab("messages");
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.card, { backgroundColor: theme.bg, borderColor: theme.border }]}
          onPress={(e) => e.stopPropagation()}
        >
          {loading || !member ? (
            <View style={{ padding: 36, alignItems: "center" }}>
              <ActivityIndicator color={theme.accent} size="large" />
              <Text style={{ color: theme.muted, marginTop: 10 }}>جاري تحميل البطاقة الملكية...</Text>
            </View>
          ) : (
            <>
              <View style={styles.avatarWrap}>
                <View
                  style={[
                    styles.avatarRing,
                    {
                      borderColor: frameObj?.colors?.[0] || theme.accent,
                      borderWidth: frameObj ? 3.5 : 2,
                    },
                  ]}
                >
                  {member.avatarUrl ? (
                    <Image source={{ uri: member.avatarUrl }} style={styles.avatarImg} />
                  ) : (
                    <View style={[styles.avatarFallback, { backgroundColor: theme.surface }]}>
                      <Text style={{ color: theme.text, fontWeight: "900", fontSize: 28 }}>
                        {member.name.slice(0, 1).toUpperCase()}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.nameRow}>
                  <Text style={[styles.name, { color: theme.text }]}>{member.name}</Text>
                  {member.verified ? <Text style={{ fontSize: 16 }}>✅</Text> : null}
                </View>
                <Text style={{ color: theme.muted, fontSize: 13 }}>@{member.username}</Text>

                <View style={styles.badgesRow}>
                  <View style={[styles.pill, { backgroundColor: "#F59E0B22", borderColor: "#F59E0B55" }]}>
                    <Text style={{ color: "#F59E0B", fontWeight: "900", fontSize: 11 }}>
                      Lv.{member.xpProfile.level} · {member.xpProfile.rankTitle}
                    </Text>
                  </View>
                  {titleObj ? (
                    <View
                      style={[
                        styles.pill,
                        { backgroundColor: titleObj.bg, borderColor: `${titleObj.color}66` },
                      ]}
                    >
                      <Text style={{ color: titleObj.color, fontWeight: "900", fontSize: 11 }}>
                        {titleObj.label}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {member.bio ? (
                  <Text style={[styles.bio, { color: theme.muted }]}>{member.bio}</Text>
                ) : null}
              </View>

              <View style={[styles.statsGrid, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={styles.statBox}>
                  <Text style={[styles.statVal, { color: theme.text }]}>{member.postsCount}</Text>
                  <Text style={[styles.statLbl, { color: theme.muted }]}>منشور</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={[styles.statVal, { color: theme.text }]}>{member.followersCount}</Text>
                  <Text style={[styles.statLbl, { color: theme.muted }]}>متابِع</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={[styles.statVal, { color: "#22C55E" }]}>{member.wallet.wins}</Text>
                  <Text style={[styles.statLbl, { color: theme.muted }]}>فوز ساحة</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={[styles.statVal, { color: "#F59E0B" }]}>{member.giftsReceived.count}</Text>
                  <Text style={[styles.statLbl, { color: theme.muted }]}>هدية 🎁</Text>
                </View>
              </View>

              {!isMe ? (
                <>
                  <View style={styles.actionsRow}>
                    <Pressable
                      onPress={handleMessage}
                      style={[styles.actionBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
                    >
                      <Text style={{ color: theme.text, fontWeight: "900", fontSize: 13 }}>
                        💬 مراسلة
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={handleToggleFollow}
                      disabled={busyFollow}
                      style={[
                        styles.actionBtn,
                        {
                          backgroundColor: member.isFollowing ? theme.surface : theme.accent,
                          borderColor: theme.accent,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: member.isFollowing ? theme.accent : "#FFF",
                          fontWeight: "900",
                          fontSize: 13,
                        }}
                      >
                        {member.isFollowing ? "✓ متابَع" : "➕ متابعة"}
                      </Text>
                    </Pressable>
                  </View>
                  <View style={[styles.actionsRow, { marginTop: 8 }]}>
                    <Pressable
                      onPress={() => {
                        onClose();
                        void startCall(token, member.id, "audio");
                      }}
                      style={[styles.actionBtn, { backgroundColor: "rgba(34,197,94,0.16)", borderColor: "#22C55E" }]}
                    >
                      <Text style={{ color: "#22C55E", fontWeight: "900", fontSize: 13 }}>
                        📞 اتصال صوتي
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        onClose();
                        void startCall(token, member.id, "video");
                      }}
                      style={[styles.actionBtn, { backgroundColor: "rgba(59,130,246,0.16)", borderColor: "#60A5FA" }]}
                    >
                      <Text style={{ color: "#60A5FA", fontWeight: "900", fontSize: 13 }}>
                        🎥 مكالمة فيديو
                      </Text>
                    </Pressable>
                  </View>
                </>
              ) : null}

              <Pressable onPress={onClose} style={[styles.closeBtn, { backgroundColor: theme.surface }]}>
                <Text style={{ color: theme.muted, fontWeight: "800" }}>إغلاق</Text>
              </Pressable>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.74)",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    borderRadius: 26,
    borderWidth: 1,
    padding: 18,
  },
  avatarWrap: {
    alignItems: "center",
  },
  avatarRing: {
    width: 86,
    height: 86,
    borderRadius: 43,
    padding: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImg: {
    width: "100%",
    height: "100%",
    borderRadius: 40,
  },
  avatarFallback: {
    width: "100%",
    height: "100%",
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
  },
  name: {
    fontSize: 19,
    fontWeight: "900",
  },
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 6,
    marginTop: 8,
  },
  pill: {
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  bio: {
    textAlign: "center",
    fontSize: 13,
    marginTop: 8,
    lineHeight: 19,
  },
  statsGrid: {
    flexDirection: "row",
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    marginTop: 14,
  },
  statBox: {
    flex: 1,
    alignItems: "center",
  },
  statVal: {
    fontSize: 16,
    fontWeight: "900",
  },
  statLbl: {
    fontSize: 11,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
  },
  actionBtn: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: "center",
  },
  closeBtn: {
    marginTop: 10,
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: "center",
  },
});
