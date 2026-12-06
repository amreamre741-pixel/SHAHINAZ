import React from "react";
import { StyleSheet, View } from "react-native";

interface PlayerAvatarProps {
  name: string;
  nationality?: string;
  ovr: number;
  jerseyColor?: string;
  jerseyAccent?: string;
  size?: number;
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickSkinTone(nationality: string, h: number): string {
  const n = nationality || "";
  if (/(نيجيريا|السنغال|غانا|الكاميرون|كوت ديفوار|مالي|غينيا|أنغولا)/.test(n)) {
    const deep = ["#6F4229", "#5C3520", "#7D4E33"];
    return deep[h % deep.length];
  }
  if (/(البرازيل|كولومبيا|المغرب|مصر|الجزائر|تونس|السعودية|المكسيك|الأوروغواي|تشيلي|بيرو)/.test(n)) {
    const warm = ["#C68642", "#B57840", "#D49B6A", "#9E6338", "#DFB18B"];
    return warm[h % warm.length];
  }
  if (/(فرنسا|إنجلترا|هولندا|بلجيكا|البرتغال|إسبانيا|الولايات)/.test(n)) {
    const mix = ["#F1C27D", "#E0AC69", "#C68642", "#8D5524", "#F5CBA7"];
    return mix[h % mix.length];
  }
  if (/(اليابان|كوريا)/.test(n)) {
    const east = ["#F3CFA4", "#EBC194", "#F5D6B3"];
    return east[h % east.length];
  }
  const euro = ["#F5CBA7", "#F1C27D", "#E8B78E", "#E0AC69"];
  return euro[h % euro.length];
}

function pickHairColor(nationality: string, h: number): string {
  const n = nationality || "";
  if (/(النرويج|السويد|الدنمارك|ألمانيا|هولندا|إنجلترا|بلجيكا|بولندا)/.test(n)) {
    const colors = ["#261C15", "#4A321F", "#C29B48", "#8B5A2B", "#1A1614"];
    return colors[(h >> 3) % colors.length];
  }
  const dark = ["#141210", "#1E1815", "#2E2118", "#3B281B", "#101010"];
  return dark[(h >> 3) % dark.length];
}

export default function PlayerAvatar({
  name,
  nationality = "",
  ovr,
  jerseyColor = "#1D4ED8",
  jerseyAccent = "#F5C451",
  size = 46,
}: PlayerAvatarProps) {
  const h = hashStr(name);
  const skin = pickSkinTone(nationality, h);
  const hair = pickHairColor(nationality, h);
  const hasBeard = (h >> 5) % 3 === 0;
  const hairStyle = (h >> 7) % 3; // 0 = short fade, 1 = curly/afro top, 2 = swept

  const ringColor =
    ovr >= 90
      ? "#F5C451"
      : ovr >= 85
      ? "#FDE68A"
      : ovr >= 80
      ? "#38BDF8"
      : "rgba(148,163,184,0.45)";

  const headSize = size * 0.44;
  const bodyW = size * 0.72;
  const bodyH = size * 0.36;

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: ringColor,
          borderWidth: ovr >= 88 ? 2.2 : 1.5,
        },
      ]}
    >
      {/* Subtle Stadium Backdrop */}
      <View
        style={[
          styles.bgGlow,
          {
            backgroundColor: ovr >= 90 ? "rgba(245,196,81,0.22)" : "rgba(56,189,248,0.14)",
          },
        ]}
      />

      {/* Jersey Shoulders */}
      <View
        style={{
          position: "absolute",
          bottom: -size * 0.05,
          width: bodyW,
          height: bodyH,
          borderTopLeftRadius: bodyW * 0.45,
          borderTopRightRadius: bodyW * 0.45,
          backgroundColor: jerseyColor,
          alignItems: "center",
          borderTopWidth: 1.5,
          borderColor: jerseyAccent,
        }}
      >
        {/* V-Collar */}
        <View
          style={{
            width: size * 0.18,
            height: size * 0.09,
            borderBottomLeftRadius: size * 0.1,
            borderBottomRightRadius: size * 0.1,
            backgroundColor: skin,
          }}
        />
      </View>

      {/* Neck */}
      <View
        style={{
          position: "absolute",
          bottom: bodyH - size * 0.08,
          width: size * 0.15,
          height: size * 0.14,
          backgroundColor: skin,
          borderRadius: 4,
        }}
      />

      {/* Head */}
      <View
        style={{
          position: "absolute",
          top: size * 0.17,
          width: headSize,
          height: headSize * 1.08,
          borderRadius: headSize * 0.48,
          backgroundColor: skin,
          alignItems: "center",
          overflow: "hidden",
        }}
      >
        {/* Hair Top */}
        <View
          style={{
            width: "100%",
            height: hairStyle === 1 ? "40%" : hairStyle === 2 ? "34%" : "28%",
            backgroundColor: hair,
            borderBottomLeftRadius: hairStyle === 2 ? headSize * 0.3 : headSize * 0.14,
            borderBottomRightRadius: headSize * 0.14,
          }}
        />
        {/* Eyes */}
        <View
          style={{
            flexDirection: "row",
            gap: headSize * 0.22,
            marginTop: headSize * 0.14,
          }}
        >
          <View style={[styles.eye, { width: size * 0.055, height: size * 0.055 }]} />
          <View style={[styles.eye, { width: size * 0.055, height: size * 0.055 }]} />
        </View>
        {/* Beard / Jaw */}
        {hasBeard && (
          <View
            style={{
              position: "absolute",
              bottom: 0,
              width: "86%",
              height: "24%",
              backgroundColor: hair,
              opacity: 0.72,
              borderTopLeftRadius: headSize * 0.2,
              borderTopRightRadius: headSize * 0.2,
            }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    backgroundColor: "#0F172A",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  bgGlow: {
    ...StyleSheet.absoluteFillObject,
  },
  eye: {
    borderRadius: 99,
    backgroundColor: "#0F172A",
  },
});
