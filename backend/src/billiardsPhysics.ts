export const TABLE_W = 480;
export const TABLE_H = 900;
export const BALL_R = 15.5;
export const MAX_SHOT_SPEED = 1640;

export interface BilliardsPocket {
  x: number;
  y: number;
  r: number;
}

export const POCKETS: BilliardsPocket[] = [
  { x: 8, y: 8, r: 30 },
  { x: TABLE_W - 8, y: 8, r: 30 },
  { x: -2, y: TABLE_H / 2, r: 29 },
  { x: TABLE_W + 2, y: TABLE_H / 2, r: 29 },
  { x: 8, y: TABLE_H - 8, r: 30 },
  { x: TABLE_W - 8, y: TABLE_H - 8, r: 30 },
];

const JAW_KNUCKLES: { x: number; y: number; r: number }[] = [
  { x: 46, y: 0, r: 4.5 },
  { x: 0, y: 46, r: 4.5 },
  { x: TABLE_W - 46, y: 0, r: 4.5 },
  { x: TABLE_W, y: 46, r: 4.5 },
  { x: 0, y: TABLE_H / 2 - 28, r: 4.5 },
  { x: 0, y: TABLE_H / 2 + 28, r: 4.5 },
  { x: TABLE_W, y: TABLE_H / 2 - 28, r: 4.5 },
  { x: TABLE_W, y: TABLE_H / 2 + 28, r: 4.5 },
  { x: 46, y: TABLE_H, r: 4.5 },
  { x: 0, y: TABLE_H - 46, r: 4.5 },
  { x: TABLE_W - 46, y: TABLE_H, r: 4.5 },
  { x: TABLE_W, y: TABLE_H - 46, r: 4.5 },
];

export interface BilliardsBall {
  id: number;
  x: number;
  y: number;
  pocketed: boolean;
}

export interface BilliardsChatMsg {
  id: string;
  isHost: boolean;
  text: string;
  ts: number;
}

export interface BilliardsShotRecord {
  seq: number;
  by: "host" | "guest";
  angle: number;
  power: number;
  spinX: number;
  spinY: number;
  cueX: number;
  cueY: number;
  startBalls: BilliardsBall[];
}

export interface BilliardsState {
  balls: BilliardsBall[];
  turn: "host" | "guest";
  hostGroup: "" | "solids" | "stripes";
  guestGroup: "" | "solids" | "stripes";
  isBreak: boolean;
  ballInHand: boolean;
  shotSeq: number;
  lastShot: BilliardsShotRecord | null;
  lastLog: string;
  chat: BilliardsChatMsg[];
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export function createBilliardsInitialState(): BilliardsState {
  const balls: BilliardsBall[] = [{ id: 0, x: TABLE_W / 2, y: 690, pocketed: false }];

  // Standard 8-ball triangle rack: apex 1, 8 in row 3 center, opposite corner balls 9 (stripe) & 2 (solid)
  const rackRows = [
    [1],
    [10, 3],
    [4, 8, 11],
    [12, 5, 13, 6],
    [9, 14, 7, 15, 2],
  ];

  const apexX = TABLE_W / 2;
  const apexY = 265;
  const rowStepY = BALL_R * 1.74;
  const colStepX = BALL_R * 2.008;

  for (let r = 0; r < rackRows.length; r++) {
    const row = rackRows[r];
    const startX = apexX - ((row.length - 1) * colStepX) / 2;
    for (let c = 0; c < row.length; c++) {
      balls.push({
        id: row[c],
        x: round2(startX + c * colStepX),
        y: round2(apexY - r * rowStepY),
        pocketed: false,
      });
    }
  }

  return {
    balls,
    turn: "host",
    hostGroup: "",
    guestGroup: "",
    isBreak: true,
    ballInHand: false,
    shotSeq: 0,
    lastShot: null,
    lastLog: "🎱 الكرة جاهزة للكسر! وجّه العصا واسحب القوة",
    chat: [],
  };
}

function isGroupBall(id: number, group: "" | "solids" | "stripes") {
  if (group === "solids") return id >= 1 && id <= 7;
  if (group === "stripes") return id >= 9 && id <= 15;
  return false;
}

function findSafeCueSpot(
  balls: BilliardsBall[],
  prefX = TABLE_W / 2,
  prefY = 690,
  minY = BALL_R + 6
): { x: number; y: number } {
  const clampX = (v: number) => Math.max(BALL_R + 6, Math.min(TABLE_W - BALL_R - 6, v));
  const clampY = (v: number) => Math.max(minY, Math.min(TABLE_H - BALL_R - 6, v));
  const isClear = (cx: number, cy: number) =>
    !balls.some((b) => !b.pocketed && b.id !== 0 && Math.hypot(b.x - cx, b.y - cy) < BALL_R * 2.05);

  const tx = clampX(prefX);
  const ty = clampY(prefY);
  if (isClear(tx, ty)) return { x: round2(tx), y: round2(ty) };

  for (let radius = 16; radius <= 220; radius += 16) {
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      const cx = clampX(tx + Math.cos(ang) * radius);
      const cy = clampY(ty + Math.sin(ang) * radius);
      if (isClear(cx, cy)) return { x: round2(cx), y: round2(cy) };
    }
  }
  return { x: TABLE_W / 2, y: Math.max(minY, 690) };
}

export function simulateBilliardsShot(
  state: BilliardsState,
  body: Record<string, any>,
  isHost: boolean,
  hostId: string,
  guestId: string
): { error?: string; winner?: string | "DRAW" | null } {
  const expectedTurn = isHost ? "host" : "guest";
  if (state.turn !== expectedTurn) {
    return { error: "ليس دورك الآن — انتظر ضربة خصمك!" };
  }

  const rawAngle = Number(body?.angle);
  const rawPower = Number(body?.power);
  const rawSpinX = Number(body?.spinX ?? 0);
  const rawSpinY = Number(body?.spinY ?? 0);

  if (!Number.isFinite(rawAngle) || !Number.isFinite(rawPower)) {
    return { error: "بيانات الضربة غير صالحة" };
  }

  const angle = rawAngle;
  const power = Math.max(0.06, Math.min(1.0, rawPower));
  const spinX = Math.max(-1, Math.min(1, Number.isFinite(rawSpinX) ? rawSpinX : 0));
  const spinY = Math.max(-1, Math.min(1, Number.isFinite(rawSpinY) ? rawSpinY : 0));

  const cueSrc = state.balls.find((b) => b.id === 0);
  if (!cueSrc) return { error: "تعذر العثور على الكرة البيضاء" };

  if (state.ballInHand) {
    const reqCueX = Number(body?.cueX);
    const reqCueY = Number(body?.cueY);
    if (Number.isFinite(reqCueX) && Number.isFinite(reqCueY)) {
      const spot = findSafeCueSpot(state.balls, reqCueX, reqCueY);
      cueSrc.x = spot.x;
      cueSrc.y = spot.y;
    } else {
      const spot = findSafeCueSpot(state.balls, cueSrc.x, cueSrc.y);
      cueSrc.x = spot.x;
      cueSrc.y = spot.y;
    }
    cueSrc.pocketed = false;
  } else if (state.isBreak) {
    const reqCueX = Number(body?.cueX);
    const reqCueY = Number(body?.cueY);
    if (Number.isFinite(reqCueX) && Number.isFinite(reqCueY)) {
      const spot = findSafeCueSpot(state.balls, reqCueX, reqCueY, 690);
      cueSrc.x = spot.x;
      cueSrc.y = spot.y;
    }
    cueSrc.pocketed = false;
  }

  const startBalls: BilliardsBall[] = state.balls.map((b) => ({
    id: b.id,
    x: round2(b.x),
    y: round2(b.y),
    pocketed: Boolean(b.pocketed),
  }));

  const sim = state.balls.map((b) => ({
    id: b.id,
    x: b.x,
    y: b.y,
    vx: 0,
    vy: 0,
    pocketed: Boolean(b.pocketed),
  }));

  const cue = sim.find((b) => b.id === 0)!;
  cue.pocketed = false;
  const shotDirX = Math.cos(angle);
  const shotDirY = Math.sin(angle);
  const initSpeed = (0.12 + Math.pow(power, 1.25) * 0.88) * MAX_SHOT_SPEED;
  cue.vx = shotDirX * initSpeed;
  cue.vy = shotDirY * initSpeed;

  const prevMyGroup = isHost ? state.hostGroup : state.guestGroup;
  const myRemainingBefore =
    prevMyGroup !== ""
      ? sim.filter((b) => !b.pocketed && isGroupBall(b.id, prevMyGroup)).length
      : 7;

  let firstHitId: number | null = null;
  let cueFirstHitSpinApplied = false;
  const pocketedThisShot: number[] = [];

  const DT = 1 / 240;
  const MAX_STEPS = 2800; // up to ~11.6 seconds of tournament cloth roll

  for (let step = 0; step < MAX_STEPS; step++) {
    let anyMoving = false;

    // 1. Advance positions & tournament cloth glide friction
    for (let i = 0; i < sim.length; i++) {
      const b = sim[i];
      if (b.pocketed) continue;
      const spd = Math.hypot(b.vx, b.vy);
      if (spd < 5.5) {
        b.vx = 0;
        b.vy = 0;
        continue;
      }
      anyMoving = true;
      b.x += b.vx * DT;
      b.y += b.vy * DT;

      const drag = Math.pow(0.76, DT);
      const decel = 135 * DT;
      const nextSpd = Math.max(0, spd * drag - decel);
      if (nextSpd < 5.5) {
        b.vx = 0;
        b.vy = 0;
      } else {
        const s = nextSpd / spd;
        b.vx *= s;
        b.vy *= s;
      }
    }

    if (!anyMoving && step > 4) break;

    // 2. Pocket funnel pull & capture check
    for (let i = 0; i < sim.length; i++) {
      const b = sim[i];
      if (b.pocketed) continue;
      for (let pIdx = 0; pIdx < POCKETS.length; pIdx++) {
        const p = POCKETS[pIdx];
        const pdx = p.x - b.x;
        const pdy = p.y - b.y;
        const dist = Math.hypot(pdx, pdy);
        if (dist < p.r) {
          b.pocketed = true;
          b.vx = 0;
          b.vy = 0;
          pocketedThisShot.push(b.id);
          break;
        } else if (dist < p.r + 5 && dist > 1e-6) {
          b.vx += (pdx / dist) * 320 * DT;
          b.vy += (pdy / dist) * 320 * DT;
        }
      }
    }

    // 3. Cushion & pocket knuckle collisions
    for (let i = 0; i < sim.length; i++) {
      const b = sim[i];
      if (b.pocketed) continue;

      const nearCornerTopBot = b.y < 46 || b.y > TABLE_H - 46;
      const nearCornerSide = b.x < 46 || b.x > TABLE_W - 46;
      const inCornerMouth = nearCornerTopBot && nearCornerSide;
      const inSideMouth = Math.abs(b.y - TABLE_H / 2) < 28 && (b.x < BALL_R + 7 || b.x > TABLE_W - BALL_R - 7);

      if (!inCornerMouth && !inSideMouth) {
        if (b.x < BALL_R) {
          b.x = BALL_R;
          b.vx = Math.abs(b.vx) * 0.85;
          if (b.id === 0) b.vy += spinX * Math.abs(b.vx) * 0.18;
        } else if (b.x > TABLE_W - BALL_R) {
          b.x = TABLE_W - BALL_R;
          b.vx = -Math.abs(b.vx) * 0.85;
          if (b.id === 0) b.vy -= spinX * Math.abs(b.vx) * 0.18;
        }

        if (b.y < BALL_R) {
          b.y = BALL_R;
          b.vy = Math.abs(b.vy) * 0.85;
          if (b.id === 0) b.vx -= spinX * Math.abs(b.vy) * 0.18;
        } else if (b.y > TABLE_H - BALL_R) {
          b.y = TABLE_H - BALL_R;
          b.vy = -Math.abs(b.vy) * 0.85;
          if (b.id === 0) b.vx += spinX * Math.abs(b.vy) * 0.18;
        }
      } else {
        // Hard outer rim guard inside pocket chute
        b.x = Math.max(-10, Math.min(TABLE_W + 10, b.x));
        b.y = Math.max(-10, Math.min(TABLE_H + 10, b.y));
      }

      // Jaw knuckles
      for (let k = 0; k < JAW_KNUCKLES.length; k++) {
        const kn = JAW_KNUCKLES[k];
        const dx = b.x - kn.x;
        const dy = b.y - kn.y;
        const dist = Math.hypot(dx, dy);
        const minD = BALL_R + kn.r;
        if (dist < minD && dist > 1e-6) {
          const nx = dx / dist;
          const ny = dy / dist;
          b.x = kn.x + nx * minD;
          b.y = kn.y + ny * minD;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= 1.82 * vn * nx;
            b.vy -= 1.82 * vn * ny;
          }
        }
      }
    }

    // 4. 2-pass ball-to-ball elastic collisions
    const minDist = BALL_R * 2;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < sim.length; i++) {
        const a = sim[i];
        if (a.pocketed) continue;
        for (let j = i + 1; j < sim.length; j++) {
          const b = sim[j];
          if (b.pocketed) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist < minDist && dist > 1e-6) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = (minDist - dist) * 0.502;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;

            if (firstHitId === null) {
              if (a.id === 0) firstHitId = b.id;
              else if (b.id === 0) firstHitId = a.id;
            }

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;
            if (velAlongNormal < 0) {
              const restitution = 0.965;
              const impulse = -(1 + restitution) * velAlongNormal * 0.5;
              a.vx -= impulse * nx;
              a.vy -= impulse * ny;
              b.vx += impulse * nx;
              b.vy += impulse * ny;

              if (!cueFirstHitSpinApplied && (a.id === 0 || b.id === 0) && Math.abs(spinY) > 0.05) {
                cueFirstHitSpinApplied = true;
                const cueRef = a.id === 0 ? a : b;
                const cutFullness = Math.abs(shotDirX * nx + shotDirY * ny);
                const spinBoost = spinY * Math.min(initSpeed * 0.52, 520) * (0.35 + 0.65 * cutFullness);
                cueRef.vx += shotDirX * spinBoost;
                cueRef.vy += shotDirY * spinBoost;
              }
            }
          }
        }
      }
    }
  }

  // Persist final positions
  state.balls = sim.map((b) => ({
    id: b.id,
    x: round2(b.x),
    y: round2(b.y),
    pocketed: b.pocketed,
  }));

  state.shotSeq = (state.shotSeq || 0) + 1;
  state.lastShot = {
    seq: state.shotSeq,
    by: expectedTurn,
    angle,
    power,
    spinX,
    spinY,
    cueX: round2(cueSrc.x),
    cueY: round2(cueSrc.y),
    startBalls,
  };

  const scratched = pocketedThisShot.includes(0);
  const eightPocketed = pocketedThisShot.includes(8);
  const nonEightPots = pocketedThisShot.filter((id) => id !== 0 && id !== 8);

  // Legal first-contact rules
  let foul = false;
  if (!state.isBreak) {
    if (firstHitId === null) {
      foul = true;
    } else if (prevMyGroup !== "") {
      if (myRemainingBefore > 0 && !isGroupBall(firstHitId, prevMyGroup)) foul = true;
      else if (myRemainingBefore === 0 && firstHitId !== 8) foul = true;
    } else if (firstHitId === 8 && sim.some((b) => !b.pocketed && b.id !== 0 && b.id !== 8)) {
      foul = true;
    }
  }

  // Check 8-ball outcome
  if (eightPocketed) {
    const canLegallyWin =
      !state.isBreak && prevMyGroup !== "" && myRemainingBefore === 0 && !scratched && !foul;
    state.isBreak = false;
    if (canLegallyWin) {
      state.lastLog = "👑 أُسقطت الكرة السوداء #8 بنجاح — فوز ملكي!";
      return { winner: isHost ? hostId : guestId };
    }
    state.lastLog = scratched
      ? "💥 سقطت البيضاء مع الكرة #8 — خسر الدور!"
      : "⚠️ سقطت الكرة السوداء #8 قبل أوانها — فاز المنافس!";
    return { winner: isHost ? guestId : hostId };
  }

  // Respawn cue ball on scratch
  if (scratched) {
    const cueOut = state.balls.find((b) => b.id === 0)!;
    const spot = findSafeCueSpot(state.balls, TABLE_W / 2, 690);
    cueOut.pocketed = false;
    cueOut.x = spot.x;
    cueOut.y = spot.y;
  }

  // Assign groups on first clean non-break pot (or clean pot after open table)
  if (!state.isBreak && state.hostGroup === "" && !foul && !scratched && nonEightPots.length > 0) {
    const firstNonEight = nonEightPots[0];
    if (firstNonEight >= 1 && firstNonEight <= 7) {
      state.hostGroup = isHost ? "solids" : "stripes";
      state.guestGroup = isHost ? "stripes" : "solids";
    } else if (firstNonEight >= 9 && firstNonEight <= 15) {
      state.hostGroup = isHost ? "stripes" : "solids";
      state.guestGroup = isHost ? "solids" : "stripes";
    }
  }

  const nextMyGroup = isHost ? state.hostGroup : state.guestGroup;
  const scoredOwn =
    nextMyGroup !== ""
      ? nonEightPots.some((id) => isGroupBall(id, nextMyGroup))
      : nonEightPots.length > 0;

  const wasBreak = state.isBreak;
  state.isBreak = false;

  if (foul || scratched) {
    state.turn = isHost ? "guest" : "host";
    state.ballInHand = true;
    state.lastLog = scratched
      ? "⚠️ سقطت الكرة البيضاء! الكرة باليد للخصم 🎯"
      : "⚠️ مخالفة أول لمسة! الكرة باليد للخصم 🎯";
  } else if (scoredOwn) {
    state.ballInHand = false;
    state.lastLog = wasBreak
      ? `💥 كسر ناري وإدخال ${nonEightPots.length} كرة! استمر في اللعب`
      : `🎯 في الجيب! (${nonEightPots.map((n) => `#${n}`).join(" ")}) — دور إضافي لك!`;
  } else {
    state.turn = isHost ? "guest" : "host";
    state.ballInHand = false;
    state.lastLog = wasBreak ? "تم الكسر — انتقل الدور للخصم 🎱" : "انتقل الدور للخصم 🎱";
  }

  return { winner: null };
}
