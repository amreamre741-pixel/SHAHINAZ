import React, { useState } from "react";
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { ResizeMode, Video } from "expo-av";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "../store/AppContext";
import { uploadMediaFile } from "../services/mediaUpload";
import AuroraBackground from "../components/AuroraBackground";

const BG_SWATCHES: { id: string; colors: [string, string]; label?: string }[] = [
  { id: "", colors: ["#161B2B", "#0E111C"], label: "عادي" },
  { id: "#D97706", colors: ["#F59E0B", "#78350F"] },
  { id: "#7C3AED", colors: ["#8B5CF6", "#312E81"] },
  { id: "#E11D48", colors: ["#FB7185", "#881337"] },
  { id: "#059669", colors: ["#10B981", "#064E3B"] },
  { id: "#0284C7", colors: ["#38BDF8", "#1E3A8A"] },
];

const QUICK_WILAYAS = ["الجزائر العاصمة", "وهران", "قسنطينة", "سطيف", "عنابة", "بجاية", "تلمسان", "غرداية"];
const QUICK_HASHTAGS = ["#SHAHINAZ", "#الجزائر", "#يوميات", "#توصيل_58_ولاية", "#ريلز", "#عروض"];

const AI_TEMPLATES = {
  product: (seed: string) =>
    `🔥 عرض حصري متوفر الآن! ${seed || "منتج أصلي بجودة عالية وسعر منافس"}\n🚚 التوصيل السريع متوفر لـ 58 ولاية 🇩🇿\n💵 الدفع عند الاستلام بكل أمان\n👇 اطلب الآن أو تواصل معنا في الرسائل!\n#الجزائر #تجارة #SHAHINAZ`,
  daily: (seed: string) =>
    `✨ ${seed || "لحظات جميلة تستحق المشاركة معكم اليوم"} 🤍\nما رأيكم أنتم؟ شاركوني في التعليقات 👇\n#SHAHINAZ #الجزائر #يوميات`,
  challenge: (seed: string) =>
    `🏆 مشاركتي في تحدي الأسبوع على SHAHINAZ! ${seed || "أجمل لقطة من ولايتي 🇩🇿📸"}\nادعموني بـ ❤️ ورأيكم في التعليقات!\n#تحدي_الأسبوع #الجزائر #SHAHINAZ`,
};

const STUDIO_FILTERS: { id: string; label: string; tint: string }[] = [
  { id: "none", label: "أصلي", tint: "transparent" },
  { id: "gold", label: "ذهبي ✨", tint: "rgba(245,158,11,0.22)" },
  { id: "cinema", label: "سينمائي 🎬", tint: "rgba(14,116,144,0.24)" },
  { id: "night", label: "ليلي 🌙", tint: "rgba(79,70,229,0.26)" },
  { id: "warm", label: "دافئ 🌅", tint: "rgba(244,63,94,0.20)" },
  { id: "mono", label: "كلاسيك 🎞️", tint: "rgba(15,23,42,0.42)" },
];

const STUDIO_STICKERS = ["🔥 حصري", "👑 VIP", "✨ SHAHINAZ", "🇩🇿 الجزائر", "❤️", "🎵 ريلز"];

export default function CreatePostScreen({ onDone }: { onDone: () => void }) {
  const { currentUser, token, theme, createPost, maintenanceMode, bannedWords, rolePermissions, aiDraftForPost, setAiDraftForPost } = useApp();
  const [content, setContent] = useState("");
  const [location, setLocation] = useState("");
  const [imageUri, setImageUri] = useState<string | undefined>(undefined);
  const [videoUri, setVideoUri] = useState<string | undefined>(undefined);
  const [bgColor, setBgColor] = useState("");
  const [studioFilter, setStudioFilter] = useState("none");
  const [studioSticker, setStudioSticker] = useState("");
  const [studioOverlayText, setStudioOverlayText] = useState("");
  const [showPoll, setShowPoll] = useState(false);
  const [showAI, setShowAI] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [opt1, setOpt1] = useState("");
  const [opt2, setOpt2] = useState("");
  const [opt3, setOpt3] = useState("");

  React.useEffect(() => {
    if (aiDraftForPost) {
      setContent(aiDraftForPost);
      setAiDraftForPost("");
    }
  }, [aiDraftForPost]);

  const activeSwatch = BG_SWATCHES.find((s) => s.id === bgColor) || BG_SWATCHES[0];
  const activeFilterObj = STUDIO_FILTERS.find((f) => f.id === studioFilter) || STUDIO_FILTERS[0];

  async function pickImage() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("الصلاحية مطلوبة", "يرجى السماح بالوصول إلى الصور لاختيار صورة.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.72,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      setImageUri(result.assets[0].uri);
      setVideoUri(undefined);
      setBgColor("");
    }
  }

  async function takeCameraPhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("صلاحية الكاميرا مطلوبة", "يرجى السماح بالوصول إلى الكاميرا لالتقاط صورة مباشرة.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.72,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      setImageUri(result.assets[0].uri);
      setVideoUri(undefined);
      setBgColor("");
    }
  }

  async function pickVideo() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("الصلاحية مطلوبة", "يرجى السماح بالوصول إلى الفيديوهات لاختيار فيديو.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      videoMaxDuration: 30,
      quality: 0.6,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      setVideoUri(result.assets[0].uri);
      setImageUri(undefined);
      setBgColor("");
    }
  }

  function appendHashtag(tag: string) {
    if (content.includes(tag)) return;
    setContent((prev) => (prev.trim() ? `${prev.trim()} ${tag}` : `${tag} `));
  }

  function applyAi(kind: "product" | "daily" | "challenge") {
    setContent(AI_TEMPLATES[kind](content.trim()));
    setShowAI(false);
  }

  async function handlePublish() {
    if (maintenanceMode) {
      Alert.alert("وضع الصيانة نشط ⚡", "النشر متوقف مؤقتاً من طرف الإدارة لإجراء تحديثات.");
      return;
    }
    const role = currentUser?.role || "USER";
    if (!rolePermissions[role]?.canPost) {
      Alert.alert("الصلاحيات", "صلاحية النشر غير مفعّلة لرتبتك الحالية من طرف الإدارة.");
      return;
    }
    if (!content.trim() && !imageUri && !videoUri) {
      Alert.alert("تنبيه", "اكتب شيئاً أو اختر صورة أو فيديو للنشر.");
      return;
    }
    const foundBanned = bannedWords.find((w) => content.toLowerCase().includes(w.toLowerCase()));
    if (foundBanned) {
      Alert.alert("فلتر الأمان التلقائي 🛡️", "يحتوي منشورك على كلمة محظورة من إدارة التطبيق. يرجى تعديل النص.");
      return;
    }

    setPublishing(true);
    try {
      const uploadImageUri = imageUri ? await uploadMediaFile(imageUri, "image/jpeg", token) : undefined;
      const uploadVideoUri = videoUri ? await uploadMediaFile(videoUri, "video/mp4", token) : undefined;

      const extraParts = [studioOverlayText.trim(), studioSticker].filter(Boolean);
      const finalContent = [content.trim(), ...extraParts].filter(Boolean).join("\n");

      createPost(
        finalContent,
        uploadImageUri,
        location,
        bgColor || undefined,
        showPoll ? [opt1, opt2, opt3] : undefined,
        uploadVideoUri
      );
      setContent("");
      setLocation("");
      setImageUri(undefined);
      setVideoUri(undefined);
      setBgColor("");
      setStudioFilter("none");
      setStudioSticker("");
      setStudioOverlayText("");
      setShowPoll(false);
      setOpt1("");
      setOpt2("");
      setOpt3("");
      onDone();
    } finally {
      setPublishing(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <AuroraBackground theme={theme} height={240} />
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headRow}>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={[styles.title, { color: theme.text }]}>استوديو الإبداع</Text>
            <Text style={{ color: theme.muted, fontSize: 11.5 }}>انشر صوراً، فيديوهات حقيقية، أو استطلاعات</Text>
          </View>
          <TouchableOpacity onPress={() => setShowAI((v) => !v)} activeOpacity={0.85}>
            <LinearGradient colors={theme.btnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.aiPill}>
              <Ionicons name="sparkles" size={14} color={theme.btnText} />
              <Text style={{ color: theme.btnText, fontSize: 12, fontWeight: "900" }}>مساعد AI</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {maintenanceMode && (
          <View style={[styles.warnBox, { backgroundColor: "rgba(245,158,11,0.14)", borderColor: theme.warn }]}>
            <Text style={{ color: theme.warn, fontSize: 12.5, fontWeight: "700", textAlign: "right" }}>
              ⚡ وضع الصيانة مُفعّل حالياً من طرف المطور — النشر متوقف مؤقتاً.
            </Text>
          </View>
        )}

        {showAI && (
          <View style={[styles.aiBox, { backgroundColor: theme.glass, borderColor: theme.borderGlow }]}>
            <Text style={[styles.aiTitle, { color: theme.primary }]}>✦ اختر قالباً ليجهّزه الذكاء الاصطناعي فوراً:</Text>
            <View style={styles.aiChips}>
              <TouchableOpacity style={[styles.aiChip, { backgroundColor: theme.surface2, borderColor: theme.border }]} onPress={() => applyAi("product")}>
                <Text style={{ color: theme.text, fontSize: 12, fontWeight: "700" }}>🛍️ إعلان 58 ولاية</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.aiChip, { backgroundColor: theme.surface2, borderColor: theme.border }]} onPress={() => applyAi("daily")}>
                <Text style={{ color: theme.text, fontSize: 12, fontWeight: "700" }}>✨ منشور يومي راقٍ</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.aiChip, { backgroundColor: theme.surface2, borderColor: theme.border }]} onPress={() => applyAi("challenge")}>
                <Text style={{ color: theme.text, fontSize: 12, fontWeight: "700" }}>🏆 تحدي الأسبوع</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <LinearGradient
          colors={bgColor ? activeSwatch.colors : [theme.surface, theme.surface]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.canvasCard,
            { borderColor: bgColor ? "rgba(255,255,255,0.22)" : theme.borderGlow },
          ]}
        >
          <TextInput
            style={[
              styles.textarea,
              { color: bgColor ? "#ffffff" : theme.text },
              bgColor ? { textAlign: "center", fontSize: 20, fontWeight: "900", minHeight: 190 } : null,
            ]}
            multiline
            maxLength={500}
            placeholder="شارك فكرتك، فيديوهاتك، أو منتجك المميز..."
            placeholderTextColor={bgColor ? "rgba(255,255,255,0.72)" : theme.muted}
            value={content}
            onChangeText={setContent}
          />
          <Text style={{ color: bgColor ? "rgba(255,255,255,0.7)" : theme.muted, fontSize: 10.5, fontWeight: "700", textAlign: "left", marginTop: 4 }}>
            {content.length} / 500
          </Text>
        </LinearGradient>

        {/* 1-Tap Viral Hashtag Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginBottom: 12 }}
          contentContainerStyle={{ gap: 7, paddingHorizontal: 2 }}
        >
          {QUICK_HASHTAGS.map((tag) => {
            const active = content.includes(tag);
            return (
              <TouchableOpacity
                key={tag}
                onPress={() => appendHashtag(tag)}
                style={{
                  paddingHorizontal: 11,
                  paddingVertical: 6,
                  borderRadius: 999,
                  backgroundColor: active ? theme.primarySoft : theme.surface,
                  borderWidth: 1,
                  borderColor: active ? theme.primary : theme.border,
                }}
              >
                <Text style={{ color: active ? theme.primary : theme.muted, fontSize: 11.5, fontWeight: "800" }}>
                  {tag}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {!imageUri && !videoUri && (
          <View style={[styles.swatchCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.muted, fontSize: 12, fontWeight: "700" }}>خلفية:</Text>
            <View style={{ flexDirection: "row-reverse", gap: 9, flexWrap: "wrap" }}>
              {BG_SWATCHES.map((s) => {
                const active = bgColor === s.id;
                return (
                  <TouchableOpacity
                    key={s.id || "none"}
                    onPress={() => setBgColor(s.id)}
                    style={[styles.swatchRing, { borderColor: active ? theme.primary : "transparent" }]}
                  >
                    <LinearGradient colors={s.colors} style={styles.swatchInner}>
                      {s.label && <Text style={{ color: theme.muted, fontSize: 9.5, fontWeight: "800" }}>{s.label}</Text>}
                    </LinearGradient>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Real Photo + Camera + Video + Poll Tools Row */}
        <View style={{ flexDirection: "row-reverse", gap: 7, marginBottom: 12 }}>
          <TouchableOpacity
            style={[styles.toolBtn, { backgroundColor: theme.surface, borderColor: imageUri ? theme.primary : theme.border }]}
            onPress={pickImage}
          >
            <Ionicons name="images-outline" size={16} color={imageUri ? theme.primary : theme.text} />
            <Text style={{ color: imageUri ? theme.primary : theme.text, fontWeight: "800", fontSize: 11.5 }}>معرض</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.toolBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
            onPress={takeCameraPhoto}
          >
            <Ionicons name="camera-outline" size={17} color={theme.text} />
            <Text style={{ color: theme.text, fontWeight: "800", fontSize: 11.5 }}>كاميرا</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.toolBtn, { backgroundColor: theme.surface, borderColor: videoUri ? theme.primary : theme.borderGlow }]}
            onPress={pickVideo}
          >
            <Ionicons name="videocam-outline" size={17} color={theme.primary} />
            <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 11.5 }}>🎬 فيديو</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.toolBtn, { backgroundColor: theme.surface, borderColor: showPoll ? theme.primary : theme.border }]}
            onPress={() => setShowPoll((v) => !v)}
          >
            <Ionicons name="bar-chart-outline" size={15} color={showPoll ? theme.primary : theme.text} />
            <Text style={{ color: showPoll ? theme.primary : theme.text, fontWeight: "800", fontSize: 11.5 }}>استطلاع</Text>
          </TouchableOpacity>
        </View>

        {showPoll && (
          <View style={[styles.pollCard, { backgroundColor: theme.surface, borderColor: theme.borderGlow }]}>
            <Text style={{ color: theme.primary, fontSize: 12, fontWeight: "800", textAlign: "right", marginBottom: 4 }}>
              🗳️ خيارات الاستطلاع التفاعلي
            </Text>
            <TextInput style={[styles.input, { backgroundColor: theme.surface2, color: theme.text, borderColor: theme.border }]} placeholder="الخيار الأول" placeholderTextColor={theme.muted} value={opt1} onChangeText={setOpt1} />
            <TextInput style={[styles.input, { backgroundColor: theme.surface2, color: theme.text, borderColor: theme.border }]} placeholder="الخيار الثاني" placeholderTextColor={theme.muted} value={opt2} onChangeText={setOpt2} />
            <TextInput style={[styles.input, { backgroundColor: theme.surface2, color: theme.text, borderColor: theme.border, marginBottom: 0 }]} placeholder="الخيار الثالث (اختياري)" placeholderTextColor={theme.muted} value={opt3} onChangeText={setOpt3} />
          </View>
        )}

        <View style={[styles.locInputWrap, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Ionicons name="location-outline" size={18} color={theme.primary} />
          <TextInput
            style={{ flex: 1, color: theme.text, textAlign: "right", paddingVertical: 12, fontSize: 13.5 }}
            placeholder="الولاية أو الموقع (مثال: وهران الباهية)"
            placeholderTextColor={theme.muted}
            value={location}
            onChangeText={setLocation}
          />
        </View>

        {/* 1-Tap Algerian Wilayas */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginTop: -4, marginBottom: 12 }}
          contentContainerStyle={{ gap: 7, paddingHorizontal: 2 }}
        >
          {QUICK_WILAYAS.map((w) => {
            const selected = location === w;
            return (
              <TouchableOpacity
                key={w}
                onPress={() => setLocation(selected ? "" : w)}
                style={{
                  paddingHorizontal: 11,
                  paddingVertical: 6,
                  borderRadius: 999,
                  backgroundColor: selected ? theme.primarySoft : theme.surface,
                  borderWidth: 1,
                  borderColor: selected ? theme.primary : theme.border,
                }}
              >
                <Text style={{ color: selected ? theme.primary : theme.muted, fontSize: 11, fontWeight: "800" }}>
                  📍 {w}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {(imageUri || videoUri) && (
          <View style={{ marginBottom: 12 }}>
            <View style={styles.previewWrap}>
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.preview} resizeMode="cover" />
              ) : (
                <Video
                  source={{ uri: videoUri! }}
                  style={styles.preview}
                  useNativeControls
                  resizeMode={ResizeMode.COVER}
                  isLooping
                />
              )}
              {activeFilterObj.id !== "none" && (
                <View
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFillObject, { backgroundColor: activeFilterObj.tint, borderRadius: 18 }]}
                />
              )}
              {!!studioSticker && (
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    top: 12,
                    left: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor: "rgba(0,0,0,0.68)",
                    borderWidth: 1,
                    borderColor: theme.primary,
                  }}
                >
                  <Text style={{ color: "#fff", fontSize: 12, fontWeight: "900" }}>{studioSticker}</Text>
                </View>
              )}
              {!!studioOverlayText.trim() && (
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    bottom: 14,
                    left: 14,
                    right: 14,
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 12,
                    backgroundColor: "rgba(0,0,0,0.62)",
                    alignItems: "center",
                  }}
                >
                  <Text style={{ color: "#fff", fontSize: 14, fontWeight: "900", textAlign: "center" }}>
                    {studioOverlayText}
                  </Text>
                </View>
              )}
              <TouchableOpacity
                style={styles.removeImgBtn}
                onPress={() => {
                  setImageUri(undefined);
                  setVideoUri(undefined);
                  setStudioFilter("none");
                  setStudioSticker("");
                  setStudioOverlayText("");
                }}
              >
                <Ionicons name="close" size={18} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Pro Studio Color Filters & Stickers */}
            <View style={{ backgroundColor: theme.surface, borderColor: theme.borderGlow, borderWidth: 1, borderRadius: 16, padding: 10, gap: 8 }}>
              <Text style={{ color: theme.primary, fontSize: 11.5, fontWeight: "900", textAlign: "right" }}>
                🎨 استوديو الفلاتر والملصقات الاحترافي
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {STUDIO_FILTERS.map((f) => {
                  const active = studioFilter === f.id;
                  return (
                    <TouchableOpacity
                      key={f.id}
                      onPress={() => setStudioFilter(f.id)}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 6,
                        borderRadius: 999,
                        backgroundColor: active ? theme.primarySoft : theme.surface2,
                        borderWidth: 1,
                        borderColor: active ? theme.primary : theme.border,
                      }}
                    >
                      <Text style={{ color: active ? theme.primary : theme.text, fontSize: 11, fontWeight: "800" }}>
                        {f.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {STUDIO_STICKERS.map((st) => {
                  const active = studioSticker === st;
                  return (
                    <TouchableOpacity
                      key={st}
                      onPress={() => setStudioSticker(active ? "" : st)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 999,
                        backgroundColor: active ? theme.primarySoft : theme.surface2,
                        borderWidth: 1,
                        borderColor: active ? theme.primary : theme.border,
                      }}
                    >
                      <Text style={{ color: active ? theme.primary : theme.muted, fontSize: 11, fontWeight: "800" }}>
                        {st}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              <TextInput
                style={{
                  backgroundColor: theme.surface2,
                  color: theme.text,
                  borderColor: theme.border,
                  borderWidth: 1,
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  fontSize: 12,
                  textAlign: "right",
                }}
                placeholder="✍️ أضف نصاً على الصورة/الفيديو (اختياري)..."
                placeholderTextColor={theme.muted}
                value={studioOverlayText}
                onChangeText={setStudioOverlayText}
                maxLength={60}
              />
            </View>
          </View>
        )}

        <TouchableOpacity activeOpacity={0.9} onPress={handlePublish} disabled={publishing} style={{ marginTop: 6 }}>
          <LinearGradient colors={theme.btnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.publishBtn}>
            {publishing ? (
              <ActivityIndicator color={theme.btnText} />
            ) : (
              <>
                <Ionicons name="paper-plane" size={18} color={theme.btnText} />
                <Text style={{ color: theme.btnText, fontSize: 15, fontWeight: "900" }}>
                  {videoUri ? "رفع ونشر الفيديو الآن 🎬" : "نشر الآن على SHAHINAZ"}
                </Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 14 },
  headRow: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  title: { fontSize: 22, fontWeight: "900" },
  aiPill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  warnBox: { borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 12 },
  aiBox: { borderWidth: 1, borderRadius: 20, padding: 14, marginBottom: 14, gap: 10 },
  aiTitle: { fontSize: 12.5, fontWeight: "800", textAlign: "right" },
  aiChips: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
  aiChip: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1 },
  canvasCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
    minHeight: 150,
    justifyContent: "center",
  },
  textarea: {
    minHeight: 120,
    fontSize: 15,
    lineHeight: 24,
    textAlign: "right",
    textAlignVertical: "top",
  },
  swatchCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    marginBottom: 12,
  },
  swatchRing: { width: 38, height: 38, borderRadius: 19, padding: 2.5, borderWidth: 2 },
  swatchInner: { flex: 1, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  toolBtn: {
    flex: 1,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 15,
    paddingVertical: 12,
    borderWidth: 1,
  },
  pollCard: { borderRadius: 20, padding: 14, borderWidth: 1, marginBottom: 12, gap: 8 },
  input: {
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingVertical: 10,
    textAlign: "right",
    borderWidth: 1,
    marginBottom: 4,
  },
  locInputWrap: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    borderRadius: 16,
    paddingHorizontal: 14,
    borderWidth: 1,
    marginBottom: 14,
  },
  previewWrap: { position: "relative", marginBottom: 14, borderRadius: 22, overflow: "hidden", backgroundColor: "#000" },
  preview: { width: "100%", height: 260, borderRadius: 22 },
  removeImgBtn: {
    position: "absolute",
    top: 10,
    left: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0,0,0,0.68)",
    alignItems: "center",
    justifyContent: "center",
  },
  publishBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 18,
    paddingVertical: 15,
  },
});
