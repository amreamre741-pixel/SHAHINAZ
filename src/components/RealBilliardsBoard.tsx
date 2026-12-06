import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { buildBilliardsHtml } from "./billiardsHtml";

export interface RealBilliardsBoardProps {
  state: any;
  isHost: boolean;
  hostName?: string;
  guestName?: string;
  winnerPayout?: number;
  onMove: (payload: Record<string, any>) => void;
  onForfeit: () => void;
  onClose?: () => void;
}

export default function RealBilliardsBoard({
  state,
  isHost,
  hostName,
  guestName,
  winnerPayout,
  onMove,
  onForfeit,
  onClose,
}: RealBilliardsBoardProps) {
  const webRef = useRef<WebView>(null);
  const loadedRef = useRef(false);
  const initialStateRef = useRef(state);
  const latestStateRef = useRef(state);
  const lastSigRef = useRef<string>("");
  latestStateRef.current = state;

  const html = useMemo(
    () =>
      buildBilliardsHtml({
        mode: "online",
        isHost,
        hostName: hostName || "المضيف",
        guestName: guestName || "الضيف",
        winnerPayout: Number(winnerPayout || 0),
        initialState: initialStateRef.current,
      }),
    [isHost, hostName, guestName, winnerPayout],
  );

  const pushStateToWebView = useCallback((nextState: any) => {
    if (!loadedRef.current || !webRef.current || !nextState) return;
    try {
      const sig = JSON.stringify({
        seq: nextState.shotSeq ?? 0,
        t: nextState.turn ?? "",
        bih: Boolean(nextState.ballInHand),
        brk: Boolean(nextState.isBreak),
        hg: nextState.hostGroup ?? "",
        gg: nextState.guestGroup ?? "",
        log: nextState.lastLog ?? "",
        chatLen: Array.isArray(nextState.chat) ? nextState.chat.length : 0,
        balls: Array.isArray(nextState.balls)
          ? nextState.balls.map((b: any) => [b.id, b.x, b.y, b.pocketed ? 1 : 0])
          : [],
      });
      if (sig === lastSigRef.current) return;
      lastSigRef.current = sig;

      const encoded = JSON.stringify(nextState)
        .replace(/\u2028/g, "\\u2028")
        .replace(/\u2029/g, "\\u2029");
      webRef.current.injectJavaScript(
        `if (typeof window.applyServerState === "function") { window.applyServerState(${encoded}); } true;`,
      );
    } catch {
      // ignore injection serialization issues
    }
  }, []);

  useEffect(() => {
    pushStateToWebView(state);
  }, [state, pushStateToWebView]);

  const handleLoadEnd = useCallback(() => {
    loadedRef.current = true;
    lastSigRef.current = "";
    pushStateToWebView(latestStateRef.current);
  }, [pushStateToWebView]);

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data);
        if (!msg || typeof msg !== "object") return;
        if (msg.type === "SHOOT") {
          onMove({
            action: "shoot",
            angle: Number(msg.angle),
            power: Number(msg.power),
            spinX: Number(msg.spinX ?? 0),
            spinY: Number(msg.spinY ?? 0),
            cueX: typeof msg.cueX === "number" ? msg.cueX : undefined,
            cueY: typeof msg.cueY === "number" ? msg.cueY : undefined,
          });
        } else if (msg.type === "CHAT" && typeof msg.text === "string") {
          onMove({ action: "chat", text: msg.text });
        } else if (msg.type === "FORFEIT") {
          onForfeit();
        } else if (msg.type === "CLOSE") {
          if (onClose) onClose();
          else onForfeit();
        }
      } catch {
        // ignore malformed WebView payloads
      }
    },
    [onClose, onForfeit, onMove],
  );

  return (
    <View style={styles.root}>
      <WebView
        ref={webRef}
        originWhitelist={["*"]}
        source={{ html, baseUrl: "https://shahinaz.local" }}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        androidLayerType="hardware"
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        onLoadEnd={handleLoadEnd}
        onMessage={handleMessage}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: "100%",
    height: "100%",
    backgroundColor: "#06110d",
  },
  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
