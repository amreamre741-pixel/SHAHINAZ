import type { Express, NextFunction, Request, Response } from "express";
import type { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";

const DEV_EMAIL = "amreamre741@gmail.com";
const GCP_JWT_SECRET = process.env.JWT_SECRET || "gcp_online_secret_key_2026";

interface GcpAuthUser {
  id: string;
  email: string;
  displayName: string;
  isDev: boolean;
}

interface GcpAuthedRequest extends Request {
  gcpUser?: GcpAuthUser;
}

export async function ensureGcpOnlineTables(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      is_dev BOOLEAN NOT NULL DEFAULT FALSE,
      is_banned BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await prisma.$executeRawUnsafe(`
    ALTER TABLE gcp_users ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT FALSE;
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_worlds (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      max_players INT NOT NULL DEFAULT 100,
      max_seasons INT NOT NULL DEFAULT 30,
      season_days INT NOT NULL DEFAULT 3,
      current_season INT NOT NULL DEFAULT 1,
      current_round INT NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'open',
      last_tick_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_world_clubs (
      id TEXT PRIMARY KEY,
      world_id TEXT NOT NULL REFERENCES gcp_worlds(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES gcp_users(id) ON DELETE CASCADE,
      club_id TEXT NOT NULL,
      club_name_ar TEXT NOT NULL,
      league_id TEXT NOT NULL,
      budget_m DOUBLE PRECISION NOT NULL DEFAULT 120,
      ovr INT NOT NULL DEFAULT 80,
      points INT NOT NULL DEFAULT 0,
      played INT NOT NULL DEFAULT 0,
      won INT NOT NULL DEFAULT 0,
      drawn INT NOT NULL DEFAULT 0,
      lost INT NOT NULL DEFAULT 0,
      gf INT NOT NULL DEFAULT 0,
      ga INT NOT NULL DEFAULT 0,
      trophies INT NOT NULL DEFAULT 0,
      joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(world_id, club_id),
      UNIQUE(world_id, user_id)
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_auctions (
      id TEXT PRIMARY KEY,
      world_id TEXT NOT NULL REFERENCES gcp_worlds(id) ON DELETE CASCADE,
      player_name TEXT NOT NULL,
      position TEXT NOT NULL,
      ovr INT NOT NULL,
      age INT NOT NULL,
      mythic_trait TEXT,
      current_bid_m DOUBLE PRECISION NOT NULL,
      highest_bidder_id TEXT,
      highest_bidder_name TEXT,
      ends_at TIMESTAMPTZ NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_world_feed (
      id TEXT PRIMARY KEY,
      world_id TEXT NOT NULL REFERENCES gcp_worlds(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      message TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'system',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_cloud_saves (
      user_id TEXT PRIMARY KEY REFERENCES gcp_users(id) ON DELETE CASCADE,
      save_json TEXT NOT NULL,
      club_name TEXT NOT NULL DEFAULT '',
      season INT NOT NULL DEFAULT 2026,
      trophies INT NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // Seed default World #1 if none exists
  const existing: any[] = await prisma.$queryRawUnsafe(`SELECT id FROM gcp_worlds LIMIT 1`);
  if (!existing || existing.length === 0) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO gcp_worlds (id, name, max_players, max_seasons, season_days, current_season, current_round, status)
       VALUES ($1, $2, 100, 30, 3, 1, 1, 'open')`,
      "world_1",
      "🌍 العالم الأسطوري #1 (أوروبا والعالم)"
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind)
       VALUES ($1, 'world_1', 'إدارة اللعبة 👑', 'انطلق العالم الأونلاين #1! اختر ناديك الحصري الآن قبل أن يحجزه غيرك (30 موسماً · موسم كل 3 أيام).', 'system')`,
      `feed_init_${Date.now()}`
    );
    // Seed 2 starter live auctions
    const ends2h = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    await prisma.$executeRawUnsafe(
      `INSERT INTO gcp_auctions (id, world_id, player_name, position, ovr, age, mythic_trait, current_bid_m, ends_at, status)
       VALUES ($1, 'world_1', 'Lamine Yamal (Prime)', 'FWD', 94, 21, 'goat_pulga', 140, $2::timestamptz, 'active'),
              ($3, 'world_1', 'Paolo Maldini (Icon)', 'DEF', 94, 24, 'goat_maldini', 115, $2::timestamptz, 'active')`,
      `auc_seed_1`,
      ends2h,
      `auc_seed_2`
    );
  }
}

function makeToken(u: GcpAuthUser): string {
  return jwt.sign({ id: u.id, email: u.email, displayName: u.displayName, isDev: u.isDev }, GCP_JWT_SECRET, {
    expiresIn: "30d",
  });
}

function requireGcpAuth(req: GcpAuthedRequest, res: Response, next: NextFunction) {
  const hdr = req.headers.authorization || "";
  const token = hdr.startsWith("Bearer ") ? hdr.slice(7).trim() : "";
  if (!token) return res.status(401).json({ error: "يجب تسجيل الدخول أولاً" });
  try {
    const decoded = jwt.verify(token, GCP_JWT_SECRET) as GcpAuthUser;
    // Server-side hard check for developer privilege
    decoded.isDev = decoded.email.toLowerCase() === DEV_EMAIL;
    req.gcpUser = decoded;
    return next();
  } catch {
    return res.status(401).json({ error: "انتهت الجلسة، سجل الدخول مجدداً" });
  }
}

function requireGcpDev(req: GcpAuthedRequest, res: Response, next: NextFunction) {
  if (!req.gcpUser || req.gcpUser.email.toLowerCase() !== DEV_EMAIL) {
    return res.status(403).json({ error: "هذه الصلاحية حصرية للمطور فقط 👑" });
  }
  return next();
}

export function mountGcpOnlineRoutes(app: Express, prisma: PrismaClient): void {
  // 1. Register with Gmail / Email
  app.post("/api/gcp/auth/register", async (req: Request, res: Response) => {
    try {
      const email = String(req.body?.email || "").trim().toLowerCase();
      const password = String(req.body?.password || "");
      const displayName = String(req.body?.displayName || email.split("@")[0] || "رئيس نادٍ").trim().slice(0, 32);

      if (!email || !email.includes("@")) {
        return res.status(400).json({ error: "أدخل بريد Gmail صحيح" });
      }
      if (password.length < 4) {
        return res.status(400).json({ error: "كلمة المرور يجب أن تكون 4 أحرف على الأقل" });
      }

      const existing: any[] = await prisma.$queryRawUnsafe(`SELECT id FROM gcp_users WHERE email = $1 LIMIT 1`, email);
      if (existing.length > 0) {
        return res.status(409).json({ error: "هذا البريد مسجل بالفعل — استخدم تسجيل الدخول" });
      }

      const id = `gcp_${crypto.randomBytes(8).toString("hex")}`;
      const hash = await bcrypt.hash(password, 10);
      const isDev = email === DEV_EMAIL;

      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_users (id, email, password_hash, display_name, is_dev) VALUES ($1, $2, $3, $4, $5)`,
        id,
        email,
        hash,
        displayName,
        isDev
      );

      const user: GcpAuthUser = { id, email, displayName, isDev };
      return res.json({ ok: true, token: makeToken(user), user });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "خطأ في التسجيل" });
    }
  });

  // 2. Login with Gmail / Email
  app.post("/api/gcp/auth/login", async (req: Request, res: Response) => {
    try {
      const email = String(req.body?.email || "").trim().toLowerCase();
      const password = String(req.body?.password || "");
      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT id, email, password_hash, display_name, is_banned FROM gcp_users WHERE email = $1 LIMIT 1`,
        email
      );
      if (rows.length === 0) {
        return res.status(401).json({ error: "البريد غير مسجل — أنشئ حساباً جديداً" });
      }
      const row = rows[0];
      if (row.is_banned && row.email.toLowerCase() !== DEV_EMAIL) {
        return res.status(403).json({ error: "تم حظر هذا الحساب من قبل إدارة اللعبة 🚫" });
      }
      const ok = await bcrypt.compare(password, row.password_hash);
      if (!ok) {
        return res.status(401).json({ error: "كلمة المرور غير صحيحة" });
      }
      await prisma.$executeRawUnsafe(`UPDATE gcp_users SET last_seen_at = NOW() WHERE id = $1`, row.id);
      const user: GcpAuthUser = {
        id: row.id,
        email: row.email,
        displayName: row.display_name,
        isDev: row.email.toLowerCase() === DEV_EMAIL,
      };
      return res.json({ ok: true, token: makeToken(user), user });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "خطأ في تسجيل الدخول" });
    }
  });

  // 3. Current authenticated user
  app.get("/api/gcp/auth/me", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    return res.json({ ok: true, user: req.gcpUser });
  });

  // 4. Cloud Save (Save & Load offline career tied to Gmail)
  app.post("/api/gcp/cloud-save", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const saveJson = typeof req.body?.saveJson === "string" ? req.body.saveJson : JSON.stringify(req.body?.career || {});
      const clubName = String(req.body?.clubName || "");
      const season = Number(req.body?.season || 2026);
      const trophies = Number(req.body?.trophies || 0);
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_cloud_saves (user_id, save_json, club_name, season, trophies, updated_at)
         VALUES ($1, $2, $3, $4, $5, NOW())
         ON CONFLICT (user_id) DO UPDATE SET save_json = EXCLUDED.save_json, club_name = EXCLUDED.club_name, season = EXCLUDED.season, trophies = EXCLUDED.trophies, updated_at = NOW()`,
        u.id,
        saveJson,
        clubName,
        season,
        trophies
      );
      return res.json({ ok: true, message: "تم حفظ مسيرتك على السحابة بنجاح ☁️" });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر الحفظ السحابي" });
    }
  });

  app.get("/api/gcp/cloud-save", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT save_json, club_name, season, trophies, updated_at FROM gcp_cloud_saves WHERE user_id = $1 LIMIT 1`,
        u.id
      );
      if (rows.length === 0) return res.json({ ok: true, save: null });
      return res.json({ ok: true, save: rows[0] });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل الحفظ السحابي" });
    }
  });

  // 5. List Online Worlds (Rooms)
  app.get("/api/gcp/worlds", async (_req: Request, res: Response) => {
    try {
      const worlds: any[] = await prisma.$queryRawUnsafe(`
        SELECT w.*,
          (SELECT COUNT(*)::int FROM gcp_world_clubs wc WHERE wc.world_id = w.id) AS player_count
        FROM gcp_worlds w
        ORDER BY w.created_at ASC
      `);
      return res.json({ ok: true, worlds });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل السيرفرات" });
    }
  });

  // 6. Get single World details (claimed clubs, standings, live auctions, feed)
  app.get("/api/gcp/worlds/:worldId", async (req: Request, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const wRows: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM gcp_worlds WHERE id = $1 LIMIT 1`, worldId);
      if (wRows.length === 0) return res.status(404).json({ error: "السيرفر غير موجود" });

      // Settle expired auctions
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_auctions SET status = 'sold' WHERE world_id = $1 AND status = 'active' AND ends_at <= NOW()`,
        worldId
      );

      const clubs: any[] = await prisma.$queryRawUnsafe(
        `SELECT wc.*, u.display_name AS owner_name, u.is_dev AS owner_is_dev
         FROM gcp_world_clubs wc
         JOIN gcp_users u ON u.id = wc.user_id
         WHERE wc.world_id = $1
         ORDER BY wc.points DESC, (wc.gf - wc.ga) DESC, wc.ovr DESC`,
        worldId
      );
      const auctions: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_auctions WHERE world_id = $1 AND status = 'active' ORDER BY ends_at ASC LIMIT 12`,
        worldId
      );
      const feed: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_world_feed WHERE world_id = $1 ORDER BY created_at DESC LIMIT 30`,
        worldId
      );

      return res.json({ ok: true, world: wRows[0], clubs, auctions, feed });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل بيانات العالم" });
    }
  });

  // 7. Claim an exclusive club in an Online World
  app.post("/api/gcp/worlds/:worldId/claim", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const clubId = String(req.body?.clubId || "").trim();
      const clubNameAr = String(req.body?.clubNameAr || clubId).trim();
      const leagueId = String(req.body?.leagueId || "la_liga").trim();
      const budgetM = Math.max(20, Math.min(350, Number(req.body?.budgetM || 120)));
      const ovr = Math.max(68, Math.min(92, Number(req.body?.ovr || 80)));

      if (!clubId) return res.status(400).json({ error: "اختر نادياً أولاً" });

      // Check if user already owns a club in this world
      const myClub: any[] = await prisma.$queryRawUnsafe(
        `SELECT club_name_ar FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
        worldId,
        u.id
      );
      if (myClub.length > 0) {
        return res.status(409).json({ error: `أنت تدير بالفعل نادي ${myClub[0].club_name_ar} في هذا العالم!` });
      }

      // Check if club is already claimed by another human player
      const taken: any[] = await prisma.$queryRawUnsafe(
        `SELECT u.display_name FROM gcp_world_clubs wc JOIN gcp_users u ON u.id = wc.user_id WHERE wc.world_id = $1 AND wc.club_id = $2 LIMIT 1`,
        worldId,
        clubId
      );
      if (taken.length > 0) {
        return res.status(409).json({ error: `نادي ${clubNameAr} محجوز بالفعل للرئيس ${taken[0].display_name}! اختر نادياً آخر.` });
      }

      const id = `wc_${crypto.randomBytes(6).toString("hex")}`;
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_clubs (id, world_id, user_id, club_id, club_name_ar, league_id, budget_m, ovr)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        id,
        worldId,
        u.id,
        clubId,
        clubNameAr,
        leagueId,
        budgetM,
        ovr
      );
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind)
         VALUES ($1, $2, $3, $4, 'system')`,
        `feed_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        worldId,
        u.displayName,
        `✍️ تولّى ${u.displayName}${u.isDev ? " 👑" : ""} رئاسة نادي ${clubNameAr} رسمياً في هذا العالم!`
      );

      return res.json({ ok: true, message: `مبروك! أصبحت الرئيس الرسمي لنادي ${clubNameAr} في السيرفر! 🎉` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر حجز النادي" });
    }
  });

  // 8. Live Auction Bidding
  app.post("/api/gcp/worlds/:worldId/bid", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const auctionId = String(req.body?.auctionId || "");
      const bidM = Math.round(Number(req.body?.bidM || 0) * 10) / 10;

      const myClubs: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
        worldId,
        u.id
      );
      if (myClubs.length === 0) return res.status(400).json({ error: "يجب حجز نادٍ في هذا العالم أولاً قبل المزايدة!" });
      const myClub = myClubs[0];

      const aucs: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_auctions WHERE id = $1 AND world_id = $2 AND status = 'active' AND ends_at > NOW() LIMIT 1`,
        auctionId,
        worldId
      );
      if (aucs.length === 0) return res.status(404).json({ error: "انتهى هذا المزاد!" });
      const auc = aucs[0];

      const minNext = Math.round((Number(auc.current_bid_m) + 5) * 10) / 10;
      if (bidM < minNext) return res.status(400).json({ error: `أقل مزايدة مسموحة هي €${minNext}M` });
      if (bidM > Number(myClub.budget_m)) {
        return res.status(400).json({ error: `ميزانية ناديك (€${myClub.budget_m}M) لا تكفي!` });
      }

      await prisma.$executeRawUnsafe(
        `UPDATE gcp_auctions SET current_bid_m = $1, highest_bidder_id = $2, highest_bidder_name = $3 WHERE id = $4`,
        bidM,
        u.id,
        `${u.displayName} (${myClub.club_name_ar})`,
        auctionId
      );
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, $3, $4, 'auction')`,
        `feed_bid_${Date.now()}`,
        worldId,
        u.displayName,
        `🔨 مزايدة نارية! ${u.displayName} (${myClub.club_name_ar}) رفع عرض ${auc.player_name} إلى €${bidM}M!`
      );

      return res.json({ ok: true, message: `تم تسجيل مزايدتك بنجاح: €${bidM}M 🔨` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذرت المزايدة" });
    }
  });

  // 9. World Chat
  app.post("/api/gcp/worlds/:worldId/chat", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const message = String(req.body?.message || "").trim().slice(0, 220);
      if (!message) return res.status(400).json({ error: "اكتب رسالة أولاً" });

      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, $3, $4, $5)`,
        `chat_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        worldId,
        u.isDev ? `${u.displayName} 👑 (المطور)` : u.displayName,
        message,
        u.isDev ? "admin" : "chat"
      );
      return res.json({ ok: true });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إرسال الرسالة" });
    }
  });

  // ================= EXCLUSIVE DEVELOPER ADMIN ROUTES (amreamre741@gmail.com ONLY) =================

  app.get("/api/gcp/admin/stats", requireGcpAuth, requireGcpDev, async (_req: GcpAuthedRequest, res: Response) => {
    try {
      const usersCount: any[] = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS c FROM gcp_users`);
      const worldsCount: any[] = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS c FROM gcp_worlds`);
      const clubsCount: any[] = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS c FROM gcp_world_clubs`);
      const recentUsers: any[] = await prisma.$queryRawUnsafe(
        `SELECT email, display_name, last_seen_at FROM gcp_users ORDER BY last_seen_at DESC LIMIT 15`
      );
      return res.json({
        ok: true,
        stats: {
          users: usersCount[0]?.c || 0,
          worlds: worldsCount[0]?.c || 0,
          claimedClubs: clubsCount[0]?.c || 0,
          recentUsers,
        },
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "خطأ" });
    }
  });

  app.post("/api/gcp/admin/worlds", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const name = String(req.body?.name || "🌍 عالم أونلاين جديد").trim().slice(0, 60);
      const maxPlayers = Math.max(10, Math.min(200, Number(req.body?.maxPlayers || 100)));
      const maxSeasons = Math.max(5, Math.min(50, Number(req.body?.maxSeasons || 30)));
      const seasonDays = Math.max(1, Math.min(14, Number(req.body?.seasonDays || 3)));
      const id = `world_${Date.now().toString(36)}`;

      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_worlds (id, name, max_players, max_seasons, season_days, current_season, current_round, status)
         VALUES ($1, $2, $3, $4, $5, 1, 1, 'open')`,
        id,
        name,
        maxPlayers,
        maxSeasons,
        seasonDays
      );
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind)
         VALUES ($1, $2, 'المطور 👑', $3, 'admin')`,
        `feed_w_${Date.now()}`,
        id,
        `🚀 افتتح المطور عالماً جديداً: ${name} (${maxPlayers} لاعب · ${maxSeasons} موسماً · موسم كل ${seasonDays} أيام)!`
      );
      return res.json({ ok: true, id, message: `تم إنشاء السيرفر «${name}» بنجاح! 🌍` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إنشاء السيرفر" });
    }
  });

  app.post("/api/gcp/admin/worlds/:worldId/auction", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const playerName = String(req.body?.playerName || "Lionel Messi (Icon)").trim();
      const position = String(req.body?.position || "FWD");
      const ovr = Math.max(80, Math.min(99, Number(req.body?.ovr || 96)));
      const age = Math.max(17, Math.min(38, Number(req.body?.age || 23)));
      const mythicTrait = req.body?.mythicTrait ? String(req.body.mythicTrait) : "goat_pulga";
      const startBidM = Math.max(10, Number(req.body?.startBidM || 120));
      const durationMin = Math.max(5, Math.min(1440, Number(req.body?.durationMin || 60)));
      const endsAt = new Date(Date.now() + durationMin * 60 * 1000).toISOString();
      const id = `auc_${Date.now().toString(36)}`;

      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_auctions (id, world_id, player_name, position, ovr, age, mythic_trait, current_bid_m, ends_at, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::timestamptz, 'active')`,
        id,
        worldId,
        playerName,
        position,
        ovr,
        age,
        mythicTrait,
        startBidM,
        endsAt
      );
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind)
         VALUES ($1, $2, 'المطور 👑', $3, 'admin')`,
        `feed_auc_${Date.now()}`,
        worldId,
        `🚨 مزاد أسطوري مفاجئ! نزل ${playerName} (${ovr} OVR 👑) بسعر افتتاحي €${startBidM}M لمدة ${durationMin} دقيقة!`
      );
      return res.json({ ok: true, message: `تم إطلاق مزاد ${playerName} بنجاح! 🔨👑` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إطلاق المزاد" });
    }
  });

  app.post("/api/gcp/admin/worlds/:worldId/tick", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const wRows: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM gcp_worlds WHERE id = $1 LIMIT 1`, worldId);
      if (wRows.length === 0) return res.status(404).json({ error: "السيرفر غير موجود" });
      const w = wRows[0];

      // Simulate 1 round for all claimed clubs in this world
      const clubs: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM gcp_world_clubs WHERE world_id = $1`, worldId);
      for (const c of clubs) {
        const gf = Math.floor(Math.random() * 4);
        const ga = Math.floor(Math.random() * 3);
        const pts = gf > ga ? 3 : gf === ga ? 1 : 0;
        await prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs
           SET played = played + 1,
               won = won + $1,
               drawn = drawn + $2,
               lost = lost + $3,
               gf = gf + $4,
               ga = ga + $5,
               points = points + $6,
               budget_m = budget_m + 3.5
           WHERE id = $7`,
          gf > ga ? 1 : 0,
          gf === ga ? 1 : 0,
          gf < ga ? 1 : 0,
          gf,
          ga,
          pts,
          c.id
        );
      }

      let nextRound = Number(w.current_round) + 1;
      let nextSeason = Number(w.current_season);
      if (nextRound > 38) {
        nextRound = 1;
        nextSeason += 1;
        // Crown top club of the finished season
        const top: any[] = await prisma.$queryRawUnsafe(
          `SELECT id, club_name_ar FROM gcp_world_clubs WHERE world_id = $1 ORDER BY points DESC, (gf - ga) DESC LIMIT 1`,
          worldId
        );
        if (top.length > 0) {
          await prisma.$executeRawUnsafe(`UPDATE gcp_world_clubs SET trophies = trophies + 1 WHERE id = $1`, top[0].id);
          await prisma.$executeRawUnsafe(
            `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'إدارة العالم 🏆', $3, 'system')`,
            `feed_champ_${Date.now()}`,
            worldId,
            `👑 تُوّج ${top[0].club_name_ar} بطلاً للموسم #${w.current_season}! انطلاق الموسم #${nextSeason}!`
          );
        }
        await prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs SET played = 0, won = 0, drawn = 0, lost = 0, gf = 0, ga = 0, points = 0, budget_m = budget_m + 40 WHERE world_id = $1`,
          worldId
        );
      }

      await prisma.$executeRawUnsafe(
        `UPDATE gcp_worlds SET current_round = $1, current_season = $2, last_tick_at = NOW() WHERE id = $3`,
        nextRound,
        nextSeason,
        worldId
      );

      return res.json({ ok: true, currentSeason: nextSeason, currentRound: nextRound, message: `تمت محاكاة الجولة! الآن: موسم ${nextSeason} · جولة ${nextRound}/38` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تسريع الجولة" });
    }
  });

  // 10. Dev: List all registered users with club counts & ban status
  app.get("/api/gcp/admin/users", requireGcpAuth, requireGcpDev, async (_req: GcpAuthedRequest, res: Response) => {
    try {
      const users: any[] = await prisma.$queryRawUnsafe(`
        SELECT u.id, u.email, u.display_name, u.is_dev, u.is_banned, u.created_at, u.last_seen_at,
          (SELECT COUNT(*)::int FROM gcp_world_clubs wc WHERE wc.user_id = u.id) AS clubs_count
        FROM gcp_users u
        ORDER BY u.last_seen_at DESC
        LIMIT 100
      `);
      return res.json({ ok: true, users });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل قائمة اللاعبين" });
    }
  });

  // 11. Dev: Ban or Unban a user
  app.post("/api/gcp/admin/users/:userId/ban", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const userId = String(req.params.userId);
      const banned = Boolean(req.body?.banned);
      const rows: any[] = await prisma.$queryRawUnsafe(`SELECT email, display_name FROM gcp_users WHERE id = $1 LIMIT 1`, userId);
      if (rows.length === 0) return res.status(404).json({ error: "المستخدم غير موجود" });
      if (rows[0].email.toLowerCase() === DEV_EMAIL) {
        return res.status(400).json({ error: "لا يمكن حظر حساب المطور الرئيسي 👑" });
      }
      await prisma.$executeRawUnsafe(`UPDATE gcp_users SET is_banned = $1 WHERE id = $2`, banned, userId);
      return res.json({
        ok: true,
        message: banned
          ? `تم حظر اللاعب ${rows[0].display_name} بنجاح 🚫`
          : `تم فك الحظر عن ${rows[0].display_name} ✅`,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحديث حالة الحظر" });
    }
  });

  // 12. Dev: Broadcast official announcement to one world or ALL worlds
  app.post("/api/gcp/admin/worlds/:worldId/broadcast", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const message = String(req.body?.message || "").trim().slice(0, 260);
      if (!message) return res.status(400).json({ error: "اكتب نص الإعلان أولاً" });

      const targetWorlds: any[] =
        worldId === "ALL"
          ? await prisma.$queryRawUnsafe(`SELECT id FROM gcp_worlds`)
          : [{ id: worldId }];

      for (const tw of targetWorlds) {
        await prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, '📢 إعلان رسمي من المطور 👑', $3, 'admin')`,
          `bcast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          tw.id,
          message
        );
      }
      return res.json({
        ok: true,
        message: worldId === "ALL" ? `تم بث الإعلان إلى جميع السيرفرات (${targetWorlds.length}) 📢` : "تم بث الإعلان في السيرفر بنجاح 📢",
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر بث الإعلان" });
    }
  });

  // 13. Dev: Gift budget to a specific club OR all clubs in a world
  app.post("/api/gcp/admin/worlds/:worldId/gift-budget", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const amountM = Math.max(-500, Math.min(2000, Number(req.body?.amountM || 100)));
      const clubRowId = req.body?.clubRowId ? String(req.body.clubRowId) : null;

      if (clubRowId) {
        await prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs SET budget_m = GREATEST(5, budget_m + $1) WHERE id = $2 AND world_id = $3`,
          amountM,
          clubRowId,
          worldId
        );
        return res.json({ ok: true, message: `تم تعديل ميزانية النادي بمقدار €${amountM}M بنجاح 💰` });
      } else {
        await prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs SET budget_m = GREATEST(5, budget_m + $1) WHERE world_id = $2`,
          amountM,
          worldId
        );
        await prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'المطور 👑', $3, 'admin')`,
          `gift_${Date.now()}`,
          worldId,
          `🎁 هدية من المطور! حصل كل نادٍ في السيرفر على +€${amountM}M في خزينته الآن!`
        );
        return res.json({ ok: true, message: `تم إهداء +€${amountM}M لجميع أندية السيرفر 🎁` });
      }
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إرسال الهدية" });
    }
  });

  // 14. Dev: Evict / Release an exclusive club in a world
  app.delete("/api/gcp/admin/worlds/:worldId/clubs/:clubRowId", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const clubRowId = String(req.params.clubRowId);
      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT club_name_ar FROM gcp_world_clubs WHERE id = $1 AND world_id = $2 LIMIT 1`,
        clubRowId,
        worldId
      );
      if (rows.length === 0) return res.status(404).json({ error: "النادي غير موجود" });
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_world_clubs WHERE id = $1 AND world_id = $2`, clubRowId, worldId);
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'المطور 👑', $3, 'admin')`,
        `evict_${Date.now()}`,
        worldId,
        `🔓 قام المطور بتحرير نادي ${rows[0].club_name_ar} — أصبح متاحاً الآن للحجز من جديد!`
      );
      return res.json({ ok: true, message: `تم تحرير نادي ${rows[0].club_name_ar} بنجاح 🔓` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحرير النادي" });
    }
  });

  // 15. Dev: Multi-round fast-forward (1, 5, 10, or 38 rounds)
  app.post("/api/gcp/admin/worlds/:worldId/tick-multi", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const rounds = Math.max(1, Math.min(38, Number(req.body?.rounds || 5)));
      const wRows: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM gcp_worlds WHERE id = $1 LIMIT 1`, worldId);
      if (wRows.length === 0) return res.status(404).json({ error: "السيرفر غير موجود" });
      let nextRound = Number(wRows[0].current_round);
      let nextSeason = Number(wRows[0].current_season);
      const clubs: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM gcp_world_clubs WHERE world_id = $1`, worldId);

      for (let r = 0; r < rounds; r++) {
        for (const c of clubs) {
          const gf = Math.floor(Math.random() * 4);
          const ga = Math.floor(Math.random() * 3);
          const pts = gf > ga ? 3 : gf === ga ? 1 : 0;
          await prisma.$executeRawUnsafe(
            `UPDATE gcp_world_clubs
             SET played = played + 1, won = won + $1, drawn = drawn + $2, lost = lost + $3,
                 gf = gf + $4, ga = ga + $5, points = points + $6, budget_m = budget_m + 3.5
             WHERE id = $7`,
            gf > ga ? 1 : 0,
            gf === ga ? 1 : 0,
            gf < ga ? 1 : 0,
            gf,
            ga,
            pts,
            c.id
          );
        }
        nextRound += 1;
        if (nextRound > 38) {
          nextRound = 1;
          const finishedSeason = nextSeason;
          nextSeason += 1;
          const top: any[] = await prisma.$queryRawUnsafe(
            `SELECT id, club_name_ar FROM gcp_world_clubs WHERE world_id = $1 ORDER BY points DESC, (gf - ga) DESC LIMIT 1`,
            worldId
          );
          if (top.length > 0) {
            await prisma.$executeRawUnsafe(`UPDATE gcp_world_clubs SET trophies = trophies + 1 WHERE id = $1`, top[0].id);
            await prisma.$executeRawUnsafe(
              `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'إدارة العالم 🏆', $3, 'system')`,
              `feed_champ_${Date.now()}_${r}`,
              worldId,
              `👑 تُوّج ${top[0].club_name_ar} بطلاً للموسم #${finishedSeason}! انطلاق الموسم #${nextSeason}!`
            );
          }
          await prisma.$executeRawUnsafe(
            `UPDATE gcp_world_clubs SET played = 0, won = 0, drawn = 0, lost = 0, gf = 0, ga = 0, points = 0, budget_m = budget_m + 40 WHERE world_id = $1`,
            worldId
          );
        }
      }

      await prisma.$executeRawUnsafe(
        `UPDATE gcp_worlds SET current_round = $1, current_season = $2, last_tick_at = NOW() WHERE id = $3`,
        nextRound,
        nextSeason,
        worldId
      );
      return res.json({
        ok: true,
        message: `⏩ تمت محاكاة ${rounds} جولات! الآن: موسم ${nextSeason} · جولة ${nextRound}/38`,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تسريع الجولات" });
    }
  });

  // 16. Dev: Reset world standings & season to 1
  app.post("/api/gcp/admin/worlds/:worldId/reset", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_worlds SET current_season = 1, current_round = 1, last_tick_at = NOW() WHERE id = $1`,
        worldId
      );
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET played = 0, won = 0, drawn = 0, lost = 0, gf = 0, ga = 0, points = 0 WHERE world_id = $1`,
        worldId
      );
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'المطور 👑', '🔄 قام المطور بتصفير الموسم والعودة إلى الجولة 1!', 'admin')`,
        `rst_${Date.now()}`,
        worldId
      );
      return res.json({ ok: true, message: "تم تصفير السيرفر والعودة للموسم 1 بنجاح 🔄" });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تصفير السيرفر" });
    }
  });

  // 17. Dev: Delete a world
  app.delete("/api/gcp/admin/worlds/:worldId", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const countRows: any[] = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS c FROM gcp_worlds`);
      if ((countRows[0]?.c || 0) <= 1) {
        return res.status(400).json({ error: "لا يمكن حذف آخر سيرفر متبقٍ!" });
      }
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_worlds WHERE id = $1`, worldId);
      return res.json({ ok: true, message: "تم حذف السيرفر بنجاح 🗑️" });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر حذف السيرفر" });
    }
  });
}
