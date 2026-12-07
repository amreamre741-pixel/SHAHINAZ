import React, { useEffect, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import {
  fetchRealPlayerPhoto,
  getBundledPortrait,
  getCachedRealPhoto,
  hasRealPhotoMapping,
  isRealPhotosEnabled,
  subscribePhotoSettings,
  WIKI_HEADERS,
} from "../utils/playerPhotos";

interface PlayerAvatarProps {
  name: string;
  nationality?: string;
  ovr: number;
  jerseyColor?: string;
  jerseyAccent?: string;
  size?: number;
}

export default function PlayerAvatar({
  name,
  nationality = "",
  ovr,
  jerseyColor = "#1D4ED8",
  jerseyAccent = "#F5C451",
  size = 44,
}: PlayerAvatarProps) {
  const [enabled, setEnabled] = useState(isRealPhotosEnabled());
  const [realUrl, setRealUrl] = useState<string | null>(() =>
    isRealPhotosEnabled() ? getCachedRealPhoto(name) ?? null : null
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    return subscribePhotoSettings(() => {
      setEnabled(isRealPhotosEnabled());
    });
  }, []);

  useEffect(() => {
    setFailed(false);
    if (!enabled || !hasRealPhotoMapping(name)) {
      setRealUrl(null);
      return;
    }
    const cached = getCachedRealPhoto(name);
    if (cached !== undefined) {
      setRealUrl(cached);
      return;
    }
    let alive = true;
    fetchRealPlayerPhoto(name).then((url) => {
      if (alive) setRealUrl(url);
    });
    return () => {
      alive = false;
    };
  }, [name, enabled]);

  const fallbackPortrait = getBundledPortrait(name, nationality);
  const showReal = Boolean(enabled && realUrl && !failed);
  const borderColor =
    ovr >= 90
      ? "#F5C451"
      : ovr >= 85
      ? jerseyAccent || "#F5C451"
      : jerseyColor || "#38BDF8";
  const borderWidth = size >= 64 ? 2.5 : 1.6;

  return (
    <View
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor,
          borderWidth,
        },
      ]}
    >
      <Image
        source={
          showReal
            ? { uri: realUrl!, headers: { "User-Agent": WIKI_HEADERS["User-Agent"] } }
            : fallbackPortrait
        }
        onError={() => {
          if (showReal) setFailed(true);
        }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        resizeMode="cover"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: "hidden",
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
  },
});
