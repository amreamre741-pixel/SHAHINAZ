import type { Express, NextFunction, Request, Response } from "express";
import type { PrismaClient } from "@prisma/client";
import crypto from "crypto";

interface AuthReq extends Request {
  userId?: string;
}

export const WHEEL_SLICES = [
  { index: 0, label: "30 🪙", rewardCoins: 30, weight: 28, color: "#334155" },
  { index: 1, label: "75 🪙", rewardCoins: 75, weight: 22, color: "#0284C7" },
  { index: 2, label: "150 🪙", rewardCoins: 150, weight: 16, color: "#7C3AED" },
  { index: 3, label: "300 🪙", rewardCoins: 300, weight: 10, color: "#D97706" },
  { index: 4, label: "10 🪙", rewardCoins: 10, weight: 12, color: "#475569" },
  { index: 5, label: "500 🪙", rewardCoins: 500, weight: 6, color: "#059669" },
  { index: 6, label: "200 🪙", rewardCoins: 200, weight: 5, color: "#DB2777" },
  { index: 7, label: "1000 👑", rewardCoins: 1000, weight: 1, color: "#F59E0B" },
];

export async function ensureEmpireTables(prisma: PrismaClient) {
  const stmts = [
    `CREATE TABLE IF NOT EXISTS "SocialStory" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "text" TEXT NOT NULL DEFAULT '',
      "imageUrl" TEXT NOT NULL DEFAULT '',
      "bgColor" TEXT NOT NULL DEFAULT '',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "expiresAt" TIMESTAMP(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP + INTERVAL '24 hours')
    )`,
    `CREATE TABLE IF NOT EXISTS "MarketListing" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "sellerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "title" TEXT NOT NULL,
      "category" TEXT NOT NULL DEFAULT 'عام',
      "priceDzd" INTEGER NOT NULL DEFAULT 0,
      "city" TEXT NOT NULL DEFAULT 'دولي 🌍',
      "phone" TEXT NOT NULL DEFAULT '',
      "imageUrl" TEXT NOT NULL DEFAULT '',
      "emoji" TEXT NOT NULL DEFAULT '🛍️',
      "description" TEXT NOT NULL DEFAULT '',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "MarketOrder" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "listingId" TEXT NOT NULL DEFAULT '',
      "productTitle" TEXT NOT NULL,
      "priceDzd" INTEGER NOT NULL DEFAULT 0,
      "deliveryFee" INTEGER NOT NULL DEFAULT 600,
      "buyerId" TEXT NOT NULL DEFAULT '',
      "sellerId" TEXT NOT NULL DEFAULT '',
      "buyerName" TEXT NOT NULL,
      "phone" TEXT NOT NULL,
      "wilaya" TEXT NOT NULL,
      "status" TEXT NOT NULL DEFAULT 'قيد المراجعة',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "SocialNotification" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "emoji" TEXT NOT NULL DEFAULT '✨',
      "text" TEXT NOT NULL,
      "isRead" BOOLEAN NOT NULL DEFAULT false,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "UserCosmetic" (
      "userId" TEXT NOT NULL PRIMARY KEY,
      "ownedFramesJson" TEXT NOT NULL DEFAULT '[]',
      "ownedTitlesJson" TEXT NOT NULL DEFAULT '[]',
      "activeFrameId" TEXT NOT NULL DEFAULT '',
      "activeTitleId" TEXT NOT NULL DEFAULT '',
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "LuckyWheelSpin" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "userId" TEXT NOT NULL,
      "dateKey" TEXT NOT NULL,
      "sliceIndex" INTEGER NOT NULL,
      "rewardCoins" INTEGER NOT NULL,
      "label" TEXT NOT NULL,
      "isFree" BOOLEAN NOT NULL DEFAULT true,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "SocialPoll" (
      "postId" TEXT NOT NULL PRIMARY KEY,
      "optionsJson" TEXT NOT NULL DEFAULT '[]',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "SocialPollVote" (
      "postId" TEXT NOT NULL,
      "userId" TEXT NOT NULL,
      "optionId" TEXT NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY ("postId", "userId")
    )`,
    `CREATE TABLE IF NOT EXISTS "PostGift" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "postId" TEXT NOT NULL,
      "senderId" TEXT NOT NULL,
      "receiverId" TEXT NOT NULL,
      "giftId" TEXT NOT NULL,
      "giftEmoji" TEXT NOT NULL,
      "giftName" TEXT NOT NULL,
      "coins" INTEGER NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "DailyQuestClaim" (
      "userId" TEXT NOT NULL,
      "dateKey" TEXT NOT NULL,
      "questId" TEXT NOT NULL,
      "rewardCoins" INTEGER NOT NULL DEFAULT 0,
      "rewardXp" INTEGER NOT NULL DEFAULT 0,
      "claimedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY ("userId", "dateKey", "questId")
    )`,
    `CREATE TABLE IF NOT EXISTS "UserXpProfile" (
      "userId" TEXT NOT NULL PRIMARY KEY,
      "xp" INTEGER NOT NULL DEFAULT 0,
      "level" INTEGER NOT NULL DEFAULT 1,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "SocialBookmark" (
      "userId" TEXT NOT NULL,
      "postId" TEXT NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY ("userId", "postId")
    )`,
  ];

  for (const sql of stmts) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch (err) {
      console.error("Empire table init error:", err);
    }
  }
}

export async function pushCloudNotification(
  prisma: PrismaClient,
  userId: string,
  emoji: string,
  text: string
) {
  if (!userId || userId.startsWith("u_")) return;
  try {
    const id = `ntf_${crypto.randomBytes(6).toString("hex")}`;
    await prisma.$executeRaw`
      INSERT INTO "SocialNotification" ("id", "userId", "emoji", "text", "isRead")
      VALUES (${id}, ${userId}, ${emoji}, ${text.slice(0, 220)}, false)
    `;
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

function estimateDeliveryDzd(region: string): number {
  const w = region.toLowerCase();
  if (/عاصمة|مركز|دبي|الرياض|القاهرة|لندن|باريس|central|city/.test(w)) return 5;
  if (/دولي|شحن|international|global/.test(w)) return 15;
  return 10;
}

function pickWeightedSlice() {
  const total = WHEEL_SLICES.reduce((s, sl) => s + sl.weight, 0);
  let roll = Math.random() * total;
  for (const sl of WHEEL_SLICES) {
    roll -= sl.weight;
    if (roll <= 0) return sl;
  }
  return WHEEL_SLICES[0];
}

export function mountEmpireRoutes(
  app: Express,
  prisma: PrismaClient,
  requireAuth: (req: AuthReq, res: Response, next: NextFunction) => any
) {
  // ==========================================
  // 1) CLOUD 24H STORIES
  // ==========================================
  app.get("/api/stories", requireAuth, async (_req: AuthReq, res: Response) => {
    try {
      const rows = await prisma.$queryRaw<any[]>`
        SELECT s."id", s."userId", s."text", s."imageUrl", s."bgColor", s."createdAt", s."expiresAt",
               u."name" AS "userName", u."username", u."avatarUrl", u."verified"
        FROM "SocialStory" s
        JOIN "User" u ON u."id" = s."userId"
        WHERE s."expiresAt" > CURRENT_TIMESTAMP
        ORDER BY s."createdAt" DESC
        LIMIT 30
      `;
      res.json({ ok: true, stories: rows });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load stories" });
    }
  });

  app.post("/api/stories", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const text = String(req.body?.text || "").trim().slice(0, 300);
      const imageUrl = String(req.body?.imageUrl || "").trim();
      const bgColor = String(req.body?.bgColor || "").trim();
      if (!text && !imageUrl) {
        return res.status(400).json({ error: "أضف نصاً أو صورة للقصة" });
      }
      const id = `sto_${crypto.randomBytes(6).toString("hex")}`;
      await prisma.$executeRaw`
        INSERT INTO "SocialStory" ("id", "userId", "text", "imageUrl", "bgColor")
        VALUES (${id}, ${userId}, ${text}, ${imageUrl}, ${bgColor})
      `;
      res.status(201).json({ ok: true, id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to create story" });
    }
  });

  // ==========================================
  // 2) CLOUD 58-WILAYA MARKETPLACE & ORDERS
  // ==========================================
  app.get("/api/market/items", async (_req: Request, res: Response) => {
    try {
      const rows = await prisma.$queryRaw<any[]>`
        SELECT m.*, u."name" AS "sellerName", u."username" AS "sellerUsername", u."verified" AS "sellerVerified", u."avatarUrl" AS "sellerAvatarUrl"
        FROM "MarketListing" m
        JOIN "User" u ON u."id" = m."sellerId"
        ORDER BY m."createdAt" DESC
        LIMIT 80
      `;
      res.json({ ok: true, items: rows });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load market items" });
    }
  });

  app.post("/api/market/items", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const sellerId = req.userId!;
      const title = String(req.body?.title || "").trim().slice(0, 120);
      const category = String(req.body?.category || "عام").trim().slice(0, 40);
      const priceDzd = Math.max(1, Math.round(Number(req.body?.priceDzd) || 0));
      const city = String(req.body?.city || "دولي 🌍").trim().slice(0, 60);
      const phone = String(req.body?.phone || "").trim().slice(0, 30);
      const imageUrl = String(req.body?.imageUrl || "").trim();
      const emoji = String(req.body?.emoji || "🛍️").slice(0, 8);
      const description = String(req.body?.description || "").trim().slice(0, 500);
      if (!title || priceDzd <= 0) {
        return res.status(400).json({ error: "اسم المنتج والسعر مطلوبان" });
      }
      const id = `mkt_${crypto.randomBytes(6).toString("hex")}`;
      await prisma.$executeRaw`
        INSERT INTO "MarketListing" ("id", "sellerId", "title", "category", "priceDzd", "city", "phone", "imageUrl", "emoji", "description")
        VALUES (${id}, ${sellerId}, ${title}, ${category}, ${priceDzd}, ${city}, ${phone}, ${imageUrl}, ${emoji}, ${description})
      `;
      res.status(201).json({ ok: true, id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to create listing" });
    }
  });

  app.delete("/api/market/items/:id", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      await prisma.$executeRaw`
        DELETE FROM "MarketListing" WHERE "id" = ${req.params.id} AND "sellerId" = ${req.userId!}
      `;
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete listing" });
    }
  });

  app.post("/api/market/orders", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const buyerId = req.userId!;
      const listingId = String(req.body?.listingId || "");
      const productTitle = String(req.body?.productTitle || "").trim();
      const priceDzd = Math.max(0, Math.round(Number(req.body?.priceDzd) || 0));
      const sellerId = String(req.body?.sellerId || "");
      const buyerName = String(req.body?.buyerName || "").trim();
      const phone = String(req.body?.phone || "").trim();
      const wilaya = String(req.body?.wilaya || "دولي 🌍").trim();
      if (!productTitle || !buyerName || !phone) {
        return res.status(400).json({ error: "يرجى إكمال بيانات الطلب" });
      }
      const deliveryFee = estimateDeliveryDzd(wilaya);
      const id = `mord_${crypto.randomBytes(6).toString("hex")}`;
      await prisma.$executeRaw`
        INSERT INTO "MarketOrder" ("id", "listingId", "productTitle", "priceDzd", "deliveryFee", "buyerId", "sellerId", "buyerName", "phone", "wilaya", "status")
        VALUES (${id}, ${listingId}, ${productTitle}, ${priceDzd}, ${deliveryFee}, ${buyerId}, ${sellerId}, ${buyerName}, ${phone}, ${wilaya}, 'قيد التأكيد')
      `;
      if (sellerId && sellerId !== buyerId) {
        await pushCloudNotification(
          prisma,
          sellerId,
          "🛍️",
          `طلب جديد على منتجك "${productTitle}" من ${buyerName} (${wilaya})`
        );
      }
      res.status(201).json({ ok: true, id, deliveryFee });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to place order" });
    }
  });

  app.get("/api/market/orders", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const myId = req.userId!;
      const [purchases, sales] = await Promise.all([
        prisma.$queryRaw<any[]>`
          SELECT * FROM "MarketOrder" WHERE "buyerId" = ${myId} ORDER BY "createdAt" DESC LIMIT 40
        `,
        prisma.$queryRaw<any[]>`
          SELECT * FROM "MarketOrder" WHERE "sellerId" = ${myId} ORDER BY "createdAt" DESC LIMIT 40
        `,
      ]);
      res.json({ ok: true, purchases, sales });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load orders" });
    }
  });

  // ==========================================
  // 3) CLOUD NOTIFICATIONS
  // ==========================================
  app.get("/api/notifications", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const rows = await prisma.$queryRaw<any[]>`
        SELECT * FROM "SocialNotification"
        WHERE "userId" = ${req.userId!}
        ORDER BY "createdAt" DESC
        LIMIT 35
      `;
      res.json({ ok: true, notifications: rows });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load notifications" });
    }
  });

  app.post("/api/notifications/read", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      await prisma.$executeRaw`
        UPDATE "SocialNotification" SET "isRead" = true WHERE "userId" = ${req.userId!} AND "isRead" = false
      `;
      res.json({ ok: true });
    } catch {
      res.json({ ok: false });
    }
  });

  app.post("/api/notifications/push-token", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const token = String(req.body?.token || "").trim();
      if (!token) return res.status(400).json({ error: "token required" });
      await prisma.$executeRaw`
        INSERT INTO "DevicePushToken" ("expoPushToken", "userId", "updatedAt")
        VALUES (${token}, ${req.userId!}, CURRENT_TIMESTAMP)
        ON CONFLICT ("expoPushToken") DO UPDATE SET
          "userId" = ${req.userId!},
          "updatedAt" = CURRENT_TIMESTAMP
      `;
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save push token" });
    }
  });

  // ==========================================
  // 4) VIP COSMETICS CLOUD SYNC
  // ==========================================
  app.get("/api/cosmetics/me", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const rows = await prisma.$queryRaw<any[]>`
        SELECT * FROM "UserCosmetic" WHERE "userId" = ${req.userId!} LIMIT 1
      `;
      const row = rows[0];
      res.json({
        ok: true,
        cosmetics: row
          ? {
              ownedFrames: JSON.parse(row.ownedFramesJson || "[]"),
              ownedTitles: JSON.parse(row.ownedTitlesJson || "[]"),
              activeFrameId: row.activeFrameId || "",
              activeTitleId: row.activeTitleId || "",
            }
          : { ownedFrames: [], ownedTitles: [], activeFrameId: "", activeTitleId: "" },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load cosmetics" });
    }
  });

  app.post("/api/cosmetics/save", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const ownedFrames = Array.isArray(req.body?.ownedFrames) ? req.body.ownedFrames : [];
      const ownedTitles = Array.isArray(req.body?.ownedTitles) ? req.body.ownedTitles : [];
      const activeFrameId = String(req.body?.activeFrameId || "");
      const activeTitleId = String(req.body?.activeTitleId || "");
      await prisma.$executeRaw`
        INSERT INTO "UserCosmetic" ("userId", "ownedFramesJson", "ownedTitlesJson", "activeFrameId", "activeTitleId", "updatedAt")
        VALUES (${req.userId!}, ${JSON.stringify(ownedFrames)}, ${JSON.stringify(ownedTitles)}, ${activeFrameId}, ${activeTitleId}, CURRENT_TIMESTAMP)
        ON CONFLICT ("userId") DO UPDATE SET
          "ownedFramesJson" = EXCLUDED."ownedFramesJson",
          "ownedTitlesJson" = EXCLUDED."ownedTitlesJson",
          "activeFrameId" = EXCLUDED."activeFrameId",
          "activeTitleId" = EXCLUDED."activeTitleId",
          "updatedAt" = CURRENT_TIMESTAMP
      `;
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save cosmetics" });
    }
  });

  app.post("/api/cosmetics/purchase", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const kind = req.body?.kind === "title" ? "title" : "frame";
      const itemId = String(req.body?.itemId || "").trim();
      const cost = Math.max(0, Math.round(Number(req.body?.cost) || 0));
      if (!itemId) return res.status(400).json({ error: "عنصر غير صالح" });

      const pts = await getWalletPoints(prisma, userId);
      if (pts < cost) {
        return res.status(400).json({ error: `رصيدك الحالي (${pts} 🪙) لا يكفي (${cost} 🪙)` });
      }

      const existingRows = await prisma.$queryRaw<any[]>`
        SELECT * FROM "UserCosmetic" WHERE "userId" = ${userId} LIMIT 1
      `;
      const existing = existingRows[0];
      const ownedFrames: string[] = existing ? JSON.parse(existing.ownedFramesJson || "[]") : [];
      const ownedTitles: string[] = existing ? JSON.parse(existing.ownedTitlesJson || "[]") : [];
      let activeFrameId: string = existing?.activeFrameId || "";
      let activeTitleId: string = existing?.activeTitleId || "";

      if (kind === "frame") {
        if (!ownedFrames.includes(itemId)) ownedFrames.push(itemId);
        activeFrameId = itemId;
      } else {
        if (!ownedTitles.includes(itemId)) ownedTitles.push(itemId);
        activeTitleId = itemId;
      }

      await prisma.$transaction([
        prisma.$executeRaw`
          UPDATE "ArenaWallet"
          SET "points" = "points" - ${cost}, "updatedAt" = CURRENT_TIMESTAMP
          WHERE "userId" = ${userId} AND "points" >= ${cost}
        `,
        prisma.$executeRaw`
          INSERT INTO "UserCosmetic" ("userId", "ownedFramesJson", "ownedTitlesJson", "activeFrameId", "activeTitleId", "updatedAt")
          VALUES (${userId}, ${JSON.stringify(ownedFrames)}, ${JSON.stringify(ownedTitles)}, ${activeFrameId}, ${activeTitleId}, CURRENT_TIMESTAMP)
          ON CONFLICT ("userId") DO UPDATE SET
            "ownedFramesJson" = EXCLUDED."ownedFramesJson",
            "ownedTitlesJson" = EXCLUDED."ownedTitlesJson",
            "activeFrameId" = EXCLUDED."activeFrameId",
            "activeTitleId" = EXCLUDED."activeTitleId",
            "updatedAt" = CURRENT_TIMESTAMP
        `,
      ]);

      const updatedPts = await getWalletPoints(prisma, userId);
      res.json({
        ok: true,
        points: updatedPts,
        cosmetics: { ownedFrames, ownedTitles, activeFrameId, activeTitleId },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Purchase failed" });
    }
  });

  app.get("/api/cosmetics/map", async (_req: Request, res: Response) => {
    try {
      const rows = await prisma.$queryRaw<
        { userId: string; activeFrameId: string; activeTitleId: string }[]
      >`SELECT "userId", "activeFrameId", "activeTitleId" FROM "UserCosmetic"`;
      const map: Record<string, { activeFrameId: string; activeTitleId: string }> = {};
      for (const r of rows) {
        if (r.activeFrameId || r.activeTitleId) {
          map[r.userId] = { activeFrameId: r.activeFrameId, activeTitleId: r.activeTitleId };
        }
      }
      res.json({ ok: true, map });
    } catch {
      res.json({ ok: true, map: {} });
    }
  });

  // ==========================================
  // 5) ROYAL DAILY LUCKY WHEEL (SERVER RNG)
  // ==========================================
  app.get("/api/wheel/status", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const todayKey = new Date().toISOString().slice(0, 10);
      const [points, freeRows, recentSpins] = await Promise.all([
        getWalletPoints(prisma, userId),
        prisma.$queryRaw<{ id: string }[]>`
          SELECT "id" FROM "LuckyWheelSpin"
          WHERE "userId" = ${userId} AND "dateKey" = ${todayKey} AND "isFree" = true
          LIMIT 1
        `,
        prisma.$queryRaw<any[]>`
          SELECT "label", "rewardCoins", "isFree", "createdAt"
          FROM "LuckyWheelSpin"
          WHERE "userId" = ${userId}
          ORDER BY "createdAt" DESC
          LIMIT 8
        `,
      ]);
      res.json({
        ok: true,
        canFreeSpinToday: freeRows.length === 0,
        paidSpinCost: 100,
        points,
        slices: WHEEL_SLICES.map(({ index, label, rewardCoins, color }) => ({ index, label, rewardCoins, color })),
        recentSpins,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load wheel status" });
    }
  });

  app.post("/api/wheel/spin", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const todayKey = new Date().toISOString().slice(0, 10);
      const paid = Boolean(req.body?.paid);

      const freeRows = await prisma.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "LuckyWheelSpin"
        WHERE "userId" = ${userId} AND "dateKey" = ${todayKey} AND "isFree" = true
        LIMIT 1
      `;
      const canFree = freeRows.length === 0;
      const isFree = canFree && !paid;
      const spinCost = isFree ? 0 : 100;

      const curPts = await getWalletPoints(prisma, userId);
      if (!isFree && curPts < spinCost) {
        return res.status(400).json({ error: `رصيدك (${curPts} 🪙) لا يكفي لدورة إضافية (${spinCost} 🪙). عد غداً لدورتك المجانية!` });
      }

      const won = pickWeightedSlice();
      const netDelta = won.rewardCoins - spinCost;
      const spinId = `whl_${crypto.randomBytes(6).toString("hex")}`;

      await prisma.$transaction([
        prisma.$executeRaw`
          UPDATE "ArenaWallet"
          SET "points" = GREATEST(0, "points" + ${netDelta}), "updatedAt" = CURRENT_TIMESTAMP
          WHERE "userId" = ${userId}
        `,
        prisma.$executeRaw`
          INSERT INTO "LuckyWheelSpin" ("id", "userId", "dateKey", "sliceIndex", "rewardCoins", "label", "isFree")
          VALUES (${spinId}, ${userId}, ${todayKey}, ${won.index}, ${won.rewardCoins}, ${won.label}, ${isFree})
        `,
      ]);

      const nextPts = await getWalletPoints(prisma, userId);
      await pushCloudNotification(
        prisma,
        userId,
        "🎡",
        `ربحت +${won.rewardCoins} 🪙 من عجلة الحظ الملكية (${won.label})!`
      );
      res.json({
        ok: true,
        sliceIndex: won.index,
        label: won.label,
        rewardCoins: won.rewardCoins,
        isFree,
        points: nextPts,
        canFreeSpinToday: false,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Spin failed" });
    }
  });

  // ==========================================
  // 6) INTERACTIVE CLOUD POLLS ON POSTS
  // ==========================================
  app.post("/api/polls/:postId/vote", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const postId = String(req.params.postId);
      const optionId = String(req.body?.optionId || "").trim();
      if (!optionId) return res.status(400).json({ error: "اختر خياراً للتصويت" });
      await prisma.$executeRaw`
        INSERT INTO "SocialPollVote" ("postId", "userId", "optionId")
        VALUES (${postId}, ${req.userId!}, ${optionId})
        ON CONFLICT ("postId", "userId") DO UPDATE SET "optionId" = EXCLUDED."optionId"
      `;
      const counts = await prisma.$queryRaw<{ optionId: string; cnt: bigint }[]>`
        SELECT "optionId", COUNT(*)::bigint AS "cnt"
        FROM "SocialPollVote"
        WHERE "postId" = ${postId}
        GROUP BY "optionId"
      `;
      res.json({
        ok: true,
        votedOptionId: optionId,
        tallies: counts.map((c) => ({ optionId: c.optionId, count: Number(c.cnt) })),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Vote failed" });
    }
  });

  // ==========================================
  // 7) SHAHINAZ AI SMART ENGINE PRO
  // ==========================================
  app.post("/api/ai/assist", requireAuth, async (req: AuthReq, res: Response) => {
    const tool = String(req.body?.tool || "chat");
    const prompt = String(req.body?.prompt || "").trim();
    const buyPrice = Number(req.body?.buyPrice) || 0;
    const sellPrice = Number(req.body?.sellPrice) || 0;
    const deliveryCost = Number(req.body?.deliveryCost) || 10;
    const wilaya = String(req.body?.wilaya || "كل الدول 🌍").trim();
    const tone = String(req.body?.tone || "فخم").trim();
    const topic = prompt || "منتج مميز";

    if (tool === "profit") {
      const shipping = deliveryCost || estimateDeliveryDzd(wilaya);
      const net = sellPrice - buyPrice - shipping;
      const margin = sellPrice > 0 ? Math.round((net / sellPrice) * 100) : 0;
      const maxAdCpa = Math.max(0, Math.round(net * 0.45));
      const reply = [
        `💰 التحليل المالي الاحترافي لمنتج «${topic}»:`,
        `• سعر الشراء بالجملة: ${buyPrice.toLocaleString("en-US")} $`,
        `• سعر البيع للزبون: ${sellPrice.toLocaleString("en-US")} $`,
        `• التوصيل والمصاريف: ${shipping.toLocaleString("en-US")} $`,
        `━━━━━━━━━━━━━━`,
        `${net > 0 ? "✅" : "⚠️"} الربح الصافي للقطعة: ${net.toLocaleString("en-US")} $ (${margin}%)`,
        `📢 أقصى تكلفة إعلان آمنة للطلب (CPA): ${maxAdCpa.toLocaleString("en-US")} $`,
        `📈 توقع 30 طلب شهرياً: ${(net * 30).toLocaleString("en-US")} $ صافي`,
        `🚀 توقع 100 طلب شهرياً: ${(net * 100).toLocaleString("en-US")} $ صافي`,
      ].join("\n");
      return res.json({ ok: true, reply });
    }

    if (tool === "ad") {
      const opening =
        tone === "حماسي"
          ? `🔥 عرض عالمي حصري! الكمية محدودة الآن 🌍`
          : tone === "مقنع"
          ? `💡 لماذا يختار العملاء حول العالم ${topic}؟ الجودة والضمان قبل كل شيء ✨`
          : `👑 فخامة حصرية من SHAHINAZ — ${topic} بين يديك الآن ✨`;
      const reply = `${opening}\n\n📦 ${topic}\n✅ جودة أصلية مضمونة 100%\n🚚 توصيل دولي سريع إلى ${wilaya} مع ضمان المعاينة 💵\n🎁 عرض خاص لفترة محدودة — اطلب الآن أو راسلنا مباشرة في التطبيق!\n\n#SHAHINAZ #عالمي #توصيل_سريع #جودة_عالية`;
      return res.json({ ok: true, reply });
    }

    if (tool === "reels") {
      const reply = [
        `🎬 سيناريو ريلز فيروسي لـ «${topic}» (مدة 22 ثانية):`,
        ``,
        `⏱️ [0-3 ثوانٍ - الخطّاف البصري]: ابدأ بسؤال صادم أو لقطة قريبة: "هل جربت ${topic} بهذه الطريقة الاحترافية؟"`,
        `⏱️ [3-12 ثانية - الإثبات السريع]: صوّر التجربة الحقيقية أو قبل/بعد بإضاءة واضحة وموسيقى حماسية.`,
        `⏱️ [12-18 ثانية - الميزة القوية]: ركّز على سرعة التوصيل الدولي + ضمان الجودة.`,
        `⏱️ [18-22 ثانية - النداء للعمل CTA]: "اكتب (السعر) أو اسم مدينتك في التعليقات وسيصلك الرد فوراً 👇🔥"`,
      ].join("\n");
      return res.json({ ok: true, reply });
    }

    if (tool === "bio") {
      const reply = [
        `✨ 3 خيارات بايو VIP احترافية لحسابك على SHAHINAZ:`,
        ``,
        `1️⃣ 👑 ${topic} | جودة عالمية 💎\n🚚 توصيل سريع لجميع الدول 🌍 | الدفع المرن\n📩 الطلب في الخاص`,
        ``,
        `2️⃣ ⚡ صانع محتوى وتجارة عالمية 🌍\n🎯 ${topic} · تحديثات وعروض يومية 🔥`,
        ``,
        `3️⃣ ✦ ${topic} ✦\nأفكار حصرية · تحديات 1v1 · تواصل مباشر 🤍`,
      ].join("\n");
      return res.json({ ok: true, reply });
    }

    if (tool === "hashtags") {
      const slug = topic.replace(/[^\p{L}\p{N}_]+/gu, "_").replace(/^_|_$/g, "") || "SHAHINAZ";
      return res.json({
        ok: true,
        reply: `🏷️ باقة هاشتاقات مضاعفة للوصول العالمي:\n\n#${slug} #SHAHINAZ #عالمي #ترند_اليوم #إبداع #لايف #تجارة_عالمية #تحدي #عروض_حصرية`,
      });
    }

    // Conversational AI chat assistant
    const lower = topic.toLowerCase();
    let reply = "";
    if (/مبيعات|إعلان|منتج|زبائن|بيع|سوق/.test(lower)) {
      reply = `🚀 خطة عملية لمضاعفة المبيعات على SHAHINAZ لـ «${topic}»:\n\n1️⃣ انشر ريلز قصير (أقل من 20 ثانية) يظهر المنتج وهو يُستعمل فعلياً.\n2️⃣ اعرض المنتج في **سوق شاهيناز** مع صورة واضحة وتوضيح تفاصيل الشحن.\n3️⃣ قدّم عرضاً واضحاً: "شحن مجاني عند طلب قطعتين + ضمان الجودة".\n4️⃣ استخدم **حاسبة الربح** هنا للتأكد أن هامش الربح يغطي الإعلان ويبقي لك فائداً صافياً ممتازاً!`;
    } else if (/فوز|لعبة|لودو|دومينو|نقاط|كوينز|تحدي/.test(lower)) {
      reply = `🎮 أسرار جمع النقاط (الكوينز) بسرعة في SHAHINAZ:\n\n• 🎡 أدر **عجلة الحظ اليومية** مجاناً كل يوم (+10 إلى +1,000 🪙)!\n• 🔥 حافظ على **الستريك اليومي** (حتى +500 🪙 في اليوم السابع).\n• 🎯 أنجز **المهام اليومية** واجمع نقاط الخبرة XP.\n• ⚔️ العب في **ساحة 1v1** (الدومينو، اللودو، ركلات الترجيح) وانضم لقبيلة لتربح كؤوساً وجوائز مضاعفة!`;
    } else if (/متابعين|مشاهدات|ريلز|تفاعل|محتوى/.test(lower)) {
      reply = `📈 4 أسرار لتصدّر صفحة "ترند 🔥" وزيادة متابعيك في SHAHINAZ:\n\n1️⃣ انشر صورة عالية الجودة مع استطلاع رأي (Poll) — التعليقات والتصويت يرفعان تقييم المنشور 3 أضعاف.\n2️⃣ استخدم هاشتاق مدينتك أو مجالك مع #SHAHINAZ.\n3️⃣ اطرح سؤالاً بسيطاً في نهاية المنشور لتشجيع النقاش.\n4️⃣ فعّل إطار VIP مميزاً على صورتك ليلفت الانتباه فوراً!`;
    } else {
      reply = `✨ أهلاً بك في **SHAHINAZ AI Pro**!\n\nسؤالك: «${topic}»\n\nإليك توصية سريعة لك:\n• إذا كنت تبني جمهورك: ركّز على فيديوهات قصيرة واضحة في أول 3 ثوانٍ ونشر منتظم يومياً في أوقات الذروة المسائية 🌍.\n• إذا كنت تبيع منتجاً: اذكر السعر والتوصيل الدولي بوضوح واربطه بسوق شاهيناز.\n\n💡 جرّب أيضاً أدوات الاستوديو في الأعلى (كاتب إعلانات، أفكار ريلز، حاسبة ربح، وصانع البايو)!`;
    }
    res.json({ ok: true, reply });
  });

  // ==========================================
  // 8) POST ROYAL GIFTS (SUPER TIPS)
  // ==========================================
  const GIFT_CATALOG = [
    { id: "rose", emoji: "🌹", name: "وردة ملكية", coins: 15 },
    { id: "coffee", emoji: "☕", name: "قهوة جزائرية", coins: 30 },
    { id: "fire", emoji: "🔥", name: "شعلة حماس", coins: 60 },
    { id: "crown", emoji: "👑", name: "تاج الإمبراطور", coins: 150 },
    { id: "diamond", emoji: "💎", name: "ماسة شاهيناز", coins: 300 },
  ];

  function computeLevelInfo(xp: number) {
    const safeXp = Math.max(0, Math.floor(xp || 0));
    const level = Math.floor(safeXp / 200) + 1;
    const currentLevelXp = safeXp % 200;
    const nextLevelXp = 200;
    const rankTitle =
      level >= 15
        ? "إمبراطور أسطوري 👑"
        : level >= 10
        ? "ملك شاهيناز 💎"
        : level >= 6
        ? "نجم ماسي ✨"
        : level >= 3
        ? "مبدع نشط 🔥"
        : "عضو صاعد 🌱";
    return { xp: safeXp, level, currentLevelXp, nextLevelXp, rankTitle };
  }

  async function addXp(userId: string, deltaXp: number) {
    await prisma.$executeRaw`
      INSERT INTO "UserXpProfile" ("userId", "xp", "level", "updatedAt")
      VALUES (${userId}, ${deltaXp}, ${Math.floor(deltaXp / 200) + 1}, CURRENT_TIMESTAMP)
      ON CONFLICT ("userId") DO UPDATE SET
        "xp" = "UserXpProfile"."xp" + ${deltaXp},
        "level" = (("UserXpProfile"."xp" + ${deltaXp}) / 200) + 1,
        "updatedAt" = CURRENT_TIMESTAMP
    `;
    const rows = await prisma.$queryRaw<{ xp: number }[]>`
      SELECT "xp" FROM "UserXpProfile" WHERE "userId" = ${userId} LIMIT 1
    `;
    return computeLevelInfo(rows[0]?.xp ?? deltaXp);
  }

  app.get("/api/posts/gifts/summary", async (_req: Request, res: Response) => {
    try {
      const rows = await prisma.$queryRaw<
        { postId: string; totalCoins: any; count: any; emojis: string }[]
      >`
        SELECT "postId",
               SUM("coins")::int AS "totalCoins",
               COUNT(*)::int AS "count",
               STRING_AGG("giftEmoji", ',') AS "emojis"
        FROM "PostGift"
        GROUP BY "postId"
        LIMIT 200
      `;
      const giftsByPost: Record<string, { totalCoins: number; count: number; topEmojis: string[] }> = {};
      for (const r of rows) {
        const list = String(r.emojis || "")
          .split(",")
          .filter(Boolean);
        const uniq = Array.from(new Set(list)).slice(0, 3);
        giftsByPost[r.postId] = {
          totalCoins: Number(r.totalCoins || 0),
          count: Number(r.count || 0),
          topEmojis: uniq,
        };
      }
      res.json({ ok: true, catalog: GIFT_CATALOG, giftsByPost });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load gifts" });
    }
  });

  app.post("/api/posts/:postId/gift", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const senderId = req.userId!;
      const postId = String(req.params.postId || "");
      const giftId = String(req.body?.giftId || "");
      const gift = GIFT_CATALOG.find((g) => g.id === giftId);
      if (!gift) return res.status(400).json({ error: "هدية غير صالحة" });

      const post = await prisma.post.findUnique({
        where: { id: postId },
        select: { id: true, authorId: true },
      });
      if (!post) return res.status(404).json({ error: "المنشور غير موجود" });
      if (post.authorId === senderId) {
        return res.status(400).json({ error: "لا يمكنك إرسال هدية لمنشورك الخاص" });
      }

      const senderPoints = await getWalletPoints(prisma, senderId);
      if (senderPoints < gift.coins) {
        return res.status(400).json({ error: `رصيدك غير كافٍ (${senderPoints} 🪙) — تحتاج ${gift.coins} 🪙` });
      }

      await getWalletPoints(prisma, post.authorId);
      const id = `gft_${crypto.randomBytes(6).toString("hex")}`;

      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`
          UPDATE "ArenaWallet" SET "points" = "points" - ${gift.coins} WHERE "userId" = ${senderId}
        `;
        await tx.$executeRaw`
          UPDATE "ArenaWallet" SET "points" = "points" + ${gift.coins} WHERE "userId" = ${post.authorId}
        `;
        await tx.$executeRaw`
          INSERT INTO "PostGift" ("id", "postId", "senderId", "receiverId", "giftId", "giftEmoji", "giftName", "coins")
          VALUES (${id}, ${postId}, ${senderId}, ${post.authorId}, ${gift.id}, ${gift.emoji}, ${gift.name}, ${gift.coins})
        `;
      });

      const sender = await prisma.user.findUnique({ where: { id: senderId }, select: { name: true } });
      await pushCloudNotification(
        prisma,
        post.authorId,
        gift.emoji,
        `${sender?.name || "عضو"} أهداك ${gift.name} (${gift.coins} 🪙) على منشورك!`
      );

      const xpProfile = await addXp(senderId, 20);
      const updatedPoints = await getWalletPoints(prisma, senderId);
      res.status(201).json({ ok: true, gift, points: updatedPoints, xpProfile });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to send gift" });
    }
  });

  // ==========================================
  // 9) DAILY QUESTS & XP LEVELING SYSTEM
  // ==========================================
  const QUEST_DEFS = [
    { id: "login", title: "الحضور الملكي اليومي", desc: "افتح تطبيق شاهيناز اليوم", emoji: "☀️", target: 1, rewardCoins: 0, rewardXp: 30 },
    { id: "post", title: "صانع محتوى نشط", desc: "انشر منشوراً جديداً اليوم", emoji: "📝", target: 1, rewardCoins: 0, rewardXp: 60 },
    { id: "like", title: "داعم المجتمع", desc: "تفاعل بإعجاب مع 3 منشورات اليوم", emoji: "❤️", target: 3, rewardCoins: 0, rewardXp: 40 },
    { id: "arena", title: "محارب الساحة والدردشة", desc: "أرسل رسالة في الدردشة أو البث المباشر", emoji: "💬", target: 1, rewardCoins: 0, rewardXp: 80 },
  ];

  async function computeUserDailyProgress(userId: string) {
    const todayKey = new Date().toISOString().slice(0, 10);
    const startOfDay = new Date(`${todayKey}T00:00:00.000Z`);

    const [postsToday, likesToday, msgToday, claimsRows, xpRows] =
      await Promise.all([
        prisma.post.count({ where: { authorId: userId, createdAt: { gte: startOfDay } } }).catch(() => 0),
        prisma.like.count({ where: { userId, createdAt: { gte: startOfDay } } }).catch(() => 0),
        prisma.message.count({ where: { senderId: userId, createdAt: { gte: startOfDay } } }).catch(() => 0),
        prisma.$queryRaw<{ questId: string }[]>`
          SELECT "questId" FROM "DailyQuestClaim" WHERE "userId" = ${userId} AND "dateKey" = ${todayKey}
        `.catch(() => [] as { questId: string }[]),
        prisma.$queryRaw<{ xp: number }[]>`
          SELECT "xp" FROM "UserXpProfile" WHERE "userId" = ${userId} LIMIT 1
        `.catch(() => [] as { xp: number }[]),
      ]);

    const claimedSet = new Set(claimsRows.map((c: { questId: string }) => c.questId));
    const progressMap: Record<string, number> = {
      login: 1,
      post: postsToday,
      like: likesToday,
      arena: msgToday > 0 ? 1 : 0,
    };

    const quests = QUEST_DEFS.map((q) => {
      const current = Math.min(q.target, progressMap[q.id] || 0);
      return {
        ...q,
        current,
        completed: current >= q.target,
        claimed: claimedSet.has(q.id),
      };
    });

    const xpProfile = computeLevelInfo(xpRows[0]?.xp ?? 0);
    return { todayKey, quests, xpProfile };
  }

  app.get("/api/quests/me", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const data = await computeUserDailyProgress(req.userId!);
      res.json({ ok: true, ...data });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load quests" });
    }
  });

  app.post("/api/quests/claim", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const questId = String(req.body?.questId || "");
      const data = await computeUserDailyProgress(userId);
      const quest = data.quests.find((q) => q.id === questId);
      if (!quest) return res.status(404).json({ error: "المهمة غير موجودة" });
      if (quest.claimed) return res.status(400).json({ error: "تم استلام مكافأة هذه المهمة اليوم" });
      if (!quest.completed) return res.status(400).json({ error: "أكمل المهمة أولاً لاستلام المكافأة" });

      await prisma.$executeRaw`
        INSERT INTO "DailyQuestClaim" ("userId", "dateKey", "questId", "rewardCoins", "rewardXp")
        VALUES (${userId}, ${data.todayKey}, ${quest.id}, 0, ${quest.rewardXp})
      `;
      const xpProfile = await addXp(userId, quest.rewardXp);
      const points = await getWalletPoints(prisma, userId);

      res.json({ ok: true, rewardCoins: 0, rewardXp: quest.rewardXp, points, xpProfile });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to claim quest" });
    }
  });

  // ==========================================
  // 9.5) WALLET TOP-UP REQUESTS (الشحن)
  // ==========================================
  const TOPUP_PACKAGES = [
    { id: "p1", label: "100 🪙", coins: 100, amountUsd: 1 },
    { id: "p2", label: "500 🪙", coins: 500, amountUsd: 5 },
    { id: "p3", label: "1,200 🪙", coins: 1200, amountUsd: 10 },
    { id: "p4", label: "3,000 🪙", coins: 3000, amountUsd: 25 },
    { id: "p5", label: "7,000 🪙", coins: 7000, amountUsd: 50 },
  ];

  app.get("/api/wallet/topup-requests", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const requests = await prisma.$queryRaw<any[]>`
        SELECT * FROM "TopUpRequest"
        WHERE "userId" = ${req.userId!}
        ORDER BY "createdAt" DESC
        LIMIT 25
      `;
      res.json({ ok: true, packages: TOPUP_PACKAGES, requests });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load topups" });
    }
  });

  app.post("/api/wallet/topup-request", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const packageId = String(req.body?.packageId || "");
      const method = String(req.body?.method || "بطاقة بنكية 💳").slice(0, 60);
      const reference = String(req.body?.reference || "").trim().slice(0, 140);
      const pkg = TOPUP_PACKAGES.find((p) => p.id === packageId);
      if (!pkg) return res.status(400).json({ error: "يرجى اختيار باقة شحن صالحة" });

      const id = `top_${crypto.randomBytes(6).toString("hex")}`;
      await prisma.$executeRaw`
        INSERT INTO "TopUpRequest" ("id", "userId", "packageLabel", "coins", "amountUsd", "method", "reference", "status")
        VALUES (${id}, ${userId}, ${pkg.label}, ${pkg.coins}, ${pkg.amountUsd}, ${method}, ${reference}, 'قيد المراجعة')
      `;
      res.status(201).json({
        ok: true,
        id,
        message: `تم إرسال طلب شحن ${pkg.label} ($${pkg.amountUsd}) — قيد المراجعة من الإدارة ✅`,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "تعذر إرسال طلب الشحن" });
    }
  });

  // ==========================================
  // 10) MARKET ORDER STATUS MANAGEMENT
  // ==========================================
  app.patch("/api/market/orders/:id/status", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const orderId = String(req.params.id || "");
      const status = String(req.body?.status || "").trim();
      const allowed = ["قيد المراجعة", "تم التأكيد", "جاري التوصيل", "تم التسليم", "ملغى"];
      if (!allowed.includes(status)) {
        return res.status(400).json({ error: "حالة الطلب غير صالحة" });
      }

      const rows = await prisma.$queryRaw<any[]>`
        SELECT * FROM "MarketOrder" WHERE "id" = ${orderId} LIMIT 1
      `;
      const order = rows[0];
      if (!order) return res.status(404).json({ error: "الطلب غير موجود" });
      if (order.sellerId !== userId && order.buyerId !== userId) {
        return res.status(403).json({ error: "غير مصرح بتحديث هذا الطلب" });
      }

      await prisma.$executeRaw`
        UPDATE "MarketOrder" SET "status" = ${status} WHERE "id" = ${orderId}
      `;

      if (order.buyerId && order.buyerId !== userId) {
        await pushCloudNotification(
          prisma,
          order.buyerId,
          status === "تم التسليم" ? "✅" : status === "جاري التوصيل" ? "🚚" : "📦",
          `تحديث طلبك «${order.productTitle}»: ${status}`
        );
      }

      res.json({ ok: true, id: orderId, status });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update order status" });
    }
  });

  // ==========================================
  // 11) CLOUD BOOKMARKS
  // ==========================================
  app.get("/api/bookmarks", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const rows = await prisma.$queryRaw<{ postId: string }[]>`
        SELECT "postId" FROM "SocialBookmark" WHERE "userId" = ${req.userId!} ORDER BY "createdAt" DESC
      `;
      res.json({ ok: true, postIds: rows.map((r) => r.postId) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load bookmarks" });
    }
  });

  app.post("/api/bookmarks/:postId", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const userId = req.userId!;
      const postId = String(req.params.postId || "");
      const existing = await prisma.$queryRaw<{ postId: string }[]>`
        SELECT "postId" FROM "SocialBookmark" WHERE "userId" = ${userId} AND "postId" = ${postId} LIMIT 1
      `;
      if (existing.length > 0) {
        await prisma.$executeRaw`
          DELETE FROM "SocialBookmark" WHERE "userId" = ${userId} AND "postId" = ${postId}
        `;
        return res.json({ ok: true, bookmarked: false });
      }
      await prisma.$executeRaw`
        INSERT INTO "SocialBookmark" ("userId", "postId") VALUES (${userId}, ${postId}) ON CONFLICT DO NOTHING
      `;
      res.json({ ok: true, bookmarked: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to toggle bookmark" });
    }
  });

  // ==========================================
  // 12) ROYAL MEMBER PROFILE CARD
  // ==========================================
  app.get("/api/members/:userId/card", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const targetId = String(req.params.userId || "");
      const user = await prisma.user.findUnique({
        where: { id: targetId },
        select: {
          id: true,
          name: true,
          username: true,
          bio: true,
          avatarUrl: true,
          verified: true,
          createdAt: true,
        },
      });
      if (!user) return res.status(404).json({ error: "المستخدم غير موجود" });

      const [postsCount, followersCount, followingCount, walletRows, cosRows, xpRows, giftRows] = await Promise.all([
        prisma.post.count({ where: { authorId: targetId } }).catch(() => 0),
        prisma.friendRequest.count({ where: { receiverId: targetId, status: "ACCEPTED" } }).catch(() => 0),
        prisma.friendRequest.count({ where: { senderId: targetId, status: "ACCEPTED" } }).catch(() => 0),
        prisma.$queryRaw<{ points: number; wins: number; losses: number }[]>`
          SELECT "points", "wins", "losses" FROM "ArenaWallet" WHERE "userId" = ${targetId} LIMIT 1
        `.catch(() => []),
        prisma.$queryRaw<{ activeFrameId: string; activeTitleId: string }[]>`
          SELECT "activeFrameId", "activeTitleId" FROM "UserCosmetic" WHERE "userId" = ${targetId} LIMIT 1
        `.catch(() => []),
        prisma.$queryRaw<{ xp: number }[]>`
          SELECT "xp" FROM "UserXpProfile" WHERE "userId" = ${targetId} LIMIT 1
        `.catch(() => []),
        prisma.$queryRaw<{ totalCoins: any; count: any }[]>`
          SELECT COALESCE(SUM("coins"), 0)::int AS "totalCoins", COUNT(*)::int AS "count"
          FROM "PostGift" WHERE "receiverId" = ${targetId}
        `.catch(() => []),
      ]);

      res.json({
        ok: true,
        member: {
          id: user.id,
          name: user.name,
          username: user.username,
          bio: user.bio || "",
          avatarUrl: user.avatarUrl || "",
          verified: Boolean(user.verified),
          postsCount,
          followersCount,
          followingCount,
          isFollowing: false,
          wallet: walletRows[0] || { points: 200, wins: 0, losses: 0 },
          cosmetics: cosRows[0] || { activeFrameId: "", activeTitleId: "" },
          xpProfile: computeLevelInfo(xpRows[0]?.xp ?? 0),
          giftsReceived: {
            totalCoins: Number(giftRows[0]?.totalCoins || 0),
            count: Number(giftRows[0]?.count || 0),
          },
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load member card" });
    }
  });

  // ==========================================
  // 13) ADMIN EMPIRE v4.5 STATS
  // ==========================================
  app.get("/api/admin/empire-stats", requireAuth, async (_req: AuthReq, res: Response) => {
    try {
      const [stories, marketItems, orders, gifts, wheelSpins, questsClaimed] = await Promise.all([
        prisma.$queryRaw<{ c: any }[]>`SELECT COUNT(*)::int AS c FROM "SocialStory" WHERE "expiresAt" > CURRENT_TIMESTAMP`.then((r) => Number(r[0]?.c || 0)).catch(() => 0),
        prisma.$queryRaw<{ c: any }[]>`SELECT COUNT(*)::int AS c FROM "MarketListing"`.then((r) => Number(r[0]?.c || 0)).catch(() => 0),
        prisma.$queryRaw<{ c: any }[]>`SELECT COUNT(*)::int AS c FROM "MarketOrder"`.then((r) => Number(r[0]?.c || 0)).catch(() => 0),
        prisma.$queryRaw<{ c: any; coins: any }[]>`SELECT COUNT(*)::int AS c, COALESCE(SUM("coins"), 0)::int AS coins FROM "PostGift"`.then((r) => ({ count: Number(r[0]?.c || 0), coins: Number(r[0]?.coins || 0) })).catch(() => ({ count: 0, coins: 0 })),
        prisma.$queryRaw<{ c: any }[]>`SELECT COUNT(*)::int AS c FROM "LuckyWheelSpin"`.then((r) => Number(r[0]?.c || 0)).catch(() => 0),
        prisma.$queryRaw<{ c: any }[]>`SELECT COUNT(*)::int AS c FROM "DailyQuestClaim"`.then((r) => Number(r[0]?.c || 0)).catch(() => 0),
      ]);
      res.json({ ok: true, stats: { stories, marketItems, orders, gifts, wheelSpins, questsClaimed } });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load empire stats" });
    }
  });
}
