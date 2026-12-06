import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  AppState,
  FlatList,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Audio } from "expo-av";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "../store/AppContext";
import { uploadMediaFile } from "../services/mediaUpload";
import { apiFetch } from "../services/api";
import { startCall, CallKind } from "../services/calls";
import type { NoteItem } from "../types";
import AuroraBackground from "../components/AuroraBackground";
import VoiceMessagePlayer from "../components/VoiceMessagePlayer";
import FriendsModal from "../components/FriendsModal";

const QUICK_REPLIES = [
  "سلام 👋",
  "واش راك؟ 😊",
  "صحيت 👏",
  "الله يبارك 🤲",
  "مبروك 👑",
  "بصحتك 🔥",
  "السعر من فضلك؟ 💰",
  "تم التأكيد ✨",
];

const CHALLENGE_GAMES = [
  { id: "billiards", label: "🎱 بلياردو" },
  { id: "ludo", label: "🎲 لودو" },
  { id: "domino", label: "🀄 دومينو" },
  { id: "xo", label: "❌⭕ إكس-أو" },
];

const REACTIONS_KEY = "shahinaz_msg_reactions_v1";

export default function MessagesScreen() {
  const {
    currentUser,
    token,
    allUsers,
    chats,
    notes,
    theme,
    setPendingArenaCode,
    setPendingNavTab,
    setMyPoints,
    markChatRead,
    startChatWithUser,
    sendMessage,
    syncChatWithPeer,
    refreshThreads,
    setMyNote,
  } = useApp();

  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [noteModal, setNoteModal] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [friendsModalOpen, setFriendsModalOpen] = useState(false);
  const [challengePickerOpen, setChallengePickerOpen] = useState(false);
  const [replyNote, setReplyNote] = useState<NoteItem | null>(null);
  const [replyText, setReplyText] = useState("");
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [zoomImageUri, setZoomImageUri] = useState<string | null>(null);
  const [msgReactions, setMsgReactions] = useState<Record<string, string>>({});
  const [reactingMsgId, setReactingMsgId] = useState<string | null>(null);
  const [replyToMsg, setReplyToMsg] = useState<{ id: string; text: string; sender: string } | null>(null);
  const [editingMsg, setEditingMsg] = useState<{ id: string; text: string } | null>(null);
  const [editedTextMap, setEditedTextMap] = useState<Record<string, string>>({});
  const [deletedMsgIds, setDeletedMsgIds] = useState<Record<string, boolean>>({});
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordingObjRef = useRef<Audio.Recording | null>(null);
  const chatListRef = useRef<FlatList<any>>(null);

  const MSG_REACTION_EMOJIS = ["❤️", "😂", "🔥", "😮", "👏", "😢"];

  useEffect(() => {
    AsyncStorage.getItem(REACTIONS_KEY)
      .then((raw) => {
        if (raw) setMsgReactions(JSON.parse(raw));
      })
      .catch(() => {});
  }, []);

  function updateReaction(msgId: string, emoji: string) {
    setMsgReactions((prev) => {
      const next = { ...prev, [msgId]: prev[msgId] === emoji ? "" : emoji };
      AsyncStorage.setItem(REACTIONS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }

  async function handleStartCall(type: CallKind) {
    if (!activeChat) return;
    const ok = await startCall(token, activeChat.user.id, type);
    if (ok) {
      sendMessage(activeChat.id, `[CALL:${type}]`);
    }
  }

  async function handleSendChatChallenge(gameId: string, fee = 100) {
    if (!activeChat) return;
    setChallengePickerOpen(false);
    if (!token) {
      Alert.alert("تسجيل الدخول", "سجّل الدخول أونلاين لإرسال تحديات 1v1 حقيقية.");
      return;
    }
    try {
      const res = await apiFetch<any>("/api/arena/create", token, {
        method: "POST",
        body: JSON.stringify({ gameType: gameId, entryFee: fee, isPrivate: true }),
      });
      if (res?.wallet?.points !== undefined) setMyPoints(res.wallet.points);
      const code = res?.match?.roomCode;
      if (code) {
        sendMessage(activeChat.id, `[CHALLENGE:${gameId}:${code}:${fee}]`);
      }
    } catch (err) {
      Alert.alert("تعذر إرسال التحدي", err instanceof Error ? err.message : "تحقق من رصيدك");
    }
  }

  async function handleDeleteSentMessage(msgId: string) {
    setDeletedMsgIds((prev) => ({ ...prev, [msgId]: true }));
    setReactingMsgId(null);
    if (token) {
      apiFetch(`/api/messages/${msgId}`, token, { method: "DELETE" }).catch(() => {});
    }
  }

  async function handleSaveEditedMessage(msgId: string, nextText: string) {
    const clean = nextText.trim();
    if (!clean) return;
    setEditedTextMap((prev) => ({ ...prev, [msgId]: clean }));
    setEditingMsg(null);
    setText("");
    if (token) {
      apiFetch(`/api/messages/${msgId}`, token, {
        method: "PATCH",
        body: JSON.stringify({ text: clean }),
      }).catch(() => {});
    }
  }

  async function handleCancelVoiceRecord() {
    if (recTimerRef.current) clearInterval(recTimerRef.current);
    const rec = recordingObjRef.current;
    recordingObjRef.current = null;
    setRecording(false);
    setRecSeconds(0);
    if (rec) {
      try {
        await rec.stopAndUnloadAsync();
      } catch {}
    }
  }

  const activeChat = chats.find((c) => c.id === activeChatId);
  const myNote = notes.find((n) => n.userId === currentUser?.id);
  const friendsNotes = notes.filter((n) => n.userId !== currentUser?.id);

  useEffect(() => {
    refreshThreads();
    return () => {
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      if (recordingObjRef.current) {
        recordingObjRef.current.stopAndUnloadAsync().catch(() => {});
      }
    };
  }, []);

  // Poll real Neon online messages every 3.5s while a chat is open & app is active
  useEffect(() => {
    if (!activeChat) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      syncChatWithPeer(activeChat.id, activeChat.user.id);
      if (timer) clearInterval(timer);
      timer = setInterval(() => {
        syncChatWithPeer(activeChat.id, activeChat.user.id);
      }, 3500);
    };
    const stop = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };
    start();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") start();
      else stop();
    });
    return () => {
      stop();
      sub.remove();
    };
  }, [activeChat?.id, activeChat?.user.id]);

  useEffect(() => {
    if (!activeChat?.id) return;
    const t = setTimeout(() => {
      chatListRef.current?.scrollToEnd({ animated: false });
    }, 90);
    return () => clearTimeout(t);
  }, [activeChat?.id, activeChat?.messages?.length]);

  function openChat(chatId: string) {
    markChatRead(chatId);
    setActiveChatId(chatId);
  }

  async function handlePickChatImage() {
    if (!activeChat) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("الصلاحية مطلوبة", "يرجى السماح بالوصول إلى الصور لإرسال صورة في المحادثة.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.65,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setUploadingMedia(true);
      try {
        const uploadedUrl = await uploadMediaFile(res.assets[0].uri, "image/jpeg", token);
        sendMessage(activeChat.id, "", uploadedUrl);
      } finally {
        setUploadingMedia(false);
      }
    }
  }

  async function handleTakeChatPhoto() {
    if (!activeChat) return;
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("صلاحية الكاميرا مطلوبة", "يرجى السماح بالوصول إلى الكاميرا لالتقاط صورة وإرسالها.");
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.65,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setUploadingMedia(true);
      try {
        const uploadedUrl = await uploadMediaFile(res.assets[0].uri, "image/jpeg", token);
        sendMessage(activeChat.id, "", uploadedUrl);
      } finally {
        setUploadingMedia(false);
      }
    }
  }

  // 100% REAL MICROPHONE VOICE RECORDING VIA EXPO-AV
  async function handleToggleRecordVoice() {
    if (!activeChat) return;
    if (!recording) {
      try {
        const perm = await Audio.requestPermissionsAsync();
        if (!perm.granted) {
          Alert.alert("صلاحية الميكروفون مطلوبة", "يرجى السماح للتطبيق باستخدام الميكروفون لتسجيل الرسائل الصوتية.");
          return;
        }
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
        });
        const { recording: rec } = await Audio.Recording.createAsync(
          Audio.RecordingOptionsPresets.HIGH_QUALITY
        );
        recordingObjRef.current = rec;
        setRecording(true);
        setRecSeconds(1);
        recTimerRef.current = setInterval(() => {
          setRecSeconds((s) => s + 1);
        }, 1000);
      } catch {
        Alert.alert("تعذر التسجيل", "تأكد من تثبيت إصدار SHAHINAZ v2.0.0 ومنح صلاحية الميكروفون.");
      }
    } else {
      try {
        if (recTimerRef.current) clearInterval(recTimerRef.current);
        const rec = recordingObjRef.current;
        recordingObjRef.current = null;
        const dur = Math.max(1, recSeconds);
        setRecording(false);
        setRecSeconds(0);
        if (rec) {
          await rec.stopAndUnloadAsync();
          const uri = rec.getURI();
          await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
          if (uri) {
            const uploadedUrl = await uploadMediaFile(uri, "audio/m4a", token);
            sendMessage(activeChat.id, "", undefined, uploadedUrl, dur);
          }
        }
      } catch {
        setRecording(false);
        setRecSeconds(0);
      }
    }
  }

  function handleReplyToFriendNote() {
    if (!replyNote || !replyText.trim()) return;
    const targetUser = allUsers.find((u) => u.id === replyNote.userId) || {
      id: replyNote.userId,
      name: replyNote.userName,
      username: replyNote.userName.replace(/\s+/g, "_").toLowerCase(),
      bio: "",
      avatarEmoji: replyNote.avatarEmoji,
      avatarUri: replyNote.avatarUri,
      followers: 0,
      following: 0,
    };
    const cid = startChatWithUser(targetUser);
    sendMessage(cid, `رداً على ملاحظتك "${replyNote.text}":\n${replyText.trim()}`);
    setReplyNote(null);
    setReplyText("");
    setActiveChatId(cid);
  }

  if (activeChat) {
    return (
      <View style={[styles.container, { backgroundColor: theme.bg }]}>
        <AuroraBackground theme={theme} height={180} />
        <View style={[styles.chatHeader, { backgroundColor: theme.glass, borderBottomColor: theme.border, justifyContent: "space-between" }]}>
          <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 10 }}>
            <TouchableOpacity
              onPress={() => {
                if (recTimerRef.current) clearInterval(recTimerRef.current);
                if (recordingObjRef.current) {
                  recordingObjRef.current.stopAndUnloadAsync().catch(() => {});
                  recordingObjRef.current = null;
                }
                setRecording(false);
                setActiveChatId(null);
              }}
              style={[styles.iconCircle, { backgroundColor: theme.surface2, borderColor: theme.border }]}
            >
              <Ionicons name="arrow-forward" size={20} color={theme.text} />
            </TouchableOpacity>
            <View style={{ position: "relative" }}>
              {activeChat.user.avatarUri ? (
                <Image source={{ uri: activeChat.user.avatarUri }} style={[styles.chatAvatar, { borderColor: theme.primary }]} />
              ) : (
                <View style={[styles.chatAvatar, { backgroundColor: theme.surface2, alignItems: "center", justifyContent: "center", borderColor: theme.primary }]}>
                  <Text style={{ fontSize: 18 }}>{activeChat.user.avatarEmoji}</Text>
                </View>
              )}
              <View style={[styles.onlineDot, { backgroundColor: theme.success, borderColor: theme.bg }]} />
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 4 }}>
                <Text style={[styles.chatName, { color: theme.text }]}>{activeChat.user.name}</Text>
                {activeChat.user.verified && <Ionicons name="checkmark-circle" size={14} color={theme.verified} />}
              </View>
              <Text style={{ color: theme.success, fontSize: 11, fontWeight: "700" }}>متصل أونلاين ●</Text>
            </View>
          </View>

          <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 6 }}>
            <TouchableOpacity
              onPress={() => handleStartCall("audio")}
              style={[styles.iconCircle, { backgroundColor: "rgba(34,197,94,0.18)", borderColor: "#22C55E" }]}
            >
              <Ionicons name="call" size={17} color="#22C55E" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleStartCall("video")}
              style={[styles.iconCircle, { backgroundColor: "rgba(59,130,246,0.18)", borderColor: "#60A5FA" }]}
            >
              <Ionicons name="videocam" size={18} color="#60A5FA" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setChallengePickerOpen((v) => !v)}
              style={{
                flexDirection: "row-reverse",
                alignItems: "center",
                gap: 4,
                backgroundColor: "rgba(245,158,11,0.2)",
                borderColor: "#F59E0B",
                borderWidth: 1,
                paddingHorizontal: 9,
                paddingVertical: 6,
                borderRadius: 999,
              }}
            >
              <Ionicons name="game-controller" size={14} color="#FBBF24" />
              <Text style={{ color: "#FDE68A", fontSize: 11, fontWeight: "900" }}>1v1</Text>
            </TouchableOpacity>
          </View>
        </View>

        {challengePickerOpen && (
          <View style={{ backgroundColor: theme.surface, borderBottomWidth: 1, borderBottomColor: theme.borderGlow, padding: 10, gap: 8 }}>
            <Text style={{ color: theme.primary, fontSize: 11.5, fontWeight: "900", textAlign: "right" }}>
              🎮 اختر لعبة لإرسال دعوة تحدي بـ 100 🪙 إلى {activeChat.user.name}:
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {CHALLENGE_GAMES.map((g) => (
                <TouchableOpacity
                  key={g.id}
                  onPress={() => handleSendChatChallenge(g.id, 100)}
                  style={{
                    backgroundColor: theme.primarySoft,
                    borderColor: theme.borderGlow,
                    borderWidth: 1,
                    paddingHorizontal: 13,
                    paddingVertical: 7,
                    borderRadius: 12,
                  }}
                >
                  <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 12 }}>{g.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        <FlatList
          ref={chatListRef}
          style={{ flex: 1, paddingHorizontal: 14 }}
          contentContainerStyle={{ paddingVertical: 14 }}
          data={activeChat.messages}
          keyExtractor={(m) => m.id}
          initialNumToRender={20}
          maxToRenderPerBatch={12}
          windowSize={9}
          removeClippedSubviews={Platform.OS !== "web"}
          onContentSizeChange={() => chatListRef.current?.scrollToEnd({ animated: false })}
          onLayout={() => chatListRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={
            <View style={{ alignItems: "center", paddingTop: 64, gap: 8 }}>
              <Ionicons name="chatbubble-ellipses-outline" size={40} color={theme.primary} />
              <Text style={{ color: theme.muted, fontSize: 13 }}>ابدأ المحادثة مع {activeChat.user.name} الآن 👋</Text>
            </View>
          }
          renderItem={({ item }) => {
            if (deletedMsgIds[item.id]) return null;
            const displayText = editedTextMap[item.id] ?? item.text;
            const wasEdited = editedTextMap[item.id] !== undefined;
            const reaction = msgReactions[item.id];
            const isReacting = reactingMsgId === item.id;
            const snippet = displayText || (item.audioUri ? "🎙️ رسالة صوتية" : item.imageUri ? "📷 صورة" : "");
            const chMatch = displayText.match(/^\[CHALLENGE:([^:]+):([^:]+):(\d+)\]$/);
            const callMatch = displayText.match(/^\[CALL:(audio|video)\]$/);

            if (callMatch) {
              const kind = callMatch[1] as "audio" | "video";
              return (
                <View style={{ alignItems: item.fromMe ? "flex-end" : "flex-start", marginBottom: 10 }}>
                  <View
                    style={{
                      flexDirection: "row-reverse",
                      alignItems: "center",
                      gap: 10,
                      backgroundColor: theme.surface,
                      borderColor: theme.borderGlow,
                      borderWidth: 1,
                      borderRadius: 18,
                      paddingVertical: 10,
                      paddingHorizontal: 12,
                      minWidth: 210,
                    }}
                  >
                    <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: item.fromMe ? "rgba(34,197,94,0.18)" : "rgba(59,130,246,0.18)", alignItems: "center", justifyContent: "center" }}>
                      <Ionicons name={kind === "video" ? "videocam" : "call"} size={18} color={item.fromMe ? "#22C55E" : "#60A5FA"} />
                    </View>
                    <View style={{ flex: 1, alignItems: "flex-end" }}>
                      <Text style={{ color: theme.text, fontWeight: "900", fontSize: 13 }}>
                        {kind === "video" ? "مكالمة فيديو" : "مكالمة صوتية"}
                      </Text>
                      <Text style={{ color: theme.muted, fontSize: 11 }}>
                        {item.fromMe ? "صادرة ↗" : "واردة ↙"} · {item.time}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleStartCall(kind)}
                      style={{ backgroundColor: theme.primarySoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 }}
                    >
                      <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 11 }}>اتصل</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            }

            if (chMatch) {
              const [, gameId, code, fee] = chMatch;
              const gameLabel = CHALLENGE_GAMES.find((x) => x.id === gameId)?.label || `🎮 ${gameId.toUpperCase()}`;
              return (
                <View style={{ alignItems: item.fromMe ? "flex-end" : "flex-start", marginBottom: 10 }}>
                  <LinearGradient
                    colors={["#312E81", "#1E1B4B"]}
                    style={{ borderRadius: 18, padding: 13, borderWidth: 1.2, borderColor: "#F59E0B", minWidth: 230, gap: 7 }}
                  >
                    <Text style={{ color: "#FDE68A", fontWeight: "900", fontSize: 13.5, textAlign: "right" }}>
                      ⚔️ تحدي مباشر: {gameLabel}
                    </Text>
                    <Text style={{ color: "#E0E7FF", fontSize: 12, textAlign: "right" }}>
                      الرهان: {fee} 🪙 · كود الغرفة: #{code}
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setPendingArenaCode(code);
                        setPendingNavTab("feed");
                      }}
                      style={{ backgroundColor: "#F5C65C", paddingVertical: 8, borderRadius: 11, alignItems: "center", marginTop: 2 }}
                    >
                      <Text style={{ color: "#090A0F", fontWeight: "900", fontSize: 12.5 }}>
                        🎮 ادخل والعب الآن (#{code})
                      </Text>
                    </TouchableOpacity>
                  </LinearGradient>
                </View>
              );
            }

            return (
              <View style={{ marginBottom: 4 }}>
                <TouchableOpacity
                  activeOpacity={0.9}
                  onLongPress={() => setReactingMsgId(isReacting ? null : item.id)}
                >
                  {item.fromMe ? (
                    <LinearGradient
                      colors={theme.btnGrad}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={[styles.bubble, styles.bubbleMe]}
                    >
                      {!!item.imageUri && (
                        <TouchableOpacity activeOpacity={0.9} onPress={() => setZoomImageUri(item.imageUri!)}>
                          <Image source={{ uri: item.imageUri }} style={styles.chatImgBubble} resizeMode="cover" />
                        </TouchableOpacity>
                      )}
                      {!!item.audioUri && (
                        <VoiceMessagePlayer
                          uri={item.audioUri}
                          durationSec={item.durationSec}
                          accentColor="#ffffff"
                          textColor={theme.btnText}
                        />
                      )}
                      {!!displayText && (
                        <Text style={{ color: theme.btnText, fontSize: 14, fontWeight: "700", lineHeight: 20, textAlign: "right" }}>
                          {displayText}
                        </Text>
                      )}
                      <Text style={{ color: theme.btnText, opacity: 0.72, fontSize: 10, marginTop: 4, textAlign: "left" }}>
                        {wasEdited ? "(معدّلة) · " : ""}{item.time} ✓✓
                      </Text>
                    </LinearGradient>
                  ) : (
                    <View style={[styles.bubble, styles.bubbleOther, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                      {!!item.imageUri && (
                        <TouchableOpacity activeOpacity={0.9} onPress={() => setZoomImageUri(item.imageUri!)}>
                          <Image source={{ uri: item.imageUri }} style={styles.chatImgBubble} resizeMode="cover" />
                        </TouchableOpacity>
                      )}
                      {!!item.audioUri && (
                        <VoiceMessagePlayer
                          uri={item.audioUri}
                          durationSec={item.durationSec}
                          accentColor={theme.primary}
                          textColor={theme.text}
                        />
                      )}
                      {!!displayText && (
                        <Text style={{ color: theme.text, fontSize: 14, lineHeight: 20, textAlign: "right" }}>{displayText}</Text>
                      )}
                      <Text style={{ color: theme.muted, fontSize: 10, marginTop: 4, textAlign: "left" }}>
                        {item.time}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>

                {!!reaction && (
                  <View
                    style={{
                      alignSelf: item.fromMe ? "flex-end" : "flex-start",
                      marginTop: -10,
                      marginBottom: 6,
                      paddingHorizontal: 7,
                      paddingVertical: 2,
                      borderRadius: 999,
                      backgroundColor: theme.bgAlt,
                      borderWidth: 1,
                      borderColor: theme.borderGlow,
                    }}
                  >
                    <Text style={{ fontSize: 12 }}>{reaction}</Text>
                  </View>
                )}

                {isReacting && (
                  <View
                    style={{
                      flexDirection: "row-reverse",
                      flexWrap: "wrap",
                      alignItems: "center",
                      alignSelf: item.fromMe ? "flex-end" : "flex-start",
                      gap: 6,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 18,
                      backgroundColor: theme.bgAlt,
                      borderWidth: 1,
                      borderColor: theme.borderGlow,
                      marginBottom: 8,
                    }}
                  >
                    {MSG_REACTION_EMOJIS.map((em) => (
                      <TouchableOpacity
                        key={em}
                        onPress={() => {
                          updateReaction(item.id, em);
                          setReactingMsgId(null);
                        }}
                      >
                        <Text style={{ fontSize: 18 }}>{em}</Text>
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity
                      onPress={() => {
                        setReplyToMsg({
                          id: item.id,
                          text: snippet,
                          sender: item.fromMe ? "أنت" : activeChat.user.name,
                        });
                        setEditingMsg(null);
                        setReactingMsgId(null);
                      }}
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 999,
                        backgroundColor: theme.primarySoft,
                      }}
                    >
                      <Text style={{ color: theme.primary, fontSize: 11, fontWeight: "800" }}>↩️ رد</Text>
                    </TouchableOpacity>
                    {item.fromMe && !!displayText && (
                      <TouchableOpacity
                        onPress={() => {
                          setEditingMsg({ id: item.id, text: displayText });
                          setReplyToMsg(null);
                          setText(displayText);
                          setReactingMsgId(null);
                        }}
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 999,
                          backgroundColor: "rgba(56,189,248,0.2)",
                        }}
                      >
                        <Text style={{ color: "#38BDF8", fontSize: 11, fontWeight: "800" }}>✏️ تعديل</Text>
                      </TouchableOpacity>
                    )}
                    {item.fromMe && (
                      <TouchableOpacity
                        onPress={() => handleDeleteSentMessage(item.id)}
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 999,
                          backgroundColor: "rgba(239,68,68,0.2)",
                        }}
                      >
                        <Text style={{ color: "#FCA5A5", fontSize: 11, fontWeight: "800" }}>🗑️ حذف</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
            );
          }}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ maxHeight: 40, marginBottom: 6 }}
          contentContainerStyle={{ paddingHorizontal: 12, gap: 7 }}
        >
          {QUICK_REPLIES.map((qr) => (
            <TouchableOpacity
              key={qr}
              style={[styles.quickChip, { backgroundColor: theme.surface, borderColor: theme.borderGlow }]}
              onPress={() => sendMessage(activeChat.id, qr)}
            >
              <Text style={{ color: theme.text, fontSize: 11.5, fontWeight: "700" }}>{qr}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {uploadingMedia && (
          <View style={[styles.recBar, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}>
            <Text style={{ color: theme.primary, fontSize: 12, fontWeight: "800" }}>
              ⏳ جاري رفع الوسائط وإرسالها أونلاين...
            </Text>
          </View>
        )}

        {recording && (
          <View style={[styles.recBar, { backgroundColor: "rgba(239,68,68,0.16)", borderColor: theme.danger, justifyContent: "space-between" }]}>
            <TouchableOpacity
              onPress={handleCancelVoiceRecord}
              style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: "rgba(239,68,68,0.22)" }}
            >
              <Text style={{ color: "#FCA5A5", fontSize: 11, fontWeight: "900" }}>✕ إلغاء</Text>
            </TouchableOpacity>
            <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 8 }}>
              <View style={[styles.recDot, { backgroundColor: theme.danger }]} />
              <Text style={{ color: theme.danger, fontSize: 12, fontWeight: "800" }}>
                🎙️ تسجيل صوتي · 0:{String(recSeconds).padStart(2, "0")}
              </Text>
            </View>
          </View>
        )}

        {editingMsg && (
          <View
            style={[
              styles.recBar,
              { backgroundColor: "rgba(56,189,248,0.16)", borderColor: "#38BDF8", justifyContent: "space-between" },
            ]}
          >
            <TouchableOpacity
              onPress={() => {
                setEditingMsg(null);
                setText("");
              }}
            >
              <Ionicons name="close-circle" size={18} color="#38BDF8" />
            </TouchableOpacity>
            <View style={{ flex: 1, alignItems: "flex-end", marginRight: 8 }}>
              <Text style={{ color: "#38BDF8", fontSize: 11, fontWeight: "900" }}>✏️ تعديل رسالتك الآن</Text>
              <Text style={{ color: theme.muted, fontSize: 11 }} numberOfLines={1}>
                {editingMsg.text}
              </Text>
            </View>
          </View>
        )}

        {replyToMsg && !editingMsg && (
          <View
            style={[
              styles.recBar,
              { backgroundColor: theme.surface2, borderColor: theme.borderGlow, justifyContent: "space-between" },
            ]}
          >
            <TouchableOpacity onPress={() => setReplyToMsg(null)}>
              <Ionicons name="close-circle" size={18} color={theme.muted} />
            </TouchableOpacity>
            <View style={{ flex: 1, alignItems: "flex-end", marginRight: 8 }}>
              <Text style={{ color: theme.primary, fontSize: 10.5, fontWeight: "900" }}>
                ↩️ الرد على {replyToMsg.sender}
              </Text>
              <Text style={{ color: theme.muted, fontSize: 11.5 }} numberOfLines={1}>
                {replyToMsg.text}
              </Text>
            </View>
          </View>
        )}

        <View style={[styles.inputBar, { backgroundColor: theme.surface, borderColor: theme.borderGlow }]}>
          <TouchableOpacity
            style={[styles.circleBtn, { backgroundColor: recording ? theme.danger : theme.surface2 }]}
            onPress={handleToggleRecordVoice}
          >
            <Ionicons name={recording ? "stop" : "mic"} size={19} color={recording ? "#fff" : theme.primary} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.circleBtn, { backgroundColor: theme.surface2 }]} onPress={handleTakeChatPhoto}>
            <Ionicons name="camera-outline" size={19} color={theme.text} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.circleBtn, { backgroundColor: theme.surface2 }]} onPress={handlePickChatImage}>
            <Ionicons name="image-outline" size={19} color={theme.text} />
          </TouchableOpacity>
          <TextInput
            style={[styles.input, { color: theme.text }]}
            placeholder={editingMsg ? "عدّل نص الرسالة..." : "اكتب رسالة أو سجّل فويس..."}
            placeholderTextColor={theme.muted}
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => {
              if (!text.trim()) return;
              if (editingMsg) {
                handleSaveEditedMessage(editingMsg.id, text);
                return;
              }
              const finalMsg = replyToMsg ? `↩️ "${replyToMsg.text.slice(0, 40)}"\n${text.trim()}` : text;
              sendMessage(activeChat.id, finalMsg);
              setText("");
              setReplyToMsg(null);
            }}
          />
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              if (!text.trim()) return;
              if (editingMsg) {
                handleSaveEditedMessage(editingMsg.id, text);
                return;
              }
              const finalMsg = replyToMsg ? `↩️ "${replyToMsg.text.slice(0, 40)}"\n${text.trim()}` : text;
              sendMessage(activeChat.id, finalMsg);
              setText("");
              setReplyToMsg(null);
            }}
          >
            <LinearGradient colors={theme.btnGrad} style={styles.sendBtn}>
              <Ionicons name={editingMsg ? "checkmark" : "send"} size={17} color={theme.btnText} />
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <Modal visible={!!zoomImageUri} transparent animationType="fade" onRequestClose={() => setZoomImageUri(null)}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.94)", justifyContent: "center", alignItems: "center" }}>
            <TouchableOpacity
              onPress={() => setZoomImageUri(null)}
              style={{
                position: "absolute",
                top: 48,
                right: 18,
                zIndex: 10,
                width: 42,
                height: 42,
                borderRadius: 21,
                backgroundColor: "rgba(255,255,255,0.18)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
            {!!zoomImageUri && (
              <Image source={{ uri: zoomImageUri }} style={{ width: "96%", height: "78%" }} resizeMode="contain" />
            )}
          </View>
        </Modal>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <AuroraBackground theme={theme} height={240} />
      <View style={styles.inboxHead}>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={[styles.title, { color: theme.text }]}>المحادثات والأصدقاء</Text>
          <Text style={{ color: theme.muted, fontSize: 11.5 }}>دردشة أونلاين · فويس حقيقي · طلبات صداقة</Text>
        </View>
        <TouchableOpacity onPress={() => setFriendsModalOpen(true)} activeOpacity={0.88}>
          <LinearGradient colors={theme.btnGrad} style={styles.addFriendBtn}>
            <Ionicons name="person-add" size={16} color={theme.btnText} />
            <Text style={{ color: theme.btnText, fontSize: 12, fontWeight: "900" }}>إضافة صديق</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      <FlatList
        data={chats}
        keyExtractor={(c) => c.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 20 }}
        ListHeaderComponent={
          <View style={styles.notesWrap}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.notesRow}>
              <TouchableOpacity
                style={styles.noteItem}
                onPress={() => {
                  setNoteDraft(myNote?.text || "");
                  setNoteModal(true);
                }}
              >
                <View style={[styles.noteBubble, { backgroundColor: theme.surface2, borderColor: theme.borderGlow }]}>
                  <Text style={{ color: theme.primary, fontSize: 10.5, fontWeight: "800", textAlign: "center" }} numberOfLines={2}>
                    {myNote ? myNote.text : "ملاحظتك +"}
                  </Text>
                </View>
                <LinearGradient colors={theme.storyGrad} style={styles.noteRing}>
                  {currentUser?.avatarUri ? (
                    <Image source={{ uri: currentUser.avatarUri }} style={styles.noteAvatar} />
                  ) : (
                    <View style={[styles.noteAvatarFallback, { backgroundColor: theme.surface2 }]}>
                      <Ionicons name="person" size={24} color={theme.muted} />
                    </View>
                  )}
                </LinearGradient>
                <Text style={[styles.noteName, { color: theme.text }]}>ملاحظتك</Text>
              </TouchableOpacity>

              {friendsNotes.map((n) => (
                <TouchableOpacity
                  key={n.id}
                  style={styles.noteItem}
                  activeOpacity={0.85}
                  onPress={() => {
                    setReplyNote(n);
                    setReplyText("");
                  }}
                >
                  <View style={[styles.noteBubble, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    <Text style={{ color: theme.text, fontSize: 10.5, fontWeight: "700", textAlign: "center" }} numberOfLines={2}>
                      {n.text}
                    </Text>
                  </View>
                  <LinearGradient colors={theme.storyGrad} style={styles.noteRing}>
                    {n.avatarUri ? (
                      <Image source={{ uri: n.avatarUri }} style={styles.noteAvatar} />
                    ) : (
                      <View style={[styles.noteAvatarFallback, { backgroundColor: theme.surface2 }]}>
                        <Text style={{ fontSize: 22 }}>{n.avatarEmoji}</Text>
                      </View>
                    )}
                  </LinearGradient>
                  <Text style={[styles.noteName, { color: theme.muted }]} numberOfLines={1}>
                    {n.userName}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[
              styles.threadCard,
              {
                backgroundColor: theme.surface,
                borderColor: item.unread > 0 ? theme.borderGlow : theme.border,
              },
            ]}
            activeOpacity={0.86}
            onPress={() => openChat(item.id)}
          >
            <View style={{ position: "relative" }}>
              {item.user.avatarUri ? (
                <Image source={{ uri: item.user.avatarUri }} style={styles.threadAvatar} />
              ) : (
                <View style={[styles.threadAvatarFallback, { backgroundColor: theme.surface2 }]}>
                  <Text style={{ fontSize: 22 }}>{item.user.avatarEmoji}</Text>
                </View>
              )}
              <View style={[styles.onlineDot, { backgroundColor: theme.success, borderColor: theme.surface }]} />
            </View>
            <View style={{ flex: 1, alignItems: "flex-end" }}>
              <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 4 }}>
                <Text style={[styles.threadName, { color: theme.text }]}>{item.user.name}</Text>
                {item.user.verified && <Ionicons name="checkmark-circle" size={14} color={theme.verified} />}
              </View>
              <Text style={{ color: theme.muted, fontSize: 12.5, marginTop: 3 }} numberOfLines={1}>
                {item.lastMessage} · {item.time}
              </Text>
            </View>
            {item.unread > 0 && (
              <LinearGradient colors={theme.btnGrad} style={styles.unreadPill}>
                <Text style={{ color: theme.btnText, fontSize: 11, fontWeight: "900" }}>{item.unread}</Text>
              </LinearGradient>
            )}
          </TouchableOpacity>
        )}
      />

      {/* 24h Note Composer Modal */}
      <Modal visible={noteModal} transparent animationType="fade" onRequestClose={() => setNoteModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalBox, { backgroundColor: theme.bgAlt, borderColor: theme.borderGlow }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>💬 ملاحظة لـ 24 ساعة</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.surface2, color: theme.text, borderColor: theme.border }]}
              placeholder="شارك حالتك أو فكرة قصيرة مع أصدقائك..."
              placeholderTextColor={theme.muted}
              maxLength={60}
              value={noteDraft}
              onChangeText={setNoteDraft}
            />
            <View style={{ flexDirection: "row-reverse", gap: 8 }}>
              <TouchableOpacity
                style={{ flex: 1 }}
                onPress={() => {
                  setMyNote(noteDraft);
                  setNoteModal(false);
                }}
              >
                <LinearGradient colors={theme.btnGrad} style={styles.modalPrimaryBtn}>
                  <Text style={{ color: theme.btnText, fontWeight: "900" }}>مشاركة لـ 24 ساعة</Text>
                </LinearGradient>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalCancelBtn, { backgroundColor: theme.surface2 }]} onPress={() => setNoteModal(false)}>
                <Text style={{ color: theme.muted, fontWeight: "700" }}>إلغاء</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Reply to Friend 24h Note Modal */}
      <Modal visible={!!replyNote} transparent animationType="fade" onRequestClose={() => setReplyNote(null)}>
        <View style={styles.modalBackdrop}>
          {replyNote && (
            <View style={[styles.modalBox, { backgroundColor: theme.bgAlt, borderColor: theme.borderGlow }]}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>💬 ملاحظة {replyNote.userName}</Text>
              <View style={[styles.quotedNote, { backgroundColor: theme.surface2, borderColor: theme.border }]}>
                <Text style={{ color: theme.primary, fontSize: 14, fontWeight: "700", textAlign: "right" }}>"{replyNote.text}"</Text>
              </View>
              <TextInput
                style={[styles.modalInput, { backgroundColor: theme.surface2, color: theme.text, borderColor: theme.border }]}
                placeholder={`أرسل رداً إلى ${replyNote.userName}...`}
                placeholderTextColor={theme.muted}
                value={replyText}
                onChangeText={setReplyText}
              />
              <View style={{ flexDirection: "row-reverse", gap: 8 }}>
                <TouchableOpacity style={{ flex: 1 }} onPress={handleReplyToFriendNote}>
                  <LinearGradient colors={theme.btnGrad} style={styles.modalPrimaryBtn}>
                    <Text style={{ color: theme.btnText, fontWeight: "900" }}>إرسال الرد</Text>
                  </LinearGradient>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalCancelBtn, { backgroundColor: theme.surface2 }]} onPress={() => setReplyNote(null)}>
                  <Text style={{ color: theme.muted, fontWeight: "700" }}>إغلاق</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </Modal>

      {/* Real Friends & Add Friend Directory Modal */}
      <FriendsModal
        visible={friendsModalOpen}
        onClose={() => setFriendsModalOpen(false)}
        onStartChat={(user) => {
          const cid = startChatWithUser(user);
          setActiveChatId(cid);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  inboxHead: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  title: { fontSize: 21, fontWeight: "900" },
  addFriendBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 14,
  },
  notesWrap: { paddingVertical: 10, marginBottom: 6 },
  notesRow: { paddingHorizontal: 14, gap: 14 },
  noteItem: { alignItems: "center", width: 84 },
  noteBubble: {
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginBottom: -10,
    zIndex: 2,
    borderWidth: 1,
    minHeight: 32,
    justifyContent: "center",
    width: 82,
  },
  noteRing: {
    width: 66,
    height: 66,
    borderRadius: 24,
    padding: 2.5,
    alignItems: "center",
    justifyContent: "center",
  },
  noteAvatar: { width: 61, height: 61, borderRadius: 21 },
  noteAvatarFallback: { width: 61, height: 61, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  noteName: { fontSize: 11, fontWeight: "700", marginTop: 6 },
  threadCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    marginHorizontal: 14,
    marginBottom: 10,
    padding: 12,
    borderRadius: 22,
    borderWidth: 1,
  },
  threadAvatar: { width: 52, height: 52, borderRadius: 18 },
  threadAvatarFallback: { width: 52, height: 52, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  onlineDot: {
    position: "absolute",
    bottom: -1,
    right: -1,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    borderWidth: 2,
  },
  threadName: { fontWeight: "800", fontSize: 14.5 },
  unreadPill: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  chatHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  iconCircle: { width: 38, height: 38, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  chatAvatar: { width: 40, height: 40, borderRadius: 15, borderWidth: 1.5 },
  chatName: { fontWeight: "900", fontSize: 15 },
  bubble: {
    maxWidth: "82%",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 10,
  },
  bubbleMe: { alignSelf: "flex-end", borderBottomRightRadius: 6 },
  bubbleOther: { alignSelf: "flex-start", borderBottomLeftRadius: 6, borderWidth: 1 },
  chatImgBubble: { width: 210, height: 170, borderRadius: 14, marginBottom: 6 },
  quickChip: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, justifyContent: "center" },
  recBar: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginHorizontal: 14,
    marginBottom: 8,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  recDot: { width: 9, height: 9, borderRadius: 4.5 },
  inputBar: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 12,
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 26,
    borderWidth: 1,
  },
  circleBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  input: { flex: 1, fontSize: 14, textAlign: "right", paddingVertical: 6 },
  sendBtn: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.82)", justifyContent: "center", padding: 20 },
  modalBox: { borderRadius: 24, padding: 18, borderWidth: 1 },
  modalTitle: { fontSize: 16, fontWeight: "900", textAlign: "right", marginBottom: 12 },
  quotedNote: { borderRadius: 14, padding: 12, marginBottom: 12, borderWidth: 1 },
  modalInput: { borderRadius: 14, padding: 12, textAlign: "right", marginBottom: 12, borderWidth: 1 },
  modalPrimaryBtn: { borderRadius: 13, padding: 12, alignItems: "center" },
  modalCancelBtn: { borderRadius: 13, paddingHorizontal: 16, justifyContent: "center" },
});
