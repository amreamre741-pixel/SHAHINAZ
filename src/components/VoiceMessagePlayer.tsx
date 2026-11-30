import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system";
import { Ionicons } from "@expo/vector-icons";

interface VoiceMessagePlayerProps {
  uri: string;
  durationSec?: number;
  accentColor: string;
  textColor: string;
}

const WAVE_BARS = [10, 18, 14, 24, 16, 22, 12, 20, 15, 23, 13, 19, 11];
const SPEEDS = [1, 1.5, 2] as const;

export default function VoiceMessagePlayer({
  uri,
  durationSec = 0,
  accentColor,
  textColor,
}: VoiceMessagePlayerProps) {
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [posSec, setPosSec] = useState(0);
  const [totalSec, setTotalSec] = useState(durationSec);
  const [speedIdx, setSpeedIdx] = useState(0);
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync().catch(() => {});
      }
    };
  }, []);

  async function resolvePlayableUri(raw: string): Promise<string> {
    if (raw.startsWith("data:audio")) {
      const b64 = raw.replace(/^data:[^;]+;base64,/, "");
      const outPath = `${FileSystem.cacheDirectory}voice_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.m4a`;
      await FileSystem.writeAsStringAsync(outPath, b64, { encoding: FileSystem.EncodingType.Base64 });
      return outPath;
    }
    return raw;
  }

  async function cycleSpeed() {
    const nextIdx = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(nextIdx);
    const rate = SPEEDS[nextIdx];
    if (soundRef.current) {
      await soundRef.current.setRateAsync(rate, true).catch(() => {});
    }
  }

  async function togglePlay() {
    try {
      if (playing && soundRef.current) {
        await soundRef.current.pauseAsync();
        setPlaying(false);
        return;
      }

      if (soundRef.current) {
        const status = await soundRef.current.getStatusAsync();
        if (status.isLoaded) {
          if (status.didJustFinish || (status.durationMillis && status.positionMillis >= status.durationMillis - 150)) {
            await soundRef.current.setPositionAsync(0);
          }
          await soundRef.current.setRateAsync(SPEEDS[speedIdx], true).catch(() => {});
          await soundRef.current.playAsync();
          setPlaying(true);
          return;
        }
      }

      setLoading(true);
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
      });

      const playableUri = await resolvePlayableUri(uri);
      const { sound } = await Audio.Sound.createAsync(
        { uri: playableUri },
        { shouldPlay: true, rate: SPEEDS[speedIdx], shouldCorrectPitch: true },
        (st) => {
          if (!st.isLoaded) return;
          setPosSec(Math.floor((st.positionMillis || 0) / 1000));
          if (st.durationMillis) {
            setTotalSec(Math.max(1, Math.round(st.durationMillis / 1000)));
          }
          if (st.didJustFinish) {
            setPlaying(false);
            setPosSec(0);
          }
        }
      );
      soundRef.current = sound;
      setPlaying(true);
    } catch {
      Alert.alert("تعذر التشغيل", "تعذر تشغيل هذه الرسالة الصوتية على جهازك.");
      setPlaying(false);
    } finally {
      setLoading(false);
    }
  }

  const displaySec = playing ? posSec : totalSec || durationSec;
  const mins = Math.floor(displaySec / 60);
  const secs = String(displaySec % 60).padStart(2, "0");
  const progressRatio = totalSec > 0 && playing ? Math.min(1, posSec / totalSec) : 0;
  const activeBarsCount = Math.round(progressRatio * WAVE_BARS.length);

  return (
    <View style={styles.wrap}>
      <TouchableOpacity style={[styles.playOrb, { backgroundColor: accentColor }]} activeOpacity={0.85} onPress={togglePlay}>
        {loading ? (
          <ActivityIndicator size="small" color="#090A0F" />
        ) : (
          <Ionicons name={playing ? "pause" : "play"} size={16} color="#090A0F" />
        )}
      </TouchableOpacity>

      <TouchableOpacity style={styles.waveRow} activeOpacity={0.85} onPress={togglePlay}>
        {WAVE_BARS.map((h, i) => (
          <View
            key={i}
            style={[
              styles.bar,
              {
                height: h,
                backgroundColor: i < activeBarsCount ? accentColor : textColor,
                opacity: i < activeBarsCount ? 1 : playing ? 0.55 : 0.45,
              },
            ]}
          />
        ))}
      </TouchableOpacity>

      <Text style={[styles.dur, { color: textColor }]}>
        {mins}:{secs}
      </Text>

      <TouchableOpacity
        onPress={cycleSpeed}
        style={[styles.speedPill, { borderColor: textColor }]}
        activeOpacity={0.8}
      >
        <Text style={[styles.speedTxt, { color: textColor }]}>{SPEEDS[speedIdx]}x</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    minWidth: 215,
    paddingVertical: 4,
  },
  playOrb: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  waveRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 26,
    gap: 2.5,
  },
  bar: {
    width: 3,
    borderRadius: 2,
  },
  dur: {
    fontSize: 11,
    fontWeight: "800",
    minWidth: 32,
    textAlign: "left",
  },
  speedPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
    opacity: 0.85,
  },
  speedTxt: {
    fontSize: 10,
    fontWeight: "900",
  },
});
