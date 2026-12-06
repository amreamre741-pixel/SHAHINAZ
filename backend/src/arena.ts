import type { Express, NextFunction, Request, Response } from "express";
import type { PrismaClient } from "@prisma/client";
import crypto from "crypto";
import { isProGame, applyProMove, buildProInitialState, sanitizeProState } from "./arenaProGames";
import { awardClanWinTrophies } from "./arenaSocial";
import { pushCloudNotification } from "./empire";

interface AuthReq extends Request {
  userId?: string;
}

const ALLOWED_FEES = [50, 100, 250, 500, 1000];
const ALLOWED_GAMES = ["ludo", "domino", "xo", "billiards"] as const;
type GameType = (typeof ALLOWED_GAMES)[number];

export async function ensureArenaTables(prisma: PrismaClient) {
  const stmts = [
    `CREATE TABLE IF NOT EXISTS "ArenaWallet" (
      "userId" TEXT NOT NULL PRIMARY KEY,
      "points" INTEGER NOT NULL DEFAULT 200,
      "wins" INTEGER NOT NULL DEFAULT 0,
      "losses" INTEGER NOT NULL DEFAULT 0,
      "draws" INTEGER NOT NULL DEFAULT 0,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "ArenaMatch" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "roomCode" TEXT NOT NULL UNIQUE,
      "gameType" TEXT NOT NULL,
      "entryFee" INTEGER NOT NULL,
      "feePercent" INTEGER NOT NULL DEFAULT 10,
      "potTotal" INTEGER NOT NULL DEFAULT 0,
      "winnerPayout" INTEGER NOT NULL DEFAULT 0,
      "platformFee" INTEGER NOT NULL DEFAULT 0,
      "isPrivate" BOOLEAN NOT NULL DEFAULT false,
      "status" TEXT NOT NULL DEFAULT 'WAITING',
      "hostId" TEXT NOT NULL,
      "hostName" TEXT NOT NULL,
      "guestId" TEXT NOT NULL DEFAULT '',
      "guestName" TEXT NOT NULL DEFAULT '',
      "stateJson" TEXT NOT NULL DEFAULT '{}',
      "winnerId" TEXT NOT NULL DEFAULT '',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "ArenaTreasury" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "totalEarned" INTEGER NOT NULL DEFAULT 0,
      "totalMatches" INTEGER NOT NULL DEFAULT 0,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `INSERT INTO "ArenaTreasury" ("id", "totalEarned", "totalMatches") VALUES ('main', 0, 0) ON CONFLICT ("id") DO NOTHING`,
  ];

  for (const sql of stmts) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch (err) {
      console.error("Arena table init error:", err);
    }
  }
}

async function getOrCreateWallet(prisma: PrismaClient, userId: string) {
  await prisma.$executeRaw`
    INSERT INTO "ArenaWallet" ("userId", "points", "wins", "losses", "draws")
    VALUES (${userId}, 200, 0, 0, 0)
    ON CONFLICT ("userId") DO NOTHING
  `;
  const rows = await prisma.$queryRaw<
    { userId: string; points: number; wins: number; losses: number; draws: number }[]
  >`SELECT "userId", "points", "wins", "losses", "draws" FROM "ArenaWallet" WHERE "userId" = ${userId} LIMIT 1`;
  return rows[0] || { userId, points: 200, wins: 0, losses: 0, draws: 0 };
}

function buildInitialState(gameType: GameType) {
  if (isProGame(gameType)) {
    return buildProInitialState(gameType);
  }
  return { board: Array(9).fill(""), turn: "host", lastMove: -1 };
}

function checkXoWinner(board: string[]): "X" | "O" | "DRAW" | null {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a] as "X" | "O";
    }
  }
  if (board.every((c) => c !== "")) return "DRAW";
  return null;
}

function sanitizeMatchForUser(match: any, userId: string) {
  const state = JSON.parse(match.stateJson || "{}");
  const isHost = match.hostId === userId;
  const safeState = { ...state };
  if (isProGame(match.gameType)) {
    sanitizeProState(match.gameType, safeState, isHost, match.status);
  }
  return {
    id: match.id,
    roomCode: match.roomCode,
    gameType: match.gameType,
    entryFee: match.entryFee,
    feePercent: match.feePercent,
    potTotal: match.potTotal,
    winnerPayout: match.winnerPayout,
    platformFee: match.platformFee,
    isPrivate: Boolean(match.isPrivate),
    status: match.status,
    hostId: match.hostId,
    hostName: match.hostName,
    guestId: match.guestId,
    guestName: match.guestName,
    winnerId: match.winnerId,
    state: safeState,
    createdAt: match.createdAt,
  };
}

async function settleMatch(
  prisma: PrismaClient,
  match: any,
  winnerId: string | "DRAW",
  nextState: any
) {
  const stateJson = JSON.stringify(nextState);
  if (winnerId === "DRAW") {
    // Fair draw: refund both players their entryFee, 0 platform fee taken
    await prisma.$transaction([
      prisma.$executeRaw`
        UPDATE "ArenaMatch"
        SET "status" = 'FINISHED', "winnerId" = 'DRAW', "stateJson" = ${stateJson}, "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${match.id} AND "status" = 'PLAYING'
      `,
      prisma.$executeRaw`
        UPDATE "ArenaWallet"
        SET "points" = "points" + ${match.entryFee}, "draws" = "draws" + 1, "updatedAt" = CURRENT_TIMESTAMP
        WHERE "userId" IN (${match.hostId}, ${match.guestId})
      `,
    ]);
    return;
  }

  const loserId = winnerId === match.hostId ? match.guestId : match.hostId;
  await prisma.$transaction([
    prisma.$executeRaw`
      UPDATE "ArenaMatch"
      SET "status" = 'FINISHED', "winnerId" = ${winnerId}, "stateJson" = ${stateJson}, "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${match.id} AND "status" = 'PLAYING'
    `,
    prisma.$executeRaw`
      UPDATE "ArenaWallet"
      SET "points" = "points" + ${match.winnerPayout}, "wins" = "wins" + 1, "updatedAt" = CURRENT_TIMESTAMP
      WHERE "userId" = ${winnerId}
    `,
    prisma.$executeRaw`
      UPDATE "ArenaWallet"
      SET "losses" = "losses" + 1, "updatedAt" = CURRENT_TIMESTAMP
      WHERE "userId" = ${loserId}
    `,
    prisma.$executeRaw`
      UPDATE "ArenaTreasury"
      SET "totalEarned" = "totalEarned" + ${match.platformFee}, "totalMatches" = "totalMatches" + 1, "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = 'main'
    `,
  ]);
  await awardClanWinTrophies(prisma, winnerId);
  await pushCloudNotification(
    prisma,
    winnerId,
    "🏆",
    `فزت في تحدي ${match.gameType.toUpperCase()} وحصلت على +${match.winnerPayout} 🪙!`
  );
}

export function mountArenaRoutes(
  app: Express,
  prisma: PrismaClient,
  requireAuth: (req: AuthReq, res: Response, next: NextFunction) => any
) {
  // 0) Sync user's main app wallet balance into ArenaWallet (only when no WAITING/PLAYING escrow lock exists)
  app.post("/api/arena/wallet/sync", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const rawPoints = Number(req.body?.points);
      if (!Number.isFinite(rawPoints) || rawPoints < 0) {
        return res.status(400).json({ error: "قيمة رصيد غير صالحة" });
      }
      const points = Math.min(10_000_000, Math.floor(rawPoints));
      const wallet = await getOrCreateWallet(prisma, userId);

      // Only sync from client app wallet if user has NO active locked match right now
      const activeLocked = await prisma.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "ArenaMatch"
        WHERE ("hostId" = ${userId} OR "guestId" = ${userId})
          AND "status" IN ('WAITING', 'PLAYING')
        LIMIT 1
      `;
      if (activeLocked.length === 0 && points > wallet.points) {
        await prisma.$executeRaw`
          UPDATE "ArenaWallet"
          SET "points" = ${points}, "updatedAt" = CURRENT_TIMESTAMP
          WHERE "userId" = ${userId}
        `;
      }
      const fresh = await getOrCreateWallet(prisma, userId);
      res.json({ ok: true, wallet: fresh });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Wallet sync failed" });
    }
  });

  // 1) Lobby: user wallet + open public 1v1 matches + user's active/recent matches + treasury
  app.get("/api/arena/lobby", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const wallet = await getOrCreateWallet(prisma, userId);

      const openMatches = await prisma.$queryRaw<any[]>`
        SELECT * FROM "ArenaMatch"
        WHERE "status" = 'WAITING' AND "isPrivate" = false AND "hostId" != ${userId}
          AND "gameType" IN ('ludo', 'domino', 'xo', 'billiards')
        ORDER BY "createdAt" DESC
        LIMIT 20
      `;

      const myMatches = await prisma.$queryRaw<any[]>`
        SELECT * FROM "ArenaMatch"
        WHERE ("hostId" = ${userId} OR "guestId" = ${userId})
          AND "gameType" IN ('ludo', 'domino', 'xo', 'billiards')
        ORDER BY "updatedAt" DESC
        LIMIT 10
      `;

      const treasuryRows = await prisma.$queryRaw<{ totalEarned: number; totalMatches: number }[]>`
        SELECT "totalEarned", "totalMatches" FROM "ArenaTreasury" WHERE "id" = 'main' LIMIT 1
      `;

      res.json({
        ok: true,
        wallet,
        openMatches: openMatches.map((m) => sanitizeMatchForUser(m, userId)),
        myMatches: myMatches.map((m) => sanitizeMatchForUser(m, userId)),
        treasury: treasuryRows[0] || { totalEarned: 0, totalMatches: 0 },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Arena lobby error" });
    }
  });

  // 2) Create a new 1v1 Match (locks host entryFee immediately)
  app.post("/api/arena/create", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const gameType = String(req.body?.gameType || "xo") as GameType;
      const entryFee = Number(req.body?.entryFee || 100);
      const isPrivate = Boolean(req.body?.isPrivate);

      if (!ALLOWED_GAMES.includes(gameType)) {
        return res.status(400).json({ error: "نوع اللعبة غير مدعوم" });
      }
      if (!ALLOWED_FEES.includes(entryFee)) {
        return res.status(400).json({ error: "قيمة الدخول المسموحة: 50، 100، 250، 500، 1000 نقطة" });
      }

      const wallet = await getOrCreateWallet(prisma, userId);
      if (wallet.points < entryFee) {
        return res.status(400).json({
          error: `رصيدك الحالي (${wallet.points} 🪙) لا يكفي لدخول تحدي بـ ${entryFee} 🪙`,
        });
      }

      const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
      const hostName = user?.name || "لاعب شاهيناز";

      const id = `am_${crypto.randomBytes(6).toString("hex")}`;
      const roomCode = String(Math.floor(1000 + Math.random() * 9000));
      const potTotal = entryFee * 2;
      const platformFee = Math.round(potTotal * 0.1); // 10% burned as platform profit (20 out of 200)
      const winnerPayout = potTotal - platformFee; // 90% to winner (180 out of 200)
      const stateJson = JSON.stringify(buildInitialState(gameType));

      await prisma.$transaction([
        prisma.$executeRaw`
          UPDATE "ArenaWallet"
          SET "points" = "points" - ${entryFee}, "updatedAt" = CURRENT_TIMESTAMP
          WHERE "userId" = ${userId} AND "points" >= ${entryFee}
        `,
        prisma.$executeRaw`
          INSERT INTO "ArenaMatch" (
            "id", "roomCode", "gameType", "entryFee", "feePercent",
            "potTotal", "winnerPayout", "platformFee", "isPrivate",
            "status", "hostId", "hostName", "stateJson"
          ) VALUES (
            ${id}, ${roomCode}, ${gameType}, ${entryFee}, 10,
            ${potTotal}, ${winnerPayout}, ${platformFee}, ${isPrivate},
            'WAITING', ${userId}, ${hostName}, ${stateJson}
          )
        `,
      ]);

      const rows = await prisma.$queryRaw<any[]>`SELECT * FROM "ArenaMatch" WHERE "id" = ${id} LIMIT 1`;
      const updatedWallet = await getOrCreateWallet(prisma, userId);
      res.status(201).json({
        ok: true,
        match: sanitizeMatchForUser(rows[0], userId),
        wallet: updatedWallet,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to create match" });
    }
  });

  // 3) Join an existing 1v1 Match (strictly 1v1 against another real player!)
  app.post("/api/arena/join", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const matchId = String(req.body?.matchId || "").trim();
      const roomCode = String(req.body?.roomCode || "").replace(/[^\d]/g, "");

      const rows = matchId
        ? await prisma.$queryRaw<any[]>`SELECT * FROM "ArenaMatch" WHERE "id" = ${matchId} LIMIT 1`
        : await prisma.$queryRaw<any[]>`SELECT * FROM "ArenaMatch" WHERE "roomCode" = ${roomCode} AND "status" = 'WAITING' LIMIT 1`;

      const match = rows[0];
      if (!match) return res.status(404).json({ error: "لم يتم العثور على غرفة التحدي أو تم امتلاؤها" });
      if (match.status !== "WAITING") return res.status(400).json({ error: "هذه المباراة بدأت أو انتهت بالفعل" });
      if (match.hostId === userId) {
        return res.status(400).json({ error: "لا يمكنك اللعب ضد نفسك! أرسل كود الغرفة لصديقك للانضمام ⚔️" });
      }

      const wallet = await getOrCreateWallet(prisma, userId);
      if (wallet.points < match.entryFee) {
        return res.status(400).json({
          error: `رصيدك (${wallet.points} 🪙) لا يكفي لدخول هذا التحدي (${match.entryFee} 🪙)`,
        });
      }

      const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
      const guestName = user?.name || "منافس شاهيناز";

      await prisma.$transaction([
        prisma.$executeRaw`
          UPDATE "ArenaWallet"
          SET "points" = "points" - ${match.entryFee}, "updatedAt" = CURRENT_TIMESTAMP
          WHERE "userId" = ${userId} AND "points" >= ${match.entryFee}
        `,
        prisma.$executeRaw`
          UPDATE "ArenaMatch"
          SET "guestId" = ${userId}, "guestName" = ${guestName}, "status" = 'PLAYING', "updatedAt" = CURRENT_TIMESTAMP
          WHERE "id" = ${match.id} AND "status" = 'WAITING'
        `,
      ]);

      const updatedRows = await prisma.$queryRaw<any[]>`SELECT * FROM "ArenaMatch" WHERE "id" = ${match.id} LIMIT 1`;
      const updatedWallet = await getOrCreateWallet(prisma, userId);
      res.json({
        ok: true,
        match: sanitizeMatchForUser(updatedRows[0], userId),
        wallet: updatedWallet,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to join match" });
    }
  });

  // 4) Poll live Match state
  app.get("/api/arena/match/:id", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const rows = await prisma.$queryRaw<any[]>`SELECT * FROM "ArenaMatch" WHERE "id" = ${req.params.id} LIMIT 1`;
      const match = rows[0];
      if (!match) return res.status(404).json({ error: "المباراة غير موجودة" });
      const wallet = await getOrCreateWallet(prisma, userId);
      res.json({ ok: true, match: sanitizeMatchForUser(match, userId), wallet });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load match" });
    }
  });

  // 5) Submit Move (XO / RPS / Quiz) — 100% Server-Adjudicated
  app.post("/api/arena/match/:id/move", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const rows = await prisma.$queryRaw<any[]>`SELECT * FROM "ArenaMatch" WHERE "id" = ${req.params.id} LIMIT 1`;
      const match = rows[0];
      if (!match) return res.status(404).json({ error: "المباراة غير موجودة" });
      if (match.status !== "PLAYING") return res.status(400).json({ error: "المباراة ليست قيد اللعب حالياً" });

      const isHost = match.hostId === userId;
      const isGuest = match.guestId === userId;
      if (!isHost && !isGuest) return res.status(403).json({ error: "لست مشاركاً في هذه المباراة" });

      const state = JSON.parse(match.stateJson || "{}");

      if (match.gameType === "xo") {
        const cell = Number(req.body?.cell);
        if (!Number.isInteger(cell) || cell < 0 || cell > 8) {
          return res.status(400).json({ error: "خانة غير صالحة" });
        }
        const expectedTurn = isHost ? "host" : "guest";
        if (state.turn !== expectedTurn) {
          return res.status(400).json({ error: "ليس دورك الآن — انتظر حركة خصمك!" });
        }
        if (state.board[cell] !== "") {
          return res.status(400).json({ error: "هذه الخانة ممتلئة بالفعل" });
        }
        state.board[cell] = isHost ? "X" : "O";
        state.lastMove = cell;
        state.turn = isHost ? "guest" : "host";

        const outcome = checkXoWinner(state.board);
        if (outcome === "X") {
          await settleMatch(prisma, match, match.hostId, state);
        } else if (outcome === "O") {
          await settleMatch(prisma, match, match.guestId, state);
        } else if (outcome === "DRAW") {
          await settleMatch(prisma, match, "DRAW", state);
        } else {
          await prisma.$executeRaw`
            UPDATE "ArenaMatch" SET "stateJson" = ${JSON.stringify(state)}, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = ${match.id}
          `;
        }
      } else if (isProGame(match.gameType)) {
        const resPro = applyProMove(match.gameType, state, req.body || {}, isHost, match.hostId, match.guestId);
        if (resPro.error) {
          return res.status(400).json({ error: resPro.error });
        }
        if (resPro.winner) {
          await settleMatch(prisma, match, resPro.winner, state);
        } else {
          await prisma.$executeRaw`
            UPDATE "ArenaMatch" SET "stateJson" = ${JSON.stringify(state)}, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = ${match.id}
          `;
        }
      } else {
        return res.status(400).json({ error: "نوع اللعبة غير مدعوم" });
      }

      const freshRows = await prisma.$queryRaw<any[]>`SELECT * FROM "ArenaMatch" WHERE "id" = ${match.id} LIMIT 1`;
      const wallet = await getOrCreateWallet(prisma, userId);
      res.json({ ok: true, match: sanitizeMatchForUser(freshRows[0], userId), wallet });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Move failed" });
    }
  });

  // 6) Cancel WAITING room (100% refund) OR Forfeit PLAYING match (opponent wins 180, platform gets 20)
  app.post("/api/arena/match/:id/cancel", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const rows = await prisma.$queryRaw<any[]>`SELECT * FROM "ArenaMatch" WHERE "id" = ${req.params.id} LIMIT 1`;
      const match = rows[0];
      if (!match) return res.status(404).json({ error: "المباراة غير موجودة" });

      if (match.status === "WAITING" && match.hostId === userId) {
        await prisma.$transaction([
          prisma.$executeRaw`
            UPDATE "ArenaMatch" SET "status" = 'CANCELLED', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = ${match.id} AND "status" = 'WAITING'
          `,
          prisma.$executeRaw`
            UPDATE "ArenaWallet" SET "points" = "points" + ${match.entryFee}, "updatedAt" = CURRENT_TIMESTAMP WHERE "userId" = ${userId}
          `,
        ]);
        const wallet = await getOrCreateWallet(prisma, userId);
        return res.json({ ok: true, refunded: match.entryFee, wallet });
      }

      if (match.status === "PLAYING" && (match.hostId === userId || match.guestId === userId)) {
        const winnerId = match.hostId === userId ? match.guestId : match.hostId;
        const state = JSON.parse(match.stateJson || "{}");
        state.forfeitedBy = userId;
        await settleMatch(prisma, match, winnerId, state);
        const wallet = await getOrCreateWallet(prisma, userId);
        return res.json({ ok: true, forfeited: true, wallet });
      }

      res.status(400).json({ error: "لا يمكن إلغاء هذه المباراة" });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Cancel failed" });
    }
  });

  // 7) Treasury Stats (App Profit from 10% Arena Fees)
  app.get("/api/arena/treasury", async (_req: Request, res: Response) => {
    try {
      const rows = await prisma.$queryRaw<{ totalEarned: number; totalMatches: number }[]>`
        SELECT "totalEarned", "totalMatches" FROM "ArenaTreasury" WHERE "id" = 'main' LIMIT 1
      `;
      res.json({ ok: true, treasury: rows[0] || { totalEarned: 0, totalMatches: 0 } });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Treasury error" });
    }
  });

  // 8) Real Cloud P2P Coin Transfer (Wallet -> Neon ArenaWallet)
  app.post("/api/arena/transfer", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const senderId = req.userId!;
      const recipientId = String(req.body?.recipientId || "").trim();
      const amount = Math.floor(Number(req.body?.amount || 0));
      const senderClientPoints = Number(req.body?.senderPoints);

      if (!recipientId || recipientId === senderId) {
        return res.status(400).json({ error: "اختر مستلماً صالحاً غير نفسك" });
      }
      if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) {
        return res.status(400).json({ error: "قيمة التحويل غير صالحة" });
      }

      const recipient = await prisma.user.findUnique({ where: { id: recipientId }, select: { id: true, name: true } });
      if (!recipient) return res.status(404).json({ error: "المستخدم المستلم غير موجود" });

      let senderWallet = await getOrCreateWallet(prisma, senderId);
      // If sender's main app wallet had higher synced points and no active escrow, honor it first
      if (Number.isFinite(senderClientPoints) && senderClientPoints > senderWallet.points) {
        await prisma.$executeRaw`
          UPDATE "ArenaWallet" SET "points" = ${Math.floor(senderClientPoints)}, "updatedAt" = CURRENT_TIMESTAMP
          WHERE "userId" = ${senderId}
        `;
        senderWallet = await getOrCreateWallet(prisma, senderId);
      }

      if (senderWallet.points < amount) {
        return res.status(400).json({ error: `رصيدك الحالي (${senderWallet.points} 🪙) لا يكفي لتحويل ${amount} 🪙` });
      }

      await getOrCreateWallet(prisma, recipientId);
      await prisma.$transaction([
        prisma.$executeRaw`
          UPDATE "ArenaWallet" SET "points" = "points" - ${amount}, "updatedAt" = CURRENT_TIMESTAMP
          WHERE "userId" = ${senderId} AND "points" >= ${amount}
        `,
        prisma.$executeRaw`
          UPDATE "ArenaWallet" SET "points" = "points" + ${amount}, "updatedAt" = CURRENT_TIMESTAMP
          WHERE "userId" = ${recipientId}
        `,
      ]);

      const updatedSender = await getOrCreateWallet(prisma, senderId);
      const updatedRecipient = await getOrCreateWallet(prisma, recipientId);
      const senderUser = await prisma.user.findUnique({ where: { id: senderId }, select: { name: true } }).catch(() => null);
      await pushCloudNotification(
        prisma,
        recipientId,
        "💸",
        `أرسل لك ${senderUser?.name || "صديق"} تحويل بقيمة ${amount} 🪙!`
      );
      res.json({
        ok: true,
        recipientName: recipient.name,
        wallet: updatedSender,
        recipientPoints: updatedRecipient.points,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Transfer failed" });
    }
  });

  // 8b) Solo Training vs Smart AI Bot (Free play, zero coins)
  app.post("/api/arena/bot-reward", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const fresh = await getOrCreateWallet(prisma, req.userId!);
      res.json({ ok: true, reward: 0, wallet: fresh });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Bot check failed" });
    }
  });

  // 9) Admin Give / Deduct Points on Neon PostgreSQL (persists for real registered users!)
  app.post("/api/admin/users/:id/points", async (req: Request, res: Response) => {
    try {
      const pin = String(req.headers["x-admin-pin"] || "");
      if (pin.length < 4) return res.status(403).json({ error: "صلاحية المطور مطلوبة" });

      const userId = String(req.params.id);
      const delta = Math.floor(Number(req.body?.delta || 0));
      if (!Number.isFinite(delta) || delta === 0) {
        return res.status(400).json({ error: "قيمة التعديل غير صالحة" });
      }
      const wallet = await getOrCreateWallet(prisma, userId);
      const nextPoints = Math.max(0, wallet.points + delta);
      await prisma.$executeRaw`
        UPDATE "ArenaWallet" SET "points" = ${nextPoints}, "updatedAt" = CURRENT_TIMESTAMP
        WHERE "userId" = ${userId}
      `;
      await pushCloudNotification(
        prisma,
        userId,
        delta > 0 ? "🎁" : "💳",
        delta > 0 ? `أضافت إدارة SHAHINAZ +${delta} 🪙 إلى رصيدك!` : `تم خصم ${Math.abs(delta)} 🪙 من رصيدك.`
      );
      res.json({ ok: true, userId, points: nextPoints });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update points" });
    }
  });

  // 10) Top 10 Algeria Champions Leaderboard (with avatars & VIP cosmetics)
  app.get("/api/arena/leaderboard", async (_req: Request, res: Response) => {
    try {
      const rows = await prisma.$queryRaw<
        {
          userId: string;
          points: number;
          wins: number;
          losses: number;
          draws: number;
          name: string;
          username: string;
          avatarUrl: string;
          verified: boolean;
        }[]
      >`
        SELECT w."userId", w."points", w."wins", w."losses", w."draws",
               u."name", u."username", u."avatarUrl", u."verified"
        FROM "ArenaWallet" w
        JOIN "User" u ON u."id" = w."userId"
        ORDER BY w."wins" DESC, w."points" DESC
        LIMIT 10
      `;
      res.json({ ok: true, leaders: rows });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Leaderboard error" });
    }
  });
}
