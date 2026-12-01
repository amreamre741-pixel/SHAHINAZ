import "dotenv/config";
import path from "path";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ensureArenaTables, mountArenaRoutes } from "./arena";
import { ensureArenaSocialTables, mountArenaSocialRoutes } from "./arenaSocial";
import { ensureEmpireTables, mountEmpireRoutes, pushCloudNotification } from "./empire";
import { mountCallRoutes } from "./calls";
import { ensureAdminEmpireTables, mountAdminEmpireRoutes } from "./adminEmpire";
import { mountLiveRtcRoutes } from "./liveRtc";

const prisma = new PrismaClient();
const app = express();
app.use(cors());
app.use(express.json({ limit: "35mb" }));

// Public Shahi Market 69-Wilaya Storefront & Product Images
app.use("/products", express.static(path.join(__dirname, "..", "public", "products")));
app.get("/shahinaz-icon.png", (_req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, "..", "public", "shahinaz-icon.png"));
});
app.get(["/shahi-market", "/shahi-market.html"], (_req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, "..", "public", "shahi-market.html"));
});
app.get(["/p/heater", "/shahi-market/heater"], (_req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, "..", "public", "heater-landing.html"));
});
app.get(["/download", "/download.html"], (_req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, "..", "public", "download.html"));
});
app.get(["/mizaniya", "/mizaniya.html", "/masrouf"], (_req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, "..", "public", "mizaniya.html"));
});
app.get("/mizaniya-sw.js", (_req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, "..", "public", "mizaniya-sw.js"));
});
app.get("/mizaniya.webmanifest", (_req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, "..", "public", "mizaniya.webmanifest"));
});
app.get("/mizaniya-icon.svg", (_req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, "..", "public", "mizaniya-icon.svg"));
});

const JWT_SECRET = process.env.JWT_SECRET || "shahinaz-dev-secret-change-me";
const ADMIN_SECRET_PIN = process.env.ADMIN_PIN || "1994";

interface ServerErrorEntry {
  id: string;
  method: string;
  path: string;
  message: string;
  time: string;
}

const recentServerErrors: ServerErrorEntry[] = [];

function recordServerError(method: string, path: string, message: string) {
  recentServerErrors.unshift({
    id: `se_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    method,
    path,
    message: String(message).slice(0, 300),
    time: new Date().toISOString(),
  });
  if (recentServerErrors.length > 40) recentServerErrors.length = 40;
}

const r2 = process.env.R2_ACCOUNT_ID
  ? new S3Client({
      region: "auto",
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID || "",
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || "",
      },
    })
  : null;

interface AuthReq extends Request {
  userId?: string;
}

function requireAuth(req: AuthReq, res: Response, next: NextFunction) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { userId: string };
    req.userId = payload.userId;
    next();
  } catch {
    res.status(401).json({ error: "انتهت صلاحية الجلسة، أعد تسجيل الدخول" });
  }
}

function requireAdminPin(req: Request, res: Response, next: NextFunction) {
  const pin = String(req.headers["x-admin-pin"] || "");
  if (!pin || pin !== ADMIN_SECRET_PIN) {
    return res.status(403).json({ error: "صلاحية المطور مطلوبة (Admin PIN)" });
  }
  next();
}

// Health & Telemetry
app.get("/api/health", async (_req, res) => {
  const dbStart = Date.now();
  let dbOk = false;
  let dbLatencyMs = 0;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
    dbLatencyMs = Date.now() - dbStart;
  } catch (err) {
    dbLatencyMs = Date.now() - dbStart;
    recordServerError("GET", "/api/health", err instanceof Error ? err.message : "DB ping failed");
  }
  res.json({
    ok: true,
    app: "SHAHINAZ",
    dbOk,
    dbLatencyMs,
    uptimeSec: Math.round(process.uptime()),
    memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
    nodeVersion: process.version,
    timestamp: new Date().toISOString(),
  });
});

// Self-healing Neon PostgreSQL Schema Bootstrapper + Community Seeding
async function ensureDatabaseSchema() {
  const statements = [
    `ALTER TABLE "Post" ADD COLUMN IF NOT EXISTS "videoUrl" TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE "Post" ADD COLUMN IF NOT EXISTS "bgColor" TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "audioUrl" TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "durationSec" INTEGER NOT NULL DEFAULT 0`,
    `CREATE TABLE IF NOT EXISTS "FriendRequest" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "senderId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "receiverId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "status" TEXT NOT NULL DEFAULT 'PENDING',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE ("senderId", "receiverId")
    )`,
    `CREATE TABLE IF NOT EXISTS "LiveRoom" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "hostId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "title" TEXT NOT NULL,
      "topic" TEXT NOT NULL DEFAULT 'دردشة مباشرة',
      "kind" TEXT NOT NULL DEFAULT 'LIVE',
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "viewers" INTEGER NOT NULL DEFAULT 1,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "LiveRoomMessage" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "roomId" TEXT NOT NULL REFERENCES "LiveRoom"("id") ON DELETE CASCADE,
      "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "text" TEXT NOT NULL DEFAULT '',
      "audioUrl" TEXT NOT NULL DEFAULT '',
      "durationSec" INTEGER NOT NULL DEFAULT 0,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "MediaFile" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "mimeType" TEXT NOT NULL,
      "data" BYTEA NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "ShahiOrder" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "orderCode" TEXT NOT NULL,
      "productTitle" TEXT NOT NULL,
      "qty" INTEGER NOT NULL DEFAULT 1,
      "customerName" TEXT NOT NULL,
      "customerPhone" TEXT NOT NULL,
      "wilaya" TEXT NOT NULL,
      "commune" TEXT NOT NULL,
      "deliveryType" TEXT NOT NULL,
      "fee" INTEGER NOT NULL DEFAULT 0,
      "total" INTEGER NOT NULL DEFAULT 0,
      "commission" INTEGER NOT NULL DEFAULT 0,
      "status" TEXT NOT NULL DEFAULT 'طلب جديد',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "ShahiProduct" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "title" TEXT NOT NULL,
      "category" TEXT NOT NULL DEFAULT 'عام',
      "price" INTEGER NOT NULL DEFAULT 0,
      "oldPrice" INTEGER NOT NULL DEFAULT 0,
      "commission" INTEGER NOT NULL DEFAULT 500,
      "stock" INTEGER NOT NULL DEFAULT 15,
      "image" TEXT NOT NULL DEFAULT '',
      "description" TEXT NOT NULL DEFAULT '',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS "ShahiConfig" (
      "key" TEXT NOT NULL PRIMARY KEY,
      "value" TEXT NOT NULL,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
  ];

  for (const sql of statements) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch (err) {
      recordServerError("BOOT", "ensureDatabaseSchema", err instanceof Error ? err.message : String(err));
    }
  }

  try {
    const count = await prisma.user.count();
    if (count < 3) {
      const seedHash = await bcrypt.hash("Shahinaz2026!", 8);
      const seeds = [
        {
          name: "سارة منصوري",
          username: "sara_style",
          email: "sara@shahinaz.dz",
          bio: "يوميات، سفر، وأفكار إبداعية من حول العالم ✨",
          avatarUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=240&q=80",
          verified: true,
        },
        {
          name: "ياسين بن علي",
          username: "yassine_dz",
          email: "yassine@shahinaz.dz",
          bio: "مصور ومصمم محترف من دبي 📸🌍",
          avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=240&q=80",
          verified: true,
        },
        {
          name: "كريم تكنولوجي",
          username: "karim_tech",
          email: "karim@shahinaz.dz",
          bio: "تقنية وتجارة إلكترونية عالمية 🚀",
          avatarUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=240&q=80",
          verified: true,
        },
        {
          name: "أمين فوتو",
          username: "amine_shots",
          email: "amine@shahinaz.dz",
          bio: "الطبيعة والمدن العالمية بعدستي 📷",
          avatarUrl: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=240&q=80",
          verified: false,
        },
      ];
      for (const s of seeds) {
        await prisma.user
          .upsert({
            where: { username: s.username },
            create: { ...s, passwordHash: seedHash },
            update: {},
          })
          .catch(() => {});
      }
    }
  } catch {
    // ignore seed errors
  }
}

// Remote App Version Control (v2.0.0 APK with Real Camera, Real Voice Notes & Video Player)
let appVersionConfig = {
  latestVersion: "2.0.0",
  minVersion: "1.0.0",
  forceUpdate: false,
  releaseNotes:
    "إصدار SHAHINAZ v2.0.0 الحقيقي — إضافة أصدقاء وطلبات صداقة أونلاين + رفع وتشغيل فيديوهات حقيقية + تسجيل وتشغيل رسائل صوتية (فويس) حقيقية + كاميرا بث مباشر حقيقية + غرف صوتية حقيقية!",
  downloadUrl: "https://expo.dev/accounts/shahinaz-1994/projects/shahinaz-1994/builds/5e1657a0-3a49-47f5-bcd7-b1d99ddb66c1",
};

app.get("/api/app/version", (_req, res) => {
  res.json({ ok: true, ...appVersionConfig });
});

app.post("/api/admin/app/version", requireAdminPin, (req, res) => {
  const { latestVersion, minVersion, forceUpdate, releaseNotes, downloadUrl } = req.body || {};
  appVersionConfig = {
    latestVersion: String(latestVersion || appVersionConfig.latestVersion).trim(),
    minVersion: String(minVersion || appVersionConfig.minVersion).trim(),
    forceUpdate: Boolean(forceUpdate),
    releaseNotes: String(releaseNotes ?? appVersionConfig.releaseNotes).trim(),
    downloadUrl: String(downloadUrl || appVersionConfig.downloadUrl).trim(),
  };
  res.json({ ok: true, ...appVersionConfig });
});

// Admin Overview
app.get("/api/admin/overview", requireAdminPin, async (_req, res) => {
  const dbStart = Date.now();
  try {
    const [
      usersCount,
      postsCount,
      commentsCount,
      likesCount,
      reportsCount,
      blocksCount,
      messagesCount,
      recentUsers,
      recentPosts,
      recentReports,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.post.count(),
      prisma.comment.count(),
      prisma.like.count(),
      prisma.report.count(),
      prisma.block.count(),
      prisma.message.count(),
      prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        take: 500,
        select: { id: true, name: true, username: true, email: true, bio: true, avatarUrl: true, verified: true, createdAt: true },
      }),
      prisma.post.findMany({
        orderBy: { createdAt: "desc" },
        take: 25,
        include: {
          author: { select: { id: true, name: true, username: true, verified: true } },
          _count: { select: { likes: true, comments: true } },
        },
      }),
      prisma.report.findMany({
        orderBy: { createdAt: "desc" },
        take: 25,
        include: {
          reporter: { select: { name: true, username: true } },
          post: { select: { id: true, content: true } },
        },
      }),
    ]);

    res.json({
      ok: true,
      dbLatencyMs: Date.now() - dbStart,
      uptimeSec: Math.round(process.uptime()),
      memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
      nodeVersion: process.version,
      r2Configured: !!r2,
      counts: {
        users: usersCount,
        posts: postsCount,
        comments: commentsCount,
        likes: likesCount,
        reports: reportsCount,
        blocks: blocksCount,
        messages: messagesCount,
      },
      recentUsers,
      recentPosts,
      recentReports,
      serverErrors: recentServerErrors,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Admin overview query failed";
    recordServerError("GET", "/api/admin/overview", msg);
    res.status(500).json({ error: msg });
  }
});

// Dedicated Admin Endpoint: Fetch ALL registered users from Neon PostgreSQL
app.get("/api/admin/users", requireAdminPin, async (_req, res) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        bio: true,
        avatarUrl: true,
        verified: true,
        createdAt: true,
        _count: { select: { posts: true } },
      },
    });
    let walletMap = new Map<string, number>();
    try {
      const wallets = await prisma.$queryRaw<{ userId: string; points: number }[]>`
        SELECT "userId", "points" FROM "ArenaWallet"
      `;
      wallets.forEach((w) => walletMap.set(w.userId, w.points));
    } catch {
      // ArenaWallet might not exist yet before first boot
    }
    res.json({
      ok: true,
      total: users.length,
      users: users.map((u) => ({
        id: u.id,
        name: u.name,
        username: u.username,
        email: u.email,
        bio: u.bio,
        avatarUrl: u.avatarUrl,
        verified: u.verified,
        createdAt: u.createdAt,
        postsCount: u._count.posts,
        points: walletMap.get(u.id) ?? 150,
      })),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Admin users query failed";
    recordServerError("GET", "/api/admin/users", msg);
    res.status(500).json({ error: msg });
  }
});

app.post("/api/admin/users/:id/verify", requireAdminPin, async (req, res) => {
  try {
    const userId = String(req.params.id);
    const existing = await prisma.user.findUnique({ where: { id: userId }, select: { verified: true } });
    if (!existing) return res.status(404).json({ error: "المستخدم غير موجود" });
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { verified: !existing.verified },
      select: { id: true, name: true, verified: true },
    });
    res.json({ ok: true, user: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Verify toggle failed";
    recordServerError("POST", req.path, msg);
    res.status(500).json({ error: msg });
  }
});

app.delete("/api/admin/posts/:id", requireAdminPin, async (req, res) => {
  try {
    await prisma.post.delete({ where: { id: String(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Delete post failed";
    recordServerError("DELETE", req.path, msg);
    res.status(500).json({ error: msg });
  }
});

app.delete("/api/admin/reports/:id", requireAdminPin, async (req, res) => {
  try {
    await prisma.report.delete({ where: { id: String(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Delete report failed";
    recordServerError("DELETE", req.path, msg);
    res.status(500).json({ error: msg });
  }
});

app.delete("/api/admin/users/:id", requireAdminPin, async (req, res) => {
  try {
    await prisma.user.delete({ where: { id: String(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Delete user failed";
    recordServerError("DELETE", req.path, msg);
    res.status(500).json({ error: msg });
  }
});

// Auth
app.post("/api/auth/register", async (req, res) => {
  const { name, username, email, password } = req.body;
  if (!name || !username || !email || !password) {
    return res.status(400).json({ error: "جميع الحقول مطلوبة" });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  try {
    const user = await prisma.user.create({
      data: { name, username: username.toLowerCase(), email: email.toLowerCase(), passwordHash },
      select: { id: true, name: true, username: true, email: true, bio: true, avatarUrl: true, verified: true },
    });
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "30d" });
    res.json({ token, user });
  } catch {
    res.status(409).json({ error: "اسم المستخدم أو البريد مستعمل مسبقاً" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email: String(email || "").toLowerCase() } });
  if (!user || !(await bcrypt.compare(String(password || ""), user.passwordHash))) {
    return res.status(401).json({ error: "بيانات الدخول غير صحيحة" });
  }
  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "30d" });
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      verified: user.verified,
    },
  });
});

app.delete("/api/auth/me", requireAuth, async (req: AuthReq, res) => {
  await prisma.user.delete({ where: { id: req.userId! } });
  res.json({ ok: true });
});

// ============================================================
// REAL USERS SEARCH & REAL FRIENDS SYSTEM (Neon PostgreSQL)
// ============================================================
app.get("/api/users", requireAuth, async (req: AuthReq, res) => {
  try {
    const q = String(req.query.q || "").trim();
    const myId = req.userId!;
    const [users, relations] = await Promise.all([
      prisma.user.findMany({
        where: {
          id: { not: myId },
          ...(q
            ? {
                OR: [
                  { name: { contains: q, mode: "insensitive" } },
                  { username: { contains: q, mode: "insensitive" } },
                ],
              }
            : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 40,
        select: { id: true, name: true, username: true, bio: true, avatarUrl: true, verified: true },
      }),
      prisma.friendRequest.findMany({
        where: { OR: [{ senderId: myId }, { receiverId: myId }] },
      }),
    ]);

    const enriched = users.map((u) => {
      const rel = relations.find(
        (r) => (r.senderId === myId && r.receiverId === u.id) || (r.senderId === u.id && r.receiverId === myId)
      );
      let friendStatus: "NONE" | "PENDING_SENT" | "PENDING_RECEIVED" | "FRIENDS" = "NONE";
      if (rel) {
        if (rel.status === "ACCEPTED") friendStatus = "FRIENDS";
        else if (rel.senderId === myId) friendStatus = "PENDING_SENT";
        else friendStatus = "PENDING_RECEIVED";
      }
      return { ...u, friendStatus, requestId: rel?.id || null };
    });

    res.json(enriched);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load users";
    recordServerError("GET", "/api/users", msg);
    res.status(500).json({ error: msg });
  }
});

app.get("/api/friends", requireAuth, async (req: AuthReq, res) => {
  try {
    const myId = req.userId!;
    const rows = await prisma.friendRequest.findMany({
      where: { OR: [{ senderId: myId }, { receiverId: myId }] },
      orderBy: { createdAt: "desc" },
      include: {
        sender: { select: { id: true, name: true, username: true, bio: true, avatarUrl: true, verified: true } },
        receiver: { select: { id: true, name: true, username: true, bio: true, avatarUrl: true, verified: true } },
      },
    });

    const friends = rows
      .filter((r) => r.status === "ACCEPTED")
      .map((r) => ({ requestId: r.id, user: r.senderId === myId ? r.receiver : r.sender }));
    const incoming = rows
      .filter((r) => r.status === "PENDING" && r.receiverId === myId)
      .map((r) => ({ requestId: r.id, user: r.sender, createdAt: r.createdAt }));
    const outgoing = rows
      .filter((r) => r.status === "PENDING" && r.senderId === myId)
      .map((r) => ({ requestId: r.id, user: r.receiver, createdAt: r.createdAt }));

    res.json({ friends, incoming, outgoing });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load friends";
    recordServerError("GET", "/api/friends", msg);
    res.status(500).json({ error: msg });
  }
});

app.post("/api/friends/request/:userId", requireAuth, async (req: AuthReq, res) => {
  try {
    const myId = req.userId!;
    const targetId = String(req.params.userId);
    if (myId === targetId) return res.status(400).json({ error: "لا يمكنك إضافة نفسك" });

    // If reverse request exists, auto-accept
    const reverse = await prisma.friendRequest.findUnique({
      where: { senderId_receiverId: { senderId: targetId, receiverId: myId } },
    });
    if (reverse) {
      const updated = await prisma.friendRequest.update({
        where: { id: reverse.id },
        data: { status: "ACCEPTED" },
      });
      return res.json({ ok: true, status: "FRIENDS", request: updated });
    }

    const reqRow = await prisma.friendRequest.upsert({
      where: { senderId_receiverId: { senderId: myId, receiverId: targetId } },
      create: { senderId: myId, receiverId: targetId, status: "PENDING" },
      update: {},
    });
    res.json({ ok: true, status: reqRow.status === "ACCEPTED" ? "FRIENDS" : "PENDING_SENT", request: reqRow });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Friend request failed";
    recordServerError("POST", req.path, msg);
    res.status(500).json({ error: msg });
  }
});

app.post("/api/friends/accept/:requestId", requireAuth, async (req: AuthReq, res) => {
  try {
    const requestId = String(req.params.requestId);
    const existing = await prisma.friendRequest.findUnique({ where: { id: requestId } });
    if (!existing || existing.receiverId !== req.userId!) {
      return res.status(404).json({ error: "طلب الصداقة غير موجود" });
    }
    const updated = await prisma.friendRequest.update({
      where: { id: requestId },
      data: { status: "ACCEPTED" },
    });
    res.json({ ok: true, request: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Accept friend failed";
    recordServerError("POST", req.path, msg);
    res.status(500).json({ error: msg });
  }
});

app.delete("/api/friends/:userId", requireAuth, async (req: AuthReq, res) => {
  try {
    const myId = req.userId!;
    const targetId = String(req.params.userId);
    await prisma.friendRequest.deleteMany({
      where: {
        OR: [
          { senderId: myId, receiverId: targetId },
          { senderId: targetId, receiverId: myId },
        ],
      },
    });
    res.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Remove friend failed";
    recordServerError("DELETE", req.path, msg);
    res.status(500).json({ error: msg });
  }
});

// ============================================================
// REAL ONLINE CHAT & VOICE NOTES (Neon PostgreSQL)
// ============================================================
app.get("/api/messages/threads", requireAuth, async (req: AuthReq, res) => {
  try {
    const myId = req.userId!;
    const msgs = await prisma.message.findMany({
      where: { OR: [{ senderId: myId }, { receiverId: myId }] },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        sender: { select: { id: true, name: true, username: true, bio: true, avatarUrl: true, verified: true } },
        receiver: { select: { id: true, name: true, username: true, bio: true, avatarUrl: true, verified: true } },
      },
    });

    const threadMap = new Map<string, any>();
    for (const m of msgs) {
      const peer = m.senderId === myId ? m.receiver : m.sender;
      if (!threadMap.has(peer.id)) {
        const preview = m.audioUrl
          ? `🎙️ رسالة صوتية (${m.durationSec || 1}ث)`
          : m.imageUrl
          ? "📷 صورة"
          : m.text;
        threadMap.set(peer.id, {
          peer,
          lastMessage: preview,
          lastTime: m.createdAt,
        });
      }
    }
    res.json(Array.from(threadMap.values()));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Threads query failed";
    recordServerError("GET", "/api/messages/threads", msg);
    res.status(500).json({ error: msg });
  }
});

app.get("/api/messages/:userId", requireAuth, async (req: AuthReq, res) => {
  try {
    const myId = req.userId!;
    const peerId = String(req.params.userId);
    const msgs = await prisma.message.findMany({
      where: {
        OR: [
          { senderId: myId, receiverId: peerId },
          { senderId: peerId, receiverId: myId },
        ],
      },
      orderBy: { createdAt: "asc" },
      take: 100,
    });
    res.json(msgs);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Messages query failed";
    recordServerError("GET", req.path, msg);
    res.status(500).json({ error: msg });
  }
});

app.post("/api/messages/:userId", requireAuth, async (req: AuthReq, res) => {
  try {
    const myId = req.userId!;
    const peerId = String(req.params.userId);
    const { text, imageUrl, audioUrl, durationSec } = req.body || {};
    if (!text && !imageUrl && !audioUrl) {
      return res.status(400).json({ error: "الرسالة فارغة" });
    }
    const msg = await prisma.message.create({
      data: {
        senderId: myId,
        receiverId: peerId,
        text: String(text || ""),
        imageUrl: String(imageUrl || ""),
        audioUrl: String(audioUrl || ""),
        durationSec: Number(durationSec) || 0,
      },
    });
    const sender = await prisma.user.findUnique({ where: { id: myId }, select: { name: true } }).catch(() => null);
    const preview = text ? String(text).slice(0, 70) : audioUrl ? "🎙️ رسالة صوتية" : "📷 صورة";
    void pushCloudNotification(prisma, peerId, "💬", `${sender?.name || "رسالة جديدة"}: ${preview}`);
    res.json(msg);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Send message failed";
    recordServerError("POST", req.path, msg);
    res.status(500).json({ error: msg });
  }
});

// Edit your own sent message (v2.8.0)
app.patch("/api/messages/:id", requireAuth, async (req: AuthReq, res) => {
  try {
    const msgId = String(req.params.id);
    const nextText = String(req.body?.text || "").trim();
    if (!nextText) return res.status(400).json({ error: "نص الرسالة مطلوب" });
    const existing = await prisma.message.findUnique({ where: { id: msgId } });
    if (!existing) return res.status(404).json({ error: "الرسالة غير موجودة" });
    if (existing.senderId !== req.userId) return res.status(403).json({ error: "لا يمكنك تعديل رسالة شخص آخر" });
    const updated = await prisma.message.update({ where: { id: msgId }, data: { text: nextText } });
    res.json({ ok: true, message: updated });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to edit message" });
  }
});

// Delete your own sent message (v2.8.0)
app.delete("/api/messages/:id", requireAuth, async (req: AuthReq, res) => {
  try {
    const msgId = String(req.params.id);
    const existing = await prisma.message.findUnique({ where: { id: msgId } });
    if (!existing) return res.status(404).json({ error: "الرسالة غير موجودة" });
    if (existing.senderId !== req.userId) return res.status(403).json({ error: "لا يمكنك حذف رسالة شخص آخر" });
    await prisma.message.delete({ where: { id: msgId } });
    res.json({ ok: true, deletedId: msgId });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete message" });
  }
});

// ============================================================
// REAL LIVE STREAMS & REAL VOICE CHAT ROOMS (Neon PostgreSQL)
// ============================================================
app.get("/api/rooms", requireAuth, async (req: AuthReq, res) => {
  try {
    const kind = String(req.query.kind || "").toUpperCase();
    // Auto-expire stale LIVE broadcasts that stopped pinging for > 55 seconds
    await prisma.$executeRaw`
      UPDATE "LiveRoom"
      SET "isActive" = false
      WHERE "kind" = 'LIVE'
        AND "isActive" = true
        AND COALESCE("lastPing", "createdAt") < (CURRENT_TIMESTAMP - INTERVAL '55 seconds')
    `.catch(() => {});

    const rooms = await prisma.liveRoom.findMany({
      where: {
        isActive: true,
        ...(kind === "LIVE" || kind === "AUDIO" ? { kind } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: {
        host: { select: { id: true, name: true, username: true, avatarUrl: true, verified: true } },
      },
    });
    res.json(rooms);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Rooms query failed";
    recordServerError("GET", "/api/rooms", msg);
    res.status(500).json({ error: msg });
  }
});

app.post("/api/rooms", requireAuth, async (req: AuthReq, res) => {
  try {
    const { title, topic, kind } = req.body || {};
    const roomKind = kind === "AUDIO" ? "AUDIO" : "LIVE";
    if (roomKind === "LIVE") {
      // Close any previous open LIVE broadcast by this host so duplicates never pile up
      await prisma.liveRoom.updateMany({
        where: { hostId: req.userId!, kind: "LIVE", isActive: true },
        data: { isActive: false },
      });
    }
    const room = await prisma.liveRoom.create({
      data: {
        hostId: req.userId!,
        title: String(title || "بث مباشر على SHAHINAZ").trim(),
        topic: String(topic || "دردشة عامة").trim(),
        kind: roomKind,
        isActive: true,
        viewers: 1,
      },
      include: {
        host: { select: { id: true, name: true, username: true, avatarUrl: true, verified: true } },
      },
    });
    await prisma.$executeRaw`
      UPDATE "LiveRoom" SET "lastPing" = CURRENT_TIMESTAMP WHERE "id" = ${room.id}
    `.catch(() => {});
    res.json(room);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Create room failed";
    recordServerError("POST", "/api/rooms", msg);
    res.status(500).json({ error: msg });
  }
});

app.post("/api/rooms/:id/ping", requireAuth, async (req: AuthReq, res) => {
  try {
    await prisma.$executeRaw`
      UPDATE "LiveRoom"
      SET "lastPing" = CURRENT_TIMESTAMP
      WHERE "id" = ${String(req.params.id)} AND "hostId" = ${req.userId!} AND "isActive" = true
    `;
    res.json({ ok: true });
  } catch {
    res.json({ ok: false });
  }
});

app.post("/api/rooms/:id/end", requireAuth, async (req: AuthReq, res) => {
  try {
    await prisma.liveRoom.updateMany({
      where: { id: String(req.params.id), hostId: req.userId! },
      data: { isActive: false },
    });
    res.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "End room failed";
    recordServerError("POST", req.path, msg);
    res.status(500).json({ error: msg });
  }
});

app.post("/api/rooms/:id/join", requireAuth, async (req: AuthReq, res) => {
  try {
    const room = await prisma.liveRoom.update({
      where: { id: String(req.params.id) },
      data: { viewers: { increment: 1 } },
      select: { id: true, viewers: true },
    });
    res.json({ ok: true, viewers: room.viewers });
  } catch {
    res.json({ ok: false });
  }
});

app.post("/api/rooms/:id/leave", requireAuth, async (req: AuthReq, res) => {
  try {
    await prisma.liveRoom.updateMany({
      where: { id: String(req.params.id), viewers: { gt: 1 } },
      data: { viewers: { decrement: 1 } },
    });
    res.json({ ok: true });
  } catch {
    res.json({ ok: false });
  }
});

const LIVE_GIFTS = [
  { id: "rose", emoji: "🌹", name: "وردة", coins: 10 },
  { id: "coffee", emoji: "☕", name: "قهوة", coins: 25 },
  { id: "fire", emoji: "🔥", name: "شعلة", coins: 50 },
  { id: "crown", emoji: "👑", name: "تاج ملكي", coins: 150 },
  { id: "diamond", emoji: "💎", name: "ماسة شاهيناز", coins: 500 },
];

app.post("/api/rooms/:id/gift", requireAuth, async (req: AuthReq, res) => {
  try {
    const senderId = req.userId!;
    const roomId = String(req.params.id || "");
    const giftId = String(req.body?.giftId || "");
    const gift = LIVE_GIFTS.find((g) => g.id === giftId);
    if (!gift) return res.status(400).json({ error: "هدية غير صالحة" });

    const room = await prisma.liveRoom.findUnique({
      where: { id: roomId },
      select: { id: true, hostId: true, title: true, isActive: true },
    });
    if (!room || !room.isActive) return res.status(404).json({ error: "البث المباشر غير نشط" });
    if (room.hostId === senderId) {
      return res.status(400).json({ error: "لا يمكنك إرسال هدية لبثك الخاص" });
    }

    await prisma.$executeRaw`
      INSERT INTO "ArenaWallet" ("userId", "points", "wins", "losses", "draws")
      VALUES (${senderId}, 200, 0, 0, 0) ON CONFLICT ("userId") DO NOTHING
    `;
    await prisma.$executeRaw`
      INSERT INTO "ArenaWallet" ("userId", "points", "wins", "losses", "draws")
      VALUES (${room.hostId}, 200, 0, 0, 0) ON CONFLICT ("userId") DO NOTHING
    `;

    const walletRows = await prisma.$queryRaw<{ points: number }[]>`
      SELECT "points" FROM "ArenaWallet" WHERE "userId" = ${senderId} LIMIT 1
    `;
    const senderPoints = walletRows[0]?.points ?? 0;
    if (senderPoints < gift.coins) {
      return res.status(400).json({
        error: `رصيدك الحالي (${senderPoints} 🪙) لا يكفي — اشحن رصيدك من المحفظة لإرسال الهدايا!`,
      });
    }

    const appFeeCoins = Math.round(gift.coins * 0.2); // 20% App Commission
    const hostShareCoins = gift.coins - appFeeCoins; // 80% Host Payout
    const ledgerId = `com_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        UPDATE "ArenaWallet" SET "points" = "points" - ${gift.coins} WHERE "userId" = ${senderId}
      `;
      await tx.$executeRaw`
        UPDATE "ArenaWallet" SET "points" = "points" + ${hostShareCoins} WHERE "userId" = ${room.hostId}
      `;
      await tx.$executeRaw`
        INSERT INTO "AppCommissionLedger" ("id", "source", "roomId", "senderId", "hostId", "grossCoins", "appFeeCoins", "hostShareCoins", "giftEmoji", "giftName")
        VALUES (${ledgerId}, 'live_gift', ${room.id}, ${senderId}, ${room.hostId}, ${gift.coins}, ${appFeeCoins}, ${hostShareCoins}, ${gift.emoji}, ${gift.name})
      `;
    });

    const sender = await prisma.user.findUnique({ where: { id: senderId }, select: { name: true } });
    await prisma.liveRoomMessage.create({
      data: {
        roomId: room.id,
        userId: senderId,
        text: `🎁 أرسل ${gift.emoji} ${gift.name} (${gift.coins} 🪙) — حصل المذيع على ${hostShareCoins} 🪙!`,
      },
    });
    void pushCloudNotification(
      prisma,
      room.hostId,
      gift.emoji,
      `${sender?.name || "مشاهد"} أهداك ${gift.name} في البث (+${hostShareCoins} 🪙 صافي بعد خصم 20% عمولة التطبيق)`
    );

    const updated = await prisma.$queryRaw<{ points: number }[]>`
      SELECT "points" FROM "ArenaWallet" WHERE "userId" = ${senderId} LIMIT 1
    `;
    res.status(201).json({
      ok: true,
      gift,
      grossCoins: gift.coins,
      appFeeCoins,
      hostShareCoins,
      points: updated[0]?.points ?? senderPoints - gift.coins,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "تعذر إرسال الهدية" });
  }
});

app.get("/api/rooms/:id/messages", requireAuth, async (req: AuthReq, res) => {
  try {
    const msgs = await prisma.liveRoomMessage.findMany({
      where: { roomId: String(req.params.id) },
      orderBy: { createdAt: "desc" },
      take: 40,
      include: {
        user: { select: { id: true, name: true, username: true, avatarUrl: true } },
      },
    });
    res.json(msgs);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Room messages query failed";
    recordServerError("GET", req.path, msg);
    res.status(500).json({ error: msg });
  }
});

app.post("/api/rooms/:id/messages", requireAuth, async (req: AuthReq, res) => {
  try {
    const { text, audioUrl, durationSec } = req.body || {};
    const msg = await prisma.liveRoomMessage.create({
      data: {
        roomId: String(req.params.id),
        userId: req.userId!,
        text: String(text || ""),
        audioUrl: String(audioUrl || ""),
        durationSec: Number(durationSec) || 0,
      },
      include: {
        user: { select: { id: true, name: true, username: true, avatarUrl: true } },
      },
    });
    res.json(msg);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Send room message failed";
    recordServerError("POST", req.path, msg);
    res.status(500).json({ error: msg });
  }
});

// ============================================================
// FEED WITH REAL PHOTOS, REAL VIDEOS, COLOR CARDS & POLLS
// ============================================================
app.get("/api/posts", requireAuth, async (req: AuthReq, res) => {
  const blocks = await prisma.block.findMany({ where: { blockerId: req.userId! }, select: { blockedId: true } });
  const blockedIds = blocks.map((b) => b.blockedId);

  const posts = await prisma.post.findMany({
    where: blockedIds.length > 0 ? { authorId: { notIn: blockedIds } } : {},
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      author: { select: { id: true, name: true, username: true, avatarUrl: true, verified: true } },
      _count: { select: { likes: true, comments: true } },
      likes: { where: { userId: req.userId! }, select: { id: true } },
      comments: {
        orderBy: { createdAt: "asc" },
        take: 15,
        include: { user: { select: { id: true, name: true } } },
      },
    },
  });

  // Attach bgColor + cloud polls safely via raw queries
  let bgMap = new Map<string, string>();
  let pollMap = new Map<string, { options: { id: string; label: string; votes: number }[]; votedOptionId?: string }>();
  try {
    const postIds = posts.map((p) => p.id);
    if (postIds.length > 0) {
      const bgRows = await prisma.$queryRaw<{ id: string; bgColor: string }[]>`
        SELECT "id", "bgColor" FROM "Post"
      `;
      bgRows.forEach((r) => {
        if (r.bgColor) bgMap.set(r.id, r.bgColor);
      });

      const polls = await prisma.$queryRaw<{ postId: string; optionsJson: string }[]>`
        SELECT "postId", "optionsJson" FROM "SocialPoll"
      `;
      const votes = await prisma.$queryRaw<{ postId: string; optionId: string; userId: string }[]>`
        SELECT "postId", "optionId", "userId" FROM "SocialPollVote"
      `;
      for (const pl of polls) {
        const opts: { id: string; label: string; votes?: number }[] = JSON.parse(pl.optionsJson || "[]");
        const pVotes = votes.filter((v) => v.postId === pl.postId);
        const myVote = pVotes.find((v) => v.userId === req.userId!)?.optionId;
        pollMap.set(pl.postId, {
          votedOptionId: myVote,
          options: opts.map((o) => ({
            id: o.id,
            label: o.label,
            votes: pVotes.filter((v) => v.optionId === o.id).length,
          })),
        });
      }
    }
  } catch {
    // non-fatal
  }

  res.json(
    posts.map((p) => ({
      ...p,
      bgColor: bgMap.get(p.id) || "",
      poll: pollMap.get(p.id) || undefined,
    }))
  );
});

app.post("/api/posts", requireAuth, async (req: AuthReq, res) => {
  const { content, imageUrl, videoUrl, location, bgColor, pollOptions } = req.body || {};
  const post = await prisma.post.create({
    data: {
      authorId: req.userId!,
      content: content || "",
      imageUrl: imageUrl || "",
      videoUrl: videoUrl || "",
      location: location || "",
    },
    include: { author: { select: { id: true, name: true, username: true, avatarUrl: true, verified: true } } },
  });
  if (typeof bgColor === "string" && bgColor.trim()) {
    await prisma.$executeRaw`
      UPDATE "Post" SET "bgColor" = ${bgColor.trim().slice(0, 24)} WHERE "id" = ${post.id}
    `.catch(() => {});
  }
  if (Array.isArray(pollOptions)) {
    const cleanOpts = pollOptions.map((x: any) => String(x || "").trim()).filter(Boolean).slice(0, 4);
    if (cleanOpts.length >= 2) {
      const mapped = cleanOpts.map((label, i) => ({ id: `opt_${post.id}_${i}`, label }));
      await prisma.$executeRaw`
        INSERT INTO "SocialPoll" ("postId", "optionsJson")
        VALUES (${post.id}, ${JSON.stringify(mapped)})
        ON CONFLICT ("postId") DO NOTHING
      `.catch(() => {});
    }
  }
  res.json(post);
});

app.post("/api/posts/:id/like", requireAuth, async (req: AuthReq, res) => {
  const postId = String(req.params.id);
  const existing = await prisma.like.findUnique({ where: { postId_userId: { postId, userId: req.userId! } } });
  if (existing) {
    await prisma.like.delete({ where: { id: existing.id } });
    return res.json({ liked: false });
  }
  await prisma.like.create({ data: { postId, userId: req.userId! } });
  const [postRow, actor] = await Promise.all([
    prisma.post.findUnique({ where: { id: postId }, select: { authorId: true } }).catch(() => null),
    prisma.user.findUnique({ where: { id: req.userId! }, select: { name: true } }).catch(() => null),
  ]);
  if (postRow && postRow.authorId !== req.userId!) {
    await pushCloudNotification(prisma, postRow.authorId, "❤️", `أعجب ${actor?.name || "صديق"} بمنشورك`);
  }
  res.json({ liked: true });
});

app.post("/api/posts/:id/comments", requireAuth, async (req: AuthReq, res) => {
  const postId = String(req.params.id);
  const cleanText = String(req.body.text || "").trim();
  const comment = await prisma.comment.create({
    data: { postId, userId: req.userId!, text: cleanText },
    include: { user: { select: { id: true, name: true } } },
  });
  const postRow = await prisma.post.findUnique({ where: { id: postId }, select: { authorId: true } }).catch(() => null);
  if (postRow && postRow.authorId !== req.userId!) {
    await pushCloudNotification(
      prisma,
      postRow.authorId,
      "💬",
      `علّق ${comment.user?.name || "عضو"}: "${cleanText.slice(0, 60)}"`
    );
  }
  res.json(comment);
});

// Safety: Report & Block
app.post("/api/posts/:id/report", requireAuth, async (req: AuthReq, res) => {
  await prisma.report.create({
    data: { reporterId: req.userId!, postId: String(req.params.id), reason: String(req.body.reason || "محتوى مخالف") },
  });
  res.json({ ok: true });
});

app.post("/api/users/:id/block", requireAuth, async (req: AuthReq, res) => {
  const blockedId = String(req.params.id);
  await prisma.block.upsert({
    where: { blockerId_blockedId: { blockerId: req.userId!, blockedId } },
    create: { blockerId: req.userId!, blockedId },
    update: {},
  });
  res.json({ ok: true });
});

// Update own profile (persisted to Neon DB)
app.put("/api/auth/me", requireAuth, async (req: AuthReq, res) => {
  try {
    const { name, bio, avatarUrl } = req.body || {};
    const updated = await prisma.user.update({
      where: { id: req.userId! },
      data: {
        ...(typeof name === "string" && name.trim() ? { name: name.trim() } : {}),
        ...(typeof bio === "string" ? { bio: bio.trim() } : {}),
        ...(typeof avatarUrl === "string" ? { avatarUrl } : {}),
      },
      select: { id: true, name: true, username: true, email: true, bio: true, avatarUrl: true, verified: true },
    });
    res.json({ ok: true, user: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Profile update failed";
    recordServerError("PUT", "/api/auth/me", msg);
    res.status(500).json({ error: msg });
  }
});

// Delete own post (persisted to Neon DB)
app.delete("/api/posts/:id", requireAuth, async (req: AuthReq, res) => {
  try {
    await prisma.post.deleteMany({
      where: { id: String(req.params.id), authorId: req.userId! },
    });
    res.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Delete post failed";
    recordServerError("DELETE", req.path, msg);
    res.status(500).json({ error: msg });
  }
});

// Real HTTPS Media Upload & Byte-Range Streaming (Android ExoPlayer & Audio.Sound native compatible!)
app.post("/api/media/upload", requireAuth, async (req: AuthReq, res) => {
  try {
    const { base64, mimeType } = req.body || {};
    if (!base64 || typeof base64 !== "string") {
      return res.status(400).json({ error: "الملف فارغ" });
    }
    const cleanB64 = base64.replace(/^data:[^;]+;base64,/, "");
    const buf = Buffer.from(cleanB64, "base64");
    if (buf.length > 22 * 1024 * 1024) {
      return res.status(413).json({ error: "حجم الملف أكبر من الحد المسموح (22MB)" });
    }
    const safeMime = String(mimeType || "application/octet-stream").slice(0, 64);
    const saved = await prisma.mediaFile.create({
      data: { mimeType: safeMime, data: buf },
      select: { id: true },
    });
    const host = req.get("host") || "shahinaz.onrender.com";
    const proto = req.headers["x-forwarded-proto"] === "http" ? "http" : "https";
    const ext = safeMime.includes("mp4") ? ".mp4" : safeMime.includes("audio") ? ".m4a" : ".jpg";
    const publicUrl = `${proto}://${host}/api/media/${saved.id}${ext}`;
    res.json({ ok: true, id: saved.id, url: publicUrl });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Media upload failed";
    recordServerError("POST", "/api/media/upload", msg);
    res.status(500).json({ error: msg });
  }
});

app.get("/api/media/:fileId", async (req, res) => {
  try {
    const id = String(req.params.fileId).replace(/\.[a-z0-9]+$/i, "");
    const file = await prisma.mediaFile.findUnique({ where: { id } });
    if (!file) return res.status(404).json({ error: "الملف غير موجود" });

    const buf = Buffer.from(file.data);
    const total = buf.length;
    const range = req.headers.range;

    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "public, max-age=31536000");

    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
      if (isNaN(start) || start >= total) {
        return res.status(416).setHeader("Content-Range", `bytes */${total}`).end();
      }
      const chunk = buf.subarray(start, Math.min(end, total - 1) + 1);
      res.status(206);
      res.setHeader("Content-Range", `bytes ${start}-${Math.min(end, total - 1)}/${total}`);
      res.setHeader("Content-Length", chunk.length);
      return res.send(chunk);
    }

    res.setHeader("Content-Length", total);
    res.send(buf);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Media stream failed";
    recordServerError("GET", req.path, msg);
    res.status(500).json({ error: msg });
  }
});

// Cloudflare R2 Presigned Upload URL
app.post("/api/upload/presign", requireAuth, async (req: AuthReq, res) => {
  if (!r2) return res.status(503).json({ error: "Cloudflare R2 not configured yet" });
  const ext = String(req.body.ext || "jpg").replace(/[^a-z0-9]/gi, "");
  const key = `uploads/${req.userId}/${Date.now()}.${ext}`;
  const cmd = new PutObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: key, ContentType: `image/${ext}` });
  const uploadUrl = await getSignedUrl(r2, cmd, { expiresIn: 300 });
  res.json({ uploadUrl, publicUrl: `${process.env.R2_PUBLIC_URL}/${key}` });
});

// --- Shahi Market Cloud Affiliate COD Orders (No Seller Phone Exposed) ---
app.post("/api/shahi-market/orders", async (req: Request, res: Response) => {
  try {
    const productTitle = String(req.body.productTitle || "").trim();
    const qty = Math.max(1, Number(req.body.qty) || 1);
    const customerName = String(req.body.customerName || "").trim();
    const customerPhone = String(req.body.customerPhone || "").trim();
    const wilaya = String(req.body.wilaya || "").trim();
    const commune = String(req.body.commune || "").trim();
    const deliveryType = String(req.body.deliveryType || "باب المنزل").trim();
    const fee = Math.max(0, Number(req.body.fee) || 0);
    const total = Math.max(0, Number(req.body.total) || 0);
    const commission = Math.max(0, Number(req.body.commission) || 0);
    if (!productTitle || !customerName || !customerPhone || !wilaya) {
      return res.status(400).json({ error: "يرجى ملء جميع الحقول المطلوبة" });
    }
    const id = `sho_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const orderCode = `SH-${String(Date.now()).slice(-6)}`;
    await prisma.$executeRawUnsafe(
      `INSERT INTO "ShahiOrder" ("id","orderCode","productTitle","qty","customerName","customerPhone","wilaya","commune","deliveryType","fee","total","commission","status") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      id,
      orderCode,
      productTitle,
      qty,
      customerName,
      customerPhone,
      wilaya,
      commune,
      deliveryType,
      fee,
      total,
      commission,
      "طلب جديد"
    );
    res.status(201).json({ ok: true, id, orderCode });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save order" });
  }
});

async function getShahiConfigMap(): Promise<Record<string, string>> {
  try {
    const rows = await prisma.$queryRawUnsafe<{ key: string; value: string }[]>(`SELECT "key","value" FROM "ShahiConfig"`);
    const map: Record<string, string> = {};
    for (const r of rows) map[r.key] = r.value;
    return map;
  } catch {
    return {};
  }
}

async function setShahiConfigKey(key: string, value: string) {
  await prisma.$executeRawUnsafe(
    `INSERT INTO "ShahiConfig" ("key","value","updatedAt") VALUES ($1,$2,CURRENT_TIMESTAMP) ON CONFLICT ("key") DO UPDATE SET "value" = $2, "updatedAt" = CURRENT_TIMESTAMP`,
    key,
    value
  );
}

async function requireShahiAdminPin(req: Request, res: Response, next: NextFunction) {
  const pin = String(req.headers["x-admin-pin"] || "").trim();
  const cfg = await getShahiConfigMap();
  const expectedPin = cfg.adminPin || ADMIN_SECRET_PIN;
  if (!pin || pin !== expectedPin) {
    return res.status(403).json({ error: "كلمة السر غير صحيحة" });
  }
  next();
}

app.get("/api/shahi-market/settings", async (_req: Request, res: Response) => {
  const cfg = await getShahiConfigMap();
  res.json({
    ok: true,
    settings: {
      storeName: cfg.storeName || "SHAHI MARKET",
      announcement: cfg.announcement || "🚚 توصيل سريع لـ 69 ولاية عبر كامل الجزائر 🇩🇿 • الدفع عند الاستلام + المعاينة قبل الدفع ✅",
      maintenanceMode: cfg.maintenanceMode === "true",
      stopDeskEnabled: cfg.stopDeskEnabled !== "false",
      metaPixelId: cfg.metaPixelId ?? "1510769014254287",
    },
  });
});

app.put("/api/shahi-market/settings", requireShahiAdminPin, async (req: Request, res: Response) => {
  try {
    if (typeof req.body.storeName === "string" && req.body.storeName.trim()) {
      await setShahiConfigKey("storeName", req.body.storeName.trim());
    }
    if (typeof req.body.announcement === "string") {
      await setShahiConfigKey("announcement", req.body.announcement.trim());
    }
    if (typeof req.body.metaPixelId === "string") {
      await setShahiConfigKey("metaPixelId", req.body.metaPixelId.replace(/[^\d]/g, ""));
    }
    if (typeof req.body.maintenanceMode === "boolean") {
      await setShahiConfigKey("maintenanceMode", String(req.body.maintenanceMode));
    }
    if (typeof req.body.stopDeskEnabled === "boolean") {
      await setShahiConfigKey("stopDeskEnabled", String(req.body.stopDeskEnabled));
    }
    if (typeof req.body.newPin === "string" && req.body.newPin.trim().length >= 4) {
      await setShahiConfigKey("adminPin", req.body.newPin.trim());
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save settings" });
  }
});

app.get("/api/shahi-market/orders", requireShahiAdminPin, async (_req: Request, res: Response) => {
  try {
    const rows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM "ShahiOrder" ORDER BY "createdAt" DESC LIMIT 200`
    );
    res.json({ ok: true, orders: rows });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load orders" });
  }
});

app.patch("/api/shahi-market/orders/:id", requireShahiAdminPin, async (req: Request, res: Response) => {
  try {
    const status = String(req.body.status || "طلب جديد").trim();
    const commission = req.body.commission !== undefined ? Math.max(0, Number(req.body.commission) || 0) : null;
    if (commission !== null) {
      await prisma.$executeRawUnsafe(
        `UPDATE "ShahiOrder" SET "status" = $1, "commission" = $2 WHERE "id" = $3`,
        status,
        commission,
        req.params.id
      );
    } else {
      await prisma.$executeRawUnsafe(
        `UPDATE "ShahiOrder" SET "status" = $1 WHERE "id" = $2`,
        status,
        req.params.id
      );
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update order" });
  }
});

app.delete("/api/shahi-market/orders/:id", requireShahiAdminPin, async (req: Request, res: Response) => {
  try {
    await prisma.$executeRawUnsafe(`DELETE FROM "ShahiOrder" WHERE "id" = $1`, req.params.id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete order" });
  }
});

app.get("/api/shahi-market/products", async (_req: Request, res: Response) => {
  try {
    const rows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM "ShahiProduct" ORDER BY "createdAt" DESC LIMIT 100`
    );
    res.json({ ok: true, products: rows });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load products" });
  }
});

app.post("/api/shahi-market/products", requireShahiAdminPin, async (req: Request, res: Response) => {
  try {
    const title = String(req.body.title || "").trim();
    const category = String(req.body.category || "عام").trim();
    const price = Math.max(1, Number(req.body.price) || 0);
    const oldPrice = Math.max(0, Number(req.body.oldPrice) || 0);
    const commission = Math.max(0, Number(req.body.commission) || 500);
    const stock = Math.max(1, Number(req.body.stock) || 15);
    const image = String(req.body.image || "").trim();
    const description = String(req.body.desc || req.body.description || "").trim();
    if (!title || price <= 0) return res.status(400).json({ error: "اسم المنتج والسعر مطلوبان" });
    const id = `shp_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    await prisma.$executeRawUnsafe(
      `INSERT INTO "ShahiProduct" ("id","title","category","price","oldPrice","commission","stock","image","description") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      id,
      title,
      category,
      price,
      oldPrice,
      commission,
      stock,
      image,
      description
    );
    res.status(201).json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to create product" });
  }
});

app.put("/api/shahi-market/products/:id", requireShahiAdminPin, async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    const title = String(req.body.title || "").trim();
    const category = String(req.body.category || "عام").trim();
    const price = Math.max(1, Number(req.body.price) || 0);
    const commission = Math.max(0, Number(req.body.commission) || 0);
    const stock = Math.max(0, Number(req.body.stock) || 15);
    const image = String(req.body.image || "").trim();
    const description = String(req.body.desc || req.body.description || "").trim();
    if (!title || price <= 0) return res.status(400).json({ error: "اسم المنتج والسعر مطلوبان" });
    await prisma.$executeRawUnsafe(
      `INSERT INTO "ShahiProduct" ("id","title","category","price","oldPrice","commission","stock","image","description")
       VALUES ($1,$2,$3,$4,0,$5,$6,$7,$8)
       ON CONFLICT ("id") DO UPDATE SET
         "title" = $2,
         "category" = $3,
         "price" = $4,
         "commission" = $5,
         "stock" = $6,
         "image" = CASE WHEN $7 <> '' THEN $7 ELSE "ShahiProduct"."image" END,
         "description" = $8`,
      id,
      title,
      category,
      price,
      commission,
      stock,
      image,
      description
    );
    res.json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update product" });
  }
});

app.delete("/api/shahi-market/products/:id", requireShahiAdminPin, async (req: Request, res: Response) => {
  try {
    await prisma.$executeRawUnsafe(`DELETE FROM "ShahiProduct" WHERE "id" = $1`, req.params.id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete product" });
  }
});

app.post("/api/shahi-market/upload", requireShahiAdminPin, async (req: Request, res: Response) => {
  try {
    const mimeType = String(req.body.mimeType || "image/jpeg").trim();
    const raw = String(req.body.dataBase64 || "");
    const cleanB64 = raw.includes(",") ? raw.split(",")[1] : raw;
    if (!cleanB64) return res.status(400).json({ error: "ملف الصورة فارغ" });
    const buffer = Buffer.from(cleanB64, "base64");
    if (buffer.length > 8 * 1024 * 1024) {
      return res.status(413).json({ error: "حجم الصورة كبير جداً (الحد الأقصى 8MB)" });
    }
    const saved = await prisma.mediaFile.create({
      data: { mimeType, data: buffer },
      select: { id: true },
    });
    const host = req.get("host") || "shahinaz.onrender.com";
    const proto = req.get("x-forwarded-proto") || req.protocol || "https";
    res.status(201).json({ ok: true, id: saved.id, url: `${proto}://${host}/api/media/${saved.id}` });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to upload image" });
  }
});

// SHAHINAZ 1v1 PvP Arena + Tournaments + Clans + Empire v4.0 Cloud Platform
mountArenaRoutes(app, prisma, requireAuth);
mountArenaSocialRoutes(app, prisma, requireAuth);
mountEmpireRoutes(app, prisma, requireAuth);
mountCallRoutes(app, prisma, requireAuth);
mountAdminEmpireRoutes(app, prisma, requireAdminPin);
mountLiveRtcRoutes(app, prisma, requireAuth);

// Clean JSON 404 Fallback
app.use((req: Request, res: Response) => {
  res.status(404).json({
    ok: false,
    error: `المسار أو نوع الطلب غير مدعوم: ${req.method} ${req.path}`,
    hint: "استخدم GET لقراءة البيانات (/api/health, /api/users, /api/friends, /api/rooms, /api/stories, /api/market/items, /api/wheel/status, /api/arena/lobby) و POST/DELETE للعمليات المخصصة.",
  });
});

// Global Express Error Capture Middleware
app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
  recordServerError(req.method, req.path, err.message || "Unhandled server error");
  res.status(500).json({ error: err.message || "Internal server error" });
});

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => {
  console.log(`SHAHINAZ API v6.0 COMMAND CENTER running on port ${port}`);
  ensureDatabaseSchema()
    .then(() => ensureArenaTables(prisma))
    .then(() => ensureArenaSocialTables(prisma))
    .then(() => ensureEmpireTables(prisma))
    .then(() => ensureAdminEmpireTables(prisma))
    .catch((err) => console.error("Schema bootstrap error:", err));
});
