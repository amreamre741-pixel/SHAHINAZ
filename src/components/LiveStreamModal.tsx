import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "../store/AppContext";
import { apiFetch } from "../services/api";
import InAppWebStageModal from "./InAppWebStageModal";

interface LiveRoomItem {
  id: string;
  title: string;
  topic: string;
  viewers: number;
  isActive: boolean;
  hostId: string;
  host: {
    id: string;
    name: string;
    username: string;
    avatarUrl?: string;
    verified?: boolean;
  };
}

interface LiveChatMsg {
  id: string;
  userId?: string;
  userName: string;
  text: string;
  isSystem?: boolean;
}

interface FloatingReaction {
  id: string;
  emoji: string;
  anim: Animated.Value;
  offsetX: number;
}

const TOPICS = ["الكل", "دردشة عامة", "موسيقى", "ألعاب", "سفر", "تقنية"];

const LIVE_GIFTS = [
  { id: "rose", emoji: "🌹", name: "وردة", coins: 10 },
  { id: "coffee", emoji: "☕", name: "قهوة", coins: 25 },
  { id: "fire", emoji: "🔥", name: "شعلة", coins: 50 },
  { id: "crown", emoji: "👑", name: "تاج", coins: 150 },
  { id: "diamond", emoji: "💎", name: "ماسة", coins: 500 },
];

export default function LiveStreamModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { theme, token, currentUser, followingUserIds, toggleFollowUser, setMyPoints } = useApp();
  const [cameraPerm, requestCameraPerm] = useCameraPermissions();

  const [rooms, setRooms] = useState<LiveRoomItem[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [topicFilter, setTopicFilter] = useState("الكل");

  // Create live form
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newTopic, setNewTopic] = useState("دردشة عامة");
  const [creating, setCreating] = useState(false);

  // Active room
  const [activeRoom, setActiveRoom] = useState<LiveRoomItem | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [facing, setFacing] = useState<"front" | "back">("front");
  const [micMuted, setMicMuted] = useState(false);
  const [messages, setMessages] = useState<LiveChatMsg[]>([]);
  const [chatText, setChatText] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);
  const [giftTrayOpen, setGiftTrayOpen] = useState(false);
  const [sendingGiftId, setSendingGiftId] = useState<string | null>(null);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [liveStageUrl, setLiveStageUrl] = useState<string | null>(null);
  const listRef = useRef<FlatList<LiveChatMsg>>(null);

  async function loadRooms() {
    if (!token) {
      setRooms([]);
      return;
    }
    setLoadingRooms(true);
    try {
      const data = await apiFetch<any[]>("/api/rooms?kind=LIVE", token);
      if (Array.isArray(data)) {
        const cloudRooms: LiveRoomItem[] = data.map((r) => ({
          id: r.id,
          title: r.title,
          topic: r.topic || "دردشة عامة",
          viewers: Number(r.viewers || 1),
          isActive: Boolean(r.isActive),
          hostId: r.hostId,
          host: r.host || { id: r.hostId, name: "مذيع SHAHINAZ", username: "host" },
        }));
        setRooms(cloudRooms);
      } else {
        setRooms([]);
      }
    } catch {
      setRooms([]);
    } finally {
      setLoadingRooms(false);
    }
  }

  useEffect(() => {
    if (visible && !activeRoom) {
      void loadRooms();
    }
  }, [visible, activeRoom, token]);

  // Host 15s heartbeat so server knows host is genuinely live (auto-expires if app closes)
  useEffect(() => {
    if (!visible || !activeRoom || !isHost || !token) return;
    const ping = () => {
      apiFetch(`/api/rooms/${activeRoom.id}/ping`, token, { method: "POST" }).catch(() => {});
    };
    ping();
    const timer = setInterval(ping, 15_000);
    return () => clearInterval(timer);
  }, [visible, activeRoom?.id, isHost, token]);

  // Sync live room messages when inside a real cloud stream
  useEffect(() => {
    if (!visible || !activeRoom || !token) return;
    let active = true;
    let timer: ReturnType<typeof setInterval> | null = null;

    const fetchMsgs = async () => {
      try {
        const data = await apiFetch<any[]>(`/api/rooms/${activeRoom.id}/messages`, token);
        if (active && Array.isArray(data)) {
          const mapped: LiveChatMsg[] = data
            .slice()
            .reverse()
            .map((m) => ({
              id: m.id,
              userId: m.userId,
              userName: m.user?.name || "عضو",
              text: m.text || "",
            }));
          setMessages(mapped);
        }
      } catch {
        // non-fatal
      }
    };

    const start = () => {
      void fetchMsgs();
      if (timer) clearInterval(timer);
      timer = setInterval(fetchMsgs, 2500);
    };
    const stop = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };
    start();
    const sub = AppState.addEventListener("change", (s) => (s === "active" ? start() : stop()));
    return () => {
      active = false;
      stop();
      sub.remove();
    };
  }, [visible, activeRoom?.id, token]);

  function spawnReaction(emoji: string) {
    const id = `rx_${Date.now()}_${Math.random()}`;
    const anim = new Animated.Value(0);
    const offsetX = Math.random() * 54 - 27;
    setReactions((prev) => [...prev.slice(-14), { id, emoji, anim, offsetX }]);
    Animated.timing(anim, {
      toValue: 1,
      duration: 1800,
      useNativeDriver: true,
    }).start(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    });
  }

  async function openRealVideoLive(roomId: string) {
    if (!token) return;
    try {
      const res = await apiFetch<{ ok: boolean; url?: string }>(`/api/live-rtc/${roomId}/ticket`, token, {
        method: "POST",
      });
      if (res?.url) {
        setLiveStageUrl(res.url);
      }
    } catch {
      // non-fatal fallback to in-app stage
    }
  }

  async function enterRoom(room: LiveRoomItem, asHost = false) {
    setActiveRoom(room);
    setIsHost(asHost);
    setGiftTrayOpen(false);
    setMessages([
      {
        id: "sys_live",
        userName: "SHAHINAZ",
        text: asHost ? "🔴 أنت الآن على الهواء مباشرة! رحّب بمتابعيك" : `🔴 انضممت إلى بث ${room.host.name}`,
        isSystem: true,
      },
    ]);
    if (token && !asHost) {
      apiFetch<any>(`/api/rooms/${room.id}/join`, token, { method: "POST" })
        .then((res) => {
          if (typeof res?.viewers === "number") {
            setActiveRoom((prev) => (prev ? { ...prev, viewers: res.viewers } : prev));
          }
        })
        .catch(() => {});
      void openRealVideoLive(room.id);
    }
  }

  async function leaveRoom() {
    const cur = activeRoom;
    const wasHost = isHost;
    setActiveRoom(null);
    setIsHost(false);
    setGiftTrayOpen(false);
    setMessages([]);
    if (!cur || !token) return;
    if (wasHost) {
      await apiFetch(`/api/rooms/${cur.id}/end`, token, { method: "POST" }).catch(() => {});
    } else {
      await apiFetch(`/api/rooms/${cur.id}/leave`, token, { method: "POST" }).catch(() => {});
    }
    void loadRooms();
  }

  async function closeMyStaleRoom(roomId: string) {
    if (!token) return;
    await apiFetch(`/api/rooms/${roomId}/end`, token, { method: "POST" }).catch(() => {});
    setRooms((prev) => prev.filter((r) => r.id !== roomId));
  }

  async function handleStartBroadcast() {
    if (!token) {
      Alert.alert("تسجيل الدخول", "سجّل الدخول بحسابك السحابي لبدء بث مباشر حقيقي.");
      return;
    }
    if (!cameraPerm?.granted) {
      const perm = await requestCameraPerm();
      if (!perm.granted) {
        Alert.alert("الكاميرا مطلوبة", "اسمح بالوصول إلى الكاميرا لبدء البث المباشر.");
        return;
      }
    }
    const title = newTitle.trim() || `بث مباشر مع ${currentUser?.name || "SHAHINAZ"}`;
    setCreating(true);
    try {
      const created = await apiFetch<any>("/api/rooms", token, {
        method: "POST",
        body: JSON.stringify({ title, topic: newTopic, kind: "LIVE" }),
      });
      setCreateOpen(false);
      setNewTitle("");
      const room: LiveRoomItem = {
        id: created.id,
        title: created.title,
        topic: created.topic || newTopic,
        viewers: 1,
        isActive: true,
        hostId: created.hostId,
        host: created.host || {
          id: currentUser?.id || "",
          name: currentUser?.name || "أنت",
          username: currentUser?.username || "host",
          avatarUrl: currentUser?.avatarUri,
          verified: currentUser?.verified,
        },
      };
      await enterRoom(room, true);
      void openRealVideoLive(room.id);
    } catch (err) {
      Alert.alert("تعذر بدء البث", err instanceof Error ? err.message : "حاول مجدداً");
    } finally {
      setCreating(false);
    }
  }

  async function handleSendChat() {
    const clean = chatText.trim();
    if (!clean || !activeRoom || sendingMsg || !token) return;
    setChatText("");
    setSendingMsg(true);
    try {
      const msg = await apiFetch<any>(`/api/rooms/${activeRoom.id}/messages`, token, {
        method: "POST",
        body: JSON.stringify({ text: clean }),
      });
      setMessages((prev) => [
        ...prev,
        { id: msg.id || `m_${Date.now()}`, userName: currentUser?.name || "أنت", text: clean },
      ]);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
    } catch {
      // ignore transient error
    } finally {
      setSendingMsg(false);
    }
  }

  async function handleSendLiveGift(gift: (typeof LIVE_GIFTS)[number]) {
    if (!activeRoom || !token || sendingGiftId) return;
    setSendingGiftId(gift.id);
    try {
      const res = await apiFetch<any>(`/api/rooms/${activeRoom.id}/gift`, token, {
        method: "POST",
        body: JSON.stringify({ giftId: gift.id }),
      });
      if (typeof res?.points === "number") {
        setMyPoints(res.points);
      }
      spawnReaction(gift.emoji);
      spawnReaction("✨");
      setGiftTrayOpen(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `g_${Date.now()}`,
          userName: currentUser?.name || "أنت",
          text: `🎁 أرسل ${gift.emoji} ${gift.name} (${gift.coins} 🪙) — حصل المذيع على ${res.hostShareCoins} 🪙!`,
          isSystem: true,
        },
      ]);
      Alert.alert("تم الإرسال 🎁", `أرسلت ${gift.emoji} ${gift.name} (${gift.coins} 🪙)\nحصل المذيع على ${res.hostShareCoins} 🪙 (80%)`);
    } catch (err) {
      Alert.alert("تعذر إرسال الهدية", err instanceof Error ? err.message : "اشحن رصيدك من المحفظة أولاً!");
    } finally {
      setSendingGiftId(null);
    }
  }

  const filteredRooms = rooms.filter((r) => topicFilter === "الكل" || r.topic === topicFilter);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={() => (activeRoom ? void leaveRoom() : onClose())}>
      {activeRoom ? (
        <KeyboardAvoidingView
          style={styles.stageRoot}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {/* Background: Sleek Studio Backdrop (WebView handles live camera exclusively to avoid Android camera lock) */}
          {isHost && cameraPerm?.granted && !liveStageUrl ? (
            <CameraView facing={facing} style={StyleSheet.absoluteFillObject} />
          ) : (
            <LinearGradient colors={["#1F1535", "#0C0E18", "#05060B"]} style={StyleSheet.absoluteFillObject}>
              <View style={styles.viewerStageCenter}>
                <View style={styles.liveAvatarGlow}>
                  {activeRoom.host.avatarUrl ? (
                    <Image source={{ uri: activeRoom.host.avatarUrl }} style={styles.stageAvatar} />
                  ) : (
                    <View style={[styles.stageAvatar, { backgroundColor: theme.surface, alignItems: "center", justifyContent: "center" }]}>
                      <Text style={{ color: "#fff", fontSize: 38, fontWeight: "900" }}>
                        {activeRoom.host.name.slice(0, 1)}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={styles.stageHostTitle}>{activeRoom.host.name}</Text>
                <Text style={styles.stageSubTitle}>{activeRoom.title}</Text>
                <View style={styles.topicTag}>
                  <Text style={{ color: "#FDE68A", fontSize: 12, fontWeight: "800" }}>
                    #{activeRoom.topic} · بث مباشر الآن 🔴
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => void openRealVideoLive(activeRoom.id)}
                  style={{
                    marginTop: 14,
                    backgroundColor: "#EF4444",
                    paddingHorizontal: 18,
                    paddingVertical: 10,
                    borderRadius: 999,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Ionicons name="videocam" size={18} color="#fff" />
                  <Text style={{ color: "#fff", fontWeight: "900", fontSize: 13 }}>
                    🎥 مشاهدة البث المباشر (صوت وصورة)
                  </Text>
                </TouchableOpacity>
              </View>
            </LinearGradient>
          )}

          {/* Subtle dark vignette for readable chat */}
          <LinearGradient
            colors={["rgba(0,0,0,0.55)", "transparent", "rgba(0,0,0,0.8)"]}
            style={StyleSheet.absoluteFillObject}
            pointerEvents="none"
          />

          {/* Floating Top Bar */}
          <View style={styles.topOverlay}>
            <View style={styles.hostPill}>
              {activeRoom.host.avatarUrl ? (
                <Image source={{ uri: activeRoom.host.avatarUrl }} style={styles.miniAvatar} />
              ) : (
                <View style={[styles.miniAvatar, { backgroundColor: theme.primary, alignItems: "center", justifyContent: "center" }]}>
                  <Text style={{ color: "#000", fontWeight: "900" }}>{activeRoom.host.name.slice(0, 1)}</Text>
                </View>
              )}
              <View style={{ alignItems: "flex-end" }}>
                <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 4 }}>
                  <Text style={{ color: "#fff", fontWeight: "900", fontSize: 13 }}>{activeRoom.host.name}</Text>
                  {activeRoom.host.verified ? <Ionicons name="checkmark-circle" size={13} color="#38BDF8" /> : null}
                </View>
                <Text style={{ color: "#CBD5E1", fontSize: 10.5 }} numberOfLines={1}>
                  {activeRoom.topic}
                </Text>
              </View>
              {!isHost && activeRoom.host.id !== currentUser?.id ? (
                <TouchableOpacity
                  onPress={() => toggleFollowUser(activeRoom.host.id)}
                  style={[
                    styles.followPill,
                    followingUserIds.includes(activeRoom.host.id) && { backgroundColor: "rgba(255,255,255,0.2)" },
                  ]}
                >
                  <Text style={{ color: "#fff", fontWeight: "900", fontSize: 11 }}>
                    {followingUserIds.includes(activeRoom.host.id) ? "✓ متابَع" : "+ متابعة"}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={styles.liveBadge}>
                <View style={styles.redDot} />
                <Text style={{ color: "#fff", fontWeight: "900", fontSize: 11 }}>LIVE</Text>
                <Text style={{ color: "#E2E8F0", fontSize: 11, fontWeight: "800" }}>
                  👁️ {activeRoom.viewers}
                </Text>
              </View>

              {isHost ? (
                <>
                  <TouchableOpacity
                    onPress={() => setFacing((f) => (f === "front" ? "back" : "front"))}
                    style={styles.roundCtrl}
                  >
                    <Ionicons name="camera-reverse" size={18} color="#fff" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setMicMuted((m) => !m)}
                    style={[styles.roundCtrl, micMuted && { backgroundColor: "#EF4444" }]}
                  >
                    <Ionicons name={micMuted ? "mic-off" : "mic"} size={18} color="#fff" />
                  </TouchableOpacity>
                </>
              ) : null}

              <TouchableOpacity
                onPress={() => void leaveRoom()}
                style={[styles.roundCtrl, isHost && { backgroundColor: "#EF4444", width: "auto", paddingHorizontal: 12 }]}
              >
                {isHost ? (
                  <Text style={{ color: "#fff", fontWeight: "900", fontSize: 12 }}>إنهاء</Text>
                ) : (
                  <Ionicons name="close" size={20} color="#fff" />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Floating Reactions */}
          <View style={styles.reactionsLayer} pointerEvents="none">
            {reactions.map((r) => {
              const translateY = r.anim.interpolate({ inputRange: [0, 1], outputRange: [0, -240] });
              const opacity = r.anim.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 0.9, 0] });
              const scale = r.anim.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0.6, 1.35, 0.95] });
              return (
                <Animated.Text
                  key={r.id}
                  style={{
                    position: "absolute",
                    bottom: 0,
                    right: 22 + r.offsetX,
                    fontSize: 30,
                    opacity,
                    transform: [{ translateY }, { scale }],
                  }}
                >
                  {r.emoji}
                </Animated.Text>
              );
            })}
          </View>

          {/* Bottom Live Chat Overlay + Gifts Inside Live */}
          <View style={styles.bottomOverlay}>
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(m) => m.id}
              style={styles.chatList}
              showsVerticalScrollIndicator={false}
              onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
              renderItem={({ item }) => (
                <View style={[styles.chatBubble, item.isSystem && { backgroundColor: "rgba(245,158,11,0.28)" }]}>
                  <Text style={styles.chatMsgText}>
                    <Text style={{ color: item.isSystem ? "#FDE68A" : "#38BDF8", fontWeight: "900" }}>
                      {item.userName}:{" "}
                    </Text>
                    {item.text}
                  </Text>
                </View>
              )}
            />

            {/* Live Gift Tray (20% App Commission / 80% Host Payout) */}
            {giftTrayOpen && !isHost ? (
              <View style={styles.giftTray}>
                <View style={{ flexDirection: "row-reverse", justifyContent: "space-between", marginBottom: 8 }}>
                  <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 12 }}>
                    🎁 هدايا البث المباشر (80% للمذيع · 20% للتطبيق)
                  </Text>
                  <Text style={{ color: "#CBD5E1", fontWeight: "800", fontSize: 11.5 }}>
                    رصيدك: {currentUser?.points ?? 0} 🪙
                  </Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {LIVE_GIFTS.map((g) => (
                    <TouchableOpacity
                      key={g.id}
                      disabled={Boolean(sendingGiftId)}
                      onPress={() => void handleSendLiveGift(g)}
                      style={styles.giftChip}
                    >
                      <Text style={{ fontSize: 24 }}>{g.emoji}</Text>
                      <Text style={{ color: "#fff", fontWeight: "800", fontSize: 11 }}>{g.name}</Text>
                      {sendingGiftId === g.id ? (
                        <ActivityIndicator size="small" color="#F5C451" />
                      ) : (
                        <Text style={{ color: "#F5C451", fontWeight: "900", fontSize: 11 }}>{g.coins} 🪙</Text>
                      )}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {/* Quick Reaction Bar */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingVertical: 6 }}
            >
              {["❤️", "🔥", "👏", "😂", "😍", "👑"].map((em) => (
                <TouchableOpacity key={em} onPress={() => spawnReaction(em)} style={styles.quickReactBtn}>
                  <Text style={{ fontSize: 18 }}>{em}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.inputBar}>
              <TouchableOpacity onPress={handleSendChat} style={styles.sendBtn}>
                <Ionicons name="send" size={17} color="#090A0F" />
              </TouchableOpacity>
              {!isHost ? (
                <TouchableOpacity
                  onPress={() => setGiftTrayOpen((v) => !v)}
                  style={[styles.giftToggleBtn, giftTrayOpen && { backgroundColor: "#F5C451" }]}
                >
                  <Text style={{ fontSize: 18 }}>🎁</Text>
                </TouchableOpacity>
              ) : null}
              <TextInput
                value={chatText}
                onChangeText={setChatText}
                placeholder="اكتب تعليقاً في البث المباشر..."
                placeholderTextColor="#94A3B8"
                onSubmitEditing={handleSendChat}
                style={styles.chatInput}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      ) : (
        <View style={[styles.lobbyRoot, { backgroundColor: theme.bg }]}>
          {/* Lobby Header */}
          <View style={[styles.lobbyHeader, { borderBottomColor: theme.border }]}>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: theme.surface }]}>
              <Ionicons name="close" size={20} color={theme.text} />
            </TouchableOpacity>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ color: theme.text, fontSize: 19, fontWeight: "900" }}>🔴 البث المباشر</Text>
              <Text style={{ color: theme.muted, fontSize: 11.5 }}>شاهد البثوث الحية الحقيقية أو ابدأ بثك بالكاميرا</Text>
            </View>
          </View>

          {/* Go Live Hero Card */}
          <TouchableOpacity activeOpacity={0.9} onPress={() => setCreateOpen((v) => !v)} style={{ margin: 14 }}>
            <LinearGradient colors={["#DC2626", "#991B1B"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.goLiveBanner}>
              <Ionicons name="videocam" size={26} color="#fff" />
              <View style={{ flex: 1, alignItems: "flex-end" }}>
                <Text style={{ color: "#fff", fontWeight: "900", fontSize: 16 }}>🎥 ابدأ بثك المباشر الآن</Text>
                <Text style={{ color: "rgba(255,255,255,0.85)", fontSize: 12 }}>
                  افتح الكاميرا وتحدث مباشرة مع المتابعين من كل العالم
                </Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {createOpen ? (
            <View style={[styles.createBox, { backgroundColor: theme.surface, borderColor: theme.borderGlow }]}>
              <TextInput
                value={newTitle}
                onChangeText={setNewTitle}
                placeholder="عنوان البث المباشر..."
                placeholderTextColor={theme.muted}
                style={[styles.createInput, { backgroundColor: theme.surface2, color: theme.text, borderColor: theme.border }]}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {TOPICS.filter((t) => t !== "الكل").map((t) => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setNewTopic(t)}
                    style={[
                      styles.topicChip,
                      {
                        backgroundColor: newTopic === t ? theme.primary : theme.surface2,
                        borderColor: newTopic === t ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text style={{ color: newTopic === t ? theme.btnText : theme.text, fontSize: 11.5, fontWeight: "800" }}>
                      {t}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity onPress={handleStartBroadcast} disabled={creating} style={styles.launchBtn}>
                {creating ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={{ color: "#fff", fontWeight: "900", fontSize: 14 }}>🔴 انطلق على الهواء الآن</Text>
                )}
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Topic Filter Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ maxHeight: 44 }}
            contentContainerStyle={{ paddingHorizontal: 14, gap: 8, alignItems: "center" }}
          >
            {TOPICS.map((t) => (
              <TouchableOpacity
                key={t}
                onPress={() => setTopicFilter(t)}
                style={[
                  styles.topicChip,
                  {
                    backgroundColor: topicFilter === t ? theme.primary : theme.surface,
                    borderColor: topicFilter === t ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text style={{ color: topicFilter === t ? theme.btnText : theme.text, fontSize: 12, fontWeight: "800" }}>
                  {t}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {loadingRooms ? (
            <ActivityIndicator color={theme.primary} style={{ marginTop: 24 }} />
          ) : (
            <FlatList
              data={filteredRooms}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 32 }}
              ListEmptyComponent={
                <View style={{ alignItems: "center", paddingTop: 48, gap: 8 }}>
                  <Ionicons name="videocam-outline" size={44} color={theme.muted} />
                  <Text style={{ color: theme.text, fontWeight: "900", fontSize: 15 }}>لا يوجد بث مباشر حالياً</Text>
                  <Text style={{ color: theme.muted, fontSize: 12.5, textAlign: "center" }}>
                    اضغط على «ابدأ بثك المباشر الآن» بالأعلى لتكون أول من يفتح البث!
                  </Text>
                </View>
              }
              renderItem={({ item }) => {
                const isMine = item.hostId === currentUser?.id;
                return (
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => void enterRoom(item, isMine)}
                    style={[styles.streamCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
                  >
                    <View style={styles.streamTop}>
                      <View style={{ gap: 6, alignItems: "flex-start" }}>
                        <View style={styles.liveTagSmall}>
                          <View style={styles.redDot} />
                          <Text style={{ color: "#fff", fontSize: 10.5, fontWeight: "900" }}>LIVE · 👁️ {item.viewers}</Text>
                        </View>
                        {isMine ? (
                          <TouchableOpacity
                            onPress={() => void closeMyStaleRoom(item.id)}
                            style={{ backgroundColor: "rgba(239,68,68,0.2)", paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 }}
                          >
                            <Text style={{ color: "#F87171", fontWeight: "900", fontSize: 10.5 }}>🛑 إنهاء</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                      <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 8, flex: 1 }}>
                        {item.host.avatarUrl ? (
                          <Image source={{ uri: item.host.avatarUrl }} style={styles.cardAvatar} />
                        ) : (
                          <View style={[styles.cardAvatar, { backgroundColor: theme.surface2, alignItems: "center", justifyContent: "center" }]}>
                            <Text style={{ color: theme.text, fontWeight: "900" }}>{item.host.name.slice(0, 1)}</Text>
                          </View>
                        )}
                        <View style={{ flex: 1, alignItems: "flex-end" }}>
                          <Text style={{ color: theme.text, fontWeight: "900", fontSize: 14 }} numberOfLines={1}>
                            {item.title}
                          </Text>
                          <Text style={{ color: theme.muted, fontSize: 11.5 }}>
                            {item.host.name} · #{item.topic}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          )}
        </View>
      )}
      <InAppWebStageModal
        visible={Boolean(liveStageUrl)}
        url={liveStageUrl}
        onClose={() => {
          setLiveStageUrl(null);
          void leaveRoom();
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  lobbyRoot: { flex: 1 },
  lobbyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "ios" ? 54 : 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  closeBtn: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  goLiveBanner: {
    borderRadius: 20,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  createBox: {
    marginHorizontal: 14,
    marginBottom: 10,
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  createInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    textAlign: "right",
    fontSize: 13.5,
  },
  topicChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  launchBtn: {
    backgroundColor: "#DC2626",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  streamCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
  },
  streamTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  liveTagSmall: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#DC2626",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  cardAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  stageRoot: { flex: 1, backgroundColor: "#000" },
  viewerStageCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingBottom: 120,
  },
  liveAvatarGlow: {
    padding: 4,
    borderRadius: 68,
    borderWidth: 3,
    borderColor: "#EF4444",
    marginBottom: 14,
  },
  stageAvatar: { width: 114, height: 114, borderRadius: 57 },
  stageHostTitle: { color: "#fff", fontSize: 22, fontWeight: "900", textAlign: "center" },
  stageSubTitle: { color: "#E2E8F0", fontSize: 14, textAlign: "center", marginTop: 6 },
  topicTag: {
    marginTop: 12,
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  topOverlay: {
    position: "absolute",
    top: Platform.OS === "ios" ? 50 : 18,
    left: 12,
    right: 12,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  hostPill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(0,0,0,0.48)",
    borderRadius: 999,
    padding: 5,
    paddingLeft: 10,
    maxWidth: "56%",
  },
  miniAvatar: { width: 34, height: 34, borderRadius: 17 },
  followPill: {
    backgroundColor: "#EF4444",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  redDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: "#FF3B30" },
  roundCtrl: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  reactionsLayer: {
    position: "absolute",
    right: 0,
    bottom: 120,
    width: 110,
    height: 260,
  },
  bottomOverlay: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: Platform.OS === "ios" ? 28 : 14,
  },
  chatList: {
    maxHeight: 200,
    marginBottom: 4,
  },
  chatBubble: {
    alignSelf: "flex-end",
    backgroundColor: "rgba(0,0,0,0.46)",
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 6,
    marginBottom: 5,
    maxWidth: "88%",
  },
  chatMsgText: {
    color: "#F8FAFC",
    fontSize: 12.5,
    textAlign: "right",
    lineHeight: 18,
  },
  giftTray: {
    backgroundColor: "rgba(15, 23, 42, 0.9)",
    borderColor: "rgba(245, 196, 81, 0.45)",
    borderWidth: 1,
    borderRadius: 18,
    padding: 11,
    marginBottom: 6,
  },
  giftChip: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: "center",
    minWidth: 72,
    gap: 2,
  },
  giftToggleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(245, 196, 81, 0.25)",
    borderColor: "#F5C451",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  quickReactBtn: {
    backgroundColor: "rgba(255,255,255,0.14)",
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  chatInput: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderColor: "rgba(255,255,255,0.2)",
    borderWidth: 1,
    borderRadius: 999,
    color: "#fff",
    paddingHorizontal: 14,
    paddingVertical: 9,
    textAlign: "right",
    fontSize: 13,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F5C451",
    alignItems: "center",
    justifyContent: "center",
  },
});
