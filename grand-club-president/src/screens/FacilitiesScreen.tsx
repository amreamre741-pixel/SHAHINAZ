import React, { useState } from "react";
import { ImageBackground, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  formatMoneyM,
  getAvailableSponsorOffers,
  getFacilityUpgradeCostM,
  MAX_FACILITY_LEVEL,
} from "../engine/gameEngine";
import { L, t, useLocale } from "../i18n";
import type { CareerState, FacilityLevels } from "../types/game";

const FACILITY_ART: Record<keyof FacilityLevels, number> = {
  stadium: require("../../assets/art/stadium_night.jpg"),
  training: require("../../assets/art/training_complex.jpg"),
  youth: require("../../assets/art/youth_academy.jpg"),
  medical: require("../../assets/art/medical_lab.jpg"),
  marketing: require("../../assets/art/commercial_plaza.jpg"),
};

interface FacilitiesScreenProps {
  career: CareerState;
  onUpgrade: (key: keyof FacilityLevels) => void;
  onRenameStadium: (newName: string) => void;
  onSignSponsor: (offerId: string) => void;
}

const ITEMS: { key: keyof FacilityLevels; emoji: string }[] = [
  { key: "stadium", emoji: "🏟️" },
  { key: "training", emoji: "🏋️" },
  { key: "youth", emoji: "🌱" },
  { key: "medical", emoji: "🏥" },
  { key: "marketing", emoji: "📣" },
];

export default function FacilitiesScreen({
  career,
  onUpgrade,
  onRenameStadium,
  onSignSponsor,
}: FacilitiesScreenProps) {
  useLocale();
  const club = career.clubs.find((c) => c.id === career.userClubId)!;
  const [renameOpen, setRenameOpen] = useState(false);
  const [draftName, setDraftName] = useState(club.stadiumNameAr);
  const sponsorOffers = getAvailableSponsorOffers(career);

  return (
    <>
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Stadium Executive Visual Hero Card */}
      <ImageBackground
        source={FACILITY_ART.stadium}
        style={[styles.headerCard, { padding: 0, overflow: "hidden" }]}
        imageStyle={{ borderRadius: 18 }}
        resizeMode="cover"
      >
        <LinearGradient
          colors={["rgba(7,11,20,0.45)", "rgba(7,11,20,0.88)"]}
          style={{ padding: 14, gap: 6 }}
        >
          <View style={styles.headerTop}>
            <TouchableOpacity
              onPress={() => {
                setDraftName(club.stadiumNameAr);
                setRenameOpen(true);
              }}
              style={styles.renameBtn}
            >
              <Text style={styles.renameBtnTxt}>{L("✏️ تسمية الملعب", "✏️ Rename Stadium")}</Text>
            </TouchableOpacity>
            <View style={{ flex: 1, alignItems: "flex-end" }}>
              <Text style={styles.headerTitle}>🏟️ {club.stadiumNameAr}</Text>
              <Text style={styles.headerSub}>
                {L("السعة:", "Capacity:")} {club.stadiumCapacity.toLocaleString("en-US")} / 120,000 {L("متفرج", "seats")}
              </Text>
              <Text style={styles.headerBudget}>{L("الميزانية:", "Budget:")} {formatMoneyM(club.budgetM)}</Text>
            </View>
          </View>
        </LinearGradient>
      </ImageBackground>

      {/* Facilities (1..15 Legendary Tiers) with AAA Visual Art Banners */}
      {ITEMS.map((item) => {
        const lvl = club.facilities[item.key];
        const max = lvl >= MAX_FACILITY_LEVEL;
        const isLegTier = lvl >= 10;
        const cost = getFacilityUpgradeCostM(item.key, lvl);
        const canAfford = !max && club.budgetM >= cost;
        const meta = t.facilities[item.key];

        return (
          <ImageBackground
            key={item.key}
            source={FACILITY_ART[item.key]}
            style={[styles.card, isLegTier && styles.cardLeg, { padding: 0, overflow: "hidden" }]}
            imageStyle={{ borderRadius: 15 }}
            resizeMode="cover"
          >
            <LinearGradient
              colors={["rgba(8,13,24,0.62)", "rgba(8,13,24,0.92)"]}
              style={{ padding: 13, gap: 7 }}
            >
              <View style={styles.topRow}>
                <TouchableOpacity
                  disabled={!canAfford}
                  onPress={() => onUpgrade(item.key)}
                  style={[
                    styles.upBtn,
                    isLegTier && !max && styles.upBtnLeg,
                    max && styles.upBtnMax,
                    !canAfford && !max && styles.upBtnDisabled,
                  ]}
                >
                  <Text
                    style={[
                      styles.upBtnText,
                      max && { color: "#FDE68A" },
                      !canAfford && !max && { color: "#64748B" },
                    ]}
                  >
                    {max ? L("الأسطوري ★", "MAX ★") : `${L("تطوير", "Upgrade")} ${formatMoneyM(cost)}`}
                  </Text>
                </TouchableOpacity>

                <View style={{ flex: 1, alignItems: "flex-end", marginRight: 10 }}>
                  <Text style={styles.title}>
                    {item.emoji} {meta.name}
                  </Text>
                  <Text style={[styles.lvlTag, isLegTier && { color: "#F5C451" }]}>
                    {isLegTier ? L("👑 أسطوري · ", "👑 Legendary · ") : ""}{L("المستوى", "Level")} {lvl} / {MAX_FACILITY_LEVEL}
                  </Text>
                </View>
              </View>

              <Text style={styles.desc}>{meta.desc}</Text>

              {/* Level Progress Bar */}
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${Math.min(100, Math.round((lvl / MAX_FACILITY_LEVEL) * 100))}%`,
                      backgroundColor: isLegTier ? "#38BDF8" : "#F5C451",
                    },
                  ]}
                />
              </View>
            </LinearGradient>
          </ImageBackground>
        );
      })}

      {/* 3 Competing World Sponsor Offers */}
      <View style={styles.sponsorSection}>
        <Text style={styles.secTitle}>{L("🤝 عروض الرعاية العالمية (اختر راعيك)", "🤝 Global Sponsor Offers")}</Text>
        <Text style={styles.secSub}>
          {L("الراعي الحالي:", "Current Sponsor:")} {career.sponsor.name} ({formatMoneyM(career.sponsor.weeklyIncomeM)}/{L("أسبوع", "wk")} · {L("مكافأة الدوري", "Title Bonus")} {formatMoneyM(career.sponsor.titleBonusM)})
        </Text>
        {sponsorOffers.map((off) => {
          const isCurrent = career.sponsor.name === off.name;
          return (
            <View key={off.id} style={[styles.spCard, isCurrent && styles.spCardActive]}>
              <TouchableOpacity
                disabled={isCurrent}
                onPress={() => onSignSponsor(off.id)}
                style={[styles.spBtn, isCurrent && styles.spBtnCurrent]}
              >
                <Text style={[styles.spBtnTxt, isCurrent && { color: "#34D399" }]}>
                  {isCurrent ? L("✅ الحالي", "✅ Active") : `${L("توقيع", "Sign")} (+${formatMoneyM(off.signingBonusM)})`}
                </Text>
              </TouchableOpacity>

              <View style={{ flex: 1, alignItems: "flex-end", marginLeft: 10 }}>
                <Text style={styles.spName}>{off.name}</Text>
                <Text style={styles.spTag}>{off.tagAr}</Text>
                <Text style={styles.spMeta}>
                  {L("أسبوعي:", "Weekly:")} {formatMoneyM(off.weeklyIncomeM)} · {L("لقب الدوري:", "League Title:")} {formatMoneyM(off.titleBonusM)}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>

    {/* Rename Stadium Modal */}
    <Modal visible={renameOpen} transparent animationType="fade" onRequestClose={() => setRenameOpen(false)}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>{L("🏟️ تسمية ملعبك الخاص", "🏟️ Rename Your Stadium")}</Text>
          <TextInput
            value={draftName}
            onChangeText={setDraftName}
            placeholder={L("اكتب اسم الملعب الجديد...", "Enter new stadium name...")}
            placeholderTextColor="#64748B"
            style={styles.modalInput}
          />
          <TouchableOpacity
            onPress={() => {
              onRenameStadium(draftName);
              setRenameOpen(false);
            }}
            style={styles.modalSaveBtn}
          >
            <Text style={styles.modalSaveTxt}>{L("حفظ الاسم الجديد ✅", "Save Stadium Name ✅")}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setRenameOpen(false)} style={{ paddingVertical: 6, alignItems: "center" }}>
            <Text style={{ color: "#94A3B8", fontWeight: "800", fontSize: 12 }}>{L("إلغاء", "Cancel")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 12, gap: 10, paddingBottom: 28 },
  headerCard: {
    borderRadius: 16,
    padding: 13,
    borderWidth: 1.3,
    borderColor: "rgba(245,196,81,0.45)",
  },
  headerTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  renameBtn: {
    backgroundColor: "rgba(56,189,248,0.18)",
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.5)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  renameBtnTxt: { color: "#7DD3FC", fontWeight: "900", fontSize: 11 },
  headerTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 16 },
  headerSub: { color: "#CBD5E1", fontWeight: "700", fontSize: 11.5, marginTop: 2 },
  headerBudget: { color: "#34D399", fontWeight: "900", fontSize: 12, marginTop: 2 },
  card: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 8,
  },
  cardLeg: { borderColor: "rgba(56,189,248,0.45)" },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { color: "#FFFFFF", fontWeight: "900", fontSize: 14.5 },
  lvlTag: { color: "#34D399", fontWeight: "800", fontSize: 11.5, marginTop: 2 },
  desc: { color: "#94A3B8", fontWeight: "600", fontSize: 11.5, textAlign: "right", lineHeight: 17 },
  barTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)",
    overflow: "hidden",
  },
  barFill: { height: "100%", backgroundColor: "#F5C451", borderRadius: 999 },
  upBtn: {
    backgroundColor: "#F5C451",
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  upBtnLeg: { backgroundColor: "#38BDF8" },
  upBtnMax: {
    backgroundColor: "rgba(245,196,81,0.14)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.4)",
  },
  upBtnDisabled: {
    backgroundColor: "rgba(30,41,59,0.8)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.2)",
  },
  upBtnText: { color: "#090B10", fontWeight: "900", fontSize: 11 },
  sponsorSection: {
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.3)",
    gap: 8,
    marginTop: 4,
  },
  secTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 13.5, textAlign: "right" },
  secSub: { color: "#94A3B8", fontWeight: "700", fontSize: 10.5, textAlign: "right" },
  spCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(7,11,20,0.72)",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  spCardActive: { borderColor: "#34D399" },
  spName: { color: "#FFFFFF", fontWeight: "900", fontSize: 13 },
  spTag: { color: "#F5C451", fontWeight: "800", fontSize: 10, marginTop: 1 },
  spMeta: { color: "#94A3B8", fontWeight: "700", fontSize: 10, marginTop: 2 },
  spBtn: { backgroundColor: "#34D399", borderRadius: 9, paddingHorizontal: 10, paddingVertical: 8 },
  spBtnCurrent: {
    backgroundColor: "rgba(52,211,153,0.14)",
    borderWidth: 1,
    borderColor: "rgba(52,211,153,0.5)",
  },
  spBtnTxt: { color: "#052E16", fontWeight: "900", fontSize: 10.5 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.78)", justifyContent: "center", padding: 20 },
  modalCard: {
    backgroundColor: "#0F172A",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#F5C451",
    gap: 10,
  },
  modalTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 16, textAlign: "center" },
  modalInput: {
    backgroundColor: "rgba(7,11,20,0.9)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 13.5,
    textAlign: "right",
  },
  modalSaveBtn: { backgroundColor: "#F5C451", borderRadius: 11, paddingVertical: 11, alignItems: "center" },
  modalSaveTxt: { color: "#090B10", fontWeight: "900", fontSize: 13.5 },
});
