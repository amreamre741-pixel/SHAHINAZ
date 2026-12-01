import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";

interface InAppWebStageModalProps {
  visible: boolean;
  url: string | null;
  onClose: () => void;
}

export default function InAppWebStageModal({ visible, url, onClose }: InAppWebStageModalProps) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!visible) {
      setReady(false);
      return;
    }
    let active = true;
    (async () => {
      if (Platform.OS === "android") {
        try {
          await PermissionsAndroid.requestMultiple([
            PermissionsAndroid.PERMISSIONS.CAMERA,
            PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          ]);
        } catch {
          // ignore
        }
      }
      if (active) setReady(true);
    })();
    return () => {
      active = false;
    };
  }, [visible, url]);

  if (!visible || !url) return null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        {!ready ? (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color="#F5C451" />
            <Text style={styles.loaderText}>جاري تجهيز الكاميرا والصوت...</Text>
          </View>
        ) : (
          <WebView
            source={{ uri: url }}
            style={styles.webview}
            javaScriptEnabled
            domStorageEnabled
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            mediaCapturePermissionGrantType="grant"
            androidLayerType="hardware"
            mixedContentMode="always"
            startInLoadingState
            renderLoading={() => (
              <View style={styles.loaderOverlay}>
                <ActivityIndicator size="large" color="#F5C451" />
              </View>
            )}
          />
        )}

        <TouchableOpacity onPress={onClose} style={styles.backBtn} activeOpacity={0.85}>
          <Ionicons name="close" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  webview: { flex: 1, backgroundColor: "#000" },
  loader: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: "#07070c" },
  loaderText: { color: "#e2e8f0", fontSize: 14, fontWeight: "800" },
  loaderOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#07070c",
    alignItems: "center",
    justifyContent: "center",
  },
  backBtn: {
    position: "absolute",
    top: Platform.OS === "ios" ? 50 : 14,
    left: 14,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 50,
  },
});
