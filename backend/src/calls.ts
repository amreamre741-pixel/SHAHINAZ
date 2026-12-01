import type { Express, NextFunction, Request, Response } from "express";
import type { PrismaClient } from "@prisma/client";
import crypto from "crypto";
import path from "path";
import { pushCloudNotification } from "./empire";

interface AuthReq extends Request {
  userId?: string;
}

type CallType = "audio" | "video";
type CallStatus = "ringing" | "accepted" | "declined" | "ended" | "missed";
type Role = "caller" | "callee";

interface Signal {
  seq: number;
  from: Role;
  kind: "offer" | "answer" | "candidate" | "bye";
  data: unknown;
}

interface CallSession {
  id: string;
  type: CallType;
  status: CallStatus;
  callerId: string;
  calleeId: string;
  callerName: string;
  callerAvatar: string;
  calleeName: string;
  calleeAvatar: string;
  callerKey: string;
  calleeKey: string;
  signals: Signal[];
  seq: number;
  createdAt: number;
  acceptedAt: number | null;
  endedAt: number | null;
}

const RING_TIMEOUT_MS = 45_000;
const SESSION_TTL_MS = 3 * 60 * 60 * 1000;
const MAX_SIGNALS = 400;

// Calls are short-lived, so they live in memory (fast, no DB round-trips during signaling).
const calls = new Map<string, CallSession>();

function cleanup() {
  const now = Date.now();
  for (const [id, c] of calls) {
    if (c.status === "ringing" && now - c.createdAt > RING_TIMEOUT_MS) {
      c.status = "missed";
      c.endedAt = now;
    }
    const age = now - (c.endedAt ?? c.createdAt);
    if ((c.endedAt && age > 10 * 60 * 1000) || now - c.createdAt > SESSION_TTL_MS) {
      calls.delete(id);
    }
  }
}
setInterval(cleanup, 15_000).unref();

function publicBase(req: Request) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, "");
  const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "https").split(",")[0];
  return `${proto}://${req.get("host")}`;
}

function joinUrl(req: Request, c: CallSession, role: Role) {
  const key = role === "caller" ? c.callerKey : c.calleeKey;
  return `${publicBase(req)}/call?c=${encodeURIComponent(c.id)}&k=${encodeURIComponent(key)}`;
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

function resolveByKey(req: Request): { call: CallSession; role: Role } | null {
  const call = calls.get(String(req.params.id || ""));
  const key = String(req.query.k || "");
  if (!call || !key) return null;
  if (crypto.timingSafeEqual(Buffer.from(key.padEnd(64)), Buffer.from(call.callerKey.padEnd(64)))) {
    return { call, role: "caller" };
  }
  if (crypto.timingSafeEqual(Buffer.from(key.padEnd(64)), Buffer.from(call.calleeKey.padEnd(64)))) {
    return { call, role: "callee" };
  }
  return null;
}

function finish(call: CallSession, status: CallStatus) {
  if (call.status === "ended" || call.status === "declined" || call.status === "missed") return;
  call.status = status;
  call.endedAt = Date.now();
}

export function mountCallRoutes(
  app: Express,
  prisma: PrismaClient,
  requireAuth: (req: AuthReq, res: Response, next: NextFunction) => any
) {
  app.get(["/call", "/call.html"], (_req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    res.sendFile(path.join(__dirname, "..", "public", "call.html"));
  });

  // ---------- App-side (JWT) ----------
  app.post("/api/calls", requireAuth, async (req: AuthReq, res: Response) => {
    try {
      cleanup();
      const callerId = req.userId!;
      const calleeId = String(req.body?.calleeId || "");
      const type: CallType = req.body?.type === "video" ? "video" : "audio";
      if (!calleeId || calleeId === callerId) {
        return res.status(400).json({ error: "مستخدم غير صالح للاتصال" });
      }
      const [caller, callee] = await Promise.all([
        prisma.user.findUnique({ where: { id: callerId }, select: { name: true, avatarUrl: true } }),
        prisma.user.findUnique({ where: { id: calleeId }, select: { name: true, avatarUrl: true } }),
      ]);
      if (!caller || !callee) return res.status(404).json({ error: "المستخدم غير موجود" });

      const blocked = await prisma.block
        .findFirst({
          where: {
            OR: [
              { blockerId: calleeId, blockedId: callerId },
              { blockerId: callerId, blockedId: calleeId },
            ],
          },
        })
        .catch(() => null);
      if (blocked) return res.status(403).json({ error: "لا يمكن الاتصال بهذا المستخدم" });

      // End any previous ringing call between the same pair
      for (const c of calls.values()) {
        if (c.status === "ringing" && c.callerId === callerId && c.calleeId === calleeId) finish(c, "ended");
      }

      const call: CallSession = {
        id: `call_${crypto.randomBytes(8).toString("hex")}`,
        type,
        status: "ringing",
        callerId,
        calleeId,
        callerName: caller.name,
        callerAvatar: caller.avatarUrl || "",
        calleeName: callee.name,
        calleeAvatar: callee.avatarUrl || "",
        callerKey: crypto.randomBytes(24).toString("hex"),
        calleeKey: crypto.randomBytes(24).toString("hex"),
        signals: [],
        seq: 0,
        createdAt: Date.now(),
        acceptedAt: null,
        endedAt: null,
      };
      calls.set(call.id, call);

      void pushCloudNotification(
        prisma,
        calleeId,
        type === "video" ? "🎥" : "📞",
        `${caller.name} يتصل بك (${type === "video" ? "مكالمة فيديو" : "مكالمة صوتية"})`
      );

      res.status(201).json({ ok: true, callId: call.id, type, joinUrl: joinUrl(req, call, "caller") });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "تعذر بدء المكالمة" });
    }
  });

  app.get("/api/calls/incoming", requireAuth, (req: AuthReq, res: Response) => {
    cleanup();
    const me = req.userId!;
    const incoming = [...calls.values()]
      .filter((c) => c.calleeId === me && c.status === "ringing")
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 1)
      .map((c) => ({
        callId: c.id,
        type: c.type,
        callerId: c.callerId,
        callerName: c.callerName,
        callerAvatar: c.callerAvatar,
        createdAt: c.createdAt,
        joinUrl: joinUrl(req, c, "callee"),
      }));
    res.json({ ok: true, call: incoming[0] || null });
  });

  app.post("/api/calls/:id/decline", requireAuth, (req: AuthReq, res: Response) => {
    const call = calls.get(String(req.params.id || ""));
    if (!call || (call.calleeId !== req.userId && call.callerId !== req.userId)) {
      return res.status(404).json({ error: "المكالمة غير موجودة" });
    }
    finish(call, call.calleeId === req.userId ? "declined" : "ended");
    res.json({ ok: true, status: call.status });
  });

  // ---------- Browser call page (per-call secret key) ----------
  app.get("/api/rtc/:id", (req: Request, res: Response) => {
    cleanup();
    const r = resolveByKey(req);
    if (!r) return res.status(404).json({ error: "رابط المكالمة غير صالح أو منتهي" });
    const { call, role } = r;
    if (role === "callee" && call.status === "ringing") {
      call.status = "accepted";
      call.acceptedAt = Date.now();
    }
    res.json({
      ok: true,
      role,
      type: call.type,
      status: call.status,
      peerName: role === "caller" ? call.calleeName : call.callerName,
      peerAvatar: role === "caller" ? call.calleeAvatar : call.callerAvatar,
      iceServers: iceServers(),
    });
  });

  app.post("/api/rtc/:id/signal", (req: Request, res: Response) => {
    const r = resolveByKey(req);
    if (!r) return res.status(404).json({ error: "invalid" });
    const { call, role } = r;
    const kind = String(req.body?.kind || "");
    if (!["offer", "answer", "candidate", "bye"].includes(kind)) {
      return res.status(400).json({ error: "bad signal" });
    }
    if (call.signals.length >= MAX_SIGNALS) call.signals.splice(0, call.signals.length - MAX_SIGNALS + 1);
    call.seq += 1;
    call.signals.push({ seq: call.seq, from: role, kind: kind as Signal["kind"], data: req.body?.data ?? null });
    if (kind === "bye") finish(call, "ended");
    res.json({ ok: true, seq: call.seq });
  });

  app.get("/api/rtc/:id/signal", (req: Request, res: Response) => {
    const r = resolveByKey(req);
    if (!r) return res.status(404).json({ error: "invalid" });
    const { call, role } = r;
    if (call.status === "ringing" && Date.now() - call.createdAt > RING_TIMEOUT_MS) finish(call, "missed");
    const since = Number(req.query.since || 0);
    const signals = call.signals.filter((s) => s.from !== role && s.seq > since);
    res.json({ ok: true, status: call.status, signals });
  });
}
