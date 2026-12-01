import type { Express, NextFunction, Request, Response } from "express";
import type { PrismaClient } from "@prisma/client";
import crypto from "crypto";
import { pushCloudNotification } from "./empire";

export async function ensureAdminEmpireTables(prisma: PrismaClient) {
  const stmts = [
    `CREATE TABLE IF NOT EXISTS "AdminCloudConfig" (
      "key" TEXT NOT NULL PRIMARY KEY,
      "value" TEXT NOT NULL DEFAULT '',
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "AdminAuditLog" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "action" TEXT NOT NULL,
      "target" TEXT NOT NULL DEFAULT '',
      "details" TEXT NOT NULL DEFAULT '',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
  ];
  for (const sql of stmts) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch (err) {
      console.error("AdminEmpire table init error:", err);
    }
  }
}

export async function recordAudit(
  prisma: PrismaClient,
  action: string,
  target = "",
  details = ""
) {
  try {
    const id = `aud_${crypto.randomBytes(6).toString("hex")}`;
    await prisma.$executeRaw`
      INSERT INTO "AdminAuditLog" ("id", "action", "target", "details")
      VALUES (${id}, ${action.slice(0, 100)}, ${target.slice(0, 100)}, ${details.slice(0, 260)})
    `;
  } catch {
    // non-fatal
  }
}

async function getConfigMap(prisma: PrismaClient): Promise<Record<string, string>> {
  try {
    const rows = await prisma.$queryRaw<{ key: string; value: string }[]>`
      SELECT "key", "value" FROM "AdminCloudConfig"
    `;
    const map: Record<string, string> = {};
    for (const r of rows) map[r.key] = r.value;
    return map;
  } catch {
    return {};
  }
}

async function setConfigKey(prisma: PrismaClient, key: string, value: string) {
  await prisma.$executeRaw`
    INSERT INTO "AdminCloudConfig" ("key", "value", "updatedAt")
    VALUES (${key}, ${value}, CURRENT_TIMESTAMP)
    ON CONFLICT ("key") DO UPDATE SET "value" = ${value}, "updatedAt" = CURRENT_TIMESTAMP
  `;
}

export function mountAdminEmpireRoutes(
  app: Express,
  prisma: PrismaClient,
  requireAdminPin: (req: Request, res: Response, next: NextFunction) => any
) {
  // Public app config read by all clients on boot/refresh
  app.get("/api/app/config", async (_req: Request, res: Response) => {
    const cfg = await getConfigMap(prisma);
    let bannedWords: string[] = [];
    try {
      bannedWords = cfg.bannedWordsJson ? JSON.parse(cfg.bannedWordsJson) : [];
    } catch {
      bannedWords = [];
    }
    res.json({
      ok: true,
      config: {
        announcement:
          cfg.announcement ??
          "👑 مرحباً بكم في SHAHINAZ v6.0 — الشبكة الاجتماعية العالمية الفاخرة · مكالمات + ساحة + سوق عالمي 🌍",
        maintenanceMode: cfg.maintenanceMode === "true",
        allowRegistration: cfg.allowRegistration !== "false",
        marketEnabled: cfg.marketEnabled !== "false",
        audioRoomsEnabled: cfg.audioRoomsEnabled !== "false",
        bannedWords: Array.isArray(bannedWords) ? bannedWords : [],
      },
    });
  });

  // Update global cloud config
  app.put("/api/admin/config", requireAdminPin, async (req: Request, res: Response) => {
    try {
      const b = req.body || {};
      const updates: string[] = [];
      if (typeof b.announcement === "string") {
        await setConfigKey(prisma, "announcement", b.announcement.trim().slice(0, 260));
        updates.push("announcement");
      }
      if (typeof b.maintenanceMode === "boolean") {
        await setConfigKey(prisma, "maintenanceMode", String(b.maintenanceMode));
        updates.push(`maintenanceMode=${b.maintenanceMode}`);
      }
      if (typeof b.allowRegistration === "boolean") {
        await setConfigKey(prisma, "allowRegistration", String(b.allowRegistration));
        updates.push(`allowRegistration=${b.allowRegistration}`);
      }
      if (typeof b.marketEnabled === "boolean") {
        await setConfigKey(prisma, "marketEnabled", String(b.marketEnabled));
        updates.push(`marketEnabled=${b.marketEnabled}`);
      }
      if (typeof b.audioRoomsEnabled === "boolean") {
        await setConfigKey(prisma, "audioRoomsEnabled", String(b.audioRoomsEnabled));
        updates.push(`audioRoomsEnabled=${b.audioRoomsEnabled}`);
      }
      if (Array.isArray(b.bannedWords)) {
        const clean = b.bannedWords
          .map((w: any) => String(w || "").trim())
          .filter(Boolean)
          .slice(0, 120);
        await setConfigKey(prisma, "bannedWordsJson", JSON.stringify(clean));
        updates.push(`bannedWords(${clean.length})`);
      }
      if (updates.length > 0) {
        await recordAudit(prisma, "تحديث إعدادات السحابة", "AppConfig", updates.join(", "));
      }
      const cfg = await getConfigMap(prisma);
      res.json({ ok: true, updated: updates, cfg });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update config" });
    }
  });

  // Global cloud push notification to ALL registered users
  app.post("/api/admin/broadcast", requireAdminPin, async (req: Request, res: Response) => {
    try {
      const emoji = String(req.body?.emoji || "📢").slice(0, 8);
      const text = String(req.body?.text || "").trim().slice(0, 220);
      if (!text) return res.status(400).json({ error: "نص الإشعار مطلوب" });

      const users = await prisma.user.findMany({ select: { id: true } });
      for (const u of users) {
        await pushCloudNotification(prisma, u.id, emoji, text);
      }
      await recordAudit(prisma, "بث إشعار جماعي", `${users.length} عضو`, `${emoji} ${text}`);
      res.json({ ok: true, sentCount: users.length });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to broadcast" });
    }
  });

  // Cloud Audit Log
  app.get("/api/admin/audit", requireAdminPin, async (_req: Request, res: Response) => {
    try {
      const logs = await prisma.$queryRaw<any[]>`
        SELECT * FROM "AdminAuditLog" ORDER BY "createdAt" DESC LIMIT 80
      `;
      res.json({ ok: true, logs });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load audit logs" });
    }
  });

  // All 58-wilaya COD orders (Admin View)
  app.get("/api/admin/orders", requireAdminPin, async (_req: Request, res: Response) => {
    try {
      const orders = await prisma.$queryRaw<any[]>`
        SELECT * FROM "MarketOrder" ORDER BY "createdAt" DESC LIMIT 120
      `;
      const summary = {
        total: orders.length,
        pending: orders.filter((o) => o.status === "قيد المراجعة").length,
        confirmed: orders.filter((o) => o.status === "تم التأكيد").length,
        delivering: orders.filter((o) => o.status === "جاري التوصيل").length,
        delivered: orders.filter((o) => o.status === "تم التسليم").length,
        cancelled: orders.filter((o) => o.status === "ملغى").length,
        totalRevenueDzd: orders
          .filter((o) => o.status !== "ملغى")
          .reduce((s, o) => s + Number(o.priceDzd || 0) + Number(o.deliveryFee || 0), 0),
      };
      res.json({ ok: true, orders, summary });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load orders" });
    }
  });

  // Admin override order status + notify buyer
  app.patch("/api/admin/orders/:id/status", requireAdminPin, async (req: Request, res: Response) => {
    try {
      const orderId = String(req.params.id || "");
      const status = String(req.body?.status || "").trim();
      const allowed = ["قيد المراجعة", "تم التأكيد", "جاري التوصيل", "تم التسليم", "ملغى"];
      if (!allowed.includes(status)) {
        return res.status(400).json({ error: "حالة غير صالحة" });
      }
      const rows = await prisma.$queryRaw<any[]>`
        SELECT * FROM "MarketOrder" WHERE "id" = ${orderId} LIMIT 1
      `;
      const order = rows[0];
      if (!order) return res.status(404).json({ error: "الطلب غير موجود" });

      await prisma.$executeRaw`
        UPDATE "MarketOrder" SET "status" = ${status} WHERE "id" = ${orderId}
      `;
      if (order.buyerId) {
        await pushCloudNotification(
          prisma,
          order.buyerId,
          status === "تم التسليم" ? "✅" : status === "جاري التوصيل" ? "🚚" : "📦",
          `تحديث إداري لطلبك «${order.productTitle}»: ${status}`
        );
      }
      await recordAudit(prisma, "تحديث حالة طلب", orderId, `${order.productTitle} → ${status}`);
      res.json({ ok: true, id: orderId, status });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update order" });
    }
  });

  // Admin Market Listings management
  app.get("/api/admin/market-items", requireAdminPin, async (_req: Request, res: Response) => {
    try {
      const items = await prisma.$queryRaw<any[]>`
        SELECT m.*, u."name" AS "sellerName", u."username" AS "sellerUsername"
        FROM "MarketListing" m
        LEFT JOIN "User" u ON u."id" = m."sellerId"
        ORDER BY m."createdAt" DESC
        LIMIT 100
      `;
      res.json({ ok: true, items });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load market items" });
    }
  });

  app.delete("/api/admin/market-items/:id", requireAdminPin, async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || "");
      await prisma.$executeRaw`DELETE FROM "MarketListing" WHERE "id" = ${id}`;
      await recordAudit(prisma, "حذف منتج من السوق", id);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete market item" });
    }
  });

  // Admin Stories moderation
  app.get("/api/admin/stories", requireAdminPin, async (_req: Request, res: Response) => {
    try {
      const stories = await prisma.$queryRaw<any[]>`
        SELECT s.*, u."name" AS "userName", u."username"
        FROM "SocialStory" s
        LEFT JOIN "User" u ON u."id" = s."userId"
        WHERE s."expiresAt" > CURRENT_TIMESTAMP
        ORDER BY s."createdAt" DESC
        LIMIT 60
      `;
      res.json({ ok: true, stories });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load stories" });
    }
  });

  app.delete("/api/admin/stories/:id", requireAdminPin, async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || "");
      await prisma.$executeRaw`DELETE FROM "SocialStory" WHERE "id" = ${id}`;
      await recordAudit(prisma, "حذف قصة 24 ساعة", id);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete story" });
    }
  });

  // Admin Live & Audio Rooms Moderation
  app.get("/api/admin/rooms", requireAdminPin, async (_req: Request, res: Response) => {
    try {
      const rooms = await prisma.liveRoom.findMany({
        where: { isActive: true },
        orderBy: { createdAt: "desc" },
        take: 60,
        include: {
          host: { select: { id: true, name: true, username: true } },
        },
      });
      res.json({ ok: true, rooms });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load rooms" });
    }
  });

  app.delete("/api/admin/rooms/:id", requireAdminPin, async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || "");
      await prisma.liveRoom.updateMany({
        where: { id },
        data: { isActive: false },
      });
      await recordAudit(prisma, "إغلاق بث مباشر / غرفة", id);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to close room" });
    }
  });

  // Admin 20% App Commission & Top-Up Requests
  app.get("/api/admin/commissions", requireAdminPin, async (_req: Request, res: Response) => {
    try {
      const [agg, recent] = await Promise.all([
        prisma.$queryRaw<{ gross: any; fee: any; host: any; count: any }[]>`
          SELECT COALESCE(SUM("grossCoins"),0)::int AS gross,
                 COALESCE(SUM("appFeeCoins"),0)::int AS fee,
                 COALESCE(SUM("hostShareCoins"),0)::int AS host,
                 COUNT(*)::int AS count
          FROM "AppCommissionLedger"
        `.catch(() => [{ gross: 0, fee: 0, host: 0, count: 0 }]),
        prisma.$queryRaw<any[]>`
          SELECT * FROM "AppCommissionLedger" ORDER BY "createdAt" DESC LIMIT 30
        `.catch(() => []),
      ]);
      res.json({ ok: true, summary: agg[0], recent });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load commissions" });
    }
  });

  app.get("/api/admin/topups", requireAdminPin, async (_req: Request, res: Response) => {
    try {
      const requests = await prisma.$queryRaw<any[]>`
        SELECT t.*, u."name" AS "userName", u."username"
        FROM "TopUpRequest" t
        LEFT JOIN "User" u ON u."id" = t."userId"
        ORDER BY t."createdAt" DESC
        LIMIT 80
      `;
      res.json({ ok: true, requests });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load topups" });
    }
  });

  app.post("/api/admin/topups/:id/approve", requireAdminPin, async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || "");
      const rows = await prisma.$queryRaw<any[]>`
        SELECT * FROM "TopUpRequest" WHERE "id" = ${id} LIMIT 1
      `;
      const topup = rows[0];
      if (!topup) return res.status(404).json({ error: "طلب الشحن غير موجود" });
      if (topup.status === "تم الشحن") return res.status(400).json({ error: "تمت الموافقة مسبقاً" });

      await prisma.$executeRaw`
        INSERT INTO "ArenaWallet" ("userId", "points", "wins", "losses", "draws")
        VALUES (${topup.userId}, 200, 0, 0, 0) ON CONFLICT ("userId") DO NOTHING
      `;
      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`
          UPDATE "TopUpRequest" SET "status" = 'تم الشحن' WHERE "id" = ${id}
        `;
        await tx.$executeRaw`
          UPDATE "ArenaWallet" SET "points" = "points" + ${topup.coins} WHERE "userId" = ${topup.userId}
        `;
      });

      await pushCloudNotification(
        prisma,
        topup.userId,
        "💳",
        `تمت الموافقة على شحن رصيدك (+${topup.coins} 🪙)! استمتع الآن في SHAHINAZ`
      );
      await recordAudit(prisma, "الموافقة على شحن رصيد", topup.userId, `${topup.coins} 🪙 ($${topup.amountUsd})`);
      res.json({ ok: true, coins: topup.coins });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to approve topup" });
    }
  });

  app.post("/api/admin/topups/:id/reject", requireAdminPin, async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || "");
      await prisma.$executeRaw`UPDATE "TopUpRequest" SET "status" = 'مرفوض' WHERE "id" = ${id}`;
      await recordAudit(prisma, "رفض طلب شحن", id);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to reject topup" });
    }
  });
}
