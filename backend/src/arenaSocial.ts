import type { Express, NextFunction, Request, Response } from "express";
import type { PrismaClient } from "@prisma/client";
import crypto from "crypto";

interface AuthReq extends Request {
  userId?: string;
}

export async function ensureArenaSocialTables(prisma: PrismaClient) {
  const stmts = [
    `CREATE TABLE IF NOT EXISTS "ArenaTournament" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "title" TEXT NOT NULL,
      "gameType" TEXT NOT NULL DEFAULT 'ludo',
      "maxPlayers" INTEGER NOT NULL DEFAULT 8,
      "entryFee" INTEGER NOT NULL DEFAULT 100,
      "potTotal" INTEGER NOT NULL DEFAULT 0,
      "championPayout" INTEGER NOT NULL DEFAULT 0,
      "runnerUpPayout" INTEGER NOT NULL DEFAULT 0,
      "platformFee" INTEGER NOT NULL DEFAULT 0,
      "status" TEXT NOT NULL DEFAULT 'OPEN',
      "creatorId" TEXT NOT NULL,
      "playersJson" TEXT NOT NULL DEFAULT '[]',
      "bracketJson" TEXT NOT NULL DEFAULT '[]',
      "championId" TEXT NOT NULL DEFAULT '',
      "championName" TEXT NOT NULL DEFAULT '',
      "runnerUpName" TEXT NOT NULL DEFAULT '',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "ArenaClan" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "name" TEXT NOT NULL UNIQUE,
      "tag" TEXT NOT NULL,
      "emoji" TEXT NOT NULL DEFAULT '🦁',
      "wilaya" TEXT NOT NULL DEFAULT 'عالمي 🌍',
      "leaderId" TEXT NOT NULL,
      "leaderName" TEXT NOT NULL,
      "trophies" INTEGER NOT NULL DEFAULT 0,
      "wins" INTEGER NOT NULL DEFAULT 0,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "ArenaClanMember" (
      "userId" TEXT NOT NULL PRIMARY KEY,
      "clanId" TEXT NOT NULL,
      "userName" TEXT NOT NULL,
      "role" TEXT NOT NULL DEFAULT 'MEMBER',
      "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
  ];

  for (const sql of stmts) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch (err) {
      console.error("ArenaSocial table init error:", err);
    }
  }
}

export async function awardClanWinTrophies(prisma: PrismaClient, winnerId: string) {
  try {
    const rows = await prisma.$queryRaw<{ clanId: string }[]>`
      SELECT "clanId" FROM "ArenaClanMember" WHERE "userId" = ${winnerId} LIMIT 1
    `;
    if (rows[0]?.clanId) {
      await prisma.$executeRaw`
        UPDATE "ArenaClan"
        SET "trophies" = "trophies" + 50, "wins" = "wins" + 1
        WHERE "id" = ${rows[0].clanId}
      `;
    }
  } catch {
    // non-fatal
  }
}

async function getWalletPoints(prisma: PrismaClient, userId: string): Promise<number> {
  await prisma.$executeRaw`
    INSERT INTO "ArenaWallet" ("userId", "points", "wins", "losses", "draws")
    VALUES (${userId}, 200, 0, 0, 0)
    ON CONFLICT ("userId") DO NOTHING
  `;
  const rows = await prisma.$queryRaw<{ points: number }[]>`
    SELECT "points" FROM "ArenaWallet" WHERE "userId" = ${userId} LIMIT 1
  `;
  return rows[0]?.points ?? 200;
}

function buildInitialBracket(players: { id: string; name: string }[]) {
  const shuffled = [...players].sort(() => Math.random() - 0.5);
  const round1: { p1: { id: string; name: string }; p2: { id: string; name: string }; winner?: { id: string; name: string } }[] = [];
  for (let i = 0; i < shuffled.length; i += 2) {
    round1.push({ p1: shuffled[i], p2: shuffled[i + 1] });
  }
  return [round1];
}

export function mountArenaSocialRoutes(
  app: Express,
  prisma: PrismaClient,
  requireAuth: (req: AuthReq, res: Response, next: NextFunction) => any
) {
  // ==========================================
  // 1) KNOCKOUT TOURNAMENTS (4 / 8 PLAYERS)
  // ==========================================
  app.get("/api/tournaments", async (_req: Request, res: Response) => {
    try {
      const rows = await prisma.$queryRaw<any[]>`
        SELECT * FROM "ArenaTournament" WHERE "gameType" IN ('ludo', 'domino', 'xo', 'billiards') ORDER BY "createdAt" DESC LIMIT 20
      `;
      res.json({
        ok: true,
        tournaments: rows.map((t) => ({
          ...t,
          players: JSON.parse(t.playersJson || "[]"),
          bracket: JSON.parse(t.bracketJson || "[]"),
        })),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load tournaments" });
    }
  });

  app.post("/api/tournaments/create", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const title = String(req.body?.title || "كأس شاهيناز الذهبي 👑").trim().slice(0, 60);
      const rawGameType = String(req.body?.gameType || "ludo");
      const gameType = ["ludo", "domino", "xo", "billiards"].includes(rawGameType) ? rawGameType : "ludo";
      const maxPlayers = Number(req.body?.maxPlayers) === 4 ? 4 : 8;
      const entryFee = [50, 100, 250, 500].includes(Number(req.body?.entryFee)) ? Number(req.body?.entryFee) : 100;

      const pts = await getWalletPoints(prisma, userId);
      if (pts < entryFee) {
        return res.status(400).json({ error: `رصيدك (${pts} 🪙) لا يكفي لإنشاء بطولة بدخول ${entryFee} 🪙` });
      }

      const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
      const creatorName = user?.name || "بطل شاهيناز";

      const id = `tr_${crypto.randomBytes(6).toString("hex")}`;
      const potTotal = entryFee * maxPlayers;
      const platformFee = Math.round(potTotal * 0.1); // 10% app treasury
      const championPayout = Math.round(potTotal * 0.75); // 75% champion
      const runnerUpPayout = potTotal - platformFee - championPayout; // 15% runner-up
      const players = [{ id: userId, name: creatorName }];

      await prisma.$transaction([
        prisma.$executeRaw`
          UPDATE "ArenaWallet" SET "points" = "points" - ${entryFee}, "updatedAt" = CURRENT_TIMESTAMP
          WHERE "userId" = ${userId} AND "points" >= ${entryFee}
        `,
        prisma.$executeRaw`
          INSERT INTO "ArenaTournament" (
            "id", "title", "gameType", "maxPlayers", "entryFee",
            "potTotal", "championPayout", "runnerUpPayout", "platformFee",
            "status", "creatorId", "playersJson", "bracketJson"
          ) VALUES (
            ${id}, ${title}, ${gameType}, ${maxPlayers}, ${entryFee},
            ${potTotal}, ${championPayout}, ${runnerUpPayout}, ${platformFee},
            'OPEN', ${userId}, ${JSON.stringify(players)}, '[]'
          )
        `,
      ]);

      const newPts = await getWalletPoints(prisma, userId);
      res.status(201).json({ ok: true, id, points: newPts });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to create tournament" });
    }
  });

  app.post("/api/tournaments/:id/join", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const rows = await prisma.$queryRaw<any[]>`SELECT * FROM "ArenaTournament" WHERE "id" = ${req.params.id} LIMIT 1`;
      const t = rows[0];
      if (!t) return res.status(404).json({ error: "البطولة غير موجودة" });
      if (t.status !== "OPEN") return res.status(400).json({ error: "التسجيل في هذه البطولة مغلق" });

      const players: { id: string; name: string }[] = JSON.parse(t.playersJson || "[]");
      if (players.some((p) => p.id === userId)) {
        return res.status(400).json({ error: "أنت مسجل بالفعل في هذه البطولة!" });
      }
      if (players.length >= t.maxPlayers) {
        return res.status(400).json({ error: "اكتمل عدد اللاعبين في البطولة" });
      }

      const pts = await getWalletPoints(prisma, userId);
      if (pts < t.entryFee) {
        return res.status(400).json({ error: `رصيدك (${pts} 🪙) لا يكفي لدخول البطولة (${t.entryFee} 🪙)` });
      }

      const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
      players.push({ id: userId, name: user?.name || "لاعب شاهيناز" });

      const isFull = players.length >= t.maxPlayers;
      const nextStatus = isFull ? "LIVE" : "OPEN";
      const nextBracket = isFull ? buildInitialBracket(players) : [];

      await prisma.$transaction([
        prisma.$executeRaw`
          UPDATE "ArenaWallet" SET "points" = "points" - ${t.entryFee}, "updatedAt" = CURRENT_TIMESTAMP
          WHERE "userId" = ${userId} AND "points" >= ${t.entryFee}
        `,
        prisma.$executeRaw`
          UPDATE "ArenaTournament"
          SET "playersJson" = ${JSON.stringify(players)},
              "bracketJson" = ${JSON.stringify(nextBracket)},
              "status" = ${nextStatus},
              "updatedAt" = CURRENT_TIMESTAMP
          WHERE "id" = ${t.id} AND "status" = 'OPEN'
        `,
      ]);

      const newPts = await getWalletPoints(prisma, userId);
      res.json({ ok: true, status: nextStatus, playersCount: players.length, points: newPts });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to join tournament" });
    }
  });

  // Play / Advance next Knockout Round (when tournament is LIVE)
  app.post("/api/tournaments/:id/advance", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const rows = await prisma.$queryRaw<any[]>`SELECT * FROM "ArenaTournament" WHERE "id" = ${req.params.id} LIMIT 1`;
      const t = rows[0];
      if (!t) return res.status(404).json({ error: "البطولة غير موجودة" });
      if (t.status !== "LIVE") return res.status(400).json({ error: "البطولة ليست قيد اللعب حالياً" });

      const players: { id: string; name: string }[] = JSON.parse(t.playersJson || "[]");
      if (!players.some((p) => p.id === userId) && t.creatorId !== userId) {
        return res.status(403).json({ error: "فقط المشاركون في البطولة يمكنهم تشغيل الجولة" });
      }

      const bracket: any[][] = JSON.parse(t.bracketJson || "[]");
      const curRound = bracket[bracket.length - 1];
      if (!Array.isArray(curRound) || curRound.length === 0) {
        return res.status(400).json({ error: "جدول البطولة فارغ" });
      }

      // Resolve all matches in current round
      const winners: { id: string; name: string }[] = [];
      let finalRunnerUp: { id: string; name: string } | null = null;
      curRound.forEach((m) => {
        if (!m.winner) {
          const p1Wins = Math.random() < 0.5;
          m.winner = p1Wins ? m.p1 : m.p2;
          if (curRound.length === 1) {
            finalRunnerUp = p1Wins ? m.p2 : m.p1;
          }
        }
        winners.push(m.winner);
      });

      if (winners.length === 1) {
        // TOURNAMENT FINISHED! Pay Champion (75%), Runner-Up (15%), App Treasury (10%)!
        const champion = winners[0];
        const runnerUp = finalRunnerUp || curRound[0].p2;
        await prisma.$transaction([
          prisma.$executeRaw`
            UPDATE "ArenaTournament"
            SET "status" = 'FINISHED',
                "bracketJson" = ${JSON.stringify(bracket)},
                "championId" = ${champion.id},
                "championName" = ${champion.name},
                "runnerUpName" = ${runnerUp.name},
                "updatedAt" = CURRENT_TIMESTAMP
            WHERE "id" = ${t.id} AND "status" = 'LIVE'
          `,
          prisma.$executeRaw`
            UPDATE "ArenaWallet" SET "points" = "points" + ${t.championPayout}, "wins" = "wins" + 2, "updatedAt" = CURRENT_TIMESTAMP
            WHERE "userId" = ${champion.id}
          `,
          prisma.$executeRaw`
            UPDATE "ArenaWallet" SET "points" = "points" + ${t.runnerUpPayout}, "updatedAt" = CURRENT_TIMESTAMP
            WHERE "userId" = ${runnerUp.id}
          `,
          prisma.$executeRaw`
            UPDATE "ArenaTreasury"
            SET "totalEarned" = "totalEarned" + ${t.platformFee}, "totalMatches" = "totalMatches" + 1, "updatedAt" = CURRENT_TIMESTAMP
            WHERE "id" = 'main'
          `,
        ]);
        await awardClanWinTrophies(prisma, champion.id);
        const newPts = await getWalletPoints(prisma, userId);
        return res.json({ ok: true, finished: true, champion, runnerUp, points: newPts });
      }

      // Build next knockout round (Semifinals or Final)
      const nextRound: any[] = [];
      for (let i = 0; i < winners.length; i += 2) {
        nextRound.push({ p1: winners[i], p2: winners[i + 1] });
      }
      bracket.push(nextRound);
      await prisma.$executeRaw`
        UPDATE "ArenaTournament"
        SET "bracketJson" = ${JSON.stringify(bracket)}, "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${t.id}
      `;
      res.json({ ok: true, finished: false, roundNumber: bracket.length });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to advance tournament" });
    }
  });

  // ==========================================
  // 2) CLANS & GUILD WARS (دوري القبائل العالمي)
  // ==========================================
  app.get("/api/clans", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const clans = await prisma.$queryRaw<any[]>`
        SELECT c.*, COUNT(m."userId")::int AS "membersCount"
        FROM "ArenaClan" c
        LEFT JOIN "ArenaClanMember" m ON m."clanId" = c."id"
        GROUP BY c."id"
        ORDER BY c."trophies" DESC, "membersCount" DESC
        LIMIT 30
      `;
      const myMem = await prisma.$queryRaw<{ clanId: string; role: string }[]>`
        SELECT "clanId", "role" FROM "ArenaClanMember" WHERE "userId" = ${userId} LIMIT 1
      `;
      const myClanId = myMem[0]?.clanId || "";
      let myClanMembers: any[] = [];
      if (myClanId) {
        myClanMembers = await prisma.$queryRaw<any[]>`
          SELECT "userId", "userName", "role" FROM "ArenaClanMember" WHERE "clanId" = ${myClanId} ORDER BY "joinedAt" ASC
        `;
      }
      res.json({ ok: true, clans, myClanId, myClanMembers });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load clans" });
    }
  });

  app.post("/api/clans/create", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const name = String(req.body?.name || "").trim().slice(0, 32);
      const tag = String(req.body?.tag || "PRO").trim().toUpperCase().slice(0, 4);
      const emoji = String(req.body?.emoji || "🦁").slice(0, 4);
      const wilaya = String(req.body?.wilaya || "عالمي 🌍").trim().slice(0, 32);
      const createCost = 200;

      if (name.length < 3) return res.status(400).json({ error: "اسم القبيلة يجب أن يكون 3 أحرف على الأقل" });

      const pts = await getWalletPoints(prisma, userId);
      if (pts < createCost) {
        return res.status(400).json({ error: `تأسيس قبيلة يكلف ${createCost} 🪙 (رصيدك: ${pts} 🪙)` });
      }

      const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
      const leaderName = user?.name || "قائد شاهيناز";
      const id = `cl_${crypto.randomBytes(6).toString("hex")}`;

      await prisma.$transaction([
        prisma.$executeRaw`
          UPDATE "ArenaWallet" SET "points" = "points" - ${createCost}, "updatedAt" = CURRENT_TIMESTAMP
          WHERE "userId" = ${userId} AND "points" >= ${createCost}
        `,
        prisma.$executeRaw`
          UPDATE "ArenaTreasury" SET "totalEarned" = "totalEarned" + ${createCost}, "updatedAt" = CURRENT_TIMESTAMP
          WHERE "id" = 'main'
        `,
        prisma.$executeRaw`
          INSERT INTO "ArenaClan" ("id", "name", "tag", "emoji", "wilaya", "leaderId", "leaderName", "trophies", "wins")
          VALUES (${id}, ${name}, ${tag}, ${emoji}, ${wilaya}, ${userId}, ${leaderName}, 50, 0)
        `,
        prisma.$executeRaw`
          INSERT INTO "ArenaClanMember" ("userId", "clanId", "userName", "role")
          VALUES (${userId}, ${id}, ${leaderName}, 'LEADER')
          ON CONFLICT ("userId") DO UPDATE SET "clanId" = ${id}, "role" = 'LEADER'
        `,
      ]);

      const newPts = await getWalletPoints(prisma, userId);
      res.status(201).json({ ok: true, id, points: newPts });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to create clan";
      res.status(400).json({ error: msg.includes("unique") ? "اسم القبيلة مستخدم بالفعل، اختر اسماً آخر" : msg });
    }
  });

  app.post("/api/clans/:id/join", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const clanId = String(req.params.id);
      const exists = await prisma.$queryRaw<{ id: string }[]>`SELECT "id" FROM "ArenaClan" WHERE "id" = ${clanId} LIMIT 1`;
      if (!exists[0]) return res.status(404).json({ error: "القبيلة غير موجودة" });

      const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
      const userName = user?.name || "عضو شاهيناز";
      await prisma.$executeRaw`
        INSERT INTO "ArenaClanMember" ("userId", "clanId", "userName", "role")
        VALUES (${userId}, ${clanId}, ${userName}, 'MEMBER')
        ON CONFLICT ("userId") DO UPDATE SET "clanId" = ${clanId}, "role" = 'MEMBER'
      `;
      res.json({ ok: true, clanId });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to join clan" });
    }
  });

  app.post("/api/clans/leave", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      await prisma.$executeRaw`DELETE FROM "ArenaClanMember" WHERE "userId" = ${userId}`;
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to leave clan" });
    }
  });
}
