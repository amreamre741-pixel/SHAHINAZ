import React, { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "../store/AppContext";

export function InAppToast() {
  const { notifications, theme } = useApp();
  const [visibleItem, setVisibleItem] = useState<{ id: string; emoji: string; text: string } | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const primedRef = useRef(false);
  const translateY = useRef(new Animated.Value(-110)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (notifications.length === 0) return;

    // On initial hydration, record all existing notifications without popping a toast
    if (!primedRef.current) {
      primedRef.current = true;
      for (const n of notifications) seenIdsRef.current.add(n.id);
      return;
    }

    const latest = notifications[0];
    if (!latest || latest.read || seenIdsRef.current.has(latest.id)) return;
    seenIdsRef.current.add(latest.id);

    setVisibleItem({ id: latest.id, emoji: latest.emoji || "🔔", text: latest.text });
  }, [notifications]);

  useEffect(() => {
    if (!visibleItem) return;
    if (timerRef.current) clearTimeout(timerRef.current);

    Animated.parallel([
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, speed: 18, bounciness: 6 }),
      Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
    ]).start();

    timerRef.current = setTimeout(() => {
      dismiss();
    }, 3200);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [visibleItem?.id]);

  function dismiss() {
    Animated.parallel([
      Animated.timing(translateY, { toValue: -110, duration: 200, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start(() => setVisibleItem(null));
  }

  if (!visibleItem) return null;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.wrap, { transform: [{ translateY }], opacity }]}
    >
      <TouchableOpacity activeOpacity={0.92} onPress={dismiss}>
        <LinearGradient
          colors={[theme.bgAlt, theme.surface]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.pill, { borderColor: theme.borderGlow }]}
        >
          <View style={[styles.iconBox, { backgroundColor: theme.primarySoft }]}>
            <Text style={{ fontSize: 18 }}>{visibleItem.emoji}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.tag, { color: theme.primary }]}>إشعار فوري · SHAHINAZ</Text>
            <Text style={[styles.msg, { color: theme.text }]} numberOfLines={2}>
              {visibleItem.text}
            </Text>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 44,
    left: 14,
    right: 14,
    zIndex: 9999,
  },
  pill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 18,
    borderWidth: 1.2,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 10,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  tag: {
    fontSize: 10,
    fontWeight: "900",
    textAlign: "right",
    marginBottom: 2,
  },
  msg: {
    fontSize: 12.5,
    fontWeight: "700",
    textAlign: "right",
    lineHeight: 17,
  },
});
