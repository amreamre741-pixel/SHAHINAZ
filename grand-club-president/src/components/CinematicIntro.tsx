import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  ImageBackground,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { L, useLocale } from "../i18n";

const STADIUM_HERO_IMG = require("../../assets/art/stadium_night.jpg");

const HYPE_LINES_AR = [
  "🇪🇺 5 دوريات أوروبية كبرى",
  "⭐ دوري أبطال أوروبا · ⚔️ كأس الرؤساء",
  "🔨 مزادات الأساطير · 🟡 الكرة الذهبية",
];

const HYPE_LINES_EN = [
  "🇪🇺 5 Major European Leagues",
  "⭐ Champions League · ⚔️ Presidents Cup",
  "🔨 Legend Auctions · 🟡 Ballon d'Or",
];

interface CinematicIntroProps {
  onFinish: () => void;
}

export default function CinematicIntro({ onFinish }: CinematicIntroProps) {
  const locale = useLocale();
  const finishedRef = useRef(false);

  const rootOpacity = useRef(new Animated.Value(1)).current;
  const bgScale = useRef(new Animated.Value(1)).current;
  const crestScale = useRef(new Animated.Value(0.45)).current;
  const crestOpacity = useRef(new Animated.Value(0)).current;
  const glowScale = useRef(new Animated.Value(0.85)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleY = useRef(new Animated.Value(28)).current;
  const lineScaleX = useRef(new Animated.Value(0)).current;
  const subOpacity = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  const [hypeIdx, setHypeIdx] = useState(0);

  const finishNow = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    Animated.timing(rootOpacity, {
      toValue: 0,
      duration: 420,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => onFinish());
  };

  useEffect(() => {
    // Slow cinematic Ken Burns zoom on stadium background
    Animated.timing(bgScale, {
      toValue: 1.15,
      duration: 4600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    // Pulsing golden halo behind crest
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowScale, {
          toValue: 1.18,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(glowScale, {
          toValue: 0.9,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Golden loading bar progress (0 -> 100% over 4.1s)
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 4100,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: false,
    }).start();

    // Staged choreography
    Animated.sequence([
      // Stage 1: Crest bursts in
      Animated.parallel([
        Animated.timing(crestOpacity, {
          toValue: 1,
          duration: 750,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(crestScale, {
          toValue: 1,
          friction: 5,
          tension: 55,
          useNativeDriver: true,
        }),
      ]),
      // Stage 2: Title slides up & gold line expands
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(titleY, {
          toValue: 0,
          duration: 650,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(lineScaleX, {
          toValue: 1,
          duration: 700,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      // Stage 3: Tagline appears
      Animated.timing(subOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
    ]).start();

    const t1 = setTimeout(() => setHypeIdx(1), 1650);
    const t2 = setTimeout(() => setHypeIdx(2), 3050);
    const tDone = setTimeout(() => finishNow(), 4350);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(tDone);
    };
  }, []);

  const barWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });
  const hypeLines = locale === "en" ? HYPE_LINES_EN : HYPE_LINES_AR;

  return (
    <Animated.View style={[styles.root, { opacity: rootOpacity }]}>
      <Animated.View style={[StyleSheet.absoluteFillObject, { transform: [{ scale: bgScale }] }]}>
        <ImageBackground source={STADIUM_HERO_IMG} style={styles.bg} resizeMode="cover" />
      </Animated.View>

      <LinearGradient
        colors={["rgba(3,6,14,0.82)", "rgba(7,12,24,0.72)", "rgba(3,6,14,0.96)"]}
        style={styles.overlay}
      >
        {/* Top Skip Button */}
        <TouchableOpacity onPress={finishNow} style={styles.skipBtn} activeOpacity={0.8}>
          <Text style={styles.skipTxt}>{L("تخطي ⏭", "Skip ⏭")}</Text>
        </TouchableOpacity>

        {/* Center Hero Choreography */}
        <View style={styles.center}>
          <View style={styles.crestWrap}>
            <Animated.View style={[styles.goldHalo, { transform: [{ scale: glowScale }] }]} />
            <Animated.View
              style={[
                styles.crestBadge,
                { opacity: crestOpacity, transform: [{ scale: crestScale }] },
              ]}
            >
              <Text style={styles.crestCrown}>👑</Text>
              <Text style={styles.crestTrophy}>🏆</Text>
            </Animated.View>
          </View>

          <Animated.View
            style={{
              alignItems: "center",
              opacity: titleOpacity,
              transform: [{ translateY: titleY }],
            }}
          >
            <Text style={styles.enTitle}>GRAND CLUB PRESIDENT</Text>
            <Text style={styles.arTitle}>{L("رئيس النادي الأعظم", "FOOTBALL EMPIRE SIMULATOR")}</Text>
          </Animated.View>

          <Animated.View style={[styles.goldLine, { transform: [{ scaleX: lineScaleX }] }]} />

          <Animated.View style={{ opacity: subOpacity, alignItems: "center", marginTop: 14 }}>
            <View style={styles.hypePill}>
              <Text style={styles.hypeTxt}>{hypeLines[hypeIdx]}</Text>
            </View>
            <Text style={styles.editionTxt}>CHAMPIONS EDITION · v20.7</Text>
          </Animated.View>
        </View>

        {/* Bottom Cinematic Progress Bar */}
        <View style={styles.bottomWrap}>
          <Text style={styles.loadingLbl}>
            {L("جارٍ تجهيز الملاعب والأندية...", "Preparing stadiums & clubs...")}
          </Text>
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, { width: barWidth }]} />
          </View>
        </View>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    backgroundColor: "#03060E",
  },
  bg: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  overlay: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 52,
    paddingBottom: 44,
  },
  skipBtn: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(15,23,42,0.75)",
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.45)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  skipTxt: {
    color: "#FDE68A",
    fontWeight: "900",
    fontSize: 12,
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  crestWrap: {
    width: 140,
    height: 140,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  goldHalo: {
    position: "absolute",
    width: 136,
    height: 136,
    borderRadius: 68,
    backgroundColor: "rgba(245,196,81,0.16)",
    borderWidth: 1.5,
    borderColor: "rgba(245,196,81,0.45)",
  },
  crestBadge: {
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: "rgba(15,23,42,0.92)",
    borderWidth: 2.5,
    borderColor: "#F5C451",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#F5C451",
    shadowOpacity: 0.65,
    shadowRadius: 18,
    elevation: 12,
  },
  crestCrown: {
    fontSize: 22,
    marginBottom: -4,
  },
  crestTrophy: {
    fontSize: 44,
  },
  enTitle: {
    color: "#F5C451",
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 3.5,
    marginBottom: 6,
  },
  arTitle: {
    color: "#F8FAFC",
    fontSize: 30,
    fontWeight: "900",
    textShadowColor: "rgba(245,196,81,0.45)",
    textShadowRadius: 14,
  },
  goldLine: {
    width: 170,
    height: 3,
    borderRadius: 2,
    backgroundColor: "#F5C451",
    marginTop: 14,
  },
  hypePill: {
    backgroundColor: "rgba(15,23,42,0.82)",
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.4)",
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 999,
  },
  hypeTxt: {
    color: "#E0F2FE",
    fontWeight: "900",
    fontSize: 13,
  },
  editionTxt: {
    color: "#94A3B8",
    fontWeight: "800",
    fontSize: 10.5,
    letterSpacing: 2,
    marginTop: 10,
  },
  bottomWrap: {
    gap: 8,
    alignItems: "center",
  },
  loadingLbl: {
    color: "#CBD5E1",
    fontWeight: "800",
    fontSize: 11.5,
  },
  progressTrack: {
    width: "100%",
    height: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.12)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#F5C451",
  },
});
