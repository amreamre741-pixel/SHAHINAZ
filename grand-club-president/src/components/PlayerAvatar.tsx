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
  const [imgRatio, setImgRatio] = useState<number>(1.42); // height / width (Wikimedia portraits default ~1.42)

  useEffect(() => {
    return subscribePhotoSettings(() => {
      setEnabled(isRealPhotosEnabled());
    });
  }, []);

  useEffect(() => {
    setFailed(false);
    setImgRatio(1.42);
    if (!enabled) {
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
  const innerSize = Math.max(16, size - borderWidth * 2);

  // Top-anchored face framing for Wikimedia portrait photos (avoids cropping head and showing chest/torso)
  let imgStyle: any = { width: innerSize, height: innerSize };
  if (showReal) {
    if (imgRatio > 1.05) {
      const zoom = imgRatio >= 1.48 ? 1.24 : 1.12;
      const imgW = innerSize * zoom;
      const imgH = imgW * imgRatio;
      imgStyle = {
        position: "absolute",
        top: 0,
        left: -(imgW - innerSize) / 2,
        width: imgW,
        height: imgH,
      };
    } else if (imgRatio < 0.95) {
      const imgH = innerSize;
      const imgW = innerSize / Math.max(0.4, imgRatio);
      imgStyle = {
        position: "absolute",
        top: 0,
        left: -(imgW - innerSize) / 2,
        width: imgW,
        height: imgH,
      };
    }
  }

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
        onLoad={(e) => {
          if (!showReal) return;
          const src = e.nativeEvent?.source;
          if (src && src.width > 0 && src.height > 0) {
            setImgRatio(src.height / src.width);
          }
        }}
        onError={() => {
          if (showReal) setFailed(true);
        }}
        style={imgStyle}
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
