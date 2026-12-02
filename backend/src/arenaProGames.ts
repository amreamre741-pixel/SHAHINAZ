export type ProGameType = "ludo" | "domino" | "battleship" | "checkers" | "math";

export function isProGame(t: string): t is ProGameType {
  return t === "ludo" || t === "domino" || t === "battleship" || t === "checkers" || t === "math";
}

function makeMathQuestions() {
  const qs: { q: string; options: number[]; answer: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const op = i % 3;
    let a = 0, b = 0, ans = 0, sym = "+";
    if (op === 0) {
      a = 12 + Math.floor(Math.random() * 35);
      b = 8 + Math.floor(Math.random() * 30);
      ans = a + b;
      sym = "+";
    } else if (op === 1) {
      a = 25 + Math.floor(Math.random() * 45);
      b = 6 + Math.floor(Math.random() * 20);
      ans = a - b;
      sym = "-";
    } else {
      a = 3 + Math.floor(Math.random() * 9);
      b = 3 + Math.floor(Math.random() * 9);
      ans = a * b;
      sym = "×";
    }
    const optsSet = new Set<number>([ans]);
    while (optsSet.size < 4) {
      const delta = (Math.floor(Math.random() * 9) - 4) || 2;
      const cand = Math.max(1, ans + delta);
      optsSet.add(cand);
    }
    const options = Array.from(optsSet).sort(() => Math.random() - 0.5);
    qs.push({ q: `${a} ${sym} ${b} = ؟`, options, answer: options.indexOf(ans) });
  }
  return qs;
}

function makeCheckersBoard() {
  // 6x6 board (36 cells): rows 0-1 guest ('g'), rows 4-5 host ('h') on dark squares ((r+c)%2===1)
  const b = Array(36).fill("");
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 2) b[r * 6 + c] = "g";
        else if (r > 3) b[r * 6 + c] = "h";
      }
    }
  }
  return b;
}

export function buildProInitialState(gameType: ProGameType) {
  if (gameType === "ludo") {
    return {
      hostTokens: [0, 0, 0, 0], // 0 = base, 1..51 = main track, 52..56 = home stretch, 57 = finished
      guestTokens: [0, 0, 0, 0],
      turn: "host",
      lastRoll: 0,
      rollReady: false,
      sixStreak: 0,
      chat: [] as { id: string; isHost: boolean; text: string; ts: number }[],
      lastLog: "اضغط 🎲 لرمي النرد! (تحتاج 6 لإخراج حجر من القاعدة)",
    };
  }
  if (gameType === "domino") {
    const tiles: [number, number][] = [];
    for (let i = 0; i <= 6; i++) {
      for (let j = i; j <= 6; j++) tiles.push([i, j]);
    }
    tiles.sort(() => Math.random() - 0.5);
    return {
      hostHand: tiles.slice(0, 7),
      guestHand: tiles.slice(7, 14),
      pool: tiles.slice(14),
      chain: [] as [number, number][],
      leftEnd: -1,
      rightEnd: -1,
      turn: "host",
      consecutivePasses: 0,
      chat: [] as { id: string; isHost: boolean; text: string; ts: number }[],
    };
  }
  if (gameType === "battleship") {
    const pickShips = () =>
      Array.from({ length: 25 }, (_, i) => i)
        .sort(() => Math.random() - 0.5)
        .slice(0, 4);
    return {
      hostShips: pickShips(),
      guestShips: pickShips(),
      hostShots: [] as number[], // cells host fired at on guest board
      guestShots: [] as number[], // cells guest fired at on host board
      hostHits: 0,
      guestHits: 0,
      turn: "host",
    };
  }
  if (gameType === "checkers") {
    return {
      board: makeCheckersBoard(),
      turn: "host",
      lastMove: null as { from: number; to: number } | null,
    };
  }
  // math
  return {
    questions: makeMathQuestions(),
    hostDone: false,
    guestDone: false,
    hostScore: 0,
    guestScore: 0,
    hostTimeMs: 0,
    guestTimeMs: 0,
  };
}

export function sanitizeProState(gameType: ProGameType, safeState: any, isHost: boolean, status: string) {
  if (gameType === "domino" && status === "PLAYING") {
    safeState.myHand = isHost ? safeState.hostHand : safeState.guestHand;
    safeState.oppCount = isHost ? (safeState.guestHand?.length || 0) : (safeState.hostHand?.length || 0);
    safeState.poolCount = safeState.pool?.length || 0;
    delete safeState.hostHand;
    delete safeState.guestHand;
    delete safeState.pool;
  }
  if (gameType === "battleship" && status === "PLAYING") {
    safeState.myShips = isHost ? safeState.hostShips : safeState.guestShips;
    // Only reveal hit ships on opponent's grid
    const oppShips: number[] = isHost ? safeState.guestShips || [] : safeState.hostShips || [];
    const myShots: number[] = isHost ? safeState.hostShots || [] : safeState.guestShots || [];
    safeState.oppRevealedHits = myShots.filter((c) => oppShips.includes(c));
    delete safeState.hostShips;
    delete safeState.guestShips;
  }
  if (gameType === "math" && status === "PLAYING" && Array.isArray(safeState.questions)) {
    safeState.questions = safeState.questions.map((q: any) => ({ q: q.q, options: q.options }));
  }
}

export function applyProMove(
  gameType: ProGameType,
  state: any,
  body: any,
  isHost: boolean,
  hostId: string,
  guestId: string
): { error?: string; winner?: string | "DRAW" | null } {
  const expectedTurn = isHost ? "host" : "guest";

  if (gameType === "ludo") {
    const action = String(body?.action || "roll");
    if (action === "chat") {
      const text = String(body?.text || "").trim().slice(0, 140);
      if (!text) return { error: "اكتب رسالة أولاً" };
      const list = Array.isArray(state.chat) ? state.chat : [];
      list.push({
        id: `lc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        isHost,
        text,
        ts: Date.now(),
      });
      state.chat = list.slice(-30);
      return { winner: null };
    }
    if (state.turn !== expectedTurn) return { error: "ليس دورك الآن!" };
    const myTokens: number[] = isHost ? state.hostTokens : state.guestTokens;
    const oppTokens: number[] = isHost ? state.guestTokens : state.hostTokens;
    const myOffset = isHost ? 0 : 26;
    const oppOffset = isHost ? 26 : 0;
    const SAFE_GLOBAL = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

    const canTokenMove = (pos: number, roll: number) => {
      if (pos === 57) return false;
      if (pos === 0) return roll === 6;
      return pos + roll <= 57;
    };

    if (action === "roll") {
      if (state.rollReady) return { error: "لقد رميت النرد بالفعل — حرّك أحد أحجارك!" };
      const roll = Math.floor(1 + Math.random() * 6);
      state.lastRoll = roll;
      if (roll === 6) {
        state.sixStreak = (state.sixStreak || 0) + 1;
        if (state.sixStreak >= 3) {
          state.sixStreak = 0;
          state.rollReady = false;
          state.turn = isHost ? "guest" : "host";
          state.lastLog = "🎲 ثلاث ستات متتالية! انتقل الدور للخصم";
          return { winner: null };
        }
      } else {
        state.sixStreak = 0;
      }

      const canMove = myTokens.some((pos) => canTokenMove(pos, roll));
      if (!canMove) {
        state.rollReady = false;
        state.sixStreak = 0;
        state.turn = isHost ? "guest" : "host";
        state.lastLog = `🎲 نرد ${roll} — لا توجد حركة متاحة، انتقل الدور!`;
      } else {
        state.rollReady = true;
        state.lastLog = `🎲 ظهر الرقم ${roll} — اضغط على الحجر المضيء لتحريكه!`;
      }
      return { winner: null };
    }

    if (action === "move") {
      if (!state.rollReady) return { error: "ارمِ النرد أولاً 🎲" };
      const idx = Number(body?.tokenIdx);
      if (![0, 1, 2, 3].includes(idx)) return { error: "حجر غير صالح" };
      const cur = myTokens[idx];
      const roll = state.lastRoll;
      if (cur === 57) return { error: "هذا الحجر وصل للتاج بالفعل!" };
      if (cur === 0 && roll !== 6) return { error: "تحتاج رقم 6 لإخراج حجر من القاعدة!" };
      if (cur > 0 && cur + roll > 57) return { error: "تحتاج رقماً مطابقاً لدخول التاج!" };

      const nextPos = cur === 0 ? 1 : cur + roll;
      myTokens[idx] = nextPos;

      // Capture opponent if landing on main track (1..51) on a non-safe global cell
      let captured = false;
      if (nextPos >= 1 && nextPos <= 51) {
        const myGlobal = (myOffset + nextPos - 1) % 52;
        if (!SAFE_GLOBAL.has(myGlobal)) {
          oppTokens.forEach((opPos, oi) => {
            if (opPos >= 1 && opPos <= 51) {
              const opGlobal = (oppOffset + opPos - 1) % 52;
              if (opGlobal === myGlobal) {
                oppTokens[oi] = 0;
                captured = true;
              }
            }
          });
        }
      }

      const reachedHome = nextPos === 57;
      state.rollReady = false;
      state.lastLog = captured
        ? "💥 أكلت حجر خصمك وأرجعته للقاعدة! دور إضافي!"
        : reachedHome
        ? "👑 وصل حجر إلى التاج! دور إضافي!"
        : cur === 0
        ? "🚀 خرج حجر جديد إلى الساحة!"
        : roll === 6
        ? "🎲 رقم 6! تحرّك الحجر ولك دور إضافي!"
        : `تحرك الحجر #${idx + 1} (${roll} خطوات)`;

      if (myTokens.every((p) => p === 57)) {
        return { winner: isHost ? hostId : guestId };
      }

      // Bonus turn on 6, capture, or reaching home
      if (roll !== 6 && !captured && !reachedHome) {
        state.sixStreak = 0;
        state.turn = isHost ? "guest" : "host";
      }
      return { winner: null };
    }
    return { error: "إجراء غير صالح" };
  }

  if (gameType === "domino") {
    const action = String(body?.action || "play");
    if (action === "chat") {
      const text = String(body?.text || "").trim().slice(0, 140);
      if (!text) return { error: "اكتب رسالة أولاً" };
      const list = Array.isArray(state.chat) ? state.chat : [];
      list.push({
        id: `dc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        isHost,
        text,
        ts: Date.now(),
      });
      state.chat = list.slice(-30);
      return { winner: null };
    }
    if (state.turn !== expectedTurn) return { error: "ليس دورك الآن!" };
    const hand: [number, number][] = isHost ? state.hostHand : state.guestHand;

    if (action === "draw") {
      if (state.pool.length > 0) {
        hand.push(state.pool.pop());
        state.consecutivePasses = 0;
      } else {
        state.consecutivePasses = (state.consecutivePasses || 0) + 1;
        state.turn = isHost ? "guest" : "host";
        if (state.consecutivePasses >= 2) {
          const sum = (h: [number, number][]) => h.reduce((s, [a, b]) => s + a + b, 0);
          const hs = sum(state.hostHand);
          const gs = sum(state.guestHand);
          if (hs < gs) return { winner: hostId };
          if (gs < hs) return { winner: guestId };
          return { winner: "DRAW" };
        }
      }
      return { winner: null };
    }

    const tileIdx = Number(body?.tileIdx);
    const side = body?.side === "left" ? "left" : "right";
    if (!Number.isInteger(tileIdx) || tileIdx < 0 || tileIdx >= hand.length) {
      return { error: "قطعة دومينو غير صالحة" };
    }
    const [a, b] = hand[tileIdx];
    if (state.chain.length === 0) {
      state.chain.push([a, b]);
      state.leftEnd = a;
      state.rightEnd = b;
    } else if (side === "left") {
      if (b === state.leftEnd) {
        state.chain.unshift([a, b]);
        state.leftEnd = a;
      } else if (a === state.leftEnd) {
        state.chain.unshift([b, a]);
        state.leftEnd = b;
      } else {
        return { error: `القطعة [${a}|${b}] لا تطابق الطرف الأيسر (${state.leftEnd})` };
      }
    } else {
      if (a === state.rightEnd) {
        state.chain.push([a, b]);
        state.rightEnd = b;
      } else if (b === state.rightEnd) {
        state.chain.push([b, a]);
        state.rightEnd = a;
      } else {
        return { error: `القطعة [${a}|${b}] لا تطابق الطرف الأيمن (${state.rightEnd})` };
      }
    }

    hand.splice(tileIdx, 1);
    state.consecutivePasses = 0;
    if (hand.length === 0) {
      return { winner: isHost ? hostId : guestId };
    }
    state.turn = isHost ? "guest" : "host";
    return { winner: null };
  }

  if (gameType === "battleship") {
    if (state.turn !== expectedTurn) return { error: "ليس دورك في القصف!" };
    const cell = Number(body?.cell);
    if (!Number.isInteger(cell) || cell < 0 || cell > 24) return { error: "إحداثية غير صالحة" };
    const myShots: number[] = isHost ? state.hostShots : state.guestShots;
    const oppShips: number[] = isHost ? state.guestShips : state.hostShips;
    if (myShots.includes(cell)) return { error: "قصفت هذه الخانة مسبقاً!" };

    myShots.push(cell);
    const hit = oppShips.includes(cell);
    if (hit) {
      if (isHost) state.hostHits += 1;
      else state.guestHits += 1;
      if ((isHost ? state.hostHits : state.guestHits) >= oppShips.length) {
        return { winner: isHost ? hostId : guestId };
      }
      // Bonus shot on hit!
    } else {
      state.turn = isHost ? "guest" : "host";
    }
    return { winner: null };
  }

  if (gameType === "checkers") {
    if (state.turn !== expectedTurn) return { error: "ليس دورك الآن!" };
    const from = Number(body?.from);
    const to = Number(body?.to);
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from > 35 || to < 0 || to > 35) {
      return { error: "حركة غير صالحة" };
    }
    const piece: string = state.board[from];
    const myLower = isHost ? "h" : "g";
    const oppLower = isHost ? "g" : "h";
    if (!piece || piece.toLowerCase() !== myLower) return { error: "اختر إحدى قطعك!" };
    if (state.board[to] !== "") return { error: "المربع الهدف ممتلئ!" };

    const fr = Math.floor(from / 6), fc = from % 6;
    const tr = Math.floor(to / 6), tc = to % 6;
    const dr = tr - fr, dc = tc - fc;
    const isKing = piece === piece.toUpperCase();
    const forward = isHost ? -1 : 1;

    if (Math.abs(dr) === 1 && Math.abs(dc) === 1) {
      if (!isKing && dr !== forward) return { error: "القطعة العادية تتحرك للأمام فقط!" };
      state.board[to] = piece;
      state.board[from] = "";
    } else if (Math.abs(dr) === 2 && Math.abs(dc) === 2) {
      if (!isKing && dr !== forward * 2) return { error: "لا يمكنك القفز للخلف قبل الترقية لدامة ملكية 👑!" };
      const mr = fr + dr / 2, mc = fc + dc / 2;
      const midIdx = mr * 6 + mc;
      const midPiece: string = state.board[midIdx];
      if (!midPiece || midPiece.toLowerCase() !== oppLower) {
        return { error: "يجب أن تقفز فوق قطعة الخصم!" };
      }
      state.board[midIdx] = "";
      state.board[to] = piece;
      state.board[from] = "";
    } else {
      return { error: "تحرك بشكل قطري (مربع واحد أو قفزة فوق خصم)" };
    }

    // Crown promotion
    if (isHost && tr === 0) state.board[to] = "H";
    if (!isHost && tr === 5) state.board[to] = "G";
    state.lastMove = { from, to };

    const oppRemaining = state.board.filter((p: string) => p && p.toLowerCase() === oppLower).length;
    if (oppRemaining === 0) {
      return { winner: isHost ? hostId : guestId };
    }
    state.turn = isHost ? "guest" : "host";
    return { winner: null };
  }

  // math
  const answers: number[] = Array.isArray(body?.answers) ? body.answers : [];
  const elapsedMs = Math.max(500, Math.min(180000, Number(body?.elapsedMs || 20000)));
  const qs = state.questions || [];
  let score = 0;
  qs.forEach((q: any, idx: number) => {
    if (answers[idx] === q.answer) score += 1;
  });
  if (isHost) {
    state.hostDone = true;
    state.hostScore = score;
    state.hostTimeMs = elapsedMs;
  } else {
    state.guestDone = true;
    state.guestScore = score;
    state.guestTimeMs = elapsedMs;
  }
  if (state.hostDone && state.guestDone) {
    if (state.hostScore > state.guestScore) return { winner: hostId };
    if (state.guestScore > state.hostScore) return { winner: guestId };
    if (state.hostTimeMs < state.guestTimeMs) return { winner: hostId };
    if (state.guestTimeMs < state.hostTimeMs) return { winner: guestId };
    return { winner: "DRAW" };
  }
  return { winner: null };
}
