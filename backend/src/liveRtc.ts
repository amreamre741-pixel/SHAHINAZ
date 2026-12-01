import type { Express, NextFunction, Request, Response } from "express";
import type { PrismaClient } from "@prisma/client";
import crypto from "crypto";
import path from "path";
import { pushCloudNotification } from "./empire";

interface AuthReq extends Request {
  userId?: string;
}

interface RtcSignal {
  seq: number;
  kind: "offer" | "answer" | "candidate" | "bye";
  data: unknown;
}

interface ViewerPeer {
  viewerId: string;
  userId: string;
  userName: string;
  viewerKey: string;
  toHost: RtcSignal[];
  toViewer: RtcSignal[];
  lastSeen: number;
}

interface LiveRtcSession {
  roomId: string;
  hostId: string;
  hostName: string;
  hostAvatar: string;
  title: string;
  topic: string;
  hostKey: string;
  seq: number;
  hostLastSeen: number;
  ended: boolean;
  viewers: Map<string, ViewerPeer>;
}

const LIVE_GIFTS = [
  { id: "rose", emoji: "🌹", name: "وردة", coins: 10 },
  { id: "coffee", emoji: "☕", name: "قهوة", coins: 25 },
  { id: "fire", emoji: "🔥", name: "شعلة", coins: 50 },
  { id: "crown", emoji: "👑", name: "تاج ملكي", coins: 150 },
  { id: "diamond", emoji: "💎", name: "ماسة شاهيناز", coins: 500 },
];

const sessions = new Map<string, LiveRtcSession>();

setInterval(() => {
  const now = Date.now();
  for (const [id, s] of sessions) {
    for (const [vid, v] of s.viewers) {
      if (now - v.lastSeen > 35_000) s.viewers.delete(vid);
    }
    if (s.ended && now - s.hostLastSeen > 5 * 60_000) {
      sessions.delete(id);
    }
  }
}, 20_000).unref();

function publicBase(req: Request) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, "");
  const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "https").split(",")[0];
  return `${proto}://${req.get("host")}`;
}

function iceServers() {
  const servers: { urls: string | string[]; username?: string; credential?: string }[] = [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
  ];
  if (process.env.TURN_URL) {
    servers.push({
      urls: process.env.TURN_URL.split(",").map((s) => s.trim()),
      username: process.env.TURN_USER || "",
      credential: process.env.TURN_PASS || "",
    });
  } else {
    servers.push({
      urls: ["turn:openrelay.metered.ca:80", "turn:openrelay.metered.ca:443?transport=tcp"],
      username: "openrelayproject",
      credential: "openrelayproject",
    });
  }
  return servers;
}

export async function createOrGetLiveSession(
  prisma: PrismaClient,
  roomId: string
): Promise<LiveRtcSession | null> {
  const existing = sessions.get(roomId);
  if (existing && !existing.ended) return existing;

  const room = await prisma.liveRoom.findUnique({
    where: { id: roomId },
    include: { host: { select: { id: true, name: true, avatarUrl: true } } },
  });
  if (!room || !room.isActive) return null;

  const s: LiveRtcSession = {
    roomId: room.id,
    hostId: room.hostId,
    hostName: room.host?.name || "مذيع SHAHINAZ",
    hostAvatar: room.host?.avatarUrl || "",
    title: room.title,
    topic: room.topic,
    hostKey: crypto.randomBytes(20).toString("hex"),
    seq: 0,
    hostLastSeen: Date.now(),
    ended: false,
    viewers: new Map(),
  };
  sessions.set(room.id, s);
  return s;
}

export function buildHostLiveUrl(req: Request, s: LiveRtcSession) {
  return `${publicBase(req)}/live?r=${encodeURIComponent(s.roomId)}&role=host&k=${encodeURIComponent(s.hostKey)}`;
}

export async function createViewerLiveUrl(
  req: Request,
  prisma: PrismaClient,
  roomId: string,
  userId: string,
  userName: string
): Promise<string | null> {
  const s = await createOrGetLiveSession(prisma, roomId);
  if (!s) return null;
  const viewerId = `vw_${crypto.randomBytes(6).toString("hex")}`;
  const viewerKey = crypto.randomBytes(18).toString("hex");
  s.viewers.set(viewerId, {
    viewerId,
    userId,
    userName,
    viewerKey,
    toHost: [],
    toViewer: [],
    lastSeen: Date.now(),
  });
  return `${publicBase(req)}/live?r=${encodeURIComponent(s.roomId)}&role=viewer&v=${encodeURIComponent(viewerId)}&k=${encodeURIComponent(viewerKey)}`;
}

export function mountLiveRtcRoutes(
  app: Express,
  prisma: PrismaClient,
  requireAuth: (req: AuthReq, res: Response, next: NextFunction) => any
) {
  app.get(["/live", "/live.html"], (_req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    res.sendFile(path.join(__dirname, "..", "public", "live.html"));
  });

  // App helper to get host/viewer live URL for any active room
  app.post("/api/live-rtc/:roomId/ticket", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      const roomId = String(req.params.roomId || "");
      const s = await createOrGetLiveSession(prisma, roomId);
      if (!s) return res.status(404).json({ error: "البث المباشر غير نشط" });

      if (s.hostId === req.userId) {
        return res.json({ ok: true, role: "host", url: buildHostLiveUrl(req, s) });
      }
      const user = await prisma.user.findUnique({ where: { id: req.userId! }, select: { name: true } });
      const url = await createViewerLiveUrl(req, prisma, roomId, req.userId!, user?.name || "مشاهد");
      return res.json({ ok: true, role: "viewer", url });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to create live ticket" });
    }
  });

  function authLiveKey(req: Request): { session: LiveRtcSession; role: "host" | "viewer"; viewer?: ViewerPeer } | null {
    const roomId = String(req.params.roomId || "");
    const key = String(req.query.k || req.body?.k || "");
    const role = String(req.query.role || req.body?.role || "");
    const session = sessions.get(roomId);
    if (!session || !key) return null;

    if (role === "host" && key === session.hostKey) {
      return { session, role: "host" };
    }
    const vid = String(req.query.v || req.body?.v || "");
    const viewer = session.viewers.get(vid);
    if (viewer && viewer.viewerKey === key) {
      return { session, role: "viewer", viewer };
    }
    return null;
  }

  app.get("/api/live-rtc/:roomId/info", async (req: Request, res: Response) => {
    const auth = authLiveKey(req);
    if (!auth) return res.status(404).json({ error: "رابط البث غير صالح أو انتهى" });
    const { session, role, viewer } = auth;
    let myPoints = 0;
    const uid = role === "host" ? session.hostId : viewer?.userId;
    if (uid) {
      const w = await prisma.$queryRaw<{ points: number }[]>`
        SELECT "points" FROM "ArenaWallet" WHERE "userId" = ${uid} LIMIT 1
      `.catch(() => []);
      myPoints = w[0]?.points ?? 200;
    }
    res.json({
      ok: true,
      role,
      roomId: session.roomId,
      title: session.title,
      topic: session.topic,
      hostName: session.hostName,
      hostAvatar: session.hostAvatar,
      ended: session.ended,
      viewersCount: Math.max(1, session.viewers.size + 1),
      myPoints,
      gifts: LIVE_GIFTS,
      iceServers: iceServers(),
    });
  });

  // Host polls for active viewers & signals from viewers
  app.get("/api/live-rtc/:roomId/host-poll", async (req: Request, res: Response) => {
    const auth = authLiveKey(req);
    if (!auth || auth.role !== "host") return res.status(403).json({ error: "forbidden" });
    const { session } = auth;
    session.hostLastSeen = Date.now();
    await prisma.$executeRaw`
      UPDATE "LiveRoom" SET "lastPing" = CURRENT_TIMESTAMP, "viewers" = ${Math.max(1, session.viewers.size + 1)}
      WHERE "id" = ${session.roomId} AND "isActive" = true
    `.catch(() => {});

    const viewerIds = Array.from(session.viewers.keys());
    const incoming: { viewerId: string; signals: RtcSignal[] }[] = [];
    for (const v of session.viewers.values()) {
      if (v.toHost.length > 0) {
        incoming.push({ viewerId: v.viewerId, signals: v.toHost.splice(0) });
      }
    }
    res.json({ ok: true, ended: session.ended, viewerIds, incoming });
  });

  // Viewer polls for signals from host
  app.get("/api/live-rtc/:roomId/viewer-poll", (req: Request, res: Response) => {
    const auth = authLiveKey(req);
    if (!auth || auth.role !== "viewer" || !auth.viewer) return res.status(403).json({ error: "forbidden" });
    const { session, viewer } = auth;
    viewer.lastSeen = Date.now();
    const signals = viewer.toViewer.splice(0);
    res.json({
      ok: true,
      ended: session.ended,
      viewersCount: Math.max(1, session.viewers.size + 1),
      signals,
    });
  });

  // Exchange WebRTC offer/answer/candidate between host <-> specific viewer
  app.post("/api/live-rtc/:roomId/signal", (req: Request, res: Response) => {
    const auth = authLiveKey(req);
    if (!auth) return res.status(403).json({ error: "forbidden" });
    const { session, role, viewer } = auth;
    const kind = String(req.body?.kind || "") as RtcSignal["kind"];
    if (!["offer", "answer", "candidate", "bye"].includes(kind)) {
      return res.status(400).json({ error: "bad signal" });
    }
    session.seq += 1;
    const sig: RtcSignal = { seq: session.seq, kind, data: req.body?.data ?? null };

    if (role === "host") {
      const targetViewer = session.viewers.get(String(req.body?.to || ""));
      if (targetViewer) targetViewer.toViewer.push(sig);
    } else if (viewer) {
      viewer.toHost.push(sig);
    }
    res.json({ ok: true });
  });

  // Host ends the live stream
  app.post("/api/live-rtc/:roomId/end", async (req: Request, res: Response) => {
    const auth = authLiveKey(req);
    if (!auth || auth.role !== "host") return res.status(403).json({ error: "forbidden" });
    auth.session.ended = true;
    await prisma.liveRoom
      .updateMany({ where: { id: auth.session.roomId }, data: { isActive: false } })
      .catch(() => {});
    res.json({ ok: true });
  });

  // Live Chat inside Live WebRTC page
  app.get("/api/live-rtc/:roomId/chat", async (req: Request, res: Response) => {
    const auth = authLiveKey(req);
    if (!auth) return res.status(403).json({ error: "forbidden" });
    const msgs = await prisma.liveRoomMessage
      .findMany({
        where: { roomId: auth.session.roomId },
        orderBy: { createdAt: "desc" },
        take: 35,
        include: { user: { select: { name: true } } },
      })
      .catch(() => []);
    res.json({
      ok: true,
      messages: msgs.reverse().map((m) => ({
        id: m.id,
        userName: m.user?.name || "عضو",
        text: m.text,
      })),
    });
  });

  app.post("/api/live-rtc/:roomId/chat", async (req: Request, res: Response) => {
    const auth = authLiveKey(req);
    if (!auth) return res.status(403).json({ error: "forbidden" });
    const text = String(req.body?.text || "").trim().slice(0, 220);
    if (!text) return res.status(400).json({ error: "empty" });
    const userId = auth.role === "host" ? auth.session.hostId : auth.viewer!.userId;
    const msg = await prisma.liveRoomMessage.create({
      data: { roomId: auth.session.roomId, userId, text },
      include: { user: { select: { name: true } } },
    });
    res.json({ ok: true, message: { id: msg.id, userName: msg.user?.name || "عضو", text: msg.text } });
  });

  // Live Gifts inside Live WebRTC page (20% App Commission / 80% Host Payout)
  app.post("/api/live-rtc/:roomId/gift", async (req: Request, res: Response) => {
    const auth = authLiveKey(req);
    if (!auth || auth.role !== "viewer" || !auth.viewer) {
      return res.status(403).json({ error: "المشاهدون فقط يمكنهم إرسال الهدايا" });
    }
    const senderId = auth.viewer.userId;
    const session = auth.session;
    const gift = LIVE_GIFTS.find((g) => g.id === String(req.body?.giftId || ""));
    if (!gift) return res.status(400).json({ error: "هدية غير صالحة" });

    try {
      await prisma.$executeRaw`
        INSERT INTO "ArenaWallet" ("userId", "points", "wins", "losses", "draws")
        VALUES (${senderId}, 200, 0, 0, 0) ON CONFLICT ("userId") DO NOTHING
      `;
      await prisma.$executeRaw`
        INSERT INTO "ArenaWallet" ("userId", "points", "wins", "losses", "draws")
        VALUES (${session.hostId}, 200, 0, 0, 0) ON CONFLICT ("userId") DO NOTHING
      `;
      const rows = await prisma.$queryRaw<{ points: number }[]>`
        SELECT "points" FROM "ArenaWallet" WHERE "userId" = ${senderId} LIMIT 1
      `;
      const pts = rows[0]?.points ?? 0;
      if (pts < gift.coins) {
        return res.status(400).json({ error: `رصيدك (${pts} 🪙) لا يكفي — اشحن من المحفظة!` });
      }
      const appFeeCoins = Math.round(gift.coins * 0.2);
      const hostShareCoins = gift.coins - appFeeCoins;
      const ledgerId = `com_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`
          UPDATE "ArenaWallet" SET "points" = "points" - ${gift.coins} WHERE "userId" = ${senderId}
        `;
        await tx.$executeRaw`
          UPDATE "ArenaWallet" SET "points" = "points" + ${hostShareCoins} WHERE "userId" = ${session.hostId}
        `;
        await tx.$executeRaw`
          INSERT INTO "AppCommissionLedger" ("id", "source", "roomId", "senderId", "hostId", "grossCoins", "appFeeCoins", "hostShareCoins", "giftEmoji", "giftName")
          VALUES (${ledgerId}, 'live_gift', ${session.roomId}, ${senderId}, ${session.hostId}, ${gift.coins}, ${appFeeCoins}, ${hostShareCoins}, ${gift.emoji}, ${gift.name})
        `;
      });

      await prisma.liveRoomMessage.create({
        data: {
          roomId: session.roomId,
          userId: senderId,
          text: `🎁 أرسل ${gift.emoji} ${gift.name} (${gift.coins} 🪙) — حصل المذيع على ${hostShareCoins} 🪙!`,
        },
      });
      void pushCloudNotification(
        prisma,
        session.hostId,
        gift.emoji,
        `${auth.viewer.userName} أهداك ${gift.name} (+${hostShareCoins} 🪙 صافي بعد خصم 20% عمولة)`
      );
      res.json({ ok: true, gift, appFeeCoins, hostShareCoins, points: pts - gift.coins });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "تعذر إرسال الهدية" });
    }
  });
}
