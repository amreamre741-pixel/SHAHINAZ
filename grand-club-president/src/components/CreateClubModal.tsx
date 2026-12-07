import React, { useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import ClubCrest from "./ClubCrest";
import { LEAGUES } from "../data/leagues";
import type { CustomClubOptions } from "../engine/gameEngine";
import type { LeagueId } from "../types/game";

interface CreateClubModalProps {
  visible: boolean;
  onClose: () => void;
  onCreate: (opts: CustomClubOptions) => void;
}

const COLOR_KITS = [
  { name: "ملكي ذهبي", primary: "#1E3A8A", secondary: "#0F172A", accent: "#F5C451" },
  { name: "أحمر ناري", primary: "#DC2626", secondary: "#FFFFFF", accent: "#F5C451" },
  { name: "أخضر زمردي", primary: "#059669", secondary: "#FFFFFF", accent: "#FDE047" },
  { name: "سماوي فاتح", primary: "#0284C7", secondary: "#FFFFFF", accent: "#1E293B" },
  { name: "بنفسجي ملكي", primary: "#7C3AED", secondary: "#1E1B4B", accent: "#F5C451" },
  { name: "أسود وذهبي", primary: "#18181B", secondary: "#F5C451", accent: "#FFFFFF" },
  { name: "برتقالي طاحونة", primary: "#EA580C", secondary: "#1C1917", accent: "#FFFFFF" },
  { name: "أبيض ملكي", primary: "#FFFFFF", secondary: "#1E3A8A", accent: "#F5C451" },
];

const TIERS: { id: CustomClubOptions["tier"]; emoji: string; title: string; sub: string }[] = [
  { id: "underdog", emoji: "🌱", title: "صاعد طموح", sub: "€38M · OVR ~75" },
  { id: "contender", emoji: "⚡", title: "منافس قوي", sub: "€95M · OVR ~82" },
  { id: "billionaire", emoji: "👑", title: "مشروع ملياردير", sub: "€220M · OVR ~87" },
];

export default function CreateClubModal({
  visible,
  onClose,
  onCreate,
}: CreateClubModalProps) {
  const [nameAr, setNameAr] = useState("نادي المجد الملكي");
  const [shortName, setShortName] = useState("MJD");
  const [stadiumNameAr, setStadiumNameAr] = useState("أرينا المجد");
  const [leagueId, setLeagueId] = useState<LeagueId>("la_liga");
  const [kitIdx, setKitIdx] = useState(0);
  const [tier, setTier] = useState<CustomClubOptions["tier"]>("contender");

  const kit = COLOR_KITS[kitIdx];

  const handleSubmit = () => {
    onCreate({
      leagueId,
      nameAr: nameAr.trim() || "نادي المجد",
      shortName: (shortName.trim().toUpperCase() || "MJD").slice(0, 3),
      stadiumNameAr: stadiumNameAr.trim() || "أرينا المجد",
      primaryColor: kit.primary,
      secondaryColor: kit.secondary,
      accentColor: kit.accent,
      tier,
    });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <LinearGradient colors={["#0F172A", "#0B1222", "#070B14"]} style={styles.sheet}>
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeTxt}>✕</Text>
            </TouchableOpacity>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.title}>🏗️ أسّس ناديك الخاص</Text>
              <Text style={styles.sub}>صمّم الشعار والألوان والملعب وابدأ أسطورتك!</Text>
            </View>
          </View>

          <ScrollView contentContainerStyle={{ gap: 11, paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
            {/* Live Crest Preview */}
            <View style={styles.previewBox}>
              <ClubCrest
                clubId="custom_preview"
                shortName={(shortName.trim().toUpperCase() || "MJD").slice(0, 3)}
                primaryColor={kit.primary}
                secondaryColor={kit.secondary}
                accentColor={kit.accent}
                size={68}
              />
              <Text style={styles.previewName}>{nameAr.trim() || "نادي المجد"}</Text>
              <Text style={styles.previewSub}>🏟️ {stadiumNameAr.trim() || "أرينا المجد"}</Text>
            </View>

            {/* Name & Short Code */}
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ width: 92 }}>
                <Text style={styles.label}>الاختصار (3)</Text>
                <TextInput
                  value={shortName}
                  onChangeText={(v) => setShortName(v.slice(0, 3).toUpperCase())}
                  placeholder="MJD"
                  placeholderTextColor="#64748B"
                  style={[styles.input, { textAlign: "center" }]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>اسم النادي</Text>
                <TextInput
                  value={nameAr}
                  onChangeText={setNameAr}
                  placeholder="اكتب اسم ناديك..."
                  placeholderTextColor="#64748B"
                  style={styles.input}
                />
              </View>
            </View>

            {/* Stadium Name */}
            <View>
              <Text style={styles.label}>اسم الملعب</Text>
              <TextInput
                value={stadiumNameAr}
                onChangeText={setStadiumNameAr}
                placeholder="اكتب اسم ملعبك..."
                placeholderTextColor="#64748B"
                style={styles.input}
              />
            </View>

            {/* League Picker */}
            <View>
              <Text style={styles.label}>اختر الدوري</Text>
              <View style={styles.rowWrap}>
                {LEAGUES.map((lg) => {
                  const active = leagueId === lg.id;
                  return (
                    <TouchableOpacity
                      key={lg.id}
                      onPress={() => setLeagueId(lg.id)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipTxt, active && { color: "#090B10" }]}>
                        {lg.flag} {lg.shortAr}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Color Kit Swatches */}
            <View>
              <Text style={styles.label}>ألوان القميص والشعار</Text>
              <View style={styles.kitsGrid}>
                {COLOR_KITS.map((k, idx) => {
                  const active = kitIdx === idx;
                  return (
                    <TouchableOpacity
                      key={k.name}
                      onPress={() => setKitIdx(idx)}
                      style={[styles.kitBtn, active && styles.kitBtnActive]}
                    >
                      <View style={[styles.swatch, { backgroundColor: k.primary, borderColor: k.accent }]} />
                      <Text style={styles.kitTxt} numberOfLines={1}>{k.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Starting Challenge Tier */}
            <View>
              <Text style={styles.label}>مستوى بداية المشروع</Text>
              <View style={{ flexDirection: "row-reverse", gap: 6 }}>
                {TIERS.map((tr) => {
                  const active = tier === tr.id;
                  return (
                    <TouchableOpacity
                      key={tr.id}
                      onPress={() => setTier(tr.id)}
                      style={[styles.tierCard, active && styles.tierCardActive]}
                    >
                      <Text style={{ fontSize: 18 }}>{tr.emoji}</Text>
                      <Text style={[styles.tierTitle, active && { color: "#FDE68A" }]}>{tr.title}</Text>
                      <Text style={styles.tierSub}>{tr.sub}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          <TouchableOpacity activeOpacity={0.9} onPress={handleSubmit}>
            <LinearGradient colors={["#FDE047", "#F5C451", "#D97706"]} style={styles.submitBtn}>
              <Text style={styles.submitTxt}>🚀 تأسيس النادي وبدء المسيرة!</Text>
            </LinearGradient>
          </TouchableOpacity>
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(3,7,18,0.88)", justifyContent: "center", padding: 12 },
  sheet: {
    borderRadius: 22,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "#F5C451",
    maxHeight: "92%",
    gap: 10,
  },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.09)",
    alignItems: "center",
    justifyContent: "center",
  },
  closeTxt: { color: "#CBD5E1", fontWeight: "900", fontSize: 13 },
  title: { color: "#FDE68A", fontWeight: "900", fontSize: 16 },
  sub: { color: "#94A3B8", fontWeight: "700", fontSize: 11 },
  previewBox: {
    backgroundColor: "rgba(7,11,20,0.75)",
    borderRadius: 16,
    padding: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.28)",
    gap: 4,
  },
  previewName: { color: "#FFFFFF", fontWeight: "900", fontSize: 17 },
  previewSub: { color: "#94A3B8", fontWeight: "700", fontSize: 11 },
  label: { color: "#CBD5E1", fontWeight: "800", fontSize: 11, textAlign: "right", marginBottom: 4 },
  input: {
    backgroundColor: "rgba(7,11,20,0.88)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 13,
    textAlign: "right",
  },
  rowWrap: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: "rgba(30,41,59,0.85)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  chipActive: { backgroundColor: "#F5C451", borderColor: "#F5C451" },
  chipTxt: { color: "#CBD5E1", fontWeight: "900", fontSize: 11 },
  kitsGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 6,
  },
  kitBtn: {
    width: "24%",
    backgroundColor: "rgba(30,41,59,0.7)",
    borderRadius: 10,
    padding: 6,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 3,
  },
  kitBtnActive: { borderColor: "#F5C451", backgroundColor: "rgba(245,196,81,0.16)" },
  swatch: { width: 22, height: 22, borderRadius: 11, borderWidth: 2 },
  kitTxt: { color: "#E2E8F0", fontWeight: "800", fontSize: 9 },
  tierCard: {
    flex: 1,
    backgroundColor: "rgba(30,41,59,0.75)",
    borderRadius: 12,
    padding: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 2,
  },
  tierCardActive: { borderColor: "#F5C451", backgroundColor: "rgba(245,196,81,0.16)" },
  tierTitle: { color: "#FFFFFF", fontWeight: "900", fontSize: 11 },
  tierSub: { color: "#94A3B8", fontWeight: "700", fontSize: 9.5 },
  submitBtn: { borderRadius: 13, paddingVertical: 12, alignItems: "center" },
  submitTxt: { color: "#090B10", fontWeight: "900", fontSize: 14 },
});
