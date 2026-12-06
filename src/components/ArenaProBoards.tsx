import React from "react";
import RealLudoBoard from "./RealLudoBoard";
import RealDominoBoard from "./RealDominoBoard";
import RealBilliardsBoard from "./RealBilliardsBoard";

interface ProBoardProps {
  gameType: "ludo" | "domino" | "billiards";
  state: any;
  isHost: boolean;
  hostName?: string;
  guestName?: string;
  winnerPayout: number;
  theme: any;
  onMove: (payload: Record<string, any>) => void;
  onForfeit: () => void;
  onClose?: () => void;
}

export default function ArenaProBoards({
  gameType,
  state,
  isHost,
  hostName,
  guestName,
  winnerPayout,
  theme,
  onMove,
  onForfeit,
  onClose,
}: ProBoardProps) {
  const st = state || {};
  const myTurn = (isHost && st.turn === "host") || (!isHost && st.turn === "guest");

  // 0) 8-BALL BILLIARDS VIP (deterministic server physics + WebView 60fps canvas + SFX)
  if (gameType === "billiards") {
    return (
      <RealBilliardsBoard
        state={st}
        isHost={isHost}
        hostName={hostName}
        guestName={guestName}
        winnerPayout={winnerPayout}
        onMove={onMove}
        onForfeit={onForfeit}
        onClose={onClose}
      />
    );
  }

  // 1) REAL 15x15 CLASSIC LUDO (4 tokens each, 52-cell ring + home stretch)
  if (gameType === "ludo") {
    return (
      <RealLudoBoard
        hostTokens={Array.isArray(st.hostTokens) ? st.hostTokens : [0, 0, 0, 0]}
        guestTokens={Array.isArray(st.guestTokens) ? st.guestTokens : [0, 0, 0, 0]}
        turn={st.turn === "guest" ? "guest" : "host"}
        lastRoll={Number(st.lastRoll || 0)}
        rollReady={Boolean(st.rollReady)}
        lastLog={st.lastLog}
        isHost={isHost}
        theme={theme}
        hostLabel={isHost ? "أنت 🔴" : "المضيف 🔴"}
        guestLabel={!isHost ? "أنت 🟡" : "الضيف 🟡"}
        chat={Array.isArray(st.chat) ? st.chat : []}
        onSendChat={(text) => onMove({ action: "chat", text })}
        onRoll={() => onMove({ action: "roll" })}
        onMoveToken={(tokenIdx) => onMove({ action: "move", tokenIdx })}
        onForfeit={onForfeit}
      />
    );
  }

  // 2) REAL DOMINOES VIP (7 tiles each, felt table + pip dots + sound + chat)
  return (
    <RealDominoBoard
      myHand={st.myHand || []}
      oppCount={Number(st.oppCount ?? 7)}
      poolCount={Number(st.poolCount ?? 0)}
      chain={st.chain || []}
      leftEnd={Number(st.leftEnd ?? -1)}
      rightEnd={Number(st.rightEnd ?? -1)}
      myTurn={myTurn}
      isHost={isHost}
      oppLabel={isHost ? "الضيف" : "المضيف"}
      chat={Array.isArray(st.chat) ? st.chat : []}
      onPlayTile={(tileIdx, side) => onMove({ action: "play", tileIdx, side })}
      onDrawOrPass={() => onMove({ action: "draw" })}
      onSendChat={(text) => onMove({ action: "chat", text })}
      onExit={onForfeit}
      exitLabel="🏳️ انسحاب"
    />
  );
}
