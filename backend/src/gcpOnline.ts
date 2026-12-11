import type { Express, NextFunction, Request, Response } from "express";
import type { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import {
  AUCTION_STAR_POOL,
  EUROPE_BIG5_CLUBS,
  EUROPE_BIG5_LEAGUES,
  LEAGUE_NAMES_AR,
} from "./gcpEuropeCatalog";

const DEV_EMAIL = "amreamre741@gmail.com";
const GCP_JWT_SECRET = process.env.JWT_SECRET || "gcp_online_secret_key_2026";
const WORLD_SCHEMA_VERSION = 18;

interface GcpAuthUser {
  id: string;
  email: string;
  displayName: string;
  isDev: boolean;
}

interface GcpAuthedRequest extends Request {
  gcpUser?: GcpAuthUser;
}

// ── Postgres "cached plan must not change result type" (0A000) guard ──
// Prisma caches prepared statements per connection. After an ALTER TABLE adds
// columns, any cached `SELECT *` plan fails until the connection is recycled.
// We retry once with a unique SQL comment so Postgres prepares a fresh plan.
function isStalePlanError(e: any): boolean {
  const msg = String(e?.message || "");
  return msg.includes("cached plan must not change result type") || msg.includes("0A000");
}

let planRetryCounter = 0;
export function withPlanRetry(prisma: PrismaClient): PrismaClient {
  return new Proxy(prisma, {
    get(target: any, prop: string | symbol) {
      if (prop === "$queryRawUnsafe" || prop === "$executeRawUnsafe") {
        const fn = target[prop].bind(target);
        return async (sql: string, ...args: any[]) => {
          try {
            return await fn(sql, ...args);
          } catch (e: any) {
            if (!isStalePlanError(e)) throw e;
            planRetryCounter += 1;
            return await fn(`${sql}\n/* gcp_replan_${Date.now()}_${planRetryCounter} */`, ...args);
          }
        };
      }
      const v = target[prop];
      return typeof v === "function" ? v.bind(target) : v;
    },
  }) as PrismaClient;
}

let gcpReadyResolve: (() => void) | null = null;
let gcpSchemaError: string | null = null;
const gcpReady: Promise<void> = new Promise<void>((resolve) => {
  gcpReadyResolve = resolve;
});

const ONLINE_STARTING_BUDGET_M = 100;
const MAX_ONLINE_SQUAD_SIZE = 30;

function sanitizeStartingXi(squad: any[], rawXiJson?: string | null): string {
  const validIds = new Set(squad.map((p) => p?.id).filter(Boolean));
  let xi: string[] = [];
  if (rawXiJson) {
    try {
      const arr = JSON.parse(rawXiJson);
      if (Array.isArray(arr)) {
        xi = arr.filter((id) => typeof id === "string" && validIds.has(id));
      }
    } catch {}
  }
  const xiSet = new Set(xi);
  if (xi.length < Math.min(11, squad.length)) {
    const byOvr = [...squad].sort((a, b) => Number(b?.ovr || 0) - Number(a?.ovr || 0));
    for (const p of byOvr) {
      if (xi.length >= 11) break;
      if (p?.id && !xiSet.has(p.id)) {
        xi.push(p.id);
        xiSet.add(p.id);
      }
    }
  }
  return JSON.stringify(xi.slice(0, 11));
}

const ONLINE_SPONSORS: Record<
  string,
  { id: "safe" | "ambitious" | "champions"; nameAr: string; upfrontM: number; bonusM: number; conditionAr: string }
> = {
  safe: {
    id: "safe",
    nameAr: "راعي آمن 🛡️",
    upfrontM: 25,
    bonusM: 0,
    conditionAr: "€25M مضمونة فوراً بلا شروط",
  },
  ambitious: {
    id: "ambitious",
    nameAr: "راعي طموح 🎯",
    upfrontM: 15,
    bonusM: 30,
    conditionAr: "€15M فوراً + €30M عند إنهاء الموسم في أول 4 مراكز",
  },
  champions: {
    id: "champions",
    nameAr: "راعي الأبطال 👑",
    upfrontM: 5,
    bonusM: 60,
    conditionAr: "€5M فوراً + €60M عند الفوز بالدوري أو دوري الأبطال",
  },
};

function calcSquadRoundWageM(squad: any[]): number {
  if (!Array.isArray(squad) || squad.length === 0) return 0;
  let total = 0;
  for (const p of squad) {
    if (!p) continue;
    const ovr = Number(p.ovr || 75);
    if (ovr >= 95) total += 0.75;
    else if (ovr >= 91) total += 0.45;
    else if (ovr >= 86) total += 0.2;
    else if (ovr >= 80) total += 0.08;
    else total += 0.03;
  }
  return Math.round(total * 10) / 10;
}

function calcFacilityMaintenanceM(club: any): number {
  const s = Math.max(0, Number(club?.stadium_level || 1) - 1);
  const m = Math.max(0, Number(club?.marketing_level || 1) - 1);
  const t = Math.max(0, Number(club?.training_level || 1) - 1);
  const med = Math.max(0, Number(club?.medical_level || 1) - 1);
  return Math.round((s + m + t + med) * 0.2 * 10) / 10;
}

async function addPlayerToFreeAgents(
  prisma: PrismaClient,
  worldId: string,
  player: any,
  releasedByClub: string
): Promise<number> {
  const trueValM = Math.max(
    5,
    Math.round(Number(player?.valueM || Math.max(10, (Number(player?.ovr || 75) - 60) * 3)) * 10) / 10
  );
  const priceM = Math.round(trueValM * 1.1 * 10) / 10;
  const faId = `fa_${crypto.randomBytes(6).toString("hex")}`;
  await prisma.$executeRawUnsafe(
    `INSERT INTO gcp_free_agents (id, world_id, player_id, player_json, true_value_m, price_m, released_by_club, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'available')`,
    faId,
    worldId,
    String(player?.id || faId),
    JSON.stringify(player),
    trueValM,
    priceM,
    releasedByClub
  );
  return priceM;
}

const ROLE_TO_POS: Record<string, "FWD" | "MID" | "DEF" | "GK"> = {
  CF: "FWD",
  LW: "FWD",
  RW: "FWD",
  CAM: "MID",
  CM: "MID",
  CDM: "MID",
  LB: "DEF",
  CB: "DEF",
  RB: "DEF",
  GK: "GK",
};

const POOL_FIRST_NAMES = [
  "Karim", "Lucas", "Mateo", "Hugo", "Enzo", "Sami", "Rayan", "Diego", "Marco", "Nico",
  "Luka", "Tariq", "Youssef", "Gabriel", "Tomas", "Julian", "Rafael", "Emilio", "Ivan", "Omar",
];
const POOL_LAST_NAMES = [
  "Silva", "Moreno", "Rossi", "Laurent", "Mendes", "Costa", "Vidal", "Reyes", "Navarro", "Keller",
  "Nouri", "Alvarez", "Benali", "Fernandez", "Bianchi", "Kovacic", "Delgado", "Sosa", "Barbosa", "Ferreira",
];
const POOL_FLAGS = ["🇪🇸", "🇫🇷", "🇧🇷", "🇦🇷", "🇮🇹", "🇩🇪", "🇵🇹", "🇳🇱", "🇲🇦", "🇩🇿", "🇭🇷", "🇺🇾"];

function generateScoutPlayer(role: string, tier: "standard" | "elite" | "free"): any {
  const safeRole = ROLE_TO_POS[role] ? role : "CF";
  const pos = ROLE_TO_POS[safeRole] || "FWD";
  const fn = POOL_FIRST_NAMES[Math.floor(Math.random() * POOL_FIRST_NAMES.length)];
  const ln = POOL_LAST_NAMES[Math.floor(Math.random() * POOL_LAST_NAMES.length)];
  const flag = POOL_FLAGS[Math.floor(Math.random() * POOL_FLAGS.length)];

  let ovr = 79;
  let pot = 85;
  let age = 21;
  if (tier === "standard") {
    ovr = 77 + Math.floor(Math.random() * 5); // 77..81
    pot = Math.min(90, ovr + 4 + Math.floor(Math.random() * 5));
    age = 18 + Math.floor(Math.random() * 6); // 18..23
  } else if (tier === "elite") {
    ovr = 82 + Math.floor(Math.random() * 6); // 82..87
    pot = Math.min(92, ovr + 3 + Math.floor(Math.random() * 4));
    age = 20 + Math.floor(Math.random() * 7); // 20..26
  } else {
    ovr = 77 + Math.floor(Math.random() * 10); // 77..86
    pot = Math.min(91, ovr + 2 + Math.floor(Math.random() * 5));
    age = 19 + Math.floor(Math.random() * 11); // 19..29
  }

  const valueM = Math.max(8, Math.round(Math.pow(Math.max(1, ovr - 65), 1.45) * 0.85 * 10) / 10);
  return {
    id: `pl_${tier}_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    name: `${fn} ${ln}`,
    position: pos,
    role: safeRole,
    age,
    ovr,
    potential: pot,
    valueM,
    wageK: Math.max(35, (ovr - 65) * 8),
    nationality: flag,
    goals: 0,
    assists: 0,
    fitness: 100,
    injuredDays: 0,
  };
}

async function ensureFreeAgentsPool(prisma: PrismaClient, worldId: string): Promise<void> {
  const existing: any[] = await prisma.$queryRawUnsafe(
    `SELECT player_json FROM gcp_free_agents WHERE world_id = $1 AND status = 'available'`,
    worldId
  );
  if (existing.length >= 12) return;

  const roleCounts = new Map<string, number>();
  for (const r of existing) {
    try {
      const p = JSON.parse(r.player_json);
      const rl = String(p?.role || "CF");
      roleCounts.set(rl, (roleCounts.get(rl) || 0) + 1);
    } catch {}
  }

  // Ensure every role is represented, prioritizing CF, GK, CB, LW/RW, CM/CAM
  const desiredRoles = ["CF", "CF", "LW", "RW", "CAM", "CM", "CDM", "LB", "CB", "CB", "RB", "GK", "GK"];
  const toAdd: string[] = [];
  for (const rl of desiredRoles) {
    if (existing.length + toAdd.length >= 13) break;
    const cur = roleCounts.get(rl) || 0;
    const needed = rl === "CF" || rl === "CB" || rl === "GK" ? 2 : 1;
    if (cur < needed) {
      toAdd.push(rl);
      roleCounts.set(rl, cur + 1);
    }
  }
  while (existing.length + toAdd.length < 12) {
    const allRoles = Object.keys(ROLE_TO_POS);
    toAdd.push(allRoles[Math.floor(Math.random() * allRoles.length)]);
  }

  for (const rl of toAdd) {
    const pl = generateScoutPlayer(rl, "free");
    await addPlayerToFreeAgents(prisma, worldId, pl, "سوق الأحرار العالمي 🌍");
  }
}

export async function ensureGcpOnlineTables(prisma: PrismaClient): Promise<void> {
  try {
    await ensureGcpOnlineTablesInner(prisma);
    gcpSchemaError = null;
  } catch (e: any) {
    gcpSchemaError = e?.message || String(e);
    console.error("GCP schema bootstrap error:", e);
  } finally {
    gcpReadyResolve?.();
  }
}

async function ensureGcpOnlineTablesInner(prisma: PrismaClient): Promise<void> {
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
    ALTER TABLE gcp_users ADD COLUMN IF NOT EXISTS chat_muted_until TIMESTAMPTZ;
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_worlds (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      max_players INT NOT NULL DEFAULT 100,
      max_seasons INT NOT NULL DEFAULT 15,
      season_days INT NOT NULL DEFAULT 3,
      current_season INT NOT NULL DEFAULT 1,
      current_round INT NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'open',
      schema_version INT NOT NULL DEFAULT 1,
      last_tick_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      next_round_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '114 minutes'),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await prisma.$executeRawUnsafe(`
    UPDATE gcp_worlds SET max_seasons = 15 WHERE max_seasons = 30;
  `);
  await prisma.$executeRawUnsafe(`
    UPDATE gcp_worlds SET max_players = 96 WHERE max_players = 100;
  `);
  await prisma.$executeRawUnsafe(`
    ALTER TABLE gcp_worlds ADD COLUMN IF NOT EXISTS next_round_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '114 minutes');
  `);
  await prisma.$executeRawUnsafe(`
    ALTER TABLE gcp_worlds ADD COLUMN IF NOT EXISTS schema_version INT NOT NULL DEFAULT 1;
  `);
  await prisma.$executeRawUnsafe(`
    UPDATE gcp_worlds
    SET next_round_at = NOW() + (GREATEST(15, ROUND((season_days * 24 * 60)::numeric / 38)) * INTERVAL '1 minute')
    WHERE next_round_at IS NULL
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_world_clubs (
      id TEXT PRIMARY KEY,
      world_id TEXT NOT NULL REFERENCES gcp_worlds(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES gcp_users(id) ON DELETE CASCADE,
      club_id TEXT NOT NULL,
      club_name_ar TEXT NOT NULL,
      league_id TEXT NOT NULL,
      budget_m DOUBLE PRECISION NOT NULL DEFAULT 100,
      ovr INT NOT NULL DEFAULT 80,
      formation TEXT NOT NULL DEFAULT '4-3-3',
      play_style TEXT NOT NULL DEFAULT 'متوازن',
      is_ai BOOLEAN NOT NULL DEFAULT FALSE,
      squad_json TEXT,
      starting_xi_json TEXT,
      ucl_trophies INT NOT NULL DEFAULT 0,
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
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ALTER COLUMN user_id DROP NOT NULL;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS formation TEXT NOT NULL DEFAULT '4-3-3';`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS play_style TEXT NOT NULL DEFAULT 'متوازن';`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS is_ai BOOLEAN NOT NULL DEFAULT FALSE;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS squad_json TEXT;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS starting_xi_json TEXT;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS ucl_trophies INT NOT NULL DEFAULT 0;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS stadium_level INT NOT NULL DEFAULT 1;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS marketing_level INT NOT NULL DEFAULT 1;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS training_level INT NOT NULL DEFAULT 1;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS medical_level INT NOT NULL DEFAULT 1;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS debt_rounds INT NOT NULL DEFAULT 0;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS sponsor_id TEXT;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS sponsor_season INT NOT NULL DEFAULT 0;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS last_round_finance TEXT;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS scout_uses_season INT NOT NULL DEFAULT 0;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS scout_season INT NOT NULL DEFAULT 0;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_clubs ADD COLUMN IF NOT EXISTS win_streak INT NOT NULL DEFAULT 0;`);
  await prisma.$executeRawUnsafe(`UPDATE gcp_world_clubs SET budget_m = 100 WHERE is_ai = TRUE AND budget_m > 250;`);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_world_records (
      id TEXT PRIMARY KEY,
      world_id TEXT NOT NULL REFERENCES gcp_worlds(id) ON DELETE CASCADE,
      record_key TEXT NOT NULL,
      value_num DOUBLE PRECISION NOT NULL,
      value_display TEXT NOT NULL,
      holder_club TEXT NOT NULL,
      holder_owner TEXT NOT NULL DEFAULT '',
      holder_club_row_id TEXT,
      detail_ar TEXT NOT NULL DEFAULT '',
      detail_en TEXT NOT NULL DEFAULT '',
      season INT NOT NULL DEFAULT 1,
      round INT NOT NULL DEFAULT 1,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(world_id, record_key)
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_free_agents (
      id TEXT PRIMARY KEY,
      world_id TEXT NOT NULL REFERENCES gcp_worlds(id) ON DELETE CASCADE,
      player_id TEXT NOT NULL,
      player_json TEXT NOT NULL,
      true_value_m DOUBLE PRECISION NOT NULL,
      price_m DOUBLE PRECISION NOT NULL,
      released_by_club TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'available',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_gcp_fa_world ON gcp_free_agents(world_id, status);`);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_hall_of_fame (
      id TEXT PRIMARY KEY,
      world_id TEXT NOT NULL REFERENCES gcp_worlds(id) ON DELETE CASCADE,
      season INT NOT NULL,
      ballon_dor_player TEXT,
      ballon_dor_club TEXT,
      ballon_dor_owner TEXT,
      ballon_dor_ovr INT,
      ballon_dor_goals INT,
      ballon_dor_assists INT,
      ucl_champion_club TEXT,
      ucl_champion_owner TEXT,
      presidents_cup_winner TEXT,
      presidents_cup_owner TEXT,
      league_champions_json TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(world_id, season)
    );
  `);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_gcp_hof_world ON gcp_hall_of_fame(world_id, season DESC);`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_hall_of_fame ADD COLUMN IF NOT EXISTS awards_json TEXT;`);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_chat_reports (
      id TEXT PRIMARY KEY,
      world_id TEXT NOT NULL,
      feed_id TEXT NOT NULL,
      reporter_user_id TEXT NOT NULL,
      reported_author TEXT NOT NULL,
      message_text TEXT NOT NULL,
      reason TEXT NOT NULL DEFAULT 'محتوى غير لائق',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_feedback (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      user_email TEXT,
      user_name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'bug',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_gcp_feedback_created ON gcp_feedback(created_at DESC);`);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_world_fixtures (
      id TEXT PRIMARY KEY,
      world_id TEXT NOT NULL REFERENCES gcp_worlds(id) ON DELETE CASCADE,
      season INT NOT NULL,
      round INT NOT NULL,
      league_id TEXT NOT NULL DEFAULT 'la_liga',
      competition TEXT NOT NULL DEFAULT 'league',
      home_club_id TEXT NOT NULL,
      home_club_name TEXT NOT NULL,
      away_club_id TEXT NOT NULL,
      away_club_name TEXT NOT NULL,
      home_goals INT,
      away_goals INT,
      played BOOLEAN NOT NULL DEFAULT FALSE,
      summary TEXT,
      played_at TIMESTAMPTZ
    );
  `);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_fixtures ADD COLUMN IF NOT EXISTS league_id TEXT NOT NULL DEFAULT 'la_liga';`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_fixtures ADD COLUMN IF NOT EXISTS competition TEXT NOT NULL DEFAULT 'league';`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_world_fixtures ADD COLUMN IF NOT EXISTS report_json TEXT;`);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS idx_gcp_fixtures_world_sr ON gcp_world_fixtures(world_id, season, round);
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS idx_gcp_fixtures_world_comp ON gcp_world_fixtures(world_id, season, competition, league_id, round);
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_knockout_cups (
      id TEXT PRIMARY KEY,
      world_id TEXT NOT NULL REFERENCES gcp_worlds(id) ON DELETE CASCADE,
      cup_number INT NOT NULL DEFAULT 1,
      entry_fee_m DOUBLE PRECISION NOT NULL DEFAULT 15,
      max_players INT NOT NULL DEFAULT 4,
      prize_pool_m DOUBLE PRECISION NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'open',
      participants_json TEXT NOT NULL DEFAULT '[]',
      bracket_json TEXT NOT NULL DEFAULT '[]',
      champion_club_id TEXT,
      champion_user_id TEXT,
      champion_club_name TEXT,
      champion_owner_name TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      completed_at TIMESTAMPTZ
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
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_auctions ADD COLUMN IF NOT EXISTS exact_role TEXT;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_auctions ADD COLUMN IF NOT EXISTS starting_bid_m DOUBLE PRECISION;`);
  await prisma.$executeRawUnsafe(`ALTER TABLE gcp_auctions ADD COLUMN IF NOT EXISTS bid_history_json TEXT;`);
  await prisma.$executeRawUnsafe(
    `UPDATE gcp_auctions SET mythic_trait = 'goat_cr7' WHERE status = 'active' AND (LOWER(player_name) LIKE 'pel%' OR LOWER(player_name) LIKE 'johan cruyff%') AND mythic_trait IS DISTINCT FROM 'goat_cr7'`
  ).catch(() => {});
  await prisma.$executeRawUnsafe(
    `UPDATE gcp_auctions SET mythic_trait = 'goat_pulga' WHERE status = 'active' AND LOWER(player_name) LIKE 'thierry henry%' AND mythic_trait IS DISTINCT FROM 'goat_pulga'`
  ).catch(() => {});
  await prisma.$executeRawUnsafe(
    `UPDATE gcp_auctions SET mythic_trait = 'goat_maestro' WHERE status = 'active' AND LOWER(player_name) LIKE 'kak%' AND mythic_trait IS DISTINCT FROM 'goat_maestro'`
  ).catch(() => {});
  await prisma.$executeRawUnsafe(
    `UPDATE gcp_auctions SET mythic_trait = 'goat_joga' WHERE status = 'active' AND (LOWER(player_name) LIKE 'ronaldinho%' OR LOWER(player_name) LIKE 'neymar%' OR LOWER(player_name) LIKE 'garrincha%' OR LOWER(player_name) LIKE 'george best%') AND mythic_trait IS DISTINCT FROM 'goat_joga'`
  ).catch(() => {});
  // Also migrate already-purchased Ronaldinho / Neymar / Garrincha / George Best inside club squads & free agents!
  try {
    const jogaNames = ["ronaldinho", "neymar", "garrincha", "george best"];
    const clubsWithJoga: any[] = await prisma.$queryRawUnsafe(
      `SELECT id, squad_json FROM gcp_world_clubs
       WHERE squad_json IS NOT NULL
         AND (squad_json ILIKE '%ronaldinho%' OR squad_json ILIKE '%neymar%' OR squad_json ILIKE '%garrincha%' OR squad_json ILIKE '%george best%')`
    );
    for (const c of clubsWithJoga) {
      try {
        const sq = JSON.parse(c.squad_json);
        if (!Array.isArray(sq)) continue;
        let changed = false;
        for (const p of sq) {
          const nm = String(p?.name || "").toLowerCase();
          if (jogaNames.some((jn) => nm.startsWith(jn)) && p.mythicTrait !== "goat_joga") {
            p.mythicTrait = "goat_joga";
            changed = true;
          }
        }
        if (changed) {
          await prisma.$executeRawUnsafe(
            `UPDATE gcp_world_clubs SET squad_json = $1 WHERE id = $2`,
            JSON.stringify(sq),
            c.id
          );
        }
      } catch {}
    }
    const faWithJoga: any[] = await prisma.$queryRawUnsafe(
      `SELECT id, player_json FROM gcp_free_agents
       WHERE player_json IS NOT NULL
         AND (player_json ILIKE '%ronaldinho%' OR player_json ILIKE '%neymar%' OR player_json ILIKE '%garrincha%' OR player_json ILIKE '%george best%')`
    );
    for (const fa of faWithJoga) {
      try {
        const p = JSON.parse(fa.player_json);
        const nm = String(p?.name || "").toLowerCase();
        if (jogaNames.some((jn) => nm.startsWith(jn)) && p.mythicTrait !== "goat_joga") {
          p.mythicTrait = "goat_joga";
          await prisma.$executeRawUnsafe(
            `UPDATE gcp_free_agents SET player_json = $1 WHERE id = $2`,
            JSON.stringify(p),
            fa.id
          );
        }
      } catch {}
    }
  } catch {}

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

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_p2p_listings (
      id TEXT PRIMARY KEY,
      world_id TEXT NOT NULL REFERENCES gcp_worlds(id) ON DELETE CASCADE,
      seller_club_id TEXT NOT NULL,
      seller_user_id TEXT NOT NULL,
      seller_club_name TEXT NOT NULL,
      seller_owner_name TEXT NOT NULL,
      player_id TEXT NOT NULL,
      player_json TEXT NOT NULL,
      min_value_m DOUBLE PRECISION NOT NULL,
      asking_price_m DOUBLE PRECISION NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_p2p_offers (
      id TEXT PRIMARY KEY,
      world_id TEXT NOT NULL REFERENCES gcp_worlds(id) ON DELETE CASCADE,
      listing_id TEXT,
      from_club_id TEXT NOT NULL,
      from_user_id TEXT NOT NULL,
      from_club_name TEXT NOT NULL,
      from_owner_name TEXT NOT NULL,
      to_club_id TEXT NOT NULL,
      to_user_id TEXT NOT NULL,
      to_club_name TEXT NOT NULL,
      target_player_id TEXT NOT NULL,
      target_player_json TEXT NOT NULL,
      offered_player_id TEXT,
      offered_player_json TEXT,
      cash_m DOUBLE PRECISION NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS gcp_wager_challenges (
      id TEXT PRIMARY KEY,
      world_id TEXT NOT NULL REFERENCES gcp_worlds(id) ON DELETE CASCADE,
      from_club_id TEXT NOT NULL,
      from_user_id TEXT NOT NULL,
      from_club_name TEXT NOT NULL,
      from_owner_name TEXT NOT NULL,
      to_club_id TEXT NOT NULL,
      to_user_id TEXT NOT NULL,
      to_club_name TEXT NOT NULL,
      to_owner_name TEXT NOT NULL,
      stake_m DOUBLE PRECISION NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      home_goals INT,
      away_goals INT,
      winner_club_id TEXT,
      summary TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // Seed default World #1 if none exists
  const existing: any[] = await prisma.$queryRawUnsafe(`SELECT id FROM gcp_worlds LIMIT 1`);
  if (!existing || existing.length === 0) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO gcp_worlds (id, name, max_players, max_seasons, season_days, current_season, current_round, status, schema_version)
       VALUES ($1, $2, 96, 15, 3, 1, 1, 'open', $3)`,
      "world_1",
      "🇪🇺 العالم الأوروبي #1 (الدوريات الـ 5 + الأبطال)",
      WORLD_SCHEMA_VERSION
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind)
       VALUES ($1, 'world_1', 'إدارة اللعبة 👑', 'انطلق العالم الأوروبي #1! 5 دوريات أوروبية كبرى + دوري أبطال أوروبا ⭐ اختر ناديك الحصري الآن.', 'system')`,
      `feed_init_${Date.now()}`
    );
  }

  // Developer-only auctions policy: remove any previously auto-seeded auctions
  await prisma.$executeRawUnsafe(
    `DELETE FROM gcp_auctions WHERE id LIKE 'auc_auto_%' OR id LIKE 'auc_seed_%' OR id LIKE 'auc_%_%_%'`
  );
}

const STAR_SCORERS: Record<string, string[]> = {
  barcelona: ["Lamine Yamal", "Raphinha", "Pedri", "Robert Lewandowski", "Dani Olmo"],
  real_madrid: ["Kylian Mbappe", "Vinicius Jr", "Jude Bellingham", "Rodrygo", "Federico Valverde"],
  atletico: ["Julian Alvarez", "Antoine Griezmann", "Alexander Sorloth", "Marcos Llorente"],
  man_city: ["Erling Haaland", "Phil Foden", "Kevin De Bruyne", "Rodri", "Bernardo Silva"],
  liverpool: ["Mohamed Salah", "Luis Diaz", "Alexis Mac Allister", "Cody Gakpo"],
  arsenal: ["Bukayo Saka", "Martin Odegaard", "Kai Havertz", "Gabriel Martinelli"],
  chelsea: ["Cole Palmer", "Nicolas Jackson", "Pedro Neto", "Enzo Fernandez"],
  man_utd: ["Bruno Fernandes", "Alejandro Garnacho", "Rasmus Hojlund", "Kobbie Mainoo"],
  bayern: ["Harry Kane", "Jamal Musiala", "Michael Olise", "Leroy Sane"],
  dortmund: ["Serhou Guirassy", "Karim Adeyemi", "Julian Brandt", "Jamie Gittens"],
  leverkusen: ["Florian Wirtz", "Victor Boniface", "Jeremie Frimpong", "Granit Xhaka"],
  psg: ["Ousmane Dembele", "Bradley Barcola", "Vitinha", "Achraf Hakimi"],
  inter: ["Lautaro Martinez", "Marcus Thuram", "Nicolo Barella", "Hakan Calhanoglu"],
  ac_milan: ["Rafael Leao", "Christian Pulisic", "Tijjani Reijnders", "Alvaro Morata"],
  juventus: ["Dusan Vlahovic", "Kenan Yildiz", "Teun Koopmeiners", "Francisco Conceicao"],
  napoli: ["Romelu Lukaku", "Khvicha Kvaratskhelia", "Scott McTominay", "David Neres"],
};

function getOnlineStartingXI(club: any, parsedSquads?: Map<string, any[]>): any[] {
  let sq: any[] = [];
  if (club && parsedSquads && parsedSquads.has(club.id)) {
    sq = parsedSquads.get(club.id)!;
  } else if (club?.squad_json) {
    try {
      const parsed = JSON.parse(club.squad_json);
      if (Array.isArray(parsed)) sq = parsed;
    } catch {}
  }
  if (sq.length === 0) return [];
  const isFit = (p: any) => Number(p?.injuredDays || 0) === 0 && Number(p?.fitness ?? 100) >= 55;
  let xiIds: string[] = [];
  if (club?.starting_xi_json) {
    try {
      const parsed = JSON.parse(club.starting_xi_json);
      if (Array.isArray(parsed)) xiIds = parsed.map((x: any) => String(x));
    } catch {}
  }
  if (xiIds.length >= 7) {
    const byId = new Map<string, any>(sq.map((p: any) => [String(p.id), p]));
    const picked: any[] = [];
    const usedIds = new Set<string>();
    const rawXi = xiIds.map((id) => byId.get(id)).filter(Boolean).slice(0, 11);
    for (const p of rawXi) {
      if (isFit(p)) {
        picked.push(p);
        usedIds.add(String(p.id));
      } else {
        // Auto-substitute injured or exhausted starter with best fit player in same position
        const replacement = [...sq]
          .filter((c: any) => !usedIds.has(String(c.id)) && isFit(c) && c.position === p.position)
          .sort((a: any, b: any) => Number(b?.ovr || 75) - Number(a?.ovr || 75))[0]
          || [...sq]
            .filter((c: any) => !usedIds.has(String(c.id)) && isFit(c) && c.position !== "GK")
            .sort((a: any, b: any) => Number(b?.ovr || 75) - Number(a?.ovr || 75))[0];
        if (replacement) {
          picked.push(replacement);
          usedIds.add(String(replacement.id));
        } else {
          picked.push(p);
          usedIds.add(String(p.id));
        }
      }
    }
    if (picked.length >= 7) return picked.slice(0, 11);
  }
  return [...sq]
    .sort((a: any, b: any) => (isFit(b) ? 1 : 0) - (isFit(a) ? 1 : 0) || Number(b?.ovr || 75) - Number(a?.ovr || 75))
    .slice(0, 11);
}

interface TacticalStrength {
  attOvr: number;
  midOvr: number;
  defOvr: number;
  overall: number;
  attBoost: number;
  midBoost: number;
  defReduce: number;
  hasGoatTrio: boolean;
  hasJoga: boolean;
}

function computeOnlineMatchStrength(club: any, parsedSquads?: Map<string, any[]>): TacticalStrength {
  const baseOvr = Number(club?.ovr || 80);
  const xi = getOnlineStartingXI(club, parsedSquads);
  if (xi.length === 0) {
    return { attOvr: baseOvr, midOvr: baseOvr, defOvr: baseOvr, overall: baseOvr, attBoost: 0, midBoost: 0, defReduce: 0, hasGoatTrio: false, hasJoga: false };
  }
  const avg = (arr: any[]) =>
    arr.length > 0 ? arr.reduce((s: number, p: any) => s + Number(p?.ovr || baseOvr), 0) / arr.length : baseOvr;

  const fwds = xi.filter((p: any) => p?.position === "FWD");
  const mids = xi.filter((p: any) => p?.position === "MID");
  const defs = xi.filter((p: any) => p?.position === "DEF" || p?.position === "GK");

  const attOvr = avg(fwds);
  const midOvr = avg(mids);
  const defOvr = avg(defs);
  const overall = avg(xi);

  let attBoost = 0;
  let midBoost = 0;
  let defReduce = 0;
  const mythicSet = new Set<string>();

  for (const p of xi) {
    const mt = String(p?.mythicTrait || "");
    if (!mt) continue;
    mythicSet.add(mt);
    if (mt === "goat_cr7") attBoost += 0.32;
    else if (mt === "goat_pulga") {
      attBoost += 0.25;
      midBoost += 0.18;
    } else if (mt === "goat_joga") {
      attBoost += 0.22;
      midBoost += 0.16;
    } else if (mt === "goat_maestro") {
      midBoost += 0.24;
      attBoost += 0.10;
    } else if (mt === "goat_vieira") {
      midBoost += 0.15;
      defReduce += 0.14;
    } else if (mt === "goat_maldini") {
      defReduce += 0.22;
    } else if (mt === "goat_carlos") {
      attBoost += 0.14;
      defReduce += 0.12;
    } else if (mt === "goat_buffon") {
      defReduce += 0.26;
    }
  }

  const hasJoga = mythicSet.has("goat_joga");
  const hasGoatTrio = (mythicSet.has("goat_pulga") || hasJoga) && mythicSet.has("goat_cr7") && mythicSet.has("goat_maestro");
  if (hasGoatTrio) {
    attBoost += 0.25;
    midBoost += 0.15;
  }

  return {
    attOvr,
    midOvr,
    defOvr,
    overall,
    attBoost: Math.min(1.05, attBoost),
    midBoost: Math.min(0.65, midBoost),
    defReduce: Math.min(0.75, defReduce),
    hasGoatTrio,
    hasJoga,
  };
}

function simulateTacticalOnlineScore(
  home: any,
  away: any,
  parsedSquads?: Map<string, any[]>,
  opts?: { neutralVenue?: boolean; knockout?: boolean }
): { hg: number; ag: number; etNote: string } {
  const hStr = computeOnlineMatchStrength(home, parsedSquads);
  const aStr = computeOnlineMatchStrength(away, parsedSquads);

  const homeAdv = opts?.neutralVenue ? 0 : 1.5;
  const hStyle = getStyleBonus(home?.play_style || "متوازن", away?.play_style || "متوازن");
  const aStyle = getStyleBonus(away?.play_style || "متوازن", home?.play_style || "متوازن");

  // Joga Bonito (🎭 ساحر المراوغة) forces double-marking, weakening opponent defense by -2.5 OVR!
  const effAwayDef = aStr.defOvr - (hStr.hasJoga ? 2.5 : 0);
  const effHomeDef = hStr.defOvr - (aStr.hasJoga ? 2.5 : 0);

  // Line-vs-Line comparison: Home Attack vs Away Defense + Midfield battle + Tactics + Mythic Traits
  const hEdge = (hStr.attOvr - effAwayDef) * 0.055 + (hStr.midOvr - aStr.midOvr) * 0.035 + (homeAdv + hStyle - aStyle) * 0.05;
  const aEdge = (aStr.attOvr - effHomeDef) * 0.055 + (aStr.midOvr - hStr.midOvr) * 0.035 + (aStyle - hStyle - homeAdv) * 0.05;

  const hMythicNet = hStr.attBoost + hStr.midBoost * 0.45 - aStr.defReduce;
  const aMythicNet = aStr.attBoost + aStr.midBoost * 0.45 - hStr.defReduce;

  const hLambda = Math.max(0.25, Math.min(4.2, 1.38 + hEdge + hMythicNet + (Math.random() - 0.5) * 1.05));
  const aLambda = Math.max(0.20, Math.min(4.0, 1.22 + aEdge + aMythicNet + (Math.random() - 0.5) * 1.05));

  let hg = Math.max(0, Math.min(6, Math.round(hLambda + (Math.random() - 0.45))));
  let ag = Math.max(0, Math.min(6, Math.round(aLambda + (Math.random() - 0.45))));

  // Joga Bonito penalty-draw bonus (16% chance to win & convert a penalty!)
  if (hStr.hasJoga && hg < 6 && Math.random() < 0.16) hg += 1;
  if (aStr.hasJoga && ag < 6 && Math.random() < 0.16) ag += 1;

  let etNote = "";
  if (opts?.knockout && hg === ag) {
    const powerDiff = (hStr.overall + homeAdv + hStyle + hMythicNet * 4) - (aStr.overall + aStyle + aMythicNet * 4);
    const homeWinsEt = Math.random() < Math.max(0.25, Math.min(0.75, 0.5 + powerDiff * 0.02));
    if (homeWinsEt) hg += 1;
    else ag += 1;
    etNote = " · ⏱️ وقت إضافي";
  }
  return { hg, ag, etNote };
}

function pickScorer(club: any, clubId: string, clubNameAr: string, parsedSquads: Map<string, any[]>): string {
  const xi = getOnlineStartingXI(club, parsedSquads);
  const pool = xi.length > 0 ? xi : club && parsedSquads.has(club.id) ? parsedSquads.get(club.id)! : [];
  if (pool.length > 0) {
    const attackers = pool.filter((p) => p && p.position !== "GK");
    if (attackers.length > 0) {
      const weights = attackers.map((p) => {
        const mt = String(p.mythicTrait || "");
        const mythicMult =
          mt === "goat_cr7" ? 1.65 : mt === "goat_pulga" ? 1.45 : mt === "goat_joga" ? 1.4 : mt === "goat_maestro" ? 1.2 : 1;
        return (p.position === "FWD" ? 5 : p.position === "MID" ? 2.2 : 0.4) * Math.max(1, (Number(p.ovr) || 75) - 60) * mythicMult;
      });
      const total = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * total;
      let picked = attackers[0];
      for (let i = 0; i < attackers.length; i++) {
        r -= weights[i];
        if (r <= 0) {
          picked = attackers[i];
          break;
        }
      }
      picked.goals = (Number(picked.goals) || 0) + 1;
      let assistLabel = "";
      if (Math.random() < 0.82) {
        const providers = attackers.filter((p) => p.id !== picked.id);
        if (providers.length > 0) {
          const pWeights = providers.map((p) => {
            const mt = String(p.mythicTrait || "");
            const mythicAssistMult =
              mt === "goat_joga" ? 1.85 : mt === "goat_pulga" || mt === "goat_maestro" ? 1.75 : mt === "goat_carlos" ? 1.35 : mt === "goat_cr7" ? 1.15 : 1;
            const roleBoost = p.position === "MID" ? 4.8 : p.position === "FWD" ? 3.4 : 0.9;
            return roleBoost * Math.max(1, (Number(p.ovr) || 75) - 58) * mythicAssistMult;
          });
          const pTotal = pWeights.reduce((a, b) => a + b, 0);
          let pr = Math.random() * pTotal;
          let assister = providers[0];
          for (let i = 0; i < providers.length; i++) {
            pr -= pWeights[i];
            if (pr <= 0) {
              assister = providers[i];
              break;
            }
          }
          assister.assists = (Number(assister.assists) || 0) + 1;
          assistLabel = ` (🎯 ${String(assister.name || "")})`;
        }
      }
      return `${String(picked.name || "مهاجم الفريق")}${assistLabel}`;
    }
  }
  const list = STAR_SCORERS[clubId];
  if (list && list.length > 0) return list[Math.floor(Math.random() * list.length)];
  const generic = ["مهاجم الفريق", "صانع الألعاب", "الجناح السريع", "قائد الوسط"];
  return `${generic[Math.floor(Math.random() * generic.length)]} (${clubNameAr})`;
}

function buildOnlineMatchReport(
  home: any,
  away: any,
  homeName: string,
  awayName: string,
  hg: number,
  ag: number,
  events: { minute: number; team: "home" | "away"; scorer: string; assister?: string }[],
  parsedSquads: Map<string, any[]>
): string {
  const hOvr = Number(home?.ovr || 80);
  const aOvr = Number(away?.ovr || 80);
  const possHome = Math.max(34, Math.min(66, Math.round(50 + (hOvr - aOvr) * 0.9 + (Math.random() - 0.5) * 10)));
  const possAway = 100 - possHome;
  const shotsHome = Math.max(hg + 2, Math.round(6 + (possHome - 40) * 0.28 + hg * 1.4 + Math.random() * 4));
  const shotsAway = Math.max(ag + 2, Math.round(6 + (possAway - 40) * 0.28 + ag * 1.4 + Math.random() * 4));
  const sotHome = Math.max(hg, Math.min(shotsHome, Math.round(hg + 1 + Math.random() * 4)));
  const sotAway = Math.max(ag, Math.min(shotsAway, Math.round(ag + 1 + Math.random() * 4)));

  const buildRatings = (club: any, side: "home" | "away", gf: number, ga: number) => {
    const sq = club && parsedSquads.has(club.id) ? parsedSquads.get(club.id)! : [];
    const top6 = [...sq].sort((a: any, b: any) => Number(b?.ovr || 75) - Number(a?.ovr || 75)).slice(0, 6);
    const sideEvents = events.filter((e) => e.team === side);
    return top6.map((p: any) => {
      const nm = String(p?.name || "لاعب");
      const g = sideEvents.filter((e) => e.scorer === nm).length;
      const a = sideEvents.filter((e) => e.assister === nm).length;
      let base = 6.4 + (gf > ga ? 0.45 : gf === ga ? 0.1 : -0.3) + (Math.random() * 0.7 - 0.2);
      if (p?.position === "GK" && ga === 0) base += 0.9;
      if (p?.position === "DEF" && ga === 0) base += 0.6;
      base += g * 1.15 + a * 0.75;
      const rating = Math.max(5.2, Math.min(9.9, Math.round(base * 10) / 10));
      return { name: nm, pos: String(p?.position || "MID"), ovr: Number(p?.ovr || 80), rating, goals: g, assists: a };
    }).sort((a: any, b: any) => b.rating - a.rating);
  };

  const homeRatings = buildRatings(home, "home", hg, ag);
  const awayRatings = buildRatings(away, "away", ag, hg);
  const allRated = [
    ...homeRatings.map((r: any) => ({ ...r, clubName: homeName })),
    ...awayRatings.map((r: any) => ({ ...r, clubName: awayName })),
  ].sort((a: any, b: any) => b.rating - a.rating);

  const motm = allRated[0] || {
    name: events[0]?.scorer || homeName,
    clubName: events[0]?.team === "away" ? awayName : homeName,
    rating: Math.min(9.6, 7.6 + Math.max(hg, ag) * 0.4),
    goals: Math.max(hg, ag) > 0 ? 1 : 0,
    assists: 0,
  };

  return JSON.stringify({
    possessionHome: possHome,
    possessionAway: possAway,
    shotsHome,
    shotsAway,
    shotsOnTargetHome: sotHome,
    shotsOnTargetAway: sotAway,
    events: [...events].sort((a, b) => a.minute - b.minute),
    motm,
    homeRatings,
    awayRatings,
  });
}

function getStyleBonus(a: string, b: string): number {
  if (a === "هجومي" && b === "دفاعي") return 2.2;
  if (a === "مرتدات" && b === "هجومي") return 2.2;
  if (a === "استحواذ" && b === "مرتدات") return 2.2;
  if (a === "دفاعي" && b === "استحواذ") return 2.2;
  return 0;
}

const seededWorldSeasons = new Set<string>();
const nextAuctionExpiryByWorld = new Map<string, number>();

const sqlEsc = (s: string) => String(s).replace(/'/g, "''");

async function ensureActiveAuctions(prisma: PrismaClient, worldId: string): Promise<void> {
  const active: any[] = await prisma.$queryRawUnsafe(
    `SELECT player_name FROM gcp_auctions WHERE world_id = $1 AND status = 'active' AND ends_at > NOW()`,
    worldId
  );
  const need = 3 - active.length;
  if (need <= 0) return;
  const activeNames = new Set(active.map((a) => String(a.player_name)));
  const pool = AUCTION_STAR_POOL.filter((p) => !activeNames.has(p.playerName)).sort(() => Math.random() - 0.5);
  for (let i = 0; i < Math.min(need, pool.length); i++) {
    const p = pool[i];
    const endsAt = new Date(Date.now() + (120 + Math.floor(Math.random() * 120)) * 60 * 1000).toISOString();
    const id = `auc_${Date.now().toString(36)}_${i}_${Math.random().toString(36).slice(2, 5)}`;
    await prisma.$executeRawUnsafe(
      `INSERT INTO gcp_auctions (id, world_id, player_name, position, ovr, age, mythic_trait, current_bid_m, ends_at, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::timestamptz, 'active')`,
      id,
      worldId,
      p.playerName,
      p.position,
      p.ovr,
      p.age,
      p.mythicTrait,
      p.startBidM,
      endsAt
    );
  }
  nextAuctionExpiryByWorld.delete(worldId);
}

const UCL_GUEST_CLUBS: { club_id: string; club_name_ar: string; ovr: number; flag: string }[] = [
  { club_id: "benfica", club_name_ar: "بنفيكا", ovr: 84, flag: "🇵🇹" },
  { club_id: "sporting_cp", club_name_ar: "سبورتينغ لشبونة", ovr: 84, flag: "🇵🇹" },
  { club_id: "porto", club_name_ar: "بورتو", ovr: 83, flag: "🇵🇹" },
  { club_id: "braga", club_name_ar: "سبورتينغ براغا", ovr: 79, flag: "🇵🇹" },
  { club_id: "psv", club_name_ar: "آيندهوفن", ovr: 83, flag: "🇳🇱" },
  { club_id: "ajax", club_name_ar: "أياكس أمستردام", ovr: 82, flag: "🇳🇱" },
  { club_id: "feyenoord", club_name_ar: "فينورد", ovr: 81, flag: "🇳🇱" },
  { club_id: "galatasaray", club_name_ar: "غلطة سراي", ovr: 82, flag: "🇹🇷" },
  { club_id: "fenerbahce", club_name_ar: "فنربخشة", ovr: 81, flag: "🇹🇷" },
  { club_id: "besiktas", club_name_ar: "بشكتاش", ovr: 79, flag: "🇹🇷" },
  { club_id: "club_brugge", club_name_ar: "كلوب بروج", ovr: 80, flag: "🇧🇪" },
  { club_id: "anderlecht", club_name_ar: "أندرلخت", ovr: 78, flag: "🇧🇪" },
  { club_id: "celtic", club_name_ar: "سيلتك", ovr: 79, flag: "🏴󠁧󠁢󠁳󠁣󠁴󠁿" },
  { club_id: "rangers", club_name_ar: "رينجرز", ovr: 78, flag: "🏴󠁧󠁢󠁳󠁣󠁴󠁿" },
  { club_id: "salzburg", club_name_ar: "ريد بول سالزبورغ", ovr: 79, flag: "🇦🇹" },
  { club_id: "shakhtar", club_name_ar: "شاختار دونيتسك", ovr: 79, flag: "🇺🇦" },
];

const UCL_GUEST_MAP = new Map(UCL_GUEST_CLUBS.map((g) => [g.club_id, g]));

const UCL_SWISS_ROUNDS = [3, 6, 9, 12, 15, 18, 21, 24];

interface UclStandingRow {
  club_id: string;
  club_name_ar: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
}

function computeUclSwissTable(uclFixtures: any[]): UclStandingRow[] {
  const lpFixtures = uclFixtures.filter((f: any) => f.competition === "ucl_lp");
  if (lpFixtures.length === 0) return [];
  const map = new Map<string, UclStandingRow>();
  const ensure = (id: string, name: string): UclStandingRow => {
    let row = map.get(id);
    if (!row) {
      row = { club_id: id, club_name_ar: name, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, points: 0 };
      map.set(id, row);
    }
    return row;
  };
  for (const fx of lpFixtures) {
    const h = ensure(String(fx.home_club_id), String(fx.home_club_name));
    const a = ensure(String(fx.away_club_id), String(fx.away_club_name));
    if (fx.played && fx.home_goals !== null && fx.away_goals !== null) {
      const hg = Number(fx.home_goals);
      const ag = Number(fx.away_goals);
      h.played += 1;
      a.played += 1;
      h.gf += hg;
      h.ga += ag;
      a.gf += ag;
      a.ga += hg;
      if (hg > ag) {
        h.won += 1;
        h.points += 3;
        a.lost += 1;
      } else if (ag > hg) {
        a.won += 1;
        a.points += 3;
        h.lost += 1;
      } else {
        h.drawn += 1;
        a.drawn += 1;
        h.points += 1;
        a.points += 1;
      }
      h.gd = h.gf - h.ga;
      a.gd = a.gf - a.ga;
    }
  }
  return Array.from(map.values()).sort(
    (x, y) => y.points - x.points || y.gd - x.gd || y.gf - x.gf || x.club_name_ar.localeCompare(y.club_name_ar)
  );
}

async function seedUclRound16(prisma: PrismaClient, worldId: string, season: number): Promise<void> {
  const existing: any[] = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*)::int AS c FROM gcp_world_fixtures WHERE world_id = $1 AND season = $2 AND competition LIKE 'ucl_%'`,
    worldId,
    season
  );
  if ((existing[0]?.c || 0) > 0) return;

  // Real UEFA Champions League: Top 4 ONLY from each of the 5 Big Leagues (20) + 16 European Giant Guests = 36 clubs!
  const qualified: { club_id: string; club_name_ar: string }[] = [];
  for (const lg of EUROPE_BIG5_LEAGUES) {
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT club_id, club_name_ar FROM gcp_world_clubs
       WHERE world_id = $1 AND league_id = $2
       ORDER BY is_ai ASC, points DESC, ovr DESC
       LIMIT 4`,
      worldId,
      lg
    );
    qualified.push(...rows);
  }
  for (const g of UCL_GUEST_CLUBS) {
    qualified.push({ club_id: g.club_id, club_name_ar: g.club_name_ar });
  }
  const pool = qualified.slice(0, 36).sort(() => Math.random() - 0.5);
  if (pool.length < 36) return;

  // Circle-method Swiss League Phase: 8 distinct matchdays (18 matches/day = 144 fixtures, 4H + 4A per club)
  const vals: string[] = [];
  const fixedTeam = pool[0];
  const rotating = pool.slice(1); // 35 clubs
  for (let md = 0; md < 8; md++) {
    const roundNum = UCL_SWISS_ROUNDS[md];
    const order = [fixedTeam, ...rotating];
    for (let i = 0; i < 18; i++) {
      const t1 = order[i];
      const t2 = order[35 - i];
      const flip = (md + i) % 2 === 1;
      const h = flip ? t2 : t1;
      const a = flip ? t1 : t2;
      const id = `ucl_${worldId}_s${season}_lp_m${md + 1}_${i}`;
      vals.push(
        `('${sqlEsc(id)}','${sqlEsc(worldId)}',${season},${roundNum},'ucl','ucl_lp','${sqlEsc(h.club_id)}','${sqlEsc(h.club_name_ar)}','${sqlEsc(a.club_id)}','${sqlEsc(a.club_name_ar)}',FALSE)`
      );
    }
    rotating.unshift(rotating.pop()!);
  }
  await prisma.$executeRawUnsafe(
    `INSERT INTO gcp_world_fixtures (id, world_id, season, round, league_id, competition, home_club_id, home_club_name, away_club_id, away_club_name, played)
     VALUES ${vals.join(",")} ON CONFLICT (id) DO NOTHING`
  );
}

async function ensureWorldLeagueSeeded(prisma: PrismaClient, worldId: string, knownSeason?: number): Promise<void> {
  if (knownSeason !== undefined && seededWorldSeasons.has(`${worldId}_s${knownSeason}_v${WORLD_SCHEMA_VERSION}`)) {
    return;
  }
  const wRows: any[] = await prisma.$queryRawUnsafe(
    `SELECT current_season, schema_version FROM gcp_worlds WHERE id = $1 LIMIT 1`,
    worldId
  );
  if (wRows.length === 0) return;
  let season = Number(wRows[0].current_season || 1);
  const schemaVer = Number(wRows[0].schema_version || 1);

  // One-time clean migration from v17 mixed league -> v18 real 5 European leagues + UCL
  if (schemaVer < WORLD_SCHEMA_VERSION) {
    await prisma.$executeRawUnsafe(`DELETE FROM gcp_world_clubs WHERE world_id = $1 AND is_ai = TRUE`, worldId);
    await prisma.$executeRawUnsafe(
      `DELETE FROM gcp_world_clubs WHERE world_id = $1 AND league_id NOT IN ('la_liga','premier_league','serie_a','bundesliga','ligue_1')`,
      worldId
    );
    await prisma.$executeRawUnsafe(
      `UPDATE gcp_world_clubs SET played = 0, won = 0, drawn = 0, lost = 0, gf = 0, ga = 0, points = 0 WHERE world_id = $1`,
      worldId
    );
    await prisma.$executeRawUnsafe(`DELETE FROM gcp_world_fixtures WHERE world_id = $1`, worldId);
    await prisma.$executeRawUnsafe(
      `UPDATE gcp_worlds
       SET schema_version = $2, current_season = 1, current_round = 1, status = 'open',
           name = CASE WHEN id = 'world_1' THEN '🇪🇺 العالم الأوروبي #1 (الدوريات الخمسة + الأبطال)' ELSE name END
       WHERE id = $1`,
      worldId,
      WORLD_SCHEMA_VERSION
    );
    season = 1;
    for (const k of Array.from(seededWorldSeasons)) {
      if (k.startsWith(`${worldId}_s`)) seededWorldSeasons.delete(k);
    }
    await prisma.$executeRawUnsafe(
      `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind)
       VALUES ($1, $2, 'إدارة أوروبا 🇪🇺', '🔥 تحديث v18.0: تم تفعيل الدوريات الأوروبية الخمسة الحقيقية منفصلة + بطولة دوري أبطال أوروبا ⭐ + تشكيلات اللاعبين الحقيقية!', 'admin')`,
      `v18_mig_${Date.now()}`,
      worldId
    );
  }

  const cacheKey = `${worldId}_s${season}_v${WORLD_SCHEMA_VERSION}`;
  if (seededWorldSeasons.has(cacheKey)) return;

  // Bulk-insert all 96 real European Big-5 clubs (preserves existing human-claimed rows)
  const clubVals = EUROPE_BIG5_CLUBS.map(
    (c) =>
      `('ai_${sqlEsc(worldId)}_${sqlEsc(c.clubId)}','${sqlEsc(worldId)}',NULL,'${sqlEsc(c.clubId)}','${sqlEsc(c.nameAr)}','${sqlEsc(c.leagueId)}',${ONLINE_STARTING_BUDGET_M},${c.ovr},TRUE)`
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO gcp_world_clubs (id, world_id, user_id, club_id, club_name_ar, league_id, budget_m, ovr, is_ai)
     VALUES ${clubVals.join(",")}
     ON CONFLICT (world_id, club_id) DO NOTHING`
  );

  // Seed separate league fixtures for each of the 5 European leagues
  const fixCount: any[] = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*)::int AS c FROM gcp_world_fixtures WHERE world_id = $1 AND season = $2 AND competition = 'league'`,
    worldId,
    season
  );
  if ((fixCount[0]?.c || 0) === 0) {
    for (const lg of EUROPE_BIG5_LEAGUES) {
      const lgClubs: any[] = await prisma.$queryRawUnsafe(
        `SELECT club_id, club_name_ar FROM gcp_world_clubs WHERE world_id = $1 AND league_id = $2 ORDER BY ovr DESC`,
        worldId,
        lg
      );
      if (lgClubs.length < 2) continue;
      const teams =
        lgClubs.length % 2 === 0
          ? [...lgClubs]
          : [...lgClubs, { club_id: "__BYE__", club_name_ar: "BYE" }];
      const n = teams.length;
      const half = n / 2;
      const rotating = teams.slice(1);
      const totalRounds = (n - 1) * 2;
      const values: string[] = [];

      for (let round = 1; round <= totalRounds; round++) {
        const legIdx = Math.floor((round - 1) / (n - 1));
        const roundInLeg = ((round - 1) % (n - 1)) + 1;
        const line = [teams[0], ...rotating];
        for (let i = 0; i < half; i++) {
          const t1 = line[i];
          const t2 = line[n - 1 - i];
          if (t1.club_id === "__BYE__" || t2.club_id === "__BYE__") continue;
          let home = roundInLeg % 2 === 0 ? t1 : t2;
          let away = roundInLeg % 2 === 0 ? t2 : t1;
          if (legIdx % 2 === 1) {
            const tmp = home;
            home = away;
            away = tmp;
          }
          const id = `fx_${worldId}_s${season}_${lg}_r${round}_${i}`;
          values.push(
            `('${sqlEsc(id)}','${sqlEsc(worldId)}',${season},${round},'${sqlEsc(lg)}','league','${sqlEsc(home.club_id)}','${sqlEsc(home.club_name_ar)}','${sqlEsc(away.club_id)}','${sqlEsc(away.club_name_ar)}',FALSE)`
          );
        }
        rotating.unshift(rotating.pop()!);
      }

      if (values.length > 0) {
        await prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_fixtures (id, world_id, season, round, league_id, competition, home_club_id, home_club_name, away_club_id, away_club_name, played)
           VALUES ${values.join(",")} ON CONFLICT (id) DO NOTHING`
        );
      }
    }
  }

  // Seed UEFA Champions League Round of 16 & Presidents Cup for this season
  await seedUclRound16(prisma, worldId, season);
  await seedPresidentsCup(prisma, worldId, season);
  seededWorldSeasons.add(cacheKey);
}

function getPresidentRank(trophies: number, uclTrophies: number, won: number): { emoji: string; title: string; color: string } {
  const score = Number(trophies || 0) * 25 + Number(uclTrophies || 0) * 35 + Number(won || 0) * 2;
  if (score >= 150) return { emoji: "👑", title: "إمبراطور أوروبا", color: "#F5C451" };
  if (score >= 80) return { emoji: "💎", title: "رئيس نخبة", color: "#38BDF8" };
  if (score >= 35) return { emoji: "🥇", title: "رئيس ذهبي", color: "#FBBF24" };
  if (score >= 12) return { emoji: "🥈", title: "رئيس محترف", color: "#CBD5E1" };
  return { emoji: "🥉", title: "رئيس صاعد", color: "#D97706" };
}

async function seedPresidentsCup(prisma: PrismaClient, worldId: string, season: number): Promise<void> {
  const existing: any[] = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*)::int AS c FROM gcp_world_fixtures WHERE world_id = $1 AND season = $2 AND competition LIKE 'pcup_%'`,
    worldId,
    season
  );
  if ((existing[0]?.c || 0) > 0) return;

  const humans: any[] = await prisma.$queryRawUnsafe(
    `SELECT club_id, club_name_ar FROM gcp_world_clubs WHERE world_id = $1 AND is_ai = FALSE ORDER BY RANDOM() LIMIT 8`,
    worldId
  );
  if (humans.length < 2) return;

  let comp = "pcup_final";
  let round = 34;
  let slots = 2;
  if (humans.length >= 8) {
    comp = "pcup_r1";
    round = 12;
    slots = 8;
  } else if (humans.length >= 4) {
    comp = "pcup_sf";
    round = 24;
    slots = 4;
  }

  const picked = humans.slice(0, slots);
  const vals: string[] = [];
  for (let i = 0; i < picked.length; i += 2) {
    const h = picked[i];
    const a = picked[i + 1];
    if (!h || !a) continue;
    const id = `${comp}_${worldId}_s${season}_${i / 2}`;
    vals.push(
      `('${sqlEsc(id)}','${sqlEsc(worldId)}',${season},${round},'pcup','${sqlEsc(comp)}','${sqlEsc(h.club_id)}','${sqlEsc(h.club_name_ar)}','${sqlEsc(a.club_id)}','${sqlEsc(a.club_name_ar)}',FALSE)`
    );
  }
  if (vals.length > 0) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO gcp_world_fixtures (id, world_id, season, round, league_id, competition, home_club_id, home_club_name, away_club_id, away_club_name, played)
       VALUES ${vals.join(",")} ON CONFLICT (id) DO NOTHING`
    );
  }
}

async function settleExpiredAuctions(prisma: PrismaClient, worldId: string): Promise<void> {
  const settled: any[] = await prisma.$queryRawUnsafe(
    `UPDATE gcp_auctions
     SET status = CASE WHEN highest_bidder_id IS NOT NULL THEN 'sold' ELSE 'expired' END
     WHERE world_id = $1 AND status = 'active' AND ends_at <= NOW()
     RETURNING id, player_name, position, exact_role, ovr, age, mythic_trait, current_bid_m, highest_bidder_id, highest_bidder_name`,
    worldId
  );
  for (const row of settled) {
    if (!row.highest_bidder_id) continue;
    const ovrBoost = Number(row.ovr) >= 95 ? 3 : Number(row.ovr) >= 90 ? 2 : 1;
    const winnerRows: any[] = await prisma.$queryRawUnsafe(
      `SELECT id, squad_json FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
      worldId,
      row.highest_bidder_id
    );
    let nextSquadJson: string | null = winnerRows[0]?.squad_json || null;
    if (nextSquadJson) {
      try {
        const sq = JSON.parse(nextSquadJson);
        if (Array.isArray(sq)) {
          const role =
            row.exact_role ||
            (row.position === "GK" ? "GK" : row.position === "DEF" ? "CB" : row.position === "MID" ? "CAM" : "CF");
          sq.unshift({
            id: `auc_pl_${row.id}`,
            name: row.player_name,
            position: row.position || "FWD",
            role,
            age: Number(row.age || 23),
            ovr: Number(row.ovr || 94),
            potential: 99,
            valueM: Number(row.current_bid_m || 120),
            wageK: 220,
            nationality: "أوروبا",
            goals: 0,
            assists: 0,
            fitness: 100,
            injuredDays: 0,
            morale: 100,
            contractYears: 5,
            mythicTrait: row.mythic_trait || undefined,
          });
          nextSquadJson = JSON.stringify(sq);
        }
      } catch {}
    }

    await prisma.$executeRawUnsafe(
      `UPDATE gcp_world_clubs
       SET budget_m = GREATEST(5, budget_m - $1),
           ovr = LEAST(99, ovr + $2),
           squad_json = COALESCE($5, squad_json),
           last_active_at = NOW()
       WHERE world_id = $3 AND user_id = $4`,
      Number(row.current_bid_m || 0),
      ovrBoost,
      worldId,
      row.highest_bidder_id,
      nextSquadJson
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'سوق المزادات 🏆', $3, 'auction')`,
      `auc_win_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      worldId,
      `🏆 حُسم المزاد! انضم ${row.player_name} (${row.ovr} OVR) إلى تشكيلة ${row.highest_bidder_name} مقابل €${row.current_bid_m}M!`
    );
  }
  await ensureAutoLegendAuction(prisma, worldId);
}

const AUTO_AUCTION_LEGENDS: {
  name: string;
  position: "FWD" | "MID" | "DEF" | "GK";
  role: string;
  ovr: number;
  age: number;
  bidM: number;
  mythicTrait: string;
}[] = [
  // الهجوم (FWD)
  { name: "Ronaldo Nazário", position: "FWD", role: "CF", ovr: 98, age: 21, bidM: 145, mythicTrait: "goat_cr7" },
  { name: "Lionel Messi", position: "FWD", role: "RW", ovr: 98, age: 22, bidM: 145, mythicTrait: "goat_pulga" },
  { name: "Cristiano Ronaldo", position: "FWD", role: "CF", ovr: 98, age: 23, bidM: 145, mythicTrait: "goat_cr7" },
  { name: "Pelé", position: "FWD", role: "CF", ovr: 98, age: 21, bidM: 145, mythicTrait: "goat_cr7" },
  { name: "Diego Maradona", position: "FWD", role: "RW", ovr: 98, age: 23, bidM: 145, mythicTrait: "goat_pulga" },
  { name: "Johan Cruyff", position: "FWD", role: "CF", ovr: 97, age: 24, bidM: 135, mythicTrait: "goat_cr7" },
  { name: "Marco van Basten", position: "FWD", role: "CF", ovr: 96, age: 23, bidM: 130, mythicTrait: "goat_cr7" },
  { name: "Ronaldinho", position: "FWD", role: "LW", ovr: 96, age: 24, bidM: 130, mythicTrait: "goat_joga" },
  { name: "Neymar Jr", position: "FWD", role: "LW", ovr: 95, age: 23, bidM: 125, mythicTrait: "goat_joga" },
  { name: "Garrincha", position: "FWD", role: "RW", ovr: 96, age: 24, bidM: 130, mythicTrait: "goat_joga" },
  { name: "George Best", position: "FWD", role: "LW", ovr: 95, age: 23, bidM: 120, mythicTrait: "goat_joga" },
  { name: "Thierry Henry", position: "FWD", role: "LW", ovr: 96, age: 24, bidM: 125, mythicTrait: "goat_pulga" },
  { name: "Alessandro Del Piero", position: "FWD", role: "LW", ovr: 95, age: 23, bidM: 120, mythicTrait: "goat_pulga" },
  { name: "Zlatan Ibrahimović", position: "FWD", role: "CF", ovr: 95, age: 25, bidM: 115, mythicTrait: "goat_cr7" },
  // الوسط (MID)
  { name: "Zinedine Zidane", position: "MID", role: "CAM", ovr: 97, age: 25, bidM: 135, mythicTrait: "goat_maestro" },
  { name: "Andrés Iniesta", position: "MID", role: "CM", ovr: 96, age: 24, bidM: 125, mythicTrait: "goat_maestro" },
  { name: "Xavi Hernández", position: "MID", role: "CM", ovr: 96, age: 25, bidM: 125, mythicTrait: "goat_maestro" },
  { name: "Kaká", position: "MID", role: "CAM", ovr: 96, age: 24, bidM: 125, mythicTrait: "goat_maestro" },
  { name: "Andrea Pirlo", position: "MID", role: "CDM", ovr: 95, age: 25, bidM: 115, mythicTrait: "goat_maestro" },
  { name: "Patrick Vieira", position: "MID", role: "CDM", ovr: 95, age: 25, bidM: 115, mythicTrait: "goat_vieira" },
  { name: "Lothar Matthäus", position: "MID", role: "CM", ovr: 95, age: 25, bidM: 115, mythicTrait: "goat_vieira" },
  { name: "Luka Modrić", position: "MID", role: "CM", ovr: 95, age: 26, bidM: 110, mythicTrait: "goat_maestro" },
  { name: "Steven Gerrard", position: "MID", role: "CM", ovr: 94, age: 25, bidM: 105, mythicTrait: "goat_vieira" },
  // الدفاع (DEF)
  { name: "Paolo Maldini", position: "DEF", role: "CB", ovr: 97, age: 24, bidM: 130, mythicTrait: "goat_maldini" },
  { name: "Franz Beckenbauer", position: "DEF", role: "CB", ovr: 97, age: 25, bidM: 130, mythicTrait: "goat_maldini" },
  { name: "Sergio Ramos", position: "DEF", role: "CB", ovr: 96, age: 25, bidM: 120, mythicTrait: "goat_maldini" },
  { name: "Alessandro Nesta", position: "DEF", role: "CB", ovr: 95, age: 25, bidM: 115, mythicTrait: "goat_maldini" },
  { name: "Fabio Cannavaro", position: "DEF", role: "CB", ovr: 95, age: 26, bidM: 115, mythicTrait: "goat_maldini" },
  { name: "Roberto Carlos", position: "DEF", role: "LB", ovr: 95, age: 24, bidM: 115, mythicTrait: "goat_carlos" },
  { name: "Cafu", position: "DEF", role: "RB", ovr: 95, age: 25, bidM: 110, mythicTrait: "goat_carlos" },
  { name: "Philipp Lahm", position: "DEF", role: "RB", ovr: 94, age: 25, bidM: 105, mythicTrait: "goat_carlos" },
  // الحراس (GK)
  { name: "Lev Yashin", position: "GK", role: "GK", ovr: 97, age: 26, bidM: 125, mythicTrait: "goat_buffon" },
  { name: "Oliver Kahn", position: "GK", role: "GK", ovr: 96, age: 26, bidM: 120, mythicTrait: "goat_buffon" },
  { name: "Gianluigi Buffon", position: "GK", role: "GK", ovr: 96, age: 25, bidM: 120, mythicTrait: "goat_buffon" },
  { name: "Iker Casillas", position: "GK", role: "GK", ovr: 95, age: 24, bidM: 110, mythicTrait: "goat_buffon" },
  { name: "Manuel Neuer", position: "GK", role: "GK", ovr: 95, age: 25, bidM: 110, mythicTrait: "goat_buffon" },
];

const spawningAutoAuctionWorlds = new Set<string>();

function normalizeLegendName(name: string): string {
  return String(name || "")
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .trim()
    .toLowerCase();
}

async function ensureAutoLegendAuction(prisma: PrismaClient, worldId: string): Promise<void> {
  if (spawningAutoAuctionWorlds.has(worldId)) return;
  spawningAutoAuctionWorlds.add(worldId);
  try {
    // 1. Check if world is open & has any currently active auction
    const [wRows, activeRows] = await Promise.all([
      prisma.$queryRawUnsafe<any[]>(`SELECT status FROM gcp_worlds WHERE id = $1 LIMIT 1`, worldId),
      prisma.$queryRawUnsafe<any[]>(
        `SELECT COUNT(*)::int AS c FROM gcp_auctions WHERE world_id = $1 AND status = 'active' AND ends_at > NOW()`,
        worldId
      ),
    ]);
    if (wRows.length === 0 || wRows[0].status !== "open") return;
    if ((activeRows[0]?.c || 0) > 0) return;

    // 2. Collect all currently active/owned legend names in this world (clubs + free agents)
    const [clubSquads, faRows, historyRows] = await Promise.all([
      prisma.$queryRawUnsafe<any[]>(
        `SELECT squad_json FROM gcp_world_clubs WHERE world_id = $1 AND is_ai = FALSE AND squad_json IS NOT NULL`,
        worldId
      ),
      prisma.$queryRawUnsafe<any[]>(
        `SELECT player_json FROM gcp_free_agents WHERE world_id = $1 AND status = 'available'`,
        worldId
      ),
      prisma.$queryRawUnsafe<any[]>(
        `SELECT player_name, MAX(created_at) AS last_at FROM gcp_auctions WHERE world_id = $1 GROUP BY player_name`,
        worldId
      ),
    ]);

    const ownedNames = new Set<string>();
    for (const row of clubSquads) {
      try {
        const sq: any[] = JSON.parse(row.squad_json);
        if (Array.isArray(sq)) {
          for (const p of sq) {
            if (p?.name) ownedNames.add(normalizeLegendName(p.name));
          }
        }
      } catch {}
    }
    for (const row of faRows) {
      try {
        const p = JSON.parse(row.player_json);
        if (p?.name) ownedNames.add(normalizeLegendName(p.name));
      } catch {}
    }

    const lastSeenByNorm = new Map<string, number>();
    for (const h of historyRows) {
      const norm = normalizeLegendName(h.player_name);
      const ts = new Date(h.last_at).getTime();
      if (!Number.isNaN(ts)) {
        const prev = lastSeenByNorm.get(norm) || 0;
        if (ts > prev) lastSeenByNorm.set(norm, ts);
      }
    }

    // 3. Filter to legends NOT currently owned (retired legends are no longer in any squad, so they re-enter!)
    const eligible = AUTO_AUCTION_LEGENDS.filter((l) => !ownedNames.has(normalizeLegendName(l.name)));
    if (eligible.length === 0) return;

    // 4. Priority 1: Legends that have NEVER appeared yet; Priority 2: Unsold/retired legends sorted by oldest last_seen
    const unseen = eligible.filter((l) => !lastSeenByNorm.has(normalizeLegendName(l.name)));
    let chosen: (typeof AUTO_AUCTION_LEGENDS)[number];
    if (unseen.length > 0) {
      chosen = unseen[Math.floor(Math.random() * unseen.length)];
    } else {
      const sortedByOldest = [...eligible].sort(
        (a, b) =>
          (lastSeenByNorm.get(normalizeLegendName(a.name)) || 0) -
          (lastSeenByNorm.get(normalizeLegendName(b.name)) || 0)
      );
      chosen = sortedByOldest[0];
    }

    // 5. Spawn for exactly 2 hours (120 minutes)
    const aucId = `auto_auc_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    await prisma.$executeRawUnsafe(
      `INSERT INTO gcp_auctions (id, world_id, player_name, position, exact_role, ovr, age, mythic_trait, current_bid_m, ends_at, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW() + INTERVAL '2 hours', 'active')`,
      aucId,
      worldId,
      chosen.name,
      chosen.position,
      chosen.role,
      chosen.ovr,
      chosen.age,
      chosen.mythicTrait,
      chosen.bidM
    );

    await prisma.$executeRawUnsafe(
      `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'المزاد الأسطوري 🔨👑', $3, 'auction')`,
      `auto_auc_feed_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      worldId,
      `🔨👑 نزل الأسطورة ${chosen.name} (${chosen.role} · ${chosen.ovr} OVR) إلى المزاد لمدة ساعتين! السعر الابتدائي €${chosen.bidM}M`
    );

    nextAuctionExpiryByWorld.set(worldId, Date.now() + 2 * 60 * 60 * 1000);
  } catch (e) {
    console.error("ensureAutoLegendAuction error:", e);
  } finally {
    spawningAutoAuctionWorlds.delete(worldId);
  }
}

async function advanceUclBracket(
  prisma: PrismaClient,
  worldId: string,
  season: number,
  fromComp: string,
  toComp: string,
  toRound: number
): Promise<void> {
  const already: any[] = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*)::int AS c FROM gcp_world_fixtures WHERE world_id = $1 AND season = $2 AND competition = $3`,
    worldId,
    season,
    toComp
  );
  if ((already[0]?.c || 0) > 0) return;

  const done: any[] = await prisma.$queryRawUnsafe(
    `SELECT home_club_id, home_club_name, away_club_id, away_club_name, home_goals, away_goals
     FROM gcp_world_fixtures
     WHERE world_id = $1 AND season = $2 AND competition = $3 AND played = TRUE
     ORDER BY id ASC`,
    worldId,
    season,
    fromComp
  );
  const winners = done.map((m) =>
    Number(m.home_goals || 0) >= Number(m.away_goals || 0)
      ? { club_id: m.home_club_id, club_name_ar: m.home_club_name }
      : { club_id: m.away_club_id, club_name_ar: m.away_club_name }
  );
  if (winners.length < 2) return;
  const vals: string[] = [];
  for (let i = 0; i + 1 < winners.length; i += 2) {
    const h = winners[i];
    const a = winners[i + 1];
    const id = `ucl_${worldId}_s${season}_${toComp}_${i / 2}`;
    vals.push(
      `('${sqlEsc(id)}','${sqlEsc(worldId)}',${season},${toRound},'ucl','${sqlEsc(toComp)}','${sqlEsc(h.club_id)}','${sqlEsc(h.club_name_ar)}','${sqlEsc(a.club_id)}','${sqlEsc(a.club_name_ar)}',FALSE)`
    );
  }
  if (vals.length > 0) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO gcp_world_fixtures (id, world_id, season, round, league_id, competition, home_club_id, home_club_name, away_club_id, away_club_name, played)
       VALUES ${vals.join(",")} ON CONFLICT (id) DO NOTHING`
    );
  }
}

async function advanceUclSwissToPlayoffs(prisma: PrismaClient, worldId: string, season: number): Promise<void> {
  const already: any[] = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*)::int AS c FROM gcp_world_fixtures WHERE world_id = $1 AND season = $2 AND competition = 'ucl_po'`,
    worldId,
    season
  );
  if ((already[0]?.c || 0) > 0) return;

  const lpRows: any[] = await prisma.$queryRawUnsafe(
    `SELECT competition, home_club_id, home_club_name, away_club_id, away_club_name, home_goals, away_goals, played
     FROM gcp_world_fixtures
     WHERE world_id = $1 AND season = $2 AND competition = 'ucl_lp'`,
    worldId,
    season
  );
  if (lpRows.length === 0) return;
  const ranked = computeUclSwissTable(lpRows);
  if (ranked.length < 24) return;

  // Real UEFA Swiss Play-offs: Ranks 9–16 vs Ranks 17–24 (8 ties) on round 27
  const vals: string[] = [];
  for (let i = 0; i < 8; i++) {
    const h = ranked[8 + i];
    const a = ranked[23 - i];
    const id = `ucl_${worldId}_s${season}_po_${i}`;
    vals.push(
      `('${sqlEsc(id)}','${sqlEsc(worldId)}',${season},27,'ucl','ucl_po','${sqlEsc(h.club_id)}','${sqlEsc(h.club_name_ar)}','${sqlEsc(a.club_id)}','${sqlEsc(a.club_name_ar)}',FALSE)`
    );
  }
  await prisma.$executeRawUnsafe(
    `INSERT INTO gcp_world_fixtures (id, world_id, season, round, league_id, competition, home_club_id, home_club_name, away_club_id, away_club_name, played)
     VALUES ${vals.join(",")} ON CONFLICT (id) DO NOTHING`
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'دوري أبطال أوروبا ⭐', $3, 'admin')`,
    `ucl_po_seed_${Date.now()}`,
    worldId,
    `⭐ انتهت مرحلة الدوري الموحّد (36 نادياً)! تأهلت المراكز 1–8 مباشرة لدور الـ 16، وانطلقت قرعة الملحق الإقصائي (المراكز 9–24) للجولة 27!`
  ).catch(() => {});
}

async function advanceUclPlayoffsToR16(prisma: PrismaClient, worldId: string, season: number): Promise<void> {
  const already: any[] = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*)::int AS c FROM gcp_world_fixtures WHERE world_id = $1 AND season = $2 AND competition = 'ucl_r16'`,
    worldId,
    season
  );
  if ((already[0]?.c || 0) > 0) return;

  const [lpRows, poRows] = await Promise.all([
    prisma.$queryRawUnsafe<any[]>(
      `SELECT competition, home_club_id, home_club_name, away_club_id, away_club_name, home_goals, away_goals, played
       FROM gcp_world_fixtures
       WHERE world_id = $1 AND season = $2 AND competition = 'ucl_lp'`,
      worldId,
      season
    ),
    prisma.$queryRawUnsafe<any[]>(
      `SELECT home_club_id, home_club_name, away_club_id, away_club_name, home_goals, away_goals
       FROM gcp_world_fixtures
       WHERE world_id = $1 AND season = $2 AND competition = 'ucl_po' AND played = TRUE
       ORDER BY id ASC`,
      worldId,
      season
    ),
  ]);
  const top8 = computeUclSwissTable(lpRows).slice(0, 8);
  const poWinners = poRows.map((m: any) =>
    Number(m.home_goals || 0) >= Number(m.away_goals || 0)
      ? { club_id: m.home_club_id, club_name_ar: m.home_club_name }
      : { club_id: m.away_club_id, club_name_ar: m.away_club_name }
  );
  if (top8.length < 8 || poWinners.length < 8) return;

  const vals: string[] = [];
  for (let i = 0; i < 8; i++) {
    const h = top8[i];
    const a = poWinners[7 - i];
    const id = `ucl_${worldId}_s${season}_r16_${i}`;
    vals.push(
      `('${sqlEsc(id)}','${sqlEsc(worldId)}',${season},30,'ucl','ucl_r16','${sqlEsc(h.club_id)}','${sqlEsc(h.club_name_ar)}','${sqlEsc(a.club_id)}','${sqlEsc(a.club_name_ar)}',FALSE)`
    );
  }
  await prisma.$executeRawUnsafe(
    `INSERT INTO gcp_world_fixtures (id, world_id, season, round, league_id, competition, home_club_id, home_club_name, away_club_id, away_club_name, played)
     VALUES ${vals.join(",")} ON CONFLICT (id) DO NOTHING`
  );
}

const tickingWorlds = new Set<string>();

async function simulateOneWorldRound(prisma: PrismaClient, worldId: string): Promise<{ season: number; round: number }> {
  if (tickingWorlds.has(worldId)) {
    const cur: any[] = await prisma.$queryRawUnsafe(
      `SELECT current_season, current_round FROM gcp_worlds WHERE id = $1 LIMIT 1`,
      worldId
    );
    return {
      season: Number(cur[0]?.current_season || 1),
      round: Number(cur[0]?.current_round || 1),
    };
  }
  tickingWorlds.add(worldId);
  try {
    await ensureWorldLeagueSeeded(prisma, worldId);
    const wRows: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM gcp_worlds WHERE id = $1 LIMIT 1`, worldId);
    if (wRows.length === 0) return { season: 1, round: 1 };
    const w = wRows[0];
    const curSeason = Number(w.current_season || 1);
    const curRound = Number(w.current_round || 1);
    if (w.status === "finished") {
      return { season: curSeason, round: curRound };
    }
    const maxSeasons = Math.max(1, Number(w.max_seasons || 15));
    const seasonDays = Math.max(1, Number(w.season_days || 3));
    const roundIntervalMin = Math.max(15, Math.round((seasonDays * 24 * 60) / 38));

    const clubs: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM gcp_world_clubs WHERE world_id = $1`, worldId);
    const clubById = new Map<string, any>();
    const parsedSquads = new Map<string, any[]>();
    const dirtySquadClubIds = new Set<string>();
    const roundIncomeByClub = new Map<string, number>();
    const addClubIncome = (clubRowId: string, amount: number) => {
      roundIncomeByClub.set(clubRowId, Math.round(((roundIncomeByClub.get(clubRowId) || 0) + amount) * 10) / 10);
    };
    for (const c of clubs) {
      clubById.set(c.club_id, c);
      if (c.squad_json) {
        try {
          const parsed = JSON.parse(c.squad_json);
          if (Array.isArray(parsed) && parsed.length > 0) parsedSquads.set(c.id, parsed);
        } catch {}
      }
    }

    const fixtures: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM gcp_world_fixtures WHERE world_id = $1 AND season = $2 AND round = $3 AND played = FALSE`,
      worldId,
      curSeason,
      curRound
    );

    for (const fx of fixtures) {
      const home = clubById.get(fx.home_club_id);
      const away = clubById.get(fx.away_club_id);
      const homeGuest = !home ? UCL_GUEST_MAP.get(fx.home_club_id) : undefined;
      const awayGuest = !away ? UCL_GUEST_MAP.get(fx.away_club_id) : undefined;
      const isUcl = String(fx.competition || "league").startsWith("ucl_");
      const isUclLeaguePhase = fx.competition === "ucl_lp";
      const isPcup = String(fx.competition || "league").startsWith("pcup_");
      const { hg, ag, etNote } = simulateTacticalOnlineScore(
        home || (homeGuest ? { ovr: homeGuest.ovr, club_name_ar: homeGuest.club_name_ar } : undefined),
        away || (awayGuest ? { ovr: awayGuest.ovr, club_name_ar: awayGuest.club_name_ar } : undefined),
        parsedSquads,
        {
          knockout: (isUcl && !isUclLeaguePhase) || isPcup,
        }
      );

      const scorers: string[] = [];
      const matchEvents: { minute: number; team: "home" | "away"; scorer: string; assister?: string }[] = [];
      const parseScorerEntry = (raw: string, minute: number, team: "home" | "away") => {
        const m = raw.match(/^(.*?)\s*\(🎯\s*(.*?)\)\s*$/);
        if (m) matchEvents.push({ minute, team, scorer: m[1].trim(), assister: m[2].trim() || undefined });
        else matchEvents.push({ minute, team, scorer: raw.trim() });
      };
      for (let i = 0; i < hg; i++) {
        const min = 8 + Math.floor(Math.random() * 82);
        const sTxt = pickScorer(home, fx.home_club_id, fx.home_club_name, parsedSquads);
        parseScorerEntry(sTxt, min, "home");
        scorers.push(`\u2066${sTxt} (${min}')\u2069`);
        if (home && parsedSquads.has(home.id)) dirtySquadClubIds.add(home.id);
      }
      for (let i = 0; i < ag; i++) {
        const min = 8 + Math.floor(Math.random() * 82);
        const sTxt = pickScorer(away, fx.away_club_id, fx.away_club_name, parsedSquads);
        parseScorerEntry(sTxt, min, "away");
        scorers.push(`\u2066${sTxt} (${min}')\u2069`);
        if (away && parsedSquads.has(away.id)) dirtySquadClubIds.add(away.id);
      }
      const summary =
        scorers.length > 0 ? `⚽ ${scorers.slice(0, 5).join(" · ")}${etNote}` : "⚔️ تعادل سلبي تكتيكي";
      const reportJson = buildOnlineMatchReport(
        home,
        away,
        fx.home_club_name,
        fx.away_club_name,
        hg,
        ag,
        matchEvents,
        parsedSquads
      );

      const claimed: number = await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_fixtures SET home_goals = $1, away_goals = $2, played = TRUE, summary = $3, report_json = $4, played_at = NOW() WHERE id = $5 AND played = FALSE`,
        hg,
        ag,
        summary,
        reportJson,
        fx.id
      );
      if (!claimed) continue;

      if (isPcup) {
        const isFinal = fx.competition === "pcup_final";
        const hCash = hg > ag ? 8 : 2;
        const aCash = ag > hg ? 8 : 2;
        if (home) {
          addClubIncome(home.id, hCash);
          await prisma.$executeRawUnsafe(`UPDATE gcp_world_clubs SET budget_m = budget_m + $1 WHERE id = $2`, hCash, home.id);
        }
        if (away) {
          addClubIncome(away.id, aCash);
          await prisma.$executeRawUnsafe(`UPDATE gcp_world_clubs SET budget_m = budget_m + $1 WHERE id = $2`, aCash, away.id);
        }
        if (isFinal) {
          const champ = hg > ag ? home : away;
          if (champ) {
            addClubIncome(champ.id, 25);
            await prisma.$executeRawUnsafe(
              `UPDATE gcp_world_clubs SET trophies = trophies + 1, budget_m = budget_m + 25 WHERE id = $1`,
              champ.id
            );
            await prisma.$executeRawUnsafe(
              `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'كأس الرؤساء ⚔️🏆', $3, 'admin')`,
              `pcup_champ_${Date.now()}`,
              worldId,
              `⚔️🏆 تُوّج ${champ.club_name_ar} بطلاً لكأس الرؤساء الحقيقيين (موسم #${curSeason}) بعد فوزه ${fx.home_club_name} ${hg} - ${ag} ${fx.away_club_name}! (+€25M)`
            );
          }
        } else {
          await prisma.$executeRawUnsafe(
            `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'كأس الرؤساء ⚔️', $3, 'system')`,
            `pcup_feed_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            worldId,
            `${fx.home_club_name} ${hg} - ${ag} ${fx.away_club_name} | ${summary}`
          );
        }
      } else if (isUcl) {
        const isFinal = fx.competition === "ucl_final";
        const hCash = isUclLeaguePhase
          ? hg > ag ? 2.5 : hg === ag ? 1.0 : 0.3
          : hg > ag ? (isFinal ? 5 : 13) : 0.5;
        const aCash = isUclLeaguePhase
          ? ag > hg ? 2.5 : hg === ag ? 1.0 : 0.3
          : ag > hg ? (isFinal ? 5 : 13) : 0.5;
        if (home) {
          addClubIncome(home.id, hCash);
          await prisma.$executeRawUnsafe(`UPDATE gcp_world_clubs SET budget_m = budget_m + $1 WHERE id = $2`, hCash, home.id);
        }
        if (away) {
          addClubIncome(away.id, aCash);
          await prisma.$executeRawUnsafe(`UPDATE gcp_world_clubs SET budget_m = budget_m + $1 WHERE id = $2`, aCash, away.id);
        }
        if (isFinal) {
          const champ = hg > ag ? home : away;
          if (champ) {
            addClubIncome(champ.id, 35);
            await prisma.$executeRawUnsafe(
              `UPDATE gcp_world_clubs SET ucl_trophies = ucl_trophies + 1, trophies = trophies + 1, budget_m = budget_m + 35 WHERE id = $1`,
              champ.id
            );
            await prisma.$executeRawUnsafe(
              `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'دوري أبطال أوروبا 🏆⭐', $3, 'admin')`,
              `ucl_champ_${Date.now()}`,
              worldId,
              `👑🏆 تُوّج ${champ.club_name_ar} بطلاً لدوري أبطال أوروبا (موسم #${curSeason}) بعد فوزه ${fx.home_club_name} ${hg} - ${ag} ${fx.away_club_name}! (+€35M)`
            );
          }
        } else if ((home && !home.is_ai) || (away && !away.is_ai)) {
          await prisma.$executeRawUnsafe(
            `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'دوري أبطال أوروبا ⭐', $3, 'system')`,
            `ucl_feed_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            worldId,
            `${fx.home_club_name} ${hg} - ${ag} ${fx.away_club_name} | ${summary}`
          );
        }
      } else {
        const hPts = hg > ag ? 3 : hg === ag ? 1 : 0;
        const aPts = ag > hg ? 3 : hg === ag ? 1 : 0;
        // Home tickets: €1.0M at Lv1 up to €6.0M at Lv5
        const hStadiumTickets = home ? 1.0 + Math.max(0, Number(home.stadium_level || 1) - 1) * 1.25 : 1.0;
        // Marketing & sponsors: €1.0M at Lv1 up to €5.0M at Lv5
        const hMktRev = home ? 1.0 + Math.max(0, Number(home.marketing_level || 1) - 1) * 1.0 : 1.0;
        const aMktRev = away ? 1.0 + Math.max(0, Number(away.marketing_level || 1) - 1) * 1.0 : 1.0;
        const hMatchPrize = hg > ag ? 3.5 : hg === ag ? 1.2 : 0.3;
        const aMatchPrize = ag > hg ? 3.5 : hg === ag ? 1.2 : 0.3;
        const hCash = Math.round((hMatchPrize + hStadiumTickets + hMktRev) * 10) / 10;
        const aCash = Math.round((aMatchPrize + aMktRev) * 10) / 10;

        if (home) {
          addClubIncome(home.id, hCash);
          await prisma.$executeRawUnsafe(
            `UPDATE gcp_world_clubs SET played = played + 1, won = won + $1, drawn = drawn + $2, lost = lost + $3,
             gf = gf + $4, ga = ga + $5, points = points + $6, budget_m = budget_m + $7,
             win_streak = CASE WHEN $1 = 1 THEN win_streak + 1 ELSE 0 END WHERE id = $8`,
            hg > ag ? 1 : 0, hg === ag ? 1 : 0, hg < ag ? 1 : 0, hg, ag, hPts, hCash, home.id
          );
        }
        if (away) {
          addClubIncome(away.id, aCash);
          await prisma.$executeRawUnsafe(
            `UPDATE gcp_world_clubs SET played = played + 1, won = won + $1, drawn = drawn + $2, lost = lost + $3,
             gf = gf + $4, ga = ga + $5, points = points + $6, budget_m = budget_m + $7,
             win_streak = CASE WHEN $1 = 1 THEN win_streak + 1 ELSE 0 END WHERE id = $8`,
            ag > hg ? 1 : 0, hg === ag ? 1 : 0, ag < hg ? 1 : 0, ag, hg, aPts, aCash, away.id
          );
        }
        if ((home && !home.is_ai) || (away && !away.is_ai)) {
          const lgLabel = LEAGUE_NAMES_AR[fx.league_id] || "الدوري";
          await prisma.$executeRawUnsafe(
            `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, $3, $4, 'system')`,
            `fx_feed_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            worldId,
            `⚽ ${lgLabel}`,
            `جولة ${curRound}: ${fx.home_club_name} ${hg} - ${ag} ${fx.away_club_name} | ${summary}`
          );
        }
      }
    }

    // Natural per-round player progression, decline, fitness & realistic injuries (participation + age + training_level + medical_level)
    for (const club of clubs) {
      if (club.is_ai) continue;
      const sq = parsedSquads.get(club.id);
      if (!sq || sq.length === 0) continue;
      const xiIds = new Set<string>(JSON.parse(sanitizeStartingXi(sq, club.starting_xi_json)));
      const trainingLvl = Math.max(1, Math.min(5, Number(club.training_level || 1)));
      const medicalLvl = Math.max(1, Math.min(5, Number(club.medical_level || 1)));
      let squadChanged = false;
      let activeInjuries = sq.filter((p: any) => Number(p?.injuredDays || 0) > 0).length;

      for (const pl of sq) {
        if (!pl) continue;
        const isStarter = xiIds.has(pl.id);
        const age = Number(pl.age || 24);
        const ovr = Number(pl.ovr || 75);
        const curInj = Math.max(0, Number(pl.injuredDays || 0));

        // 1. Injury recovery (-1 round per round, plus bonus fast recovery at Medical Lv 3-5)
        if (curInj > 0) {
          const extraHeal = medicalLvl >= 3 && Math.random() < (medicalLvl - 2) * 0.15 ? 1 : 0;
          const nextInj = Math.max(0, curInj - 1 - extraHeal);
          pl.injuredDays = nextInj;
          if (nextInj === 0) {
            pl.injuryName = undefined;
            pl.fitness = Math.max(Number(pl.fitness || 80), 86);
            activeInjuries = Math.max(0, activeInjuries - 1);
          }
          squadChanged = true;
        } else {
          // 2. Realistic fitness drain on starters / recovery on bench
          const curFit = typeof pl.fitness === "number" ? pl.fitness : 95;
          if (isStarter) {
            const drain = Math.max(2, 6 - Math.floor((medicalLvl - 1) * 0.8));
            const nextFit = Math.max(58, curFit - drain);
            if (nextFit !== curFit) {
              pl.fitness = nextFit;
              squadChanged = true;
            }
            // 3. Realistic starter injury chance (~2.5% base, up to -50% at Medical Lv 5, capped at 2 injured players/club)
            if (activeInjuries < 2 && pl.position !== "GK") {
              const medFactor = 1 - (medicalLvl - 1) * 0.125; // Lv1: 1.0 -> Lv5: 0.5
              const ageFactor = age >= 32 ? 1.35 : 1.0;
              const fitFactor = nextFit < 65 ? 1.45 : 1.0;
              const injProb = 0.025 * medFactor * ageFactor * fitFactor;
              if (Math.random() < injProb) {
                const roll = Math.random();
                let roundsOut = 1;
                let injLabel = "شد عضلي خفيف";
                if (roll < 0.6) {
                  roundsOut = 1 + Math.floor(Math.random() * 2); // 1–2 rounds
                  injLabel = "شد عضلي خفيف";
                } else if (roll < 0.88) {
                  roundsOut = 3 + Math.floor(Math.random() * 2); // 3–4 rounds
                  injLabel = "التواء في الكاحل";
                } else {
                  roundsOut = 5 + Math.floor(Math.random() * 2); // 5–6 rounds
                  injLabel = "تمزق عضلي";
                }
                pl.injuredDays = roundsOut;
                pl.injuryName = injLabel;
                activeInjuries += 1;
                squadChanged = true;
                await prisma.$executeRawUnsafe(
                  `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, '🏥 التقرير الطبي', $3, 'system')`,
                  `inj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  worldId,
                  `🏥 إصابة ${pl.name} (${club.club_name_ar}) — ${injLabel} (يغيب ${roundsOut} ${roundsOut <= 2 ? "جولة" : "جولات"})!`
                ).catch(() => {});
              }
            }
          } else {
            const nextFit = Math.min(100, curFit + 12);
            if (nextFit !== curFit) {
              pl.fitness = nextFit;
              squadChanged = true;
            }
          }
        }

        const maxCap = pl.mythicTrait ? 99 : Math.min(93, Math.max(ovr, Number(pl.potential || 91)));

        if (isStarter && curInj === 0 && age <= 25 && ovr < maxCap) {
          const growChance = 0.025 + (trainingLvl - 1) * 0.015;
          if (Math.random() < growChance) {
            pl.ovr = ovr + 1;
            pl.valueM = Math.round(Math.max(Number(pl.valueM || 10), 5) * 1.07 * 10) / 10;
            squadChanged = true;
          }
        } else if (age >= 32 && ovr > 68) {
          const declineChance = (age >= 35 ? 0.045 : 0.018) * (isStarter ? 0.85 : 1.35);
          if (Math.random() < declineChance) {
            pl.ovr = ovr - 1;
            pl.valueM = Math.max(2, Math.round(Number(pl.valueM || 10) * 0.92 * 10) / 10);
            squadChanged = true;
          }
        } else if (!isStarter && curInj === 0 && age >= 26 && ovr > 70 && Math.random() < 0.008) {
          pl.ovr = ovr - 1;
          squadChanged = true;
        }
      }
      if (squadChanged) {
        dirtySquadClubIds.add(club.id);
      }
    }

    // Persist updated player goal counts, natural OVR changes, and recalculated club OVR
    for (const cid of dirtySquadClubIds) {
      const sq = parsedSquads.get(cid);
      if (sq) {
        const top11 = [...sq].sort((a, b) => Number(b.ovr || 0) - Number(a.ovr || 0)).slice(0, 11);
        const avgOvr =
          top11.length > 0
            ? Math.round(top11.reduce((s, p) => s + Number(p.ovr || 75), 0) / top11.length)
            : 80;
        await prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs SET squad_json = $1, ovr = $2 WHERE id = $3`,
          JSON.stringify(sq),
          avgOvr,
          cid
        );
      }
    }

    // Per-round expenses for human clubs: Player Wages + Facility Maintenance + Bankruptcy Liquidation
    for (const club of clubs) {
      if (club.is_ai) continue;
      const sq = parsedSquads.get(club.id) || [];
      const wagesM = calcSquadRoundWageM(sq);
      const maintenanceM = calcFacilityMaintenanceM(club);
      const totalExpenseM = Math.round((wagesM + maintenanceM) * 10) / 10;
      const incomeM = roundIncomeByClub.get(club.id) || 0;
      const netM = Math.round((incomeM - totalExpenseM) * 10) / 10;

      const freshRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT budget_m, debt_rounds, starting_xi_json FROM gcp_world_clubs WHERE id = $1 LIMIT 1`,
        club.id
      );
      if (freshRows.length === 0) continue;
      let nextBudgetM = Math.round((Number(freshRows[0].budget_m || 0) - totalExpenseM) * 10) / 10;
      let nextDebtRounds = nextBudgetM < 0 ? Number(freshRows[0].debt_rounds || 0) + 1 : 0;

      // Forced bank liquidation if club stays in debt for 3 consecutive rounds
      if (nextDebtRounds >= 3 && nextBudgetM < 0 && sq.length > 11) {
        let bestIdx = 0;
        for (let i = 1; i < sq.length; i++) {
          const curVal = Number(sq[i]?.valueM || 0) || Number(sq[i]?.ovr || 70);
          const bestVal = Number(sq[bestIdx]?.valueM || 0) || Number(sq[bestIdx]?.ovr || 70);
          if (curVal > bestVal) bestIdx = i;
        }
        const [soldPl] = sq.splice(bestIdx, 1);
        const rawVal = Math.max(5, Number(soldPl?.valueM || Math.round(Math.max(10, (Number(soldPl?.ovr || 75) - 60) * 3))));
        const saleM = Math.round(rawVal * 0.85 * 10) / 10;
        nextBudgetM = Math.round((nextBudgetM + saleM) * 10) / 10;
        nextDebtRounds = nextBudgetM < 0 ? 1 : 0;

        let nextXi = freshRows[0].starting_xi_json;
        if (nextXi && soldPl?.id) {
          try {
            const arr = JSON.parse(nextXi);
            if (Array.isArray(arr)) nextXi = JSON.stringify(arr.filter((id: string) => id !== soldPl.id));
          } catch {}
        }
        const top11 = [...sq].sort((a, b) => Number(b.ovr || 0) - Number(a.ovr || 0)).slice(0, 11);
        const avgOvr =
          top11.length > 0
            ? Math.round(top11.reduce((s, p) => s + Number(p.ovr || 75), 0) / top11.length)
            : Number(club.ovr || 80);

        await prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs SET squad_json = $1, starting_xi_json = $2, ovr = $3 WHERE id = $4`,
          JSON.stringify(sq),
          nextXi,
          avgOvr,
          club.id
        );
        const faPriceM = soldPl
          ? await addPlayerToFreeAgents(prisma, worldId, soldPl, club.club_name_ar)
          : saleM;
        await prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'البنك المركزي 🚨', $3, 'admin')`,
          `debt_sell_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          worldId,
          `🚨 إفلاس مالي! بعد 3 جولات في الديون، باع البنك المركزي ${soldPl?.name || "نجم الفريق"} من ${club.club_name_ar} مقابل €${saleM}M وانتقل إلى اللاعبين الأحرار بسعر €${faPriceM}M!`
        );
      }

      const financeJson = JSON.stringify({
        round: curRound,
        incomeM,
        wagesM,
        maintenanceM,
        netM,
      });
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET budget_m = $1, debt_rounds = $2, last_round_finance = $3 WHERE id = $4`,
        nextBudgetM,
        nextDebtRounds,
        financeJson,
        club.id
      );
    }

    // Advance UEFA Champions League & Presidents Cup knockout brackets on milestone rounds
    // Real 36-Club Swiss UCL Progression (rounds 24 -> 27 -> 30 -> 33 -> 35 -> 37) + Legacy 16-Club Fallback (10 -> 20 -> 28 -> 36)
    const hasSwissUclRows: any[] = await prisma.$queryRawUnsafe(
      `SELECT 1 FROM gcp_world_fixtures WHERE world_id = $1 AND season = $2 AND competition = 'ucl_lp' LIMIT 1`,
      worldId,
      curSeason
    );
    if (hasSwissUclRows.length > 0) {
      if (curRound === 24) await advanceUclSwissToPlayoffs(prisma, worldId, curSeason);
      if (curRound === 27) await advanceUclPlayoffsToR16(prisma, worldId, curSeason);
      if (curRound === 30) await advanceUclBracket(prisma, worldId, curSeason, "ucl_r16", "ucl_qf", 33);
      if (curRound === 33) await advanceUclBracket(prisma, worldId, curSeason, "ucl_qf", "ucl_sf", 35);
      if (curRound === 35) await advanceUclBracket(prisma, worldId, curSeason, "ucl_sf", "ucl_final", 37);
    } else {
      if (curRound === 10) await advanceUclBracket(prisma, worldId, curSeason, "ucl_r16", "ucl_qf", 20);
      if (curRound === 20) await advanceUclBracket(prisma, worldId, curSeason, "ucl_qf", "ucl_sf", 28);
      if (curRound === 28) await advanceUclBracket(prisma, worldId, curSeason, "ucl_sf", "ucl_final", 36);
    }
    if (curRound === 12) await advanceUclBracket(prisma, worldId, curSeason, "pcup_r1", "pcup_sf", 24);
    if (curRound === 24) await advanceUclBracket(prisma, worldId, curSeason, "pcup_sf", "pcup_final", 34);

    let nextRound = curRound + 1;
    let nextSeason = curSeason;
    if (nextRound > 38) {
      const champNames: string[] = [];
      const leagueChampionsMap: Record<string, string> = {};
      const leagueWinnerIds = new Set<string>();
      const top4ClubIds = new Set<string>();
      const positionPrizes = [30, 20, 15, 10];

      for (const lg of EUROPE_BIG5_LEAGUES) {
        const top4: any[] = await prisma.$queryRawUnsafe(
          `SELECT id, club_name_ar FROM gcp_world_clubs WHERE world_id = $1 AND league_id = $2 ORDER BY points DESC, (gf - ga) DESC LIMIT 4`,
          worldId,
          lg
        );
        for (let idx = 0; idx < top4.length; idx++) {
          const cRow = top4[idx];
          const prizeM = positionPrizes[idx] || 0;
          top4ClubIds.add(cRow.id);
          if (idx === 0) {
            leagueWinnerIds.add(cRow.id);
            leagueChampionsMap[LEAGUE_NAMES_AR[lg] || lg] = cRow.club_name_ar;
            await prisma.$executeRawUnsafe(
              `UPDATE gcp_world_clubs SET trophies = trophies + 1, budget_m = budget_m + $1 WHERE id = $2`,
              prizeM,
              cRow.id
            );
            champNames.push(`${LEAGUE_NAMES_AR[lg]}: ${cRow.club_name_ar}`);
          } else {
            await prisma.$executeRawUnsafe(
              `UPDATE gcp_world_clubs SET budget_m = budget_m + $1 WHERE id = $2`,
              prizeM,
              cRow.id
            );
          }
        }
      }
      if (champNames.length > 0) {
        await prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'أبطال الموسم 🏆', $3, 'admin')`,
          `feed_champ_${Date.now()}`,
          worldId,
          `👑 أبطال الدوريات الأوروبية (موسم #${curSeason}): ${champNames.join(" · ")} | جوائز المراكز الـ4 الأولى: €30M / €20M / €15M / €10M`
        );
      }

      // Check UCL champion & Presidents Cup champion for this season
      let uclWinnerClubRowId: string | null = null;
      let uclWinnerName: string | null = null;
      const uclFinalRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT home_club_id, away_club_id, home_club_name, away_club_name, home_goals, away_goals FROM gcp_world_fixtures
         WHERE world_id = $1 AND season = $2 AND competition = 'ucl_final' AND played = TRUE LIMIT 1`,
        worldId,
        curSeason
      );
      if (uclFinalRows.length > 0) {
        const uf = uclFinalRows[0];
        const homeWon = Number(uf.home_goals || 0) >= Number(uf.away_goals || 0);
        const winClubId = homeWon ? uf.home_club_id : uf.away_club_id;
        uclWinnerClubRowId = clubById.get(winClubId)?.id || null;
        uclWinnerName = homeWon ? uf.home_club_name : uf.away_club_name;
      }

      let pcupWinnerName: string | null = null;
      const pcupFinalRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT home_club_name, away_club_name, home_goals, away_goals FROM gcp_world_fixtures
         WHERE world_id = $1 AND season = $2 AND competition = 'pcup_final' AND played = TRUE LIMIT 1`,
        worldId,
        curSeason
      );
      if (pcupFinalRows.length > 0) {
        const pf = pcupFinalRows[0];
        pcupWinnerName = Number(pf.home_goals || 0) >= Number(pf.away_goals || 0) ? pf.home_club_name : pf.away_club_name;
      }

      // Individual Server Awards: Golden Boot (+€10M), Top Assister (+€10M), & Ballon d'Or (+€15M)
      let bestScorer: { name: string; goals: number; clubId: string; clubName: string } | null = null;
      let bestAssister: { name: string; assists: number; clubId: string; clubName: string } | null = null;
      let ballonDor: {
        player: any;
        clubId: string;
        clubName: string;
        score: number;
      } | null = null;

      for (const c of clubs) {
        if (c.is_ai) continue;
        const sq = parsedSquads.get(c.id) || [];
        const clubBonus = (leagueWinnerIds.has(c.id) ? 25 : 0) + (c.id === uclWinnerClubRowId ? 30 : 0);
        for (const p of sq) {
          if (!p) continue;
          const g = Number(p.goals || 0);
          const a = Number(p.assists || 0);
          const ovr = Number(p.ovr || 75);
          if (g > 0 && (!bestScorer || g > bestScorer.goals)) {
            bestScorer = { name: p.name, goals: g, clubId: c.id, clubName: c.club_name_ar };
          }
          if (a > 0 && (!bestAssister || a > bestAssister.assists)) {
            bestAssister = { name: p.name, assists: a, clubId: c.id, clubName: c.club_name_ar };
          }
          const bScore = ovr * 2 + g * 3.5 + a * 2.5 + clubBonus;
          if (!ballonDor || bScore > ballonDor.score) {
            ballonDor = { player: p, clubId: c.id, clubName: c.club_name_ar, score: bScore };
          }
        }
      }
      if (bestScorer) {
        await prisma.$executeRawUnsafe(`UPDATE gcp_world_clubs SET budget_m = budget_m + 10 WHERE id = $1`, bestScorer.clubId);
        await prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'الحذاء الذهبي 👟', $3, 'admin')`,
          `award_g_${Date.now()}`,
          worldId,
          `⚽ هداف السيرفر (موسم #${curSeason}): ${bestScorer.name} (${bestScorer.clubName}) بـ ${bestScorer.goals} هدفاً! (+€10M لناديه)`
        );
      }
      if (bestAssister) {
        await prisma.$executeRawUnsafe(`UPDATE gcp_world_clubs SET budget_m = budget_m + 10 WHERE id = $1`, bestAssister.clubId);
        await prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'أفضل صانع ألعاب 🎯', $3, 'admin')`,
          `award_a_${Date.now()}_a`,
          worldId,
          `🎯 أفضل صانع ألعاب (موسم #${curSeason}): ${bestAssister.name} (${bestAssister.clubName}) بـ ${bestAssister.assists} تمريرة! (+€10M لناديه)`
        );
      }
      if (ballonDor) {
        ballonDor.player.ballonDors = Number(ballonDor.player.ballonDors || 0) + 1;
        const bSq = parsedSquads.get(ballonDor.clubId);
        if (bSq) {
          await prisma.$executeRawUnsafe(
            `UPDATE gcp_world_clubs SET squad_json = $1, budget_m = budget_m + 15 WHERE id = $2`,
            JSON.stringify(bSq),
            ballonDor.clubId
          );
        }
        await prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'الكرة الذهبية 🟡🏆', $3, 'admin')`,
          `award_bd_${Date.now()}`,
          worldId,
          `🟡🏆 تُوّج ${ballonDor.player.name} (${ballonDor.clubName} · ${ballonDor.player.ovr} OVR) بجائزة الكرة الذهبية لموسم #${curSeason} (${ballonDor.player.goals || 0} هدف · ${ballonDor.player.assists || 0} أسيست)! (+€15M)`
        );
      }

      // Compute full 6-award Season Awards Ceremony bundle
      const allSeasonClubs: any[] = await prisma.$queryRawUnsafe<any[]>(
        `SELECT c.id, c.club_name_ar, c.ovr, c.points, c.won, c.gf, c.ga, c.is_ai, c.user_id,
                COALESCE(u.display_name, 'AI') AS owner_name
         FROM gcp_world_clubs c
         LEFT JOIN gcp_users u ON u.id = c.user_id
         WHERE c.world_id = $1`,
        worldId
      );
      const humanClubsSeason = allSeasonClubs.filter((x: any) => !x.is_ai && x.user_id);
      const bestPresPool = humanClubsSeason.length > 0 ? humanClubsSeason : allSeasonClubs;
      const bestPres = [...bestPresPool].sort(
        (a: any, b: any) => Number(b.points || 0) - Number(a.points || 0) || (Number(b.gf || 0) - Number(b.ga || 0)) - (Number(a.gf || 0) - Number(a.ga || 0))
      )[0];
      const goldenGloveClub = [...allSeasonClubs].sort(
        (a: any, b: any) => Number(a.ga || 999) - Number(b.ga || 999) || Number(b.points || 0) - Number(a.points || 0)
      )[0];
      const surpriseClub = [...allSeasonClubs]
        .filter((x: any) => Number(x.points || 0) > 0)
        .sort(
          (a: any, b: any) =>
            (Number(b.points || 0) - Math.max(0, Number(b.ovr || 78) - 70) * 3) -
            (Number(a.points || 0) - Math.max(0, Number(a.ovr || 78) - 70) * 3)
        )[0];

      const awardsBundle = {
        ballonDor: ballonDor
          ? {
              player: ballonDor.player.name,
              club: ballonDor.clubName,
              ovr: Number(ballonDor.player.ovr || 80),
              goals: Number(ballonDor.player.goals || 0),
              assists: Number(ballonDor.player.assists || 0),
            }
          : null,
        bestPresident: bestPres
          ? {
              owner: bestPres.owner_name,
              club: bestPres.club_name_ar,
              points: Number(bestPres.points || 0),
              won: Number(bestPres.won || 0),
            }
          : null,
        goldenBoot: bestScorer
          ? { player: bestScorer.name, club: bestScorer.clubName, goals: Number(bestScorer.goals || 0) }
          : null,
        goldenPlaymaker: bestAssister
          ? { player: bestAssister.name, club: bestAssister.clubName, assists: Number(bestAssister.assists || 0) }
          : null,
        goldenGlove: goldenGloveClub
          ? { club: goldenGloveClub.club_name_ar, owner: goldenGloveClub.owner_name, ga: Number(goldenGloveClub.ga || 0) }
          : null,
        biggestSurprise: surpriseClub
          ? { club: surpriseClub.club_name_ar, owner: surpriseClub.owner_name, ovr: Number(surpriseClub.ovr || 78), points: Number(surpriseClub.points || 0) }
          : null,
      };

      // Archive season into Hall of Fame (قاعة الخالدين + حفل الجوائز)
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_hall_of_fame
          (id, world_id, season, ballon_dor_player, ballon_dor_club, ballon_dor_ovr, ballon_dor_goals, ballon_dor_assists, ucl_champion_club, presidents_cup_winner, league_champions_json, awards_json)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (world_id, season) DO UPDATE SET awards_json = EXCLUDED.awards_json`,
        `hof_${worldId}_s${curSeason}`,
        worldId,
        curSeason,
        ballonDor?.player?.name || null,
        ballonDor?.clubName || null,
        ballonDor ? Number(ballonDor.player.ovr || 80) : null,
        ballonDor ? Number(ballonDor.player.goals || 0) : null,
        ballonDor ? Number(ballonDor.player.assists || 0) : null,
        uclWinnerName,
        pcupWinnerName,
        JSON.stringify(leagueChampionsMap),
        JSON.stringify(awardsBundle)
      );

      // Seasonal sponsor contracts removed to curb inflation

      // FFP Luxury Tax: 15% tax on human clubs' budget exceeding €250M at end of season
      const richClubs: any[] = await prisma.$queryRawUnsafe(
        `SELECT id, club_name_ar, budget_m FROM gcp_world_clubs WHERE world_id = $1 AND is_ai = FALSE AND budget_m > 250`,
        worldId
      );
      for (const rc of richClubs) {
        const excess = Number(rc.budget_m) - 250;
        const taxM = Math.round(excess * 0.15 * 10) / 10;
        if (taxM > 0) {
          await prisma.$executeRawUnsafe(
            `UPDATE gcp_world_clubs SET budget_m = ROUND((budget_m - $1)::numeric, 1) WHERE id = $2`,
            taxM,
            rc.id
          );
          await prisma.$executeRawUnsafe(
            `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'اللعب المالي النظيف ⚖️', $3, 'system')`,
            `ffp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            worldId,
            `⚖️ ضريبة الرفاهية (FFP): تم خصم €${taxM}M (15% على الفائض فوق €250M) من خزينة ${rc.club_name_ar}.`
          );
        }
      }

      if (curSeason >= maxSeasons) {
        await prisma.$executeRawUnsafe(
          `UPDATE gcp_worlds SET status = 'finished', current_round = 38, last_tick_at = NOW() WHERE id = $1`,
          worldId
        );
        const grand: any[] = await prisma.$queryRawUnsafe(
          `SELECT club_name_ar, trophies, ucl_trophies FROM gcp_world_clubs WHERE world_id = $1 ORDER BY trophies DESC, ucl_trophies DESC, points DESC LIMIT 1`,
          worldId
        );
        if (grand.length > 0) {
          await prisma.$executeRawUnsafe(
            `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'البطولة الكبرى 👑', $3, 'admin')`,
            `feed_grand_${Date.now()}`,
            worldId,
            `🏁 انتهى السيرفر بعد ${maxSeasons} موسماً! النادي الأعظم في أوروبا: ${grand[0].club_name_ar} (${grand[0].trophies} لقب · ⭐ ${grand[0].ucl_trophies} أبطال)!`
          );
        }
        return { season: curSeason, round: 38 };
      }

      nextRound = 1;
      nextSeason += 1;
      // Reset season standings & clear sponsor_id for new season (budgets carry over naturally!)
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET played = 0, won = 0, drawn = 0, lost = 0, gf = 0, ga = 0, points = 0, sponsor_id = NULL WHERE world_id = $1`,
        worldId
      );

      // End-of-season squad lifecycle: reset goals/assists, age +1, and replace retiring veterans (40+) with 18yo academy talents
      const humanSquadRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT id, squad_json, starting_xi_json, ovr FROM gcp_world_clubs WHERE world_id = $1 AND is_ai = FALSE AND squad_json IS NOT NULL`,
        worldId
      );
      const regenFirstNames = ["Lucas", "Mateo", "Enzo", "Noah", "Lamine", "Hugo", "Sami", "Adam", "Rayan", "Leo", "Kilian", "Marco"];
      const regenLastNames = ["Silva", "Moreno", "Rossi", "Laurent", "Keller", "Nouri", "Costa", "Vidal", "Reyes", "Mendes", "Berg", "Navarro"];
      for (const row of humanSquadRows) {
        try {
          const sq: any[] = JSON.parse(row.squad_json);
          if (!Array.isArray(sq) || sq.length === 0) continue;
          const nextSq = sq.map((p) => {
            if (!p) return p;
            const nextAge = Number(p.age || 24) + 1;
            if (nextAge >= 40) {
              const fn = regenFirstNames[Math.floor(Math.random() * regenFirstNames.length)];
              const ln = regenLastNames[Math.floor(Math.random() * regenLastNames.length)];
              const rOvr = 74 + Math.floor(Math.random() * 8); // 74..81
              const rPot = 84 + Math.floor(Math.random() * 8); // 84..91
              return {
                id: `acad_${nextSeason}_${crypto.randomBytes(4).toString("hex")}`,
                name: `${fn} ${ln}`,
                position: p.position || "MID",
                role: p.role || "CM",
                age: 18,
                ovr: rOvr,
                potential: rPot,
                valueM: Math.max(8, Math.round((rOvr - 62) * 2.5)),
                wageK: 45,
                nationality: p.nationality || "🇪🇺",
                goals: 0,
                assists: 0,
                fitness: 100,
                injuredDays: 0,
              };
            }
            return { ...p, age: nextAge, goals: 0, assists: 0 };
          });
          const top11 = [...nextSq].sort((a, b) => Number(b?.ovr || 0) - Number(a?.ovr || 0)).slice(0, 11);
          const avgOvr =
            top11.length > 0
              ? Math.round(top11.reduce((s, p) => s + Number(p?.ovr || 75), 0) / top11.length)
              : Number(row.ovr || 80);
          const nextXiJson = sanitizeStartingXi(nextSq, row.starting_xi_json);
          await prisma.$executeRawUnsafe(
            `UPDATE gcp_world_clubs SET squad_json = $1, starting_xi_json = $2, ovr = $3 WHERE id = $4`,
            JSON.stringify(nextSq),
            nextXiJson,
            avgOvr,
            row.id
          );
        } catch {}
      }

      // End-of-season Free Agents lifecycle: age +1, retire any unsigned free agent (normal or legend) at age 35+, and replenish pool
      try {
        const faRows: any[] = await prisma.$queryRawUnsafe<any[]>(
          `SELECT id, player_json, true_value_m, price_m FROM gcp_free_agents WHERE world_id = $1 AND status = 'available'`,
          worldId
        );
        const retiredIds: string[] = [];
        for (const fa of faRows) {
          try {
            const p = JSON.parse(fa.player_json);
            if (!p) continue;
            const nextAge = Number(p.age || 24) + 1;
            if (nextAge >= 35) {
              retiredIds.push(fa.id);
              continue;
            }
            const nextOvr =
              nextAge >= 32
                ? Math.max(66, Number(p.ovr || 76) - 1)
                : Number(p.ovr || 76);
            const updatedPlayer = { ...p, age: nextAge, ovr: nextOvr, goals: 0, assists: 0 };
            const nextVal = Math.max(4, Math.round(Number(fa.true_value_m || p.valueM || 10) * (nextAge >= 32 ? 0.92 : 1) * 10) / 10);
            const nextPrice = Math.round(nextVal * 1.1 * 10) / 10;
            updatedPlayer.valueM = nextVal;
            await prisma.$executeRawUnsafe(
              `UPDATE gcp_free_agents SET player_json = $1, true_value_m = $2, price_m = $3 WHERE id = $4`,
              JSON.stringify(updatedPlayer),
              nextVal,
              nextPrice,
              fa.id
            );
          } catch {}
        }
        if (retiredIds.length > 0) {
          await prisma.$executeRawUnsafe(
            `DELETE FROM gcp_free_agents WHERE world_id = $1 AND id = ANY($2::text[])`,
            worldId,
            retiredIds
          );
        }
        await ensureFreeAgentsPool(prisma, worldId);
      } catch {}
    }

    await prisma.$executeRawUnsafe(
      `UPDATE gcp_worlds
       SET current_round = $1, current_season = $2, last_tick_at = NOW(),
           next_round_at = NOW() + ($3 * INTERVAL '1 minute')
       WHERE id = $4`,
      nextRound,
      nextSeason,
      roundIntervalMin,
      worldId
    );

    await syncWorldRecords(prisma, worldId, true).catch(() => {});

    if (nextRound === 1) {
      await ensureWorldLeagueSeeded(prisma, worldId, nextSeason);
    }
    return { season: nextSeason, round: nextRound };
  } finally {
    tickingWorlds.delete(worldId);
  }
}

const WORLD_RECORD_META: Record<string, { titleAr: string; titleEn: string; emoji: string }> = {
  biggest_win: { titleAr: "أكبر فوز تاريخي", titleEn: "Biggest Historic Win", emoji: "💥" },
  most_goals_match: { titleAr: "أكثر مباراة أهدافاً", titleEn: "Highest-Scoring Match", emoji: "⚽" },
  longest_win_streak: { titleAr: "أطول سلسلة انتصارات", titleEn: "Longest Win Streak", emoji: "🔥" },
  richest_transfer: { titleAr: "أغلى صفقة في السيرفر", titleEn: "Most Expensive Transfer", emoji: "💸" },
  season_top_scorer: { titleAr: "أكثر أهداف في موسم واحد", titleEn: "Most Goals in a Season", emoji: "👟" },
  season_top_assister: { titleAr: "أكثر صناعة أهداف في موسم", titleEn: "Most Assists in a Season", emoji: "🎯" },
  highest_season_points: { titleAr: "أعلى رصيد نقاط في موسم", titleEn: "Highest Season Points", emoji: "👑" },
  highest_club_ovr: { titleAr: "أقوى تشكيلة في التاريخ", titleEn: "Strongest Squad (OVR)", emoji: "⚡" },
};

async function syncWorldRecords(prisma: PrismaClient, worldId: string, awardBonus: boolean): Promise<any[]> {
  const [wRows, existingRows, clubsRows, fixRows, aucRows] = await Promise.all([
    prisma.$queryRawUnsafe<any[]>(`SELECT current_season, current_round FROM gcp_worlds WHERE id = $1 LIMIT 1`, worldId),
    prisma.$queryRawUnsafe<any[]>(`SELECT * FROM gcp_world_records WHERE world_id = $1`, worldId),
    prisma.$queryRawUnsafe<any[]>(
      `SELECT wc.id, wc.club_id, wc.club_name_ar, wc.is_ai, wc.ovr, wc.points, wc.won, wc.win_streak, wc.squad_json,
              COALESCE(u.display_name, 'ذكاء اصطناعي') AS owner_name
       FROM gcp_world_clubs wc
       LEFT JOIN gcp_users u ON u.id = wc.user_id
       WHERE wc.world_id = $1`,
      worldId
    ),
    prisma.$queryRawUnsafe<any[]>(
      `SELECT season, round, home_club_id, home_club_name, away_club_id, away_club_name, home_goals, away_goals
       FROM gcp_world_fixtures
       WHERE world_id = $1 AND played = TRUE AND home_goals IS NOT NULL AND away_goals IS NOT NULL`,
      worldId
    ),
    prisma.$queryRawUnsafe<any[]>(
      `SELECT player_name, ovr, current_bid_m, highest_bidder_name, highest_bidder_id
       FROM gcp_auctions
       WHERE world_id = $1 AND status = 'sold' AND current_bid_m IS NOT NULL
       ORDER BY current_bid_m DESC LIMIT 1`,
      worldId
    ),
  ]);

  const curSeason = Number(wRows?.[0]?.current_season || 1);
  const curRound = Number(wRows?.[0]?.current_round || 1);
  const existingByKey = new Map<string, any>();
  for (const r of existingRows) existingByKey.set(String(r.record_key), r);

  const clubById = new Map<string, any>();
  for (const c of clubsRows) clubById.set(String(c.club_id), c);

  type Candidate = {
    key: string;
    valueNum: number;
    valueDisplay: string;
    holderClub: string;
    holderOwner: string;
    holderClubRowId: string | null;
    isHuman: boolean;
    detailAr: string;
    detailEn: string;
    season: number;
    round: number;
  };
  const candidates: Candidate[] = [];

  // 1 & 2. Biggest Win & Most Goals Match
  let bestDiff = 0;
  let bestDiffFx: any = null;
  let bestTotalGoals = 0;
  let bestTotalFx: any = null;
  for (const fx of fixRows) {
    const hg = Number(fx.home_goals || 0);
    const ag = Number(fx.away_goals || 0);
    const diff = Math.abs(hg - ag);
    const tot = hg + ag;
    if (diff > bestDiff) {
      bestDiff = diff;
      bestDiffFx = fx;
    }
    if (tot > bestTotalGoals) {
      bestTotalGoals = tot;
      bestTotalFx = fx;
    }
  }
  if (bestDiffFx && bestDiff >= 2) {
    const hg = Number(bestDiffFx.home_goals);
    const ag = Number(bestDiffFx.away_goals);
    const homeWon = hg > ag;
    const winClubId = homeWon ? bestDiffFx.home_club_id : bestDiffFx.away_club_id;
    const winName = homeWon ? bestDiffFx.home_club_name : bestDiffFx.away_club_name;
    const loseName = homeWon ? bestDiffFx.away_club_name : bestDiffFx.home_club_name;
    const wClub = clubById.get(String(winClubId));
    candidates.push({
      key: "biggest_win",
      valueNum: bestDiff,
      valueDisplay: `${Math.max(hg, ag)} - ${Math.min(hg, ag)}`,
      holderClub: winName,
      holderOwner: wClub?.owner_name || "ذكاء اصطناعي",
      holderClubRowId: wClub?.id || null,
      isHuman: Boolean(wClub && !wClub.is_ai),
      detailAr: `${winName} ضد ${loseName} (فارق +${bestDiff})`,
      detailEn: `${winName} vs ${loseName} (+${bestDiff} GD)`,
      season: Number(bestDiffFx.season || curSeason),
      round: Number(bestDiffFx.round || curRound),
    });
  }
  if (bestTotalFx && bestTotalGoals >= 4) {
    const hg = Number(bestTotalFx.home_goals);
    const ag = Number(bestTotalFx.away_goals);
    const hClub = clubById.get(String(bestTotalFx.home_club_id));
    candidates.push({
      key: "most_goals_match",
      valueNum: bestTotalGoals,
      valueDisplay: `${bestTotalGoals} ⚽`,
      holderClub: `${bestTotalFx.home_club_name} × ${bestTotalFx.away_club_name}`,
      holderOwner: hClub?.owner_name || "",
      holderClubRowId: hClub?.id || null,
      isHuman: Boolean(hClub && !hClub.is_ai),
      detailAr: `النتيجة: ${hg} - ${ag}`,
      detailEn: `Final Score: ${hg} - ${ag}`,
      season: Number(bestTotalFx.season || curSeason),
      round: Number(bestTotalFx.round || curRound),
    });
  }

  // 3, 5, 6, 7, 8. Club & Squad Records
  let bestStreakClub: any = null;
  let bestStreakVal = 0;
  let bestOvrClub: any = null;
  let bestPtsClub: any = null;
  let bestScorer: { name: string; goals: number; club: any } | null = null;
  let bestAssister: { name: string; assists: number; club: any } | null = null;

  for (const c of clubsRows) {
    const streak = Math.max(Number(c.win_streak || 0), Number(c.won || 0) === Number(curRound - 1) ? Number(c.won || 0) : 0);
    if (streak > bestStreakVal) {
      bestStreakVal = streak;
      bestStreakClub = c;
    }
    if (!bestOvrClub || Number(c.ovr || 0) > Number(bestOvrClub.ovr || 0) || (Number(c.ovr) === Number(bestOvrClub.ovr) && !c.is_ai && bestOvrClub.is_ai)) {
      bestOvrClub = c;
    }
    if (!bestPtsClub || Number(c.points || 0) > Number(bestPtsClub.points || 0)) {
      bestPtsClub = c;
    }
    if (c.squad_json) {
      try {
        const sq = JSON.parse(c.squad_json);
        if (Array.isArray(sq)) {
          for (const p of sq) {
            const g = Number(p?.goals || 0);
            const a = Number(p?.assists || 0);
            if (g > (bestScorer?.goals || 0)) bestScorer = { name: String(p.name || ""), goals: g, club: c };
            if (a > (bestAssister?.assists || 0)) bestAssister = { name: String(p.name || ""), assists: a, club: c };
          }
        }
      } catch {}
    }
  }

  if (bestStreakClub && bestStreakVal >= 2) {
    candidates.push({
      key: "longest_win_streak",
      valueNum: bestStreakVal,
      valueDisplay: `${bestStreakVal} 🔥`,
      holderClub: bestStreakClub.club_name_ar,
      holderOwner: bestStreakClub.owner_name,
      holderClubRowId: bestStreakClub.id,
      isHuman: !bestStreakClub.is_ai,
      detailAr: `${bestStreakVal} انتصارات متتالية بدون تعثر`,
      detailEn: `${bestStreakVal} consecutive league wins`,
      season: curSeason,
      round: curRound,
    });
  }
  if (bestOvrClub && Number(bestOvrClub.ovr || 0) > 0) {
    candidates.push({
      key: "highest_club_ovr",
      valueNum: Number(bestOvrClub.ovr),
      valueDisplay: `${bestOvrClub.ovr} OVR`,
      holderClub: bestOvrClub.club_name_ar,
      holderOwner: bestOvrClub.owner_name,
      holderClubRowId: bestOvrClub.id,
      isHuman: !bestOvrClub.is_ai,
      detailAr: `أقوى تقييم إجمالي لتشكيلة نادٍ`,
      detailEn: `Highest overall squad rating`,
      season: curSeason,
      round: curRound,
    });
  }
  if (bestPtsClub && Number(bestPtsClub.points || 0) > 0) {
    candidates.push({
      key: "highest_season_points",
      valueNum: Number(bestPtsClub.points),
      valueDisplay: `${bestPtsClub.points} نق`,
      holderClub: bestPtsClub.club_name_ar,
      holderOwner: bestPtsClub.owner_name,
      holderClubRowId: bestPtsClub.id,
      isHuman: !bestPtsClub.is_ai,
      detailAr: `حصيلة نقاط الموسم #${curSeason}`,
      detailEn: `Season #${curSeason} points tally`,
      season: curSeason,
      round: curRound,
    });
  }
  if (bestScorer && bestScorer.goals > 0) {
    candidates.push({
      key: "season_top_scorer",
      valueNum: bestScorer.goals,
      valueDisplay: `${bestScorer.goals} ⚽`,
      holderClub: bestScorer.club.club_name_ar,
      holderOwner: bestScorer.club.owner_name,
      holderClubRowId: bestScorer.club.id,
      isHuman: !bestScorer.club.is_ai,
      detailAr: `الهداف: ${bestScorer.name}`,
      detailEn: `Scorer: ${bestScorer.name}`,
      season: curSeason,
      round: curRound,
    });
  }
  if (bestAssister && bestAssister.assists > 0) {
    candidates.push({
      key: "season_top_assister",
      valueNum: bestAssister.assists,
      valueDisplay: `${bestAssister.assists} 🎯`,
      holderClub: bestAssister.club.club_name_ar,
      holderOwner: bestAssister.club.owner_name,
      holderClubRowId: bestAssister.club.id,
      isHuman: !bestAssister.club.is_ai,
      detailAr: `الصانع: ${bestAssister.name}`,
      detailEn: `Playmaker: ${bestAssister.name}`,
      season: curSeason,
      round: curRound,
    });
  }

  // 4. Richest Transfer (from sold auctions)
  if (aucRows.length > 0 && Number(aucRows[0].current_bid_m || 0) > 0) {
    const topAuc = aucRows[0];
    const buyerClub = clubsRows.find((c: any) => !c.is_ai && c.owner_name === topAuc.highest_bidder_name) || null;
    candidates.push({
      key: "richest_transfer",
      valueNum: Number(topAuc.current_bid_m),
      valueDisplay: `€${Math.round(Number(topAuc.current_bid_m))}M`,
      holderClub: buyerClub?.club_name_ar || topAuc.highest_bidder_name || "مزاد الأساطير",
      holderOwner: topAuc.highest_bidder_name || "",
      holderClubRowId: buyerClub?.id || null,
      isHuman: Boolean(buyerClub),
      detailAr: `صفقة ${topAuc.player_name} (${topAuc.ovr} OVR)`,
      detailEn: `Signing of ${topAuc.player_name} (${topAuc.ovr} OVR)`,
      season: curSeason,
      round: curRound,
    });
  }

  // Upsert broken records & award €15M bonus when a human breaks a prior record!
  for (const cand of candidates) {
    const prev = existingByKey.get(cand.key);
    if (!prev || cand.valueNum > Number(prev.value_num || 0)) {
      const wasExisting = Boolean(prev);
      const id = prev?.id || `rec_${worldId}_${cand.key}`;
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_records
           (id, world_id, record_key, value_num, value_display, holder_club, holder_owner, holder_club_row_id, detail_ar, detail_en, season, round, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
         ON CONFLICT (world_id, record_key) DO UPDATE SET
           value_num = EXCLUDED.value_num,
           value_display = EXCLUDED.value_display,
           holder_club = EXCLUDED.holder_club,
           holder_owner = EXCLUDED.holder_owner,
           holder_club_row_id = EXCLUDED.holder_club_row_id,
           detail_ar = EXCLUDED.detail_ar,
           detail_en = EXCLUDED.detail_en,
           season = EXCLUDED.season,
           round = EXCLUDED.round,
           updated_at = NOW()`,
        id,
        worldId,
        cand.key,
        cand.valueNum,
        cand.valueDisplay,
        cand.holderClub,
        cand.holderOwner,
        cand.holderClubRowId,
        cand.detailAr,
        cand.detailEn,
        cand.season,
        cand.round
      );

      // Award €15M + golden feed announcement ONLY when breaking an ALREADY EXISTING record by a different/stronger feat
      if (awardBonus && wasExisting && cand.isHuman && cand.holderClubRowId && cand.holderClubRowId !== prev.holder_club_row_id) {
        const meta = WORLD_RECORD_META[cand.key];
        await prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs SET budget_m = budget_m + 15 WHERE id = $1 AND is_ai = FALSE`,
          cand.holderClubRowId
        ).catch(() => {});
        await prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, '📖 كتاب الأرقام القياسية', $3, 'admin')`,
          `rec_feed_${Date.now()}_${cand.key}`,
          worldId,
          `${meta?.emoji || "🏆"} رقم قياسي عالمي جديد (${meta?.titleAr || cand.key}): ${cand.holderClub} (${cand.holderOwner}) حقق ${cand.valueDisplay} — ${cand.detailAr}! (+€15M مكافأة كسر الرقم القياسي!)`
        ).catch(() => {});
      }
    }
  }

  return prisma.$queryRawUnsafe<any[]>(
    `SELECT * FROM gcp_world_records WHERE world_id = $1`,
    worldId
  );
}

async function maybeAutoTickWorld(prisma: PrismaClient, worldId: string): Promise<number> {
  const rows: any[] = await prisma.$queryRawUnsafe(
    `SELECT next_round_at, season_days, status FROM gcp_worlds WHERE id = $1 LIMIT 1`,
    worldId
  );
  if (rows.length === 0 || rows[0].status !== "open") return 0;
  const seasonDays = Math.max(1, Number(rows[0].season_days || 3));
  const roundIntervalMin = Math.max(15, Math.round((seasonDays * 24 * 60) / 38));
  const intervalMs = roundIntervalMin * 60 * 1000;

  if (!rows[0].next_round_at) {
    await prisma.$executeRawUnsafe(
      `UPDATE gcp_worlds SET next_round_at = NOW() + ($1 * INTERVAL '1 minute') WHERE id = $2`,
      roundIntervalMin,
      worldId
    );
    return 0;
  }

  const nextAt = new Date(rows[0].next_round_at).getTime();
  const now = Date.now();
  if (!(nextAt > 0 && now >= nextAt)) return 0;

  const totalDue = Math.floor((now - nextAt) / intervalMs) + 1;
  const toRun = Math.min(10, totalDue);
  for (let i = 0; i < toRun; i++) {
    await simulateOneWorldRound(prisma, worldId);
  }

  // Preserve exact schedule cadence without clock drift
  const targetNextMs = nextAt + toRun * intervalMs;
  const nextIso = new Date(targetNextMs).toISOString();
  await prisma.$executeRawUnsafe(
    `UPDATE gcp_worlds SET next_round_at = $1::timestamptz WHERE id = $2 AND status = 'open'`,
    nextIso,
    worldId
  );
  return toRun;
}

function makeToken(u: GcpAuthUser): string {
  return jwt.sign({ id: u.id, email: u.email, displayName: u.displayName, isDev: u.isDev }, GCP_JWT_SECRET, {
    expiresIn: "30d",
  });
}

const lastSeenTouchCache = new Map<string, number>();

function makeRequireGcpAuth(prisma: PrismaClient) {
  return async (req: GcpAuthedRequest, res: Response, next: NextFunction) => {
    const hdr = req.headers.authorization || "";
    const token = hdr.startsWith("Bearer ") ? hdr.slice(7).trim() : "";
    if (!token) return res.status(401).json({ error: "يجب تسجيل الدخول أولاً" });
    try {
      const decoded = jwt.verify(token, GCP_JWT_SECRET) as GcpAuthUser;
      // Server-side hard check for developer privilege
      decoded.isDev = decoded.email.toLowerCase() === DEV_EMAIL;
      if (!decoded.isDev) {
        const uRows: any[] = await prisma.$queryRawUnsafe(
          `SELECT is_banned FROM gcp_users WHERE id = $1 LIMIT 1`,
          decoded.id
        );
        if (uRows.length > 0 && uRows[0].is_banned) {
          return res.status(403).json({ error: "تم حظر هذا الحساب من قبل إدارة اللعبة 🚫" });
        }
      }
      // Update live last_seen_at at most once per 60s per user without blocking the request
      const nowMs = Date.now();
      const prevTouch = lastSeenTouchCache.get(decoded.id) || 0;
      if (nowMs - prevTouch >= 60_000) {
        lastSeenTouchCache.set(decoded.id, nowMs);
        prisma.$executeRawUnsafe(`UPDATE gcp_users SET last_seen_at = NOW() WHERE id = $1`, decoded.id).catch(() => {});
      }
      req.gcpUser = decoded;
      return next();
    } catch {
      return res.status(401).json({ error: "انتهت الجلسة، سجل الدخول مجدداً" });
    }
  };
}

function requireGcpDev(req: GcpAuthedRequest, res: Response, next: NextFunction) {
  if (!req.gcpUser || req.gcpUser.email.toLowerCase() !== DEV_EMAIL) {
    return res.status(403).json({ error: "هذه الصلاحية حصرية للمطور فقط 👑" });
  }
  return next();
}

export function mountGcpOnlineRoutes(app: Express, rawPrisma: PrismaClient): void {
  const prisma = withPlanRetry(rawPrisma);
  const requireGcpAuth = makeRequireGcpAuth(prisma);

  // Wait for schema bootstrap (max 20s) before serving any GCP route, so no
  // request caches a plan against the pre-migration table shape.
  app.use("/api/gcp", async (_req: Request, _res: Response, next: NextFunction) => {
    await Promise.race([gcpReady, new Promise((r) => setTimeout(r, 20000))]);
    next();
  });

  app.get("/api/gcp/status", (_req: Request, res: Response) => {
    res.json({ ok: !gcpSchemaError, schemaError: gcpSchemaError, planRetries: planRetryCounter });
  });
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

  // 3b. Permanent Account Deletion (Google Play Store mandatory compliance)
  app.post("/api/gcp/auth/delete-account", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      if (u.isDev) {
        return res.status(400).json({ error: "لا يمكن حذف حساب المطور الرئيسي من هنا." });
      }
      // Release any claimed online clubs back to AI cleanly
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs
         SET user_id = NULL, is_ai = TRUE, budget_m = 100, debt_rounds = 0, sponsor_id = NULL
         WHERE user_id = $1`,
        u.id
      );
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_p2p_listings WHERE seller_user_id = $1`, u.id);
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_p2p_offers WHERE from_user_id = $1 OR to_user_id = $1`, u.id);
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_wager_challenges WHERE from_user_id = $1 OR to_user_id = $1`, u.id);
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_users WHERE id = $1`, u.id);
      return res.json({ ok: true, message: "تم حذف حسابك وجميع بياناتك نهائياً بنجاح." });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر حذف الحساب" });
    }
  });

  // 3c. Public Privacy Policy HTML Page (for Google Play Store listing & in-app link)
  app.get("/api/gcp/privacy", (_req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send(`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Privacy Policy — Grand Club President</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #070B14; color: #E2E8F0; max-width: 780px; margin: 0 auto; padding: 28px 18px; line-height: 1.75; }
    h1, h2 { color: #F5C451; }
    .card { background: #0F172A; border: 1px solid rgba(245,196,81,0.28); border-radius: 14px; padding: 18px 20px; margin-bottom: 18px; }
    a { color: #38BDF8; }
    hr { border: 0; border-top: 1px solid rgba(255,255,255,0.1); margin: 24px 0; }
  </style>
</head>
<body>
  <h1>📜 سياسة الخصوصية — Grand Club President</h1>
  <div class="card">
    <p><strong>آخر تحديث:</strong> 2026</p>
    <p>نحن نحترم خصوصيتك في لعبة <strong>Grand Club President (رئيس النادي الأعظم)</strong>. توضح هذه الصفحة البيانات التي نجمعها وكيفية استخدامها وحذفها.</p>
    <h2>1. البيانات التي نجمعها</h2>
    <ul>
      <li><strong>بيانات الحساب:</strong> البريد الإلكتروني، الاسم المعروض (Display Name)، وكلمة المرور المشفرة (Bcrypt) فقط لإنشاء حساب الأونلاين وحفظ تقدمك السحابي.</li>
      <li><strong>بيانات اللعب:</strong> تشكيلة النادي، الميزانية، نتائج المباريات، ورسائل الدردشة العامة داخل السيرفر.</li>
      <li><strong>لا نجمع:</strong> الموقع الجغرافي، جهات الاتصال، الصور، الكاميرا، أو بيانات بطاقات الدفع.</li>
    </ul>
    <h2>2. سلامة المجتمع والدردشة (UGC)</h2>
    <p>نطبق فلتراً تلقائياً لمنع الألفاظ المسيئة ونوفر زر <strong>🚩 إبلاغ</strong> على كل رسالة في الدردشة العامة لمراجعة المخالفات وحظر المخالفين.</p>
    <h2>3. حذف الحساب والبيانات</h2>
    <p>يمكنك حذف حسابك وجميع بياناتك نهائياً في أي وقت من داخل التطبيق عبر زر <strong>🗑️ حذف الحساب</strong> في شاشة الأونلاين، أو عبر صفحة <a href="/api/gcp/delete-account">حذف الحساب</a>.</p>
    <h2>4. التواصل</h2>
    <p>لأي استفسار حول الخصوصية تواصل معنا عبر البريد: <a href="mailto:amreamre741@gmail.com">amreamre741@gmail.com</a></p>
  </div>
  <hr />
  <div dir="ltr" class="card">
    <h1>Privacy Policy — Grand Club President</h1>
    <p><strong>Grand Club President</strong> collects only your email address, display name, hashed password, and in-game club progress to provide cloud saves and online multiplayer worlds. We do not sell personal data or collect location, contacts, or payment details.</p>
    <p>In-game global chat includes automated profanity filtering and a 1-tap report mechanism. You can permanently delete your account and all associated data anytime inside the app (Online screen &rarr; Delete Account) or via <a href="/api/gcp/delete-account">Account Deletion Page</a>. Contact: <a href="mailto:amreamre741@gmail.com">amreamre741@gmail.com</a>.</p>
  </div>
</body>
</html>`);
  });

  // 3d. Public Account Deletion Info Page (Google Play Console mandatory Delete Account URL)
  app.get("/api/gcp/delete-account", (_req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send(`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Delete Account — Grand Club President</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #070B14; color: #E2E8F0; max-width: 720px; margin: 0 auto; padding: 28px 18px; line-height: 1.75; }
    h1, h2 { color: #F5C451; }
    .card { background: #0F172A; border: 1px solid rgba(244,63,94,0.35); border-radius: 14px; padding: 18px 20px; margin-bottom: 18px; }
    a { color: #38BDF8; }
  </style>
</head>
<body>
  <h1>🗑️ حذف الحساب والبيانات — Grand Club President</h1>
  <div class="card">
    <h2>الطريقة 1: الحذف الفوري من داخل التطبيق (موصى به)</h2>
    <ol>
      <li>افتح لعبة <strong>Grand Club President</strong> وسجّل الدخول إلى وضع <strong>الأونلاين</strong>.</li>
      <li>اضغط على زر <strong>🗑️ حذف الحساب</strong> في أعلى شاشة الأونلاين وأكّد الحذف.</li>
      <li>يتم حذف بريدك الإلكتروني، كلمة المرور، الحفظ السحابي، وجميع عروضك فوراً وبشكل نهائي.</li>
    </ol>
    <h2>الطريقة 2: طلب الحذف عبر البريد الإلكتروني</h2>
    <p>إذا لم يعد التطبيق مثبتاً لديك، أرسل رسالة من نفس بريدك المسجل إلى <a href="mailto:amreamre741@gmail.com">amreamre741@gmail.com</a> بعنوان <strong>Delete GCP Account</strong> وسيتم حذف حسابك وجميع بياناتك خلال 48 ساعة.</p>
  </div>
  <div dir="ltr" class="card">
    <h2>Account & Data Deletion (English)</h2>
    <p>You can permanently delete your Grand Club President account and all associated data immediately inside the app via <strong>Online &rarr; Delete Account</strong>, or by emailing <a href="mailto:amreamre741@gmail.com">amreamre741@gmail.com</a> from your registered email address.</p>
  </div>
</body>
</html>`);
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
          (SELECT COUNT(*)::int FROM gcp_world_clubs wc WHERE wc.world_id = w.id AND wc.is_ai = FALSE) AS player_count
        FROM gcp_worlds w
        ORDER BY w.created_at ASC
      `);
      return res.json({ ok: true, worlds });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل السيرفرات" });
    }
  });

  // 6. Get single World details (v18: separate Big-5 European leagues + UCL bracket + myClub with real squad + live auctions)
  app.get("/api/gcp/worlds/:worldId", async (req: Request, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const wRows: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM gcp_worlds WHERE id = $1 LIMIT 1`, worldId);
      if (wRows.length === 0) return res.status(404).json({ error: "السيرفر غير موجود" });
      let world = wRows[0];
      const curSeason = Number(world.current_season || 1);
      const curSchemaVer = Number(world.schema_version || 17);

      if (curSchemaVer < WORLD_SCHEMA_VERSION || !seededWorldSeasons.has(`${worldId}_s${curSeason}_v${WORLD_SCHEMA_VERSION}`)) {
        await ensureWorldLeagueSeeded(prisma, worldId, curSeason);
        const refreshed: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM gcp_worlds WHERE id = $1 LIMIT 1`, worldId);
        if (refreshed[0]) world = refreshed[0];
      }

      if (world.status === "open") {
        const ran = await maybeAutoTickWorld(prisma, worldId);
        if (ran > 0 || !world.next_round_at) {
          const refreshed: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM gcp_worlds WHERE id = $1 LIMIT 1`, worldId);
          if (refreshed[0]) world = refreshed[0];
        }
      }

      const nextExp = nextAuctionExpiryByWorld.get(worldId);
      if (nextExp === undefined || Date.now() >= nextExp) {
        await settleExpiredAuctions(prisma, worldId);
      }

      let authUserId: string | null = null;
      const authHdr = req.headers.authorization || "";
      if (authHdr.startsWith("Bearer ")) {
        try {
          const dec = jwt.verify(authHdr.slice(7).trim(), GCP_JWT_SECRET) as GcpAuthUser;
          authUserId = dec.id || null;
        } catch {}
      }

      const myClubRows: any[] = authUserId
        ? await prisma.$queryRawUnsafe<any[]>(
            `SELECT wc.*,
                    COALESCE(u.display_name, '') AS owner_name,
                    COALESCE(u.is_dev, FALSE) AS owner_is_dev
             FROM gcp_world_clubs wc
             LEFT JOIN gcp_users u ON u.id = wc.user_id
             WHERE wc.world_id = $1 AND wc.user_id = $2
             LIMIT 1`,
            worldId,
            authUserId
          )
        : [];
      const myClubRaw = myClubRows[0] || null;
      let myClub = myClubRaw;
      if (myClubRaw) {
        let sqParsed: any[] = [];
        try {
          if (myClubRaw.squad_json) sqParsed = JSON.parse(myClubRaw.squad_json);
        } catch {}
        let lastFin: any = null;
        try {
          if (myClubRaw.last_round_finance) lastFin = JSON.parse(myClubRaw.last_round_finance);
        } catch {}
        myClub = {
          ...myClubRaw,
          round_wages_m: calcSquadRoundWageM(sqParsed),
          round_maintenance_m: calcFacilityMaintenanceM(myClubRaw),
          last_round_finance_parsed: lastFin,
        };
      }

      const reqLeague = String(req.query.league || "").trim();
      const activeLeague = (EUROPE_BIG5_LEAGUES as readonly string[]).includes(reqLeague)
        ? reqLeague
        : myClub && (EUROPE_BIG5_LEAGUES as readonly string[]).includes(myClub.league_id)
        ? myClub.league_id
        : "la_liga";

      const seasonNum = Number(world.current_season || 1);
      const curRound = Number(world.current_round || 1);
      const wantFull = req.query.full === "1";

      // Explicit column list EXCLUDING squad_json & starting_xi_json to keep response fast & light
      const clubsPromise = prisma.$queryRawUnsafe<any[]>(
        `SELECT wc.id, wc.world_id, wc.user_id, wc.club_id, wc.club_name_ar, wc.league_id,
                wc.budget_m, wc.ovr, wc.formation, wc.play_style, wc.is_ai,
                wc.points, wc.played, wc.won, wc.drawn, wc.lost, wc.gf, wc.ga,
                wc.trophies, wc.ucl_trophies,
                COALESCE(u.display_name, 'ذكاء اصطناعي') AS owner_name,
                COALESCE(u.is_dev, FALSE) AS owner_is_dev
         FROM gcp_world_clubs wc
         LEFT JOIN gcp_users u ON u.id = wc.user_id
         WHERE wc.world_id = $1 AND wc.league_id = $2
         ORDER BY wc.points DESC, (wc.gf - wc.ga) DESC, wc.ovr DESC`,
        worldId,
        activeLeague
      );

      const allClaimedPromise = prisma.$queryRawUnsafe<any[]>(
        `SELECT wc.id, wc.user_id, wc.club_id, wc.league_id, wc.club_name_ar,
                wc.budget_m, wc.points, wc.ovr,
                COALESCE(u.display_name, '') AS owner_name,
                COALESCE(u.is_dev, FALSE) AS owner_is_dev
         FROM gcp_world_clubs wc
         JOIN gcp_users u ON u.id = wc.user_id
         WHERE wc.world_id = $1 AND wc.is_ai = FALSE
         ORDER BY wc.points DESC, wc.ovr DESC`,
        worldId
      );

      const worldClubCountsPromise = prisma.$queryRawUnsafe<any[]>(
        `SELECT COUNT(*)::int AS total_clubs,
                COUNT(*) FILTER (WHERE is_ai = TRUE)::int AS ai_clubs
         FROM gcp_world_clubs
         WHERE world_id = $1`,
        worldId
      );

      const myClubId = myClub?.club_id || "";
      const fixturesPromise = wantFull
        ? prisma.$queryRawUnsafe<any[]>(
            `SELECT id, world_id, season, round, league_id, competition, home_club_id, home_club_name, away_club_id, away_club_name, home_goals, away_goals, played, summary, report_json
             FROM gcp_world_fixtures
             WHERE world_id = $1 AND season = $2::int AND competition = 'league' AND league_id = $3
             ORDER BY round ASC, id ASC`,
            worldId,
            seasonNum,
            activeLeague
          )
        : myClubId
        ? prisma.$queryRawUnsafe<any[]>(
            `SELECT id, world_id, season, round, league_id, competition, home_club_id, home_club_name, away_club_id, away_club_name, home_goals, away_goals, played, summary, report_json
             FROM gcp_world_fixtures
             WHERE world_id = $1 AND season = $2::int AND competition = 'league'
               AND (
                 (league_id = $3 AND round IN (GREATEST(1, $4::int - 1), $4::int))
                 OR home_club_id = $5
                 OR away_club_id = $5
               )
             ORDER BY round ASC, id ASC`,
            worldId,
            seasonNum,
            activeLeague,
            curRound,
            myClubId
          )
        : prisma.$queryRawUnsafe<any[]>(
            `SELECT id, world_id, season, round, league_id, competition, home_club_id, home_club_name, away_club_id, away_club_name, home_goals, away_goals, played, summary, report_json
             FROM gcp_world_fixtures
             WHERE world_id = $1 AND season = $2::int AND competition = 'league' AND league_id = $3
               AND round BETWEEN GREATEST(1, $4::int - 1) AND LEAST(38, $4::int + 2)
             ORDER BY round ASC, id ASC`,
            worldId,
            seasonNum,
            activeLeague,
            curRound
          );

      const uclFixturesPromise = prisma.$queryRawUnsafe<any[]>(
        `SELECT id, world_id, season, round, league_id, competition, home_club_id, home_club_name, away_club_id, away_club_name, home_goals, away_goals, played, summary, report_json
         FROM gcp_world_fixtures
         WHERE world_id = $1 AND season = $2::int AND competition LIKE 'ucl_%'
         ORDER BY round ASC, id ASC`,
        worldId,
        seasonNum
      );

      const pcupFixturesPromise = prisma.$queryRawUnsafe<any[]>(
        `SELECT id, world_id, season, round, league_id, competition, home_club_id, home_club_name, away_club_id, away_club_name, home_goals, away_goals, played, summary, report_json
         FROM gcp_world_fixtures
         WHERE world_id = $1 AND season = $2::int AND competition LIKE 'pcup_%'
         ORDER BY round ASC, id ASC`,
        worldId,
        seasonNum
      );

      const hallOfFamePromise = prisma.$queryRawUnsafe<any[]>(
        `SELECT * FROM gcp_hall_of_fame WHERE world_id = $1 ORDER BY season DESC LIMIT 30`,
        worldId
      );

      const auctionsPromise = prisma.$queryRawUnsafe<any[]>(
        `SELECT * FROM gcp_auctions WHERE world_id = $1 AND status = 'active' ORDER BY ends_at ASC LIMIT 12`,
        worldId
      );
      const feedPromise = prisma.$queryRawUnsafe<any[]>(
        `SELECT * FROM gcp_world_feed WHERE world_id = $1 ORDER BY created_at DESC LIMIT 30`,
        worldId
      );

      const leagueFormPromise = prisma.$queryRawUnsafe<any[]>(
        `SELECT home_club_id, away_club_id, home_goals, away_goals
         FROM gcp_world_fixtures
         WHERE world_id = $1 AND season = $2::int AND competition = 'league' AND league_id = $3 AND played = TRUE
         ORDER BY round DESC, id DESC`,
        worldId,
        seasonNum,
        activeLeague
      );

      const [rawClubs, allClaimed, worldCountsRows, fixtures, leagueFormRows, uclFixtures, pcupFixtures, hallOfFame, auctions, feed] = await Promise.all([
        clubsPromise,
        allClaimedPromise,
        worldClubCountsPromise,
        fixturesPromise,
        leagueFormPromise,
        uclFixturesPromise,
        pcupFixturesPromise,
        hallOfFamePromise,
        auctionsPromise,
        feedPromise,
      ]);

      const formMap = new Map<string, ("W" | "D" | "L")[]>();
      for (const fx of leagueFormRows) {
        const hg = Number(fx.home_goals ?? 0);
        const ag = Number(fx.away_goals ?? 0);
        const hId = String(fx.home_club_id);
        const aId = String(fx.away_club_id);
        const hArr = formMap.get(hId) || [];
        if (hArr.length < 5) {
          hArr.push(hg > ag ? "W" : hg === ag ? "D" : "L");
          formMap.set(hId, hArr);
        }
        const aArr = formMap.get(aId) || [];
        if (aArr.length < 5) {
          aArr.push(ag > hg ? "W" : ag === hg ? "D" : "L");
          formMap.set(aId, aArr);
        }
      }

      const totalClubsCount = Number(worldCountsRows?.[0]?.total_clubs ?? rawClubs.length);
      const totalAiCount = Number(worldCountsRows?.[0]?.ai_clubs ?? Math.max(0, totalClubsCount - allClaimed.length));

      const clubs = rawClubs.map((c: any) => ({
        ...c,
        form: (formMap.get(String(c.club_id)) || []).slice().reverse(),
        president_rank: c.is_ai ? null : getPresidentRank(c.trophies, c.ucl_trophies, c.won),
      }));
      if (myClub) {
        myClub = {
          ...myClub,
          president_rank: getPresidentRank(myClub.trophies, myClub.ucl_trophies, myClub.won),
        };
      }

      if (auctions.length > 0) {
        nextAuctionExpiryByWorld.set(
          worldId,
          Math.min(...auctions.map((a: any) => new Date(a.ends_at).getTime()))
        );
      } else {
        nextAuctionExpiryByWorld.set(worldId, Date.now() + 5 * 60_000);
      }

      const uclStandings = computeUclSwissTable(uclFixtures);

      return res.json({
        ok: true,
        world,
        myClub,
        activeLeague,
        clubs,
        allClaimed,
        totalClubsCount,
        totalAiCount,
        fixtures,
        uclFixtures,
        uclStandings,
        pcupFixtures,
        hallOfFame,
        auctions,
        feed,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل بيانات العالم" });
    }
  });

  // 7. Claim an exclusive European Big-5 club in an Online World (takes over AI slot seamlessly)
  app.post("/api/gcp/worlds/:worldId/claim", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const clubId = String(req.body?.clubId || "").trim();
      const clubNameAr = String(req.body?.clubNameAr || clubId).trim();
      const leagueId = String(req.body?.leagueId || "la_liga").trim();
      const budgetM = ONLINE_STARTING_BUDGET_M;
      const ovr = Math.max(68, Math.min(92, Number(req.body?.ovr || 80)));
      const squadJson = typeof req.body?.squadJson === "string" ? req.body.squadJson : null;
      const startingXiJson = typeof req.body?.startingXiJson === "string" ? req.body.startingXiJson : null;

      if (!clubId) return res.status(400).json({ error: "اختر نادياً أولاً" });
      if (!(EUROPE_BIG5_LEAGUES as readonly string[]).includes(leagueId)) {
        return res.status(400).json({ error: "يمكن حجز أندية الدوريات الأوروبية الـ 5 الكبرى فقط 🇪🇺" });
      }
      await ensureWorldLeagueSeeded(prisma, worldId);

      // Check if user already owns a club in this world
      const myClub: any[] = await prisma.$queryRawUnsafe(
        `SELECT club_name_ar FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
        worldId,
        u.id
      );
      if (myClub.length > 0) {
        return res.status(409).json({ error: `أنت تدير بالفعل نادي ${myClub[0].club_name_ar} في هذا العالم!` });
      }

      // Check if club already exists in world (human or AI)
      const existingSlot: any[] = await prisma.$queryRawUnsafe(
        `SELECT wc.id, wc.is_ai, u.display_name
         FROM gcp_world_clubs wc
         LEFT JOIN gcp_users u ON u.id = wc.user_id
         WHERE wc.world_id = $1 AND wc.club_id = $2 LIMIT 1`,
        worldId,
        clubId
      );

      if (existingSlot.length > 0 && !existingSlot[0].is_ai) {
        return res.status(409).json({ error: `نادي ${clubNameAr} محجوز بالفعل للرئيس ${existingSlot[0].display_name}! اختر نادياً آخر.` });
      }

      if (existingSlot.length > 0 && existingSlot[0].is_ai) {
        await prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs
           SET user_id = $1, is_ai = FALSE,
               budget_m = $2,
               debt_rounds = 0,
               sponsor_id = NULL,
               sponsor_season = 0,
               squad_json = COALESCE($3, squad_json),
               starting_xi_json = COALESCE($4, starting_xi_json),
               last_active_at = NOW()
           WHERE id = $5`,
          u.id,
          budgetM,
          squadJson,
          startingXiJson,
          existingSlot[0].id
        );
      } else {
        const id = `wc_${crypto.randomBytes(6).toString("hex")}`;
        await prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_clubs (id, world_id, user_id, club_id, club_name_ar, league_id, budget_m, ovr, is_ai, squad_json, starting_xi_json)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE, $9, $10)`,
          id,
          worldId,
          u.id,
          clubId,
          clubNameAr,
          leagueId,
          budgetM,
          ovr,
          squadJson,
          startingXiJson
        );
      }

      const lgLabel = LEAGUE_NAMES_AR[leagueId] || "الدوري الأوروبي";
      const wRow: any[] = await prisma.$queryRawUnsafe(`SELECT current_season FROM gcp_worlds WHERE id = $1 LIMIT 1`, worldId);
      if (wRow.length > 0) {
        await seedPresidentsCup(prisma, worldId, Number(wRow[0].current_season || 1));
      }
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind)
         VALUES ($1, $2, $3, $4, 'system')`,
        `feed_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        worldId,
        u.displayName,
        `✍️ تولّى ${u.displayName}${u.isDev ? " 👑" : ""} رئاسة نادي ${clubNameAr} في ${lgLabel} بميزانية بداية €${budgetM}M!`
      );

      return res.json({ ok: true, message: `مبروك! أصبحت الرئيس الرسمي لنادي ${clubNameAr} بميزانية بداية €${budgetM}M! 🎉` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر حجز النادي" });
    }
  });

  // 7a. Seasonal sponsor contracts removed
  app.post("/api/gcp/worlds/:worldId/sponsor", requireGcpAuth, async (_req: GcpAuthedRequest, res: Response) => {
    return res.status(410).json({ error: "تم إلغاء عقود الرعاية الموسمية للحفاظ على توازن الاقتصاد." });
  });

  // 7a-2. Targeted Position Scout (recruit a player in an exact chosen role, max 2 per season)
  app.post("/api/gcp/worlds/:worldId/scout", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const role = String(req.body?.role || "CF").trim().toUpperCase();
      const tier = req.body?.tier === "elite" ? "elite" : "standard";
      if (!ROLE_TO_POS[role]) {
        return res.status(400).json({ error: "مركز غير صالح" });
      }

      const [worldRows, clubRows] = await Promise.all([
        prisma.$queryRawUnsafe<any[]>(`SELECT current_season FROM gcp_worlds WHERE id = $1 LIMIT 1`, worldId),
        prisma.$queryRawUnsafe<any[]>(`SELECT * FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`, worldId, u.id),
      ]);
      if (worldRows.length === 0) return res.status(404).json({ error: "السيرفر غير موجود" });
      if (clubRows.length === 0) return res.status(404).json({ error: "احجز نادياً في السيرفر أولاً" });

      const curSeason = Number(worldRows[0].current_season || 1);
      const club = clubRows[0];
      const usedThisSeason = Number(club.scout_season || 0) === curSeason ? Number(club.scout_uses_season || 0) : 0;
      if (usedThisSeason >= 2) {
        return res.status(400).json({ error: "استنفدت الحد الأقصى للكشّاف هذا الموسم (صفقتان في الموسم)! جرّب سوق اللاعبين الأحرار 🆓" });
      }

      const costM = tier === "elite" ? 40 : 15;
      if (Number(club.budget_m) < 0) {
        return res.status(400).json({ error: "⛔ ناديك في حالة دين! سدّد الديون أولاً قبل استخدام الكشّاف." });
      }
      if (Number(club.budget_m) < costM) {
        return res.status(400).json({ error: `تحتاج €${costM}M وميزانيتك الحالية €${Math.round(club.budget_m)}M` });
      }

      const squad: any[] = JSON.parse(club.squad_json || "[]");
      if (squad.length >= MAX_ONLINE_SQUAD_SIZE) {
        return res.status(400).json({ error: `تشكيلتك ممتلئة (${MAX_ONLINE_SQUAD_SIZE} لاعباً كحد أقصى)! بِع لاعباً أولاً قبل استقدام لاعب جديد.` });
      }
      const newPlayer = generateScoutPlayer(role, tier);
      squad.unshift(newPlayer);
      const top11 = [...squad].sort((a, b) => Number(b?.ovr || 0) - Number(a?.ovr || 0)).slice(0, 11);
      const nextOvr =
        top11.length > 0
          ? Math.round(top11.reduce((s, p) => s + Number(p?.ovr || 75), 0) / top11.length)
          : Number(club.ovr || 80);
      const nextBudgetM = Math.round((Number(club.budget_m) - costM) * 10) / 10;

      await Promise.all([
        prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs SET squad_json = $1, ovr = $2, budget_m = $3, scout_season = $4, scout_uses_season = $5, last_active_at = NOW() WHERE id = $6`,
          JSON.stringify(squad),
          nextOvr,
          nextBudgetM,
          curSeason,
          usedThisSeason + 1,
          club.id
        ),
        prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'كشّاف النادي 🕵️', $3, 'system')`,
          `scout_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          worldId,
          `🕵️ استقدم ${club.club_name_ar} اللاعب ${newPlayer.name} (${newPlayer.role} · ${newPlayer.ovr} OVR · عمر ${newPlayer.age}) عبر الكشّاف مقابل €${costM}M!`
        ),
      ]);

      return res.json({
        ok: true,
        message: `🎉 انضم ${newPlayer.name} (${newPlayer.role} · ${newPlayer.ovr} OVR · عمر ${newPlayer.age}) إلى تشكيلتك!`,
        player: newPlayer,
        budgetM: nextBudgetM,
        ovr: nextOvr,
        remainingUses: 2 - (usedThisSeason + 1),
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إرسال الكشّاف" });
    }
  });

  // 7b. Update online club tactics (formation & play style)
  app.post("/api/gcp/worlds/:worldId/tactics", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const formation = String(req.body?.formation || "4-3-3").slice(0, 12);
      const playStyle = String(req.body?.playStyle || "متوازن").slice(0, 20);
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET formation = $1, play_style = $2, last_active_at = NOW() WHERE world_id = $3 AND user_id = $4`,
        formation,
        playStyle,
        worldId,
        u.id
      );
      return res.json({ ok: true, message: `تم حفظ التكتيك: ${formation} · ${playStyle} ✅` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر حفظ التكتيك" });
    }
  });

  // 7b-2. Save online squad, starting XI, formation & playStyle
  app.post("/api/gcp/worlds/:worldId/squad", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const squadJson = typeof req.body?.squadJson === "string" ? req.body.squadJson : null;
      const startingXiJson = typeof req.body?.startingXiJson === "string" ? req.body.startingXiJson : null;
      const formation = req.body?.formation ? String(req.body.formation).slice(0, 12) : null;
      const playStyle = req.body?.playStyle ? String(req.body.playStyle).slice(0, 20) : null;
      const ovr = req.body?.ovr !== undefined ? Math.max(60, Math.min(99, Math.round(Number(req.body.ovr)))) : null;

      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs
         SET squad_json = COALESCE($1, squad_json),
             starting_xi_json = COALESCE($2, starting_xi_json),
             formation = COALESCE($3, formation),
             play_style = COALESCE($4, play_style),
             ovr = COALESCE($5, ovr),
             last_active_at = NOW()
         WHERE world_id = $6 AND user_id = $7`,
        squadJson,
        startingXiJson,
        formation,
        playStyle,
        ovr,
        worldId,
        u.id
      );
      return res.json({ ok: true, message: "تم حفظ التشكيلة والتكتيك في السيرفر ✅" });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر حفظ التشكيلة" });
    }
  });

  // 7b-3. Paid player training disabled — players now evolve naturally by age, playing time & training facility!
  app.post("/api/gcp/worlds/:worldId/train-player", requireGcpAuth, async (_req: GcpAuthedRequest, res: Response) => {
    return res.status(400).json({
      error: "تم إيقاف التطوير بالمال! يتطور اللاعبون الآن تلقائياً حسب المشاركة والعمر ومركز التدريب.",
    });
  });

  // Helper: compute true minimum market value for anti-cheat P2P transfer enforcement
  const getTruePlayerValueM = (p: any): number => {
    const val = Number(p?.valueM || 0);
    if (val > 0) return Math.round(val * 10) / 10;
    const ovr = Number(p?.ovr || 75);
    return Math.max(4, Math.round(Math.pow(Math.max(1, ovr - 65), 1.45) * 0.8));
  };

  const calcTop11Ovr = (squad: any[], fallback = 80): number => {
    const top11 = [...squad].sort((a, b) => Number(b?.ovr || 0) - Number(a?.ovr || 0)).slice(0, 11);
    if (top11.length === 0) return fallback;
    return Math.round(top11.reduce((s, p) => s + Number(p?.ovr || 75), 0) / top11.length);
  };

  // 7b-4. Upgrade online club facility (stadium / marketing / training, Lv 1..5)
  app.post("/api/gcp/worlds/:worldId/upgrade-facility", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const facility = String(req.body?.facility || "").trim();
      const colMap: Record<string, { col: string; label: string }> = {
        stadium: { col: "stadium_level", label: "🏟️ الملعب" },
        marketing: { col: "marketing_level", label: "📣 التسويق التجاري وحقوق البث" },
        training: { col: "training_level", label: "🏋️ مركز التدريب" },
        medical: { col: "medical_level", label: "🏥 المركز الطبي" },
      };
      const meta = colMap[facility];
      if (!meta) return res.status(400).json({ error: "منشأة غير صالحة" });

      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
        worldId,
        u.id
      );
      if (rows.length === 0) return res.status(404).json({ error: "لم تحجز نادياً في هذا السيرفر بعد" });
      const club = rows[0];
      const curLvl = Math.max(1, Number(club[meta.col] || 1));
      if (curLvl >= 5) return res.status(400).json({ error: `${meta.label} وصل للحد الأقصى (المستوى 5)!` });

      const costM = curLvl * 25;
      if (Number(club.budget_m) < 0) {
        return res.status(400).json({ error: "⛔ ناديك في حالة دين! سدّد الديون أولاً قبل تطوير المرافق." });
      }
      if (Number(club.budget_m) < costM) {
        return res.status(400).json({ error: `تحتاج €${costM}M وميزانيتك الحالية €${Math.round(club.budget_m)}M` });
      }

      const nextLvl = curLvl + 1;
      const nextBudgetM = Math.round((Number(club.budget_m) - costM) * 10) / 10;
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET ${meta.col} = $1, budget_m = $2, last_active_at = NOW() WHERE id = $3`,
        nextLvl,
        nextBudgetM,
        club.id
      );

      return res.json({
        ok: true,
        message: `تم تطوير ${meta.label} إلى المستوى ${nextLvl}/5! 🎉`,
        facility,
        level: nextLvl,
        budgetM: nextBudgetM,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تطوير المنشأة" });
    }
  });

  // 7b-4b. Instant Medical Heal for an injured online player (€3M per round out, discounted at Medical Lv 4+)
  app.post("/api/gcp/worlds/:worldId/squad/heal", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const playerId = String(req.body?.playerId || "").trim();
      if (!playerId) return res.status(400).json({ error: "معرّف اللاعب مطلوب" });

      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
        worldId,
        u.id
      );
      if (rows.length === 0) return res.status(404).json({ error: "لم تحجز نادياً في هذا السيرفر بعد" });
      const club = rows[0];
      let sq: any[] = [];
      try {
        if (club.squad_json) sq = JSON.parse(club.squad_json);
      } catch {}
      const pl = sq.find((p: any) => String(p?.id) === playerId);
      if (!pl) return res.status(404).json({ error: "اللاعب غير موجود في تشكيلتك" });
      const roundsOut = Math.max(0, Number(pl.injuredDays || 0));
      if (roundsOut <= 0) return res.status(400).json({ error: "هذا اللاعب سليم وجاهز بالفعل!" });

      const medicalLvl = Math.max(1, Math.min(5, Number(club.medical_level || 1)));
      const discount = medicalLvl >= 4 ? 1 : 0;
      const costM = Math.max(2, roundsOut * 3 - discount);
      if (Number(club.budget_m) < costM) {
        return res.status(400).json({ error: `تحتاج €${costM}M للعلاج العاجل وميزانيتك €${Math.round(club.budget_m)}M` });
      }

      pl.injuredDays = 0;
      pl.injuryName = undefined;
      pl.fitness = 92;
      const nextBudgetM = Math.round((Number(club.budget_m) - costM) * 10) / 10;
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET squad_json = $1, budget_m = $2, last_active_at = NOW() WHERE id = $3`,
        JSON.stringify(sq),
        nextBudgetM,
        club.id
      );
      return res.json({
        ok: true,
        message: `💉 تم علاج ${pl.name} بنجاح بتكلفة €${costM}M — عاد جاهزاً للمشاركة فوراً!`,
        budgetM: nextBudgetM,
        squad: sq,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر علاج اللاعب" });
    }
  });

  // 7b-5. Get P2P Transfer Market listings & user's incoming/outgoing trade offers
  app.get("/api/gcp/worlds/:worldId/market", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      await ensureFreeAgentsPool(prisma, worldId);
      const [listings, incomingOffers, outgoingOffers, freeAgents, clubSquads] = await Promise.all([
        prisma.$queryRawUnsafe<any[]>(
          `SELECT * FROM gcp_p2p_listings WHERE world_id = $1 AND status = 'active' ORDER BY created_at DESC LIMIT 60`,
          worldId
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT * FROM gcp_p2p_offers WHERE world_id = $1 AND to_user_id = $2 AND status = 'pending' ORDER BY created_at DESC LIMIT 30`,
          worldId,
          u.id
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT * FROM gcp_p2p_offers WHERE world_id = $1 AND from_user_id = $2 AND status = 'pending' ORDER BY created_at DESC LIMIT 30`,
          worldId,
          u.id
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT * FROM gcp_free_agents WHERE world_id = $1 AND status = 'available' ORDER BY created_at DESC LIMIT 60`,
          worldId
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT squad_json FROM gcp_world_clubs WHERE world_id = $1 AND squad_json IS NOT NULL`,
          worldId
        ),
      ]);
      // Anti-duplication guard: remove any free agent already owned by a club in this world
      const activeNames = new Set<string>();
      for (const row of clubSquads) {
        try {
          const sq = JSON.parse(row.squad_json);
          if (Array.isArray(sq)) {
            for (const p of sq) {
              if (p?.name) activeNames.add(String(p.name).trim().toLowerCase());
            }
          }
        } catch {}
      }
      const duplicateIds: string[] = [];
      const cleanFreeAgents = freeAgents.filter((fa: any) => {
        try {
          const pl = JSON.parse(fa.player_json);
          const nm = String(pl?.name || "").trim().toLowerCase();
          if (nm && activeNames.has(nm)) {
            duplicateIds.push(fa.id);
            return false;
          }
        } catch {}
        return true;
      });
      if (duplicateIds.length > 0) {
        await prisma.$executeRawUnsafe(
          `DELETE FROM gcp_free_agents WHERE world_id = $1 AND id = ANY($2::text[])`,
          worldId,
          duplicateIds
        ).catch(() => {});
      }
      return res.json({ listings, incomingOffers, outgoingOffers, freeAgents: cleanFreeAgents });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل سوق الانتقالات" });
    }
  });

  // 7b-6. List a squad player for sale (Anti-cheat: askingPriceM >= true market value!)
  app.post("/api/gcp/worlds/:worldId/market/list", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const playerId = String(req.body?.playerId || "").trim();
      const askingPriceM = Math.round(Number(req.body?.askingPriceM || 0) * 10) / 10;
      if (!playerId) return res.status(400).json({ error: "اختر لاعباً لعرضه للبيع" });

      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
        worldId,
        u.id
      );
      if (rows.length === 0) return res.status(404).json({ error: "لم تحجز نادياً في هذا السيرفر بعد" });
      const club = rows[0];
      if (!club.squad_json) return res.status(400).json({ error: "افتح تبويب التشكيلة أولاً لمزامنة اللاعبين" });

      const squad: any[] = JSON.parse(club.squad_json);
      if (squad.length <= 13) {
        return res.status(400).json({ error: "لا يمكنك بيع لاعبين أقل من 13 لاعباً في التشكيلة" });
      }
      const player = squad.find((p) => p && p.id === playerId);
      if (!player) return res.status(404).json({ error: "اللاعب غير موجود في تشكيلتك" });

      const minValueM = getTruePlayerValueM(player);
      if (!Number.isFinite(askingPriceM) || askingPriceM < minValueM) {
        return res.status(400).json({
          error: `ممنوع بيع ${player.name} تحت سعره الحقيقي (€${minValueM}M)! يمكنك البيع بنفس السعر أو أعلى.`,
        });
      }

      // Check if already listed
      const dup: any[] = await prisma.$queryRawUnsafe(
        `SELECT id FROM gcp_p2p_listings WHERE world_id = $1 AND seller_club_id = $2 AND player_id = $3 AND status = 'active' LIMIT 1`,
        worldId,
        club.id,
        playerId
      );
      if (dup.length > 0) return res.status(400).json({ error: "هذا اللاعب معروض للبيع بالفعل في السوق" });

      const id = `lst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_p2p_listings (id, world_id, seller_club_id, seller_user_id, seller_club_name, seller_owner_name, player_id, player_json, min_value_m, asking_price_m, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'active')`,
        id,
        worldId,
        club.id,
        u.id,
        club.club_name_ar,
        u.displayName,
        playerId,
        JSON.stringify(player),
        minValueM,
        askingPriceM
      );
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'سوق الرؤساء 🤝', $3, 'system')`,
        `feed_lst_${Date.now()}`,
        worldId,
        `📢 عرض ${club.club_name_ar} اللاعب ${player.name} (${player.ovr} OVR) للبيع بسعر €${askingPriceM}M!`
      );

      return res.json({ ok: true, id, message: `تم عرض ${player.name} في السوق بسعر €${askingPriceM}M ✅` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر عرض اللاعب للبيع" });
    }
  });

  // 7b-7. Cancel own active listing
  app.delete("/api/gcp/worlds/:worldId/market/list/:listingId", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const listingId = String(req.params.listingId);
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_p2p_listings SET status = 'cancelled' WHERE id = $1 AND world_id = $2 AND seller_user_id = $3 AND status = 'active'`,
        listingId,
        worldId,
        u.id
      );
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_p2p_offers SET status = 'cancelled' WHERE listing_id = $1 AND status = 'pending'`,
        listingId
      );
      return res.json({ ok: true, message: "تم سحب اللاعب من سوق الانتقالات" });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إلغاء العرض" });
    }
  });

  // 7b-8. Buy a listed player immediately at asking_price_m
  app.post("/api/gcp/worlds/:worldId/market/buy/:listingId", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const listingId = String(req.params.listingId);

      const lstRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_p2p_listings WHERE id = $1 AND world_id = $2 AND status = 'active' LIMIT 1`,
        listingId,
        worldId
      );
      if (lstRows.length === 0) return res.status(404).json({ error: "العرض غير متاح أو تم بيع اللاعب بالفعل" });
      const lst = lstRows[0];
      if (lst.seller_user_id === u.id) return res.status(400).json({ error: "لا يمكنك شراء لاعبك الخاص!" });

      const [buyerRows, sellerRows] = await Promise.all([
        prisma.$queryRawUnsafe<any[]>(`SELECT * FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`, worldId, u.id),
        prisma.$queryRawUnsafe<any[]>(`SELECT * FROM gcp_world_clubs WHERE id = $1 LIMIT 1`, lst.seller_club_id),
      ]);
      if (buyerRows.length === 0) return res.status(404).json({ error: "احجز نادياً في السيرفر أولاً" });
      if (sellerRows.length === 0) return res.status(404).json({ error: "نادي البائع غير موجود" });
      const buyer = buyerRows[0];
      const seller = sellerRows[0];
      const priceM = Number(lst.asking_price_m);
      if (Number(buyer.budget_m) < 0) {
        return res.status(400).json({ error: "⛔ ناديك في حالة دين! سدّد الديون أولاً قبل شراء اللاعبين." });
      }
      if (Number(buyer.budget_m) < priceM) {
        return res.status(400).json({ error: `ميزانيتك لا تكفي! تحتاج €${priceM}M` });
      }
      if (!buyer.squad_json || !seller.squad_json) {
        return res.status(400).json({ error: "يجب مزامنة التشكيلة أولاً" });
      }

      const sellerSquad: any[] = JSON.parse(seller.squad_json);
      const buyerSquad: any[] = JSON.parse(buyer.squad_json);
      if (buyerSquad.length >= MAX_ONLINE_SQUAD_SIZE) {
        return res.status(400).json({ error: `تشكيلتك ممتلئة (${MAX_ONLINE_SQUAD_SIZE} لاعباً كحد أقصى)! بِع لاعباً أولاً قبل الشراء.` });
      }
      const pIdx = sellerSquad.findIndex((p) => p && p.id === lst.player_id);
      if (pIdx === -1) {
        await prisma.$executeRawUnsafe(`UPDATE gcp_p2p_listings SET status = 'cancelled' WHERE id = $1`, listingId);
        return res.status(400).json({ error: "اللاعب لم يعد في تشكيلة البائع" });
      }
      if (sellerSquad.length <= 13) {
        return res.status(400).json({ error: "لا يمكن إتمام الصفقة لأن تشكيلة البائع وصلت للحد الأدنى (13)" });
      }

      const [player] = sellerSquad.splice(pIdx, 1);
      buyerSquad.unshift(player);

      const fifaTaxM = Math.round(priceM * 0.1 * 10) / 10;
      const sellerNetM = Math.round((priceM - fifaTaxM) * 10) / 10;
      const nextBuyerBudget = Math.round((Number(buyer.budget_m) - priceM) * 10) / 10;
      const nextSellerBudget = Math.round((Number(seller.budget_m) + sellerNetM) * 10) / 10;
      const nextBuyerOvr = calcTop11Ovr(buyerSquad, Number(buyer.ovr || 80));
      const nextSellerOvr = calcTop11Ovr(sellerSquad, Number(seller.ovr || 80));

      // Remove sold player from seller starting_xi_json if present
      let nextSellerXi = seller.starting_xi_json;
      if (nextSellerXi) {
        try {
          const xiArr: string[] = JSON.parse(nextSellerXi);
          nextSellerXi = JSON.stringify(xiArr.filter((id) => id !== player.id));
        } catch {}
      }

      await Promise.all([
        prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs SET squad_json = $1, ovr = $2, budget_m = $3, last_active_at = NOW() WHERE id = $4`,
          JSON.stringify(buyerSquad),
          nextBuyerOvr,
          nextBuyerBudget,
          buyer.id
        ),
        prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs SET squad_json = $1, starting_xi_json = $2, ovr = $3, budget_m = $4, debt_rounds = CASE WHEN $4 >= 0 THEN 0 ELSE debt_rounds END WHERE id = $5`,
          JSON.stringify(sellerSquad),
          nextSellerXi,
          nextSellerOvr,
          nextSellerBudget,
          seller.id
        ),
        prisma.$executeRawUnsafe(`UPDATE gcp_p2p_listings SET status = 'sold' WHERE id = $1`, listingId),
        prisma.$executeRawUnsafe(`UPDATE gcp_p2p_offers SET status = 'cancelled' WHERE listing_id = $1 AND status = 'pending'`, listingId),
        prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'صفقة رسمية ✍️', $3, 'auction')`,
          `feed_buy_${Date.now()}`,
          worldId,
          `🤝 انتقل ${player.name} (${player.ovr} OVR) من ${seller.club_name_ar} إلى ${buyer.club_name_ar} مقابل €${priceM}M (صافي البائع €${sellerNetM}M بعد عمولة الاتحاد 10%)!`
        ),
      ]);

      return res.json({
        ok: true,
        message: `🎉 مبروك! انضم ${player.name} إلى ${buyer.club_name_ar} مقابل €${priceM}M!`,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إتمام الشراء" });
    }
  });

  // 7b-9. Send a negotiation / swap offer on a listed player (Anti-cheat: offeredPlayerVal + cashM >= targetPlayerVal!)
  app.post("/api/gcp/worlds/:worldId/market/offer", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const listingId = String(req.body?.listingId || "").trim();
      const cashM = Math.max(0, Math.round(Number(req.body?.cashM || 0) * 10) / 10);
      const offeredPlayerId = req.body?.offeredPlayerId ? String(req.body.offeredPlayerId).trim() : null;

      const lstRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_p2p_listings WHERE id = $1 AND world_id = $2 AND status = 'active' LIMIT 1`,
        listingId,
        worldId
      );
      if (lstRows.length === 0) return res.status(404).json({ error: "العرض لم يعد متاحاً" });
      const lst = lstRows[0];
      if (lst.seller_user_id === u.id) return res.status(400).json({ error: "لا يمكنك التفاوض مع نفسك!" });

      const buyerRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
        worldId,
        u.id
      );
      if (buyerRows.length === 0) return res.status(404).json({ error: "احجز نادياً أولاً" });
      const buyer = buyerRows[0];
      if (Number(buyer.budget_m) < cashM) {
        return res.status(400).json({ error: `ميزانيتك لا تكفي للمبلغ المعروض (€${cashM}M)` });
      }

      let offeredPlayer: any = null;
      let offeredValM = 0;
      if (offeredPlayerId) {
        if (!buyer.squad_json) return res.status(400).json({ error: "قم بمزامنة تشكيلتك أولاً" });
        const bSquad: any[] = JSON.parse(buyer.squad_json);
        offeredPlayer = bSquad.find((p) => p && p.id === offeredPlayerId) || null;
        if (!offeredPlayer) return res.status(404).json({ error: "اللاعب المقترح للتبادل غير موجود في تشكيلتك" });
        offeredValM = getTruePlayerValueM(offeredPlayer);
      }

      const targetMinM = Number(lst.min_value_m);
      const totalOfferValM = Math.round((cashM + offeredValM) * 10) / 10;
      if (totalOfferValM < targetMinM) {
        return res.status(400).json({
          error: `قيمة العرض (€${totalOfferValM}M) أقل من السعر الحقيقي للاعب (€${targetMinM}M)! ممنوع التبادل أو البيع تحت السعر الحقيقي.`,
        });
      }

      const id = `off_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_p2p_offers (id, world_id, listing_id, from_club_id, from_user_id, from_club_name, from_owner_name, to_club_id, to_user_id, to_club_name, target_player_id, target_player_json, offered_player_id, offered_player_json, cash_m, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'pending')`,
        id,
        worldId,
        listingId,
        buyer.id,
        u.id,
        buyer.club_name_ar,
        u.displayName,
        lst.seller_club_id,
        lst.seller_user_id,
        lst.seller_club_name,
        lst.player_id,
        lst.player_json,
        offeredPlayer ? offeredPlayer.id : null,
        offeredPlayer ? JSON.stringify(offeredPlayer) : null,
        cashM
      );

      return res.json({ ok: true, id, message: "تم إرسال عرض التفاوض بنجاح! بانتظار رد الرئيس 📩" });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إرسال العرض" });
    }
  });

  // 7b-10. Accept or reject an incoming P2P trade/buy offer
  app.post("/api/gcp/worlds/:worldId/market/offers/:offerId/respond", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const offerId = String(req.params.offerId);
      const action = String(req.body?.action || "").trim();
      if (action !== "accept" && action !== "reject") {
        return res.status(400).json({ error: "إجراء غير صالح" });
      }

      const offRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_p2p_offers WHERE id = $1 AND world_id = $2 AND to_user_id = $3 AND status = 'pending' LIMIT 1`,
        offerId,
        worldId,
        u.id
      );
      if (offRows.length === 0) return res.status(404).json({ error: "العرض غير موجود أو تمت معالجته" });
      const off = offRows[0];

      if (action === "reject") {
        await prisma.$executeRawUnsafe(`UPDATE gcp_p2p_offers SET status = 'rejected' WHERE id = $1`, offerId);
        return res.json({ ok: true, message: "تم رفض العرض" });
      }

      // Accept trade/buy offer atomically
      const [buyerRows, sellerRows] = await Promise.all([
        prisma.$queryRawUnsafe<any[]>(`SELECT * FROM gcp_world_clubs WHERE id = $1 LIMIT 1`, off.from_club_id),
        prisma.$queryRawUnsafe<any[]>(`SELECT * FROM gcp_world_clubs WHERE id = $1 LIMIT 1`, off.to_club_id),
      ]);
      if (buyerRows.length === 0 || sellerRows.length === 0) {
        return res.status(404).json({ error: "أحد الناديين غير موجود" });
      }
      const buyer = buyerRows[0];
      const seller = sellerRows[0];
      const cashM = Number(off.cash_m || 0);
      if (Number(buyer.budget_m) < cashM) {
        return res.status(400).json({ error: "لم تعد ميزانية المشتري تكفي لإتمام الصفقة" });
      }

      const sellerSquad: any[] = JSON.parse(seller.squad_json || "[]");
      const buyerSquad: any[] = JSON.parse(buyer.squad_json || "[]");
      const targetIdx = sellerSquad.findIndex((p) => p && p.id === off.target_player_id);
      if (targetIdx === -1) {
        await prisma.$executeRawUnsafe(`UPDATE gcp_p2p_offers SET status = 'cancelled' WHERE id = $1`, offerId);
        return res.status(400).json({ error: "اللاعب المطلوب لم يعد في تشكيلتك" });
      }

      let swappedPlayer: any = null;
      if (off.offered_player_id) {
        const swapIdx = buyerSquad.findIndex((p) => p && p.id === off.offered_player_id);
        if (swapIdx === -1) {
          await prisma.$executeRawUnsafe(`UPDATE gcp_p2p_offers SET status = 'cancelled' WHERE id = $1`, offerId);
          return res.status(400).json({ error: "اللاعب المقترح للتبادل لم يعد في تشكيلة المشتري" });
        }
        [swappedPlayer] = buyerSquad.splice(swapIdx, 1);
      } else {
        if (sellerSquad.length <= 13) {
          return res.status(400).json({ error: "لا يمكنك بيع المزيد لأن تشكيلتك وصلت للحد الأدنى (13)" });
        }
        if (buyerSquad.length >= MAX_ONLINE_SQUAD_SIZE) {
          return res.status(400).json({ error: `تشكيلة المشتري ممتلئة (${MAX_ONLINE_SQUAD_SIZE} لاعباً كحد أقصى)!` });
        }
      }

      const [targetPlayer] = sellerSquad.splice(targetIdx, 1);
      buyerSquad.unshift(targetPlayer);
      if (swappedPlayer) sellerSquad.unshift(swappedPlayer);

      const fifaTaxM = cashM > 0 ? Math.round(cashM * 0.1 * 10) / 10 : 0;
      const sellerNetCashM = Math.round((cashM - fifaTaxM) * 10) / 10;
      const nextBuyerBudget = Math.round((Number(buyer.budget_m) - cashM) * 10) / 10;
      const nextSellerBudget = Math.round((Number(seller.budget_m) + sellerNetCashM) * 10) / 10;
      const nextBuyerOvr = calcTop11Ovr(buyerSquad, Number(buyer.ovr || 80));
      const nextSellerOvr = calcTop11Ovr(sellerSquad, Number(seller.ovr || 80));
      const nextBuyerXi = sanitizeStartingXi(buyerSquad, buyer.starting_xi_json);
      const nextSellerXi = sanitizeStartingXi(sellerSquad, seller.starting_xi_json);

      const feedMsg = swappedPlayer
        ? `🔄 صفقة تبادل نارية! انتقل ${targetPlayer.name} (${targetPlayer.ovr}) إلى ${buyer.club_name_ar} مقابل ${swappedPlayer.name} (${swappedPlayer.ovr})${cashM > 0 ? ` + €${cashM}M (عمولة الاتحاد 10%)` : ""} إلى ${seller.club_name_ar}!`
        : `🤝 صفقة رسمية! انتقل ${targetPlayer.name} (${targetPlayer.ovr}) من ${seller.club_name_ar} إلى ${buyer.club_name_ar} مقابل €${cashM}M (صافي البائع €${sellerNetCashM}M بعد عمولة الاتحاد 10%)!`;

      await Promise.all([
        prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs SET squad_json = $1, starting_xi_json = $2, ovr = $3, budget_m = $4 WHERE id = $5`,
          JSON.stringify(buyerSquad),
          nextBuyerXi,
          nextBuyerOvr,
          nextBuyerBudget,
          buyer.id
        ),
        prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs SET squad_json = $1, starting_xi_json = $2, ovr = $3, budget_m = $4, debt_rounds = CASE WHEN $4 >= 0 THEN 0 ELSE debt_rounds END, last_active_at = NOW() WHERE id = $5`,
          JSON.stringify(sellerSquad),
          nextSellerXi,
          nextSellerOvr,
          nextSellerBudget,
          seller.id
        ),
        prisma.$executeRawUnsafe(`UPDATE gcp_p2p_offers SET status = 'accepted' WHERE id = $1`, offerId),
        off.listing_id
          ? prisma.$executeRawUnsafe(`UPDATE gcp_p2p_listings SET status = 'sold' WHERE id = $1`, off.listing_id)
          : Promise.resolve(),
        off.listing_id
          ? prisma.$executeRawUnsafe(`UPDATE gcp_p2p_offers SET status = 'cancelled' WHERE listing_id = $1 AND id <> $2 AND status = 'pending'`, off.listing_id, offerId)
          : Promise.resolve(),
        prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'صفقة رسمية ✍️', $3, 'auction')`,
          `feed_trd_${Date.now()}`,
          worldId,
          feedMsg
        ),
      ]);

      return res.json({ ok: true, message: "تم قبول الصفقة وإتمام الانتقال بنجاح! 🎉" });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر قبول العرض" });
    }
  });

  // 7b-11. Instant quick-sell a squad player to the bank (removes player immediately from squad)
  app.post("/api/gcp/worlds/:worldId/market/quick-sell", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const playerId = String(req.body?.playerId || "").trim();
      if (!playerId) return res.status(400).json({ error: "اختر لاعباً لبيعه" });

      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
        worldId,
        u.id
      );
      if (rows.length === 0) return res.status(404).json({ error: "لم تحجز نادياً بعد" });
      const club = rows[0];
      const squad: any[] = JSON.parse(club.squad_json || "[]");
      if (squad.length <= 13) {
        return res.status(400).json({ error: "لا يمكنك بيع المزيد؛ يجب الإبقاء على 13 لاعباً على الأقل" });
      }
      const idx = squad.findIndex((p) => p && p.id === playerId);
      if (idx === -1) return res.status(404).json({ error: "اللاعب غير موجود في تشكيلتك" });

      const [player] = squad.splice(idx, 1);
      const sellPriceM = getTruePlayerValueM(player);
      const nextBudgetM = Math.round((Number(club.budget_m) + sellPriceM) * 10) / 10;
      const nextOvr = calcTop11Ovr(squad, Number(club.ovr || 80));

      let nextXi = club.starting_xi_json;
      if (nextXi) {
        try {
          const arr: string[] = JSON.parse(nextXi);
          nextXi = JSON.stringify(arr.filter((id) => id !== playerId));
        } catch {}
      }

      await Promise.all([
        prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs SET squad_json = $1, starting_xi_json = $2, ovr = $3, budget_m = $4, debt_rounds = CASE WHEN $4 >= 0 THEN 0 ELSE debt_rounds END, last_active_at = NOW() WHERE id = $5`,
          JSON.stringify(squad),
          nextXi,
          nextOvr,
          nextBudgetM,
          club.id
        ),
        prisma.$executeRawUnsafe(
          `UPDATE gcp_p2p_listings SET status = 'cancelled' WHERE world_id = $1 AND seller_club_id = $2 AND player_id = $3 AND status = 'active'`,
          worldId,
          club.id,
          playerId
        ),
      ]);

      const faPriceM = await addPlayerToFreeAgents(prisma, worldId, player, club.club_name_ar);
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'اللاعبون الأحرار 🆓', $3, 'system')`,
        `fa_rel_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        worldId,
        `🆓 استغنى ${club.club_name_ar} عن ${player.name} (${player.ovr} OVR) للبنك — أصبح متاحاً الآن في اللاعبين الأحرار بسعر €${faPriceM}M (+10%)!`
      );

      return res.json({
        ok: true,
        message: `💰 تم بيع ${player.name} للبنك مقابل €${sellPriceM}M وانتقل إلى اللاعبين الأحرار (€${faPriceM}M)!`,
        squadJson: JSON.stringify(squad),
        budgetM: nextBudgetM,
        ovr: nextOvr,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر بيع اللاعب" });
    }
  });

  // 7b-11b. Sign a Free Agent (true market value + 10%)
  app.post("/api/gcp/worlds/:worldId/market/free-agents/:freeAgentId/sign", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const freeAgentId = String(req.params.freeAgentId);

      const faRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_free_agents WHERE id = $1 AND world_id = $2 AND status = 'available' LIMIT 1`,
        freeAgentId,
        worldId
      );
      if (faRows.length === 0) {
        return res.status(404).json({ error: "هذا اللاعب الحر تم التعاقد معه بالفعل أو غير متاح" });
      }
      const fa = faRows[0];
      const priceM = Number(fa.price_m);

      const clubRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
        worldId,
        u.id
      );
      if (clubRows.length === 0) return res.status(404).json({ error: "احجز نادياً في السيرفر أولاً" });
      const buyer = clubRows[0];
      if (Number(buyer.budget_m) < 0) {
        return res.status(400).json({ error: "⛔ ناديك في حالة دين! سدّد الديون أولاً قبل التعاقد مع اللاعبين الأحرار." });
      }
      if (Number(buyer.budget_m) < priceM) {
        return res.status(400).json({ error: `ميزانيتك لا تكفي! تحتاج €${priceM}M للتعاقد مع هذا اللاعب الحر.` });
      }
      const buyerSquad: any[] = JSON.parse(buyer.squad_json || "[]");
      if (buyerSquad.length >= MAX_ONLINE_SQUAD_SIZE) {
        return res.status(400).json({ error: `تشكيلتك ممتلئة (${MAX_ONLINE_SQUAD_SIZE} لاعباً كحد أقصى)! بِع لاعباً أولاً قبل التعاقد مع لاعب حر.` });
      }

      const claimed: number = await prisma.$executeRawUnsafe(
        `UPDATE gcp_free_agents SET status = 'signed' WHERE id = $1 AND world_id = $2 AND status = 'available'`,
        freeAgentId,
        worldId
      );
      if (!claimed) {
        return res.status(409).json({ error: "سبقك رئيس آخر بالتعاقد مع هذا اللاعب!" });
      }

      const player = JSON.parse(fa.player_json);
      buyerSquad.unshift(player);
      const nextBudgetM = Math.round((Number(buyer.budget_m) - priceM) * 10) / 10;
      const nextOvr = calcTop11Ovr(buyerSquad, Number(buyer.ovr || 80));

      await Promise.all([
        prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs SET squad_json = $1, ovr = $2, budget_m = $3, last_active_at = NOW() WHERE id = $4`,
          JSON.stringify(buyerSquad),
          nextOvr,
          nextBudgetM,
          buyer.id
        ),
        prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'تعاقد حر 🆓✍️', $3, 'auction')`,
          `fa_sign_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          worldId,
          `✍️ تعاقد ${buyer.club_name_ar} مع اللاعب الحر ${player.name} (${player.ovr} OVR) مقابل €${priceM}M (سعر حقيقي + 10%)!`
        ),
      ]);

      return res.json({
        ok: true,
        message: `🎉 مبروك! تم التعاقد مع اللاعب الحر ${player.name} مقابل €${priceM}M!`,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر التعاقد مع اللاعب الحر" });
    }
  });

  // 7b-12. Inspect any club/president in the world (see rival's OVR, trophies, facilities & full squad!)
  app.get("/api/gcp/worlds/:worldId/clubs/:clubRowId", async (req: Request, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const clubRowId = String(req.params.clubRowId);
      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT wc.*, COALESCE(u.display_name, 'ذكاء اصطناعي 🤖') AS owner_name, COALESCE(u.is_dev, FALSE) AS owner_is_dev
         FROM gcp_world_clubs wc
         LEFT JOIN gcp_users u ON u.id = wc.user_id
         WHERE wc.world_id = $1 AND (wc.id = $2 OR wc.club_id = $2)
         LIMIT 1`,
        worldId,
        clubRowId
      );
      if (rows.length === 0) return res.status(404).json({ error: "النادي غير موجود" });
      const c = rows[0];
      let squad: any[] = [];
      if (c.squad_json) {
        try {
          const parsed = JSON.parse(c.squad_json);
          if (Array.isArray(parsed)) squad = parsed;
        } catch {}
      }
      return res.json({
        club: {
          id: c.id,
          club_id: c.club_id,
          club_name_ar: c.club_name_ar,
          league_id: c.league_id,
          user_id: c.user_id,
          is_ai: c.is_ai,
          owner_name: c.owner_name,
          owner_is_dev: c.owner_is_dev,
          ovr: c.ovr,
          budget_m: c.budget_m,
          formation: c.formation,
          play_style: c.play_style,
          points: c.points,
          played: c.played,
          won: c.won,
          drawn: c.drawn,
          lost: c.lost,
          trophies: c.trophies,
          ucl_trophies: c.ucl_trophies,
          stadium_level: c.stadium_level || 1,
          marketing_level: c.marketing_level || 1,
          training_level: c.training_level || 1,
        },
        squad,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر عرض تفاصيل النادي" });
    }
  });

  // 7b-13. Server Hall of Fame & Leaders (Best Presidents, Top Scorers, Top Assisters across ALL clubs)
  app.get("/api/gcp/worlds/:worldId/leaders", async (req: Request, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT wc.id, wc.club_id, wc.club_name_ar, wc.league_id, wc.user_id, wc.is_ai,
                wc.ovr, wc.budget_m, wc.points, wc.played, wc.won, wc.drawn, wc.lost,
                wc.trophies, wc.ucl_trophies, wc.squad_json,
                COALESCE(u.display_name, 'ذكاء اصطناعي 🤖') AS owner_name,
                COALESCE(u.is_dev, FALSE) AS owner_is_dev
         FROM gcp_world_clubs wc
         LEFT JOIN gcp_users u ON u.id = wc.user_id
         WHERE wc.world_id = $1`,
        worldId
      );

      const topPresidents = rows
        .filter((c) => !c.is_ai && c.user_id)
        .map((c) => {
          const played = Number(c.played || 0);
          const won = Number(c.won || 0);
          const trophies = Number(c.trophies || 0);
          const ucl = Number(c.ucl_trophies || 0);
          const pts = Number(c.points || 0);
          const badges: string[] = [];
          if (c.owner_is_dev) badges.push("👑 المطور");
          if (ucl > 0) badges.push(`⭐ بطل الأبطال ×${ucl}`);
          if (trophies > 0) badges.push(`🏆 بطل ×${trophies}`);
          if (Number(c.ovr || 0) >= 88) badges.push("🔥 عملاق أوروبا");
          if (Number(c.budget_m || 0) >= 300) badges.push("💎 ملياردير");
          return {
            clubRowId: c.id,
            club_id: c.club_id,
            club_name_ar: c.club_name_ar,
            league_id: c.league_id,
            owner_name: c.owner_name,
            owner_is_dev: c.owner_is_dev,
            ovr: Number(c.ovr || 80),
            budget_m: Math.round(Number(c.budget_m || 0)),
            points: pts,
            played,
            won,
            winRate: played > 0 ? Math.round((won / played) * 100) : 0,
            trophies,
            ucl_trophies: ucl,
            score: ucl * 25 + trophies * 15 + pts * 2 + Number(c.ovr || 0),
            badges,
          };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 20);

      const allPlayers: any[] = [];
      for (const c of rows) {
        if (!c.squad_json) continue;
        try {
          const sq: any[] = JSON.parse(c.squad_json);
          if (!Array.isArray(sq)) continue;
          for (const p of sq) {
            if (!p) continue;
            const goals = Number(p.goals || 0);
            const assists = Number(p.assists || 0);
            if (goals > 0 || assists > 0) {
              allPlayers.push({
                id: p.id,
                name: p.name,
                ovr: Number(p.ovr || 75),
                position: p.position || "FWD",
                goals,
                assists,
                mythicTrait: p.mythicTrait || null,
                club_name_ar: c.club_name_ar,
                owner_name: c.owner_name,
                is_ai: c.is_ai,
              });
            }
          }
        } catch {}
      }

      const topScorers = [...allPlayers]
        .filter((p) => p.goals > 0)
        .sort((a, b) => b.goals - a.goals || b.ovr - a.ovr)
        .slice(0, 15);

      const topAssisters = [...allPlayers]
        .filter((p) => p.assists > 0)
        .sort((a, b) => b.assists - a.assists || b.ovr - a.ovr)
        .slice(0, 15);

      return res.json({ topPresidents, topScorers, topAssisters });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل قائمة المتصدرين" });
    }
  });

  // 7b-14. Instant Wager Challenges (5, 15, 30, 50, 100, 500 €M — NO daily cap!)
  const ALLOWED_WAGER_STAKES = new Set([5, 15, 30, 50, 100, 500]);

  app.get("/api/gcp/worlds/:worldId/challenges", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const [incoming, outgoing, recent, rivals] = await Promise.all([
        prisma.$queryRawUnsafe<any[]>(
          `SELECT * FROM gcp_wager_challenges WHERE world_id = $1 AND to_user_id = $2 AND status = 'pending' ORDER BY created_at DESC LIMIT 20`,
          worldId,
          u.id
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT * FROM gcp_wager_challenges WHERE world_id = $1 AND from_user_id = $2 AND status = 'pending' ORDER BY created_at DESC LIMIT 20`,
          worldId,
          u.id
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT * FROM gcp_wager_challenges WHERE world_id = $1 AND status = 'completed' ORDER BY created_at DESC LIMIT 15`,
          worldId
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT wc.id, wc.club_id, wc.club_name_ar, wc.league_id, wc.ovr, wc.budget_m, wc.user_id,
                  COALESCE(u.display_name, 'رئيس') AS owner_name, COALESCE(u.is_dev, FALSE) AS owner_is_dev
           FROM gcp_world_clubs wc
           LEFT JOIN gcp_users u ON u.id = wc.user_id
           WHERE wc.world_id = $1 AND wc.is_ai = FALSE AND wc.user_id IS NOT NULL AND wc.user_id <> $2
           ORDER BY wc.ovr DESC LIMIT 40`,
          worldId,
          u.id
        ),
      ]);
      return res.json({ incoming, outgoing, recent, rivals });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل التحديات" });
    }
  });

  app.post("/api/gcp/worlds/:worldId/challenges", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const targetClubRowId = String(req.body?.targetClubRowId || "").trim();
      const stakeM = Number(req.body?.stakeM || 5);
      if (!ALLOWED_WAGER_STAKES.has(stakeM)) {
        return res.status(400).json({ error: "اختر جائزةاً صحيحاً: €5M, €15M, €30M, €50M, €100M, أو €500M" });
      }

      const [fromRows, toRows] = await Promise.all([
        prisma.$queryRawUnsafe<any[]>(
          `SELECT * FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
          worldId,
          u.id
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT wc.*, COALESCE(usr.display_name, 'رئيس') AS owner_name
           FROM gcp_world_clubs wc
           LEFT JOIN gcp_users usr ON usr.id = wc.user_id
           WHERE wc.world_id = $1 AND (wc.id = $2 OR wc.club_id = $2) AND wc.is_ai = FALSE AND wc.user_id IS NOT NULL
           LIMIT 1`,
          worldId,
          targetClubRowId
        ),
      ]);

      if (fromRows.length === 0) return res.status(404).json({ error: "احجز نادياً في السيرفر أولاً" });
      if (toRows.length === 0) return res.status(404).json({ error: "يمكنك تحدي الرؤساء الحقيقيين فقط" });
      const fromClub = fromRows[0];
      const toClub = toRows[0];
      if (toClub.user_id === u.id) return res.status(400).json({ error: "لا يمكنك تحدي نفسك!" });
      if (Number(fromClub.budget_m) < stakeM) {
        return res.status(400).json({ error: `ميزانيتك لا تكفي لجائزة €${stakeM}M!` });
      }
      if (Number(toClub.budget_m) < stakeM) {
        return res.status(400).json({ error: `ميزانية ${toClub.club_name_ar} (€${Math.round(toClub.budget_m)}M) لا تكفي لجائزة €${stakeM}M!` });
      }

      const id = `chg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_wager_challenges (id, world_id, from_club_id, from_user_id, from_club_name, from_owner_name, to_club_id, to_user_id, to_club_name, to_owner_name, stake_m, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'pending')`,
        id,
        worldId,
        fromClub.id,
        u.id,
        fromClub.club_name_ar,
        u.displayName,
        toClub.id,
        toClub.user_id,
        toClub.club_name_ar,
        toClub.owner_name,
        stakeM
      );
      return res.json({ ok: true, id, message: `⚔️ تم إرسال تحدي بجائزة (€${stakeM}M) إلى ${toClub.club_name_ar}!` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إرسال التحدي" });
    }
  });

  app.post("/api/gcp/worlds/:worldId/challenges/:challengeId/respond", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const challengeId = String(req.params.challengeId);
      const action = String(req.body?.action || "").trim();
      if (action !== "accept" && action !== "reject") {
        return res.status(400).json({ error: "إجراء غير صالح" });
      }

      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_wager_challenges WHERE id = $1 AND world_id = $2 AND to_user_id = $3 AND status = 'pending' LIMIT 1`,
        challengeId,
        worldId,
        u.id
      );
      if (rows.length === 0) return res.status(404).json({ error: "التحدي غير موجود أو تمت معالجته" });
      const chg = rows[0];

      if (action === "reject") {
        await prisma.$executeRawUnsafe(`UPDATE gcp_wager_challenges SET status = 'rejected' WHERE id = $1`, challengeId);
        return res.json({ ok: true, message: "تم رفض التحدي" });
      }

      const [c1Rows, c2Rows] = await Promise.all([
        prisma.$queryRawUnsafe<any[]>(`SELECT * FROM gcp_world_clubs WHERE id = $1 LIMIT 1`, chg.from_club_id),
        prisma.$queryRawUnsafe<any[]>(`SELECT * FROM gcp_world_clubs WHERE id = $1 LIMIT 1`, chg.to_club_id),
      ]);
      if (c1Rows.length === 0 || c2Rows.length === 0) return res.status(404).json({ error: "أحد الناديين غير موجود" });
      const home = c1Rows[0];
      const away = c2Rows[0];
      const stakeM = Number(chg.stake_m);
      if (Number(home.budget_m) < stakeM || Number(away.budget_m) < stakeM) {
        return res.status(400).json({ error: "أحد الناديين لم تعد ميزانيته تكفي للتحدي!" });
      }

      const { hg, ag } = simulateTacticalOnlineScore(home, away, undefined, { neutralVenue: true, knockout: false });
      const hStr = computeOnlineMatchStrength(home);
      const aStr = computeOnlineMatchStrength(away);
      const penDiff = (hStr.overall + hStr.attBoost * 4 - (aStr.overall + aStr.attBoost * 4)) * 0.02;

      let penNote = "";
      let winner = home;
      let loser = away;
      if (hg === ag) {
        if (Math.random() < Math.max(0.25, Math.min(0.75, 0.5 + penDiff))) {
          winner = home;
          loser = away;
          penNote = ` (فوز ${home.club_name_ar} بركلات الترجيح)`;
        } else {
          winner = away;
          loser = home;
          penNote = ` (فوز ${away.club_name_ar} بركلات الترجيح)`;
        }
      } else if (ag > hg) {
        winner = away;
        loser = home;
      }

      const orgFeeM = Math.round(stakeM * 2 * 0.05 * 10) / 10;
      const winnerNetM = Math.round((stakeM - orgFeeM) * 10) / 10;
      const summary = `⚔️ تحدي بجائزة €${stakeM}M: ${home.club_name_ar} ${hg} - ${ag} ${away.club_name_ar}${penNote} · الفائز: ${winner.club_name_ar} (+€${winnerNetM}M بعد رسوم التنظيم 5%)!`;

      await Promise.all([
        prisma.$executeRawUnsafe(`UPDATE gcp_world_clubs SET budget_m = budget_m + $1 WHERE id = $2`, winnerNetM, winner.id),
        prisma.$executeRawUnsafe(`UPDATE gcp_world_clubs SET budget_m = budget_m - $1 WHERE id = $2`, stakeM, loser.id),
        prisma.$executeRawUnsafe(
          `UPDATE gcp_wager_challenges SET status = 'completed', home_goals = $1, away_goals = $2, winner_club_id = $3, summary = $4 WHERE id = $5`,
          hg,
          ag,
          winner.id,
          summary,
          challengeId
        ),
        prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'تحدي بجائزة ⚔️', $3, 'auction')`,
          `feed_chg_${Date.now()}`,
          worldId,
          summary
        ),
      ]);

      return res.json({ ok: true, message: summary, homeGoals: hg, awayGoals: ag, winnerClubId: winner.id });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تنفيذ التحدي" });
    }
  });

  // 7c. Upgrade online club squad OVR using online budget
  app.post("/api/gcp/worlds/:worldId/upgrade", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const boost = Number(req.body?.boost || 1) >= 3 ? 3 : 1;
      const costM = boost === 3 ? 60 : 25;

      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
        worldId,
        u.id
      );
      if (rows.length === 0) return res.status(404).json({ error: "لم تحجز نادياً في هذا السيرفر بعد" });
      const club = rows[0];
      if (Number(club.ovr) >= 99) return res.status(400).json({ error: "وصل فريقك إلى أقصى قوة ممكنة (99 OVR) 👑" });
      if (Number(club.budget_m) < costM) {
        return res.status(400).json({ error: `تحتاج €${costM}M وميزانيتك الحالية €${Math.round(club.budget_m)}M` });
      }
      const nextOvr = Math.min(99, Number(club.ovr) + boost);
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET ovr = $1, budget_m = budget_m - $2, last_active_at = NOW() WHERE id = $3`,
        nextOvr,
        costM,
        club.id
      );
      return res.json({ ok: true, message: `🚀 تم تطوير قوة ${club.club_name_ar} إلى ${nextOvr} OVR! (-€${costM}M)` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر التطوير" });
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

      if (auc.highest_bidder_id === u.id) {
        return res.status(400).json({ error: "أنت بالفعل صاحب أعلى مزايدة على هذا اللاعب!" });
      }

      const minNext = Math.round((Number(auc.current_bid_m) + 5) * 10) / 10;
      if (Number(myClub.budget_m) < 0) {
        return res.status(400).json({ error: "⛔ ناديك في حالة دين! لا يمكنك الدخول في المزادات حتى تسدد الديون." });
      }
      if (bidM < minNext) return res.status(400).json({ error: `أقل مزايدة مسموحة هي €${minNext}M` });
      if (bidM > Number(myClub.budget_m)) {
        return res.status(400).json({ error: `ميزانية ناديك (€${myClub.budget_m}M) لا تكفي!` });
      }

      let history: { bidM: number; bidderId: string; bidderName: string }[] = [];
      try {
        const parsed = auc.bid_history_json ? JSON.parse(auc.bid_history_json) : [];
        if (Array.isArray(parsed)) history = parsed;
      } catch {}
      const startingBidM =
        auc.starting_bid_m !== null && auc.starting_bid_m !== undefined
          ? Number(auc.starting_bid_m)
          : auc.highest_bidder_id
          ? Math.max(10, Math.round((Number(auc.current_bid_m) - 5) * 10) / 10)
          : Number(auc.current_bid_m);
      if (auc.highest_bidder_id) {
        history.push({
          bidM: Number(auc.current_bid_m),
          bidderId: String(auc.highest_bidder_id),
          bidderName: String(auc.highest_bidder_name || ""),
        });
        if (history.length > 25) history = history.slice(-25);
      }
      const historyJson = JSON.stringify(history);

      const msRemaining = new Date(auc.ends_at).getTime() - Date.now();
      if (msRemaining < 60_000) {
        await prisma.$executeRawUnsafe(
          `UPDATE gcp_auctions
           SET current_bid_m = $1, highest_bidder_id = $2, highest_bidder_name = $3,
               starting_bid_m = $4, bid_history_json = $5,
               ends_at = GREATEST(ends_at, NOW() + INTERVAL '2 minutes')
           WHERE id = $6`,
          bidM,
          u.id,
          `${u.displayName} (${myClub.club_name_ar})`,
          startingBidM,
          historyJson,
          auctionId
        );
      } else {
        await prisma.$executeRawUnsafe(
          `UPDATE gcp_auctions
           SET current_bid_m = $1, highest_bidder_id = $2, highest_bidder_name = $3,
               starting_bid_m = $4, bid_history_json = $5
           WHERE id = $6`,
          bidM,
          u.id,
          `${u.displayName} (${myClub.club_name_ar})`,
          startingBidM,
          historyJson,
          auctionId
        );
      }
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, $3, $4, 'auction')`,
        `feed_bid_${Date.now()}`,
        worldId,
        u.displayName,
        `🔨 مزايدة نارية! ${u.displayName} (${myClub.club_name_ar}) رفع عرض ${auc.player_name} إلى €${bidM}M!`
      );

      nextAuctionExpiryByWorld.delete(worldId);
      return res.json({ ok: true, message: `تم تسجيل مزايدتك بنجاح: €${bidM}M 🔨` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذرت المزايدة" });
    }
  });

  // 8b. Cancel / Withdraw current highest bid on an active auction
  app.post("/api/gcp/worlds/:worldId/bid/cancel", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const auctionId = String(req.body?.auctionId || "");

      const aucs: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_auctions WHERE id = $1 AND world_id = $2 AND status = 'active' AND ends_at > NOW() LIMIT 1`,
        auctionId,
        worldId
      );
      if (aucs.length === 0) return res.status(404).json({ error: "انتهى هذا المزاد بالفعل ولا يمكن إلغاء المزايدة!" });
      const auc = aucs[0];

      if (auc.highest_bidder_id !== u.id) {
        return res.status(400).json({ error: "يمكن فقط لصاحب أعلى مزايدة حالياً إلغاء عرضه!" });
      }

      let history: { bidM: number; bidderId: string; bidderName: string }[] = [];
      try {
        const parsed = auc.bid_history_json ? JSON.parse(auc.bid_history_json) : [];
        if (Array.isArray(parsed)) history = parsed;
      } catch {}

      // Pop any previous bids belonging to the same user so we roll back to another president or starting price
      while (history.length > 0 && history[history.length - 1]?.bidderId === u.id) {
        history.pop();
      }
      const prev = history.pop() || null;

      const fallbackStart =
        auc.starting_bid_m !== null && auc.starting_bid_m !== undefined
          ? Number(auc.starting_bid_m)
          : Math.max(10, Math.round((Number(auc.current_bid_m) - 5) * 10) / 10);

      const nextBidM = prev ? Number(prev.bidM) : fallbackStart;
      const nextBidderId = prev ? prev.bidderId : null;
      const nextBidderName = prev ? prev.bidderName : null;

      await prisma.$executeRawUnsafe(
        `UPDATE gcp_auctions
         SET current_bid_m = $1, highest_bidder_id = $2, highest_bidder_name = $3, bid_history_json = $4
         WHERE id = $5`,
        nextBidM,
        nextBidderId,
        nextBidderName,
        JSON.stringify(history),
        auctionId
      );

      const feedMsg = prev
        ? `↩️ سحب مزايدة! تراجع ${u.displayName} عن مزايدته على ${auc.player_name} — عاد أعلى عرض إلى ${nextBidderName} (€${nextBidM}M).`
        : `↩️ سحب مزايدة! تراجع ${u.displayName} عن مزايدته على ${auc.player_name} — عاد السعر الافتتاحي إلى €${nextBidM}M بدون مزايد.`;

      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, $3, $4, 'auction')`,
        `feed_cancel_bid_${Date.now()}`,
        worldId,
        u.displayName,
        feedMsg
      );

      nextAuctionExpiryByWorld.delete(worldId);
      return res.json({
        ok: true,
        message: prev
          ? `✅ تم إلغاء مزايدتك على ${auc.player_name} وإعادة العرض للمزايد السابق (€${nextBidM}M).`
          : `✅ تم إلغاء مزايدتك على ${auc.player_name} بنجاح وعاد المزاد إلى €${nextBidM}M.`,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إلغاء المزايدة" });
    }
  });

  // 9. World Chat
  app.get("/api/gcp/worlds/:worldId/chat", async (req: Request, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const messages: any[] = await prisma.$queryRawUnsafe(
        `SELECT id, world_id, author_name, message, kind, created_at
         FROM gcp_world_feed
         WHERE world_id = $1 AND (kind = 'chat' OR id LIKE 'chat_%')
         ORDER BY created_at DESC
         LIMIT 50`,
        worldId
      );
      return res.json({ messages });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل الدردشة" });
    }
  });

  app.post("/api/gcp/worlds/:worldId/chat", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const rawMessage = String(req.body?.message || "").trim().slice(0, 220);
      if (!rawMessage) return res.status(400).json({ error: "اكتب رسالة أولاً" });

      // Check chat mute status (Dev Moderation)
      if (!u.isDev) {
        const mRows: any[] = await prisma.$queryRawUnsafe(
          `SELECT chat_muted_until FROM gcp_users WHERE id = $1 LIMIT 1`,
          u.id
        );
        const mutedUntil = mRows[0]?.chat_muted_until ? new Date(mRows[0].chat_muted_until).getTime() : 0;
        if (mutedUntil > Date.now()) {
          const minsLeft = Math.max(1, Math.ceil((mutedUntil - Date.now()) / 60000));
          const hrsLeft = Math.ceil(minsLeft / 60);
          return res.status(403).json({
            error:
              minsLeft >= 60
                ? `🔇 أنت مكتوم من الدردشة العامة لمدة ${hrsLeft} ساعة متبقية.`
                : `🔇 أنت مكتوم من الدردشة العامة لمدة ${minsLeft} دقيقة متبقية.`,
          });
        }
      }

      // Basic UGC profanity filter (Google Play Store safety compliance)
      const bannedPattern = /\b(fuck|shit|bitch|asshole|whore|dick|pussy)\b|(كس\s*ام|شرموط|قحب|ابن\s*الكلب|يلعن\s*دين|منيوك|خول|عاهر)/gi;
      const message = rawMessage.replace(bannedPattern, "***");

      const id = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      let authorName = u.isDev ? `${u.displayName} 👑 (المطور)` : u.displayName;
      if (!u.isDev) {
        const myClubStats: any[] = await prisma.$queryRawUnsafe(
          `SELECT trophies, ucl_trophies, won FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
          worldId,
          u.id
        );
        if (myClubStats.length > 0) {
          const rk = getPresidentRank(myClubStats[0].trophies, myClubStats[0].ucl_trophies, myClubStats[0].won);
          authorName = `${u.displayName} ${rk.emoji} (${rk.title})`;
        }
      }
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, $3, $4, 'chat')`,
        id,
        worldId,
        authorName,
        message
      );
      return res.json({
        ok: true,
        entry: {
          id,
          world_id: worldId,
          author_name: authorName,
          message,
          kind: "chat",
          created_at: new Date().toISOString(),
        },
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إرسال الرسالة" });
    }
  });

  app.post("/api/gcp/worlds/:worldId/chat/report", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const feedId = String(req.body?.feedId || "").trim();
      const authorName = String(req.body?.authorName || "").trim().slice(0, 100);
      const messageText = String(req.body?.messageText || "").trim().slice(0, 240);
      const reason = String(req.body?.reason || "محتوى غير لائق").trim().slice(0, 100);
      if (!feedId) return res.status(400).json({ error: "معرّف الرسالة مطلوب" });

      const repId = `rep_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_chat_reports (id, world_id, feed_id, reporter_user_id, reported_author, message_text, reason)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        repId,
        worldId,
        feedId,
        u.id,
        authorName,
        messageText,
        reason
      );
      return res.json({ ok: true, message: "🚩 تم إرسال البلاغ لإدارة اللعبة للمراجعة. شكراً لحفاظك على احترام المجتمع!" });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إرسال البلاغ" });
    }
  });

  // 9b. Submit In-Game Bug Report, Suggestion, or Complaint (works both Online & Offline!)
  app.post("/api/gcp/feedback", async (req: Request, res: Response) => {
    try {
      const categoryRaw = String(req.body?.category || "bug").trim();
      const category = ["bug", "suggestion", "complaint", "other"].includes(categoryRaw) ? categoryRaw : "other";
      const message = String(req.body?.message || "").trim().slice(0, 600);
      if (message.length < 4) {
        return res.status(400).json({ error: "اكتب تفاصيل رسالتك أو بلاغك (4 أحرف على الأقل)." });
      }

      let userId: string | null = null;
      let userEmail: string | null = null;
      let userName = String(req.body?.userName || "").trim().slice(0, 60) || "لاعب زائر";

      const authHdr = req.headers.authorization || "";
      if (authHdr.startsWith("Bearer ")) {
        try {
          const dec = jwt.verify(authHdr.slice(7).trim(), GCP_JWT_SECRET) as GcpAuthUser;
          if (dec?.id) {
            userId = dec.id;
            userEmail = dec.email || null;
            userName = dec.displayName || userName;
          }
        } catch {}
      }

      const id = `fb_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_feedback (id, user_id, user_email, user_name, category, message, status)
         VALUES ($1, $2, $3, $4, $5, $6, 'open')`,
        id,
        userId,
        userEmail,
        userName,
        category,
        message
      );
      return res.json({
        ok: true,
        message: "📩 تم إرسال رسالتك إلى المطور بنجاح! شكراً لمساعدتنا في تطوير اللعبة ❤️",
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إرسال الرسالة" });
    }
  });

  // ================= EXCLUSIVE DEVELOPER ADMIN ROUTES (amreamre741@gmail.com ONLY) =================

  app.get("/api/gcp/admin/feedback", requireGcpAuth, requireGcpDev, async (_req: GcpAuthedRequest, res: Response) => {
    try {
      const [feedback, chatReports] = await Promise.all([
        prisma.$queryRawUnsafe<any[]>(
          `SELECT * FROM gcp_feedback ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, created_at DESC LIMIT 100`
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT * FROM gcp_chat_reports ORDER BY created_at DESC LIMIT 50`
        ),
      ]);
      return res.json({ ok: true, feedback, chatReports });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل البريد" });
    }
  });

  app.post("/api/gcp/admin/feedback/:feedbackId", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const feedbackId = String(req.params.feedbackId);
      const action = req.body?.action === "delete" ? "delete" : "resolve";
      if (action === "delete") {
        await prisma.$executeRawUnsafe(`DELETE FROM gcp_feedback WHERE id = $1`, feedbackId);
        return res.json({ ok: true, message: "تم حذف الرسالة بنجاح 🗑️" });
      }
      await prisma.$executeRawUnsafe(`UPDATE gcp_feedback SET status = 'resolved' WHERE id = $1`, feedbackId);
      return res.json({ ok: true, message: "تم تعليم الرسالة كمُعالَجة ✅" });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحديث الرسالة" });
    }
  });

  app.get("/api/gcp/admin/stats", requireGcpAuth, requireGcpDev, async (_req: GcpAuthedRequest, res: Response) => {
    try {
      const usersCount: any[] = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS c FROM gcp_users`);
      const activeTodayCount: any[] = await prisma.$queryRawUnsafe(
        `SELECT COUNT(*)::int AS c FROM gcp_users WHERE last_seen_at >= NOW() - INTERVAL '24 hours'`
      );
      const worldsCount: any[] = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS c FROM gcp_worlds`);
      const clubsCount: any[] = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS c FROM gcp_world_clubs WHERE is_ai = FALSE`);
      const recentUsers: any[] = await prisma.$queryRawUnsafe(
        `SELECT email, display_name, last_seen_at FROM gcp_users ORDER BY last_seen_at DESC LIMIT 15`
      );
      return res.json({
        ok: true,
        stats: {
          users: usersCount[0]?.c || 0,
          activeToday: activeTodayCount[0]?.c || 0,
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
      const maxSeasons = Math.max(5, Math.min(50, Number(req.body?.maxSeasons || 15)));
      const seasonDays = Math.max(1, Math.min(14, Number(req.body?.seasonDays || 3)));
      const roundIntervalMin = Math.max(15, Math.round((seasonDays * 24 * 60) / 38));
      const id = `world_${Date.now().toString(36)}`;

      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_worlds (id, name, max_players, max_seasons, season_days, current_season, current_round, status, next_round_at, schema_version)
         VALUES ($1, $2, $3, $4, $5, 1, 1, 'open', NOW() + ($6 * INTERVAL '1 minute'), $7)`,
        id,
        name,
        maxPlayers,
        maxSeasons,
        seasonDays,
        roundIntervalMin,
        WORLD_SCHEMA_VERSION
      );
      await ensureWorldLeagueSeeded(prisma, id);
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
      const playerName = String(req.body?.playerName || "Lionel Messi").trim();
      const position = String(req.body?.position || "FWD");
      const exactRole = req.body?.role ? String(req.body.role).trim() : null;
      const ovr = Math.max(70, Math.min(99, Number(req.body?.ovr || 96)));
      const age = Math.max(16, Math.min(40, Number(req.body?.age || 23)));
      const rawTrait = req.body?.mythicTrait;
      const mythicTrait = rawTrait && String(rawTrait).trim() && String(rawTrait) !== "none" ? String(rawTrait).trim() : null;
      const startBidM = Math.max(5, Number(req.body?.startBidM || 120));
      const durationMin = Math.max(5, Math.min(1440, Number(req.body?.durationMin || 60)));
      const endsAt = new Date(Date.now() + durationMin * 60 * 1000).toISOString();
      const id = `auc_${Date.now().toString(36)}`;

      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_auctions (id, world_id, player_name, position, exact_role, ovr, age, mythic_trait, current_bid_m, ends_at, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz, 'active')`,
        id,
        worldId,
        playerName,
        position,
        exactRole,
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
        mythicTrait
          ? `🚨 مزاد أسطوري مفاجئ! نزل ${playerName} (${ovr} OVR 👑${exactRole ? ` · ${exactRole}` : ""}) بسعر افتتاحي €${startBidM}M لمدة ${durationMin} دقيقة!`
          : `🔨 مزاد نجم جديد! نزل ${playerName} (${ovr} OVR ⭐${exactRole ? ` · ${exactRole}` : ""}) بسعر افتتاحي €${startBidM}M لمدة ${durationMin} دقيقة!`
      );
      nextAuctionExpiryByWorld.delete(worldId);
      return res.json({ ok: true, message: `تم إطلاق مزاد ${playerName} بنجاح! 🔨` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إطلاق المزاد" });
    }
  });

  // Dev: Official Server Announcement (posts into Server News)
  app.post("/api/gcp/admin/worlds/:worldId/announce", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const message = String(req.body?.message || "").trim().slice(0, 320);
      if (!message) return res.status(400).json({ error: "اكتب نص الإعلان أولاً" });
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, '📢 إعلان رسمي من المطور 👑', $3, 'admin')`,
        `ann_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        worldId,
        message
      );
      return res.json({ ok: true, message: "تم نشر الإعلان الرسمي في أخبار السيرفر! 📢" });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر نشر الإعلان" });
    }
  });

  // Dev: Gift bonus budget to ALL human presidents in a world
  app.post("/api/gcp/admin/worlds/:worldId/gift-all", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const amountM = Math.max(5, Math.min(500, Math.round(Number(req.body?.amountM || 25))));
      const updated = await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET budget_m = budget_m + $1 WHERE world_id = $2 AND is_ai = FALSE AND user_id IS NOT NULL`,
        amountM,
        worldId
      );
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, '🎁 هدية المطور 👑', $3, 'admin')`,
        `gift_${Date.now()}`,
        worldId,
        `🎉 وزّع المطور مكافأة جماعية بقيمة +€${amountM}M على جميع رؤساء الأندية في السيرفر! استعدوا للمزاد القادم 🔥`
      );
      return res.json({ ok: true, message: `🎁 تم توزيع +€${amountM}M على جميع الرؤساء (${updated} نادٍ) بنجاح!` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر توزيع المكافأة" });
    }
  });

  // Dev: Delete a single auction player from a world
  app.delete("/api/gcp/admin/worlds/:worldId/auctions/:auctionId", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const auctionId = String(req.params.auctionId);
      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT player_name FROM gcp_auctions WHERE id = $1 AND world_id = $2 LIMIT 1`,
        auctionId,
        worldId
      );
      if (rows.length === 0) return res.status(404).json({ error: "اللاعب غير موجود في المزاد" });
      await prisma.$executeRawUnsafe(
        `DELETE FROM gcp_auctions WHERE id = $1 AND world_id = $2`,
        auctionId,
        worldId
      );
      nextAuctionExpiryByWorld.delete(worldId);
      return res.json({ ok: true, message: `تم حذف ${rows[0].player_name} من المزاد بنجاح 🗑️` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر حذف اللاعب من المزاد" });
    }
  });

  // Dev: Clear all active auctions in a world
  app.delete("/api/gcp/admin/worlds/:worldId/auctions", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      await prisma.$executeRawUnsafe(
        `DELETE FROM gcp_auctions WHERE world_id = $1 AND status = 'active'`,
        worldId
      );
      nextAuctionExpiryByWorld.delete(worldId);
      return res.json({ ok: true, message: "تم حذف جميع اللاعبين من المزاد بنجاح 🧹" });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر حذف المزادات" });
    }
  });

  app.post("/api/gcp/admin/worlds/:worldId/tick", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const out = await simulateOneWorldRound(prisma, worldId);
      return res.json({
        ok: true,
        currentSeason: out.season,
        currentRound: out.round,
        message: `⚽ تمت محاكاة الجولة بالمباريات الحقيقية! الآن: موسم ${out.season} · جولة ${out.round}/38`,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تسريع الجولة" });
    }
  });

  // 10. Dev: List all registered users with club counts, ban & chat mute status
  app.get("/api/gcp/admin/users", requireGcpAuth, requireGcpDev, async (_req: GcpAuthedRequest, res: Response) => {
    try {
      const users: any[] = await prisma.$queryRawUnsafe(`
        SELECT u.id, u.email, u.display_name, u.is_dev, u.is_banned, u.chat_muted_until, u.created_at, u.last_seen_at,
          (SELECT COUNT(*)::int FROM gcp_world_clubs wc WHERE wc.user_id = u.id) AS clubs_count,
          (SELECT wc.club_name_ar FROM gcp_world_clubs wc WHERE wc.user_id = u.id ORDER BY wc.last_active_at DESC LIMIT 1) AS club_name_ar,
          (SELECT wc.ovr FROM gcp_world_clubs wc WHERE wc.user_id = u.id ORDER BY wc.last_active_at DESC LIMIT 1) AS club_ovr,
          (SELECT wc.budget_m FROM gcp_world_clubs wc WHERE wc.user_id = u.id ORDER BY wc.last_active_at DESC LIMIT 1) AS club_budget_m
        FROM gcp_users u
        ORDER BY u.last_seen_at DESC
        LIMIT 150
      `);
      return res.json({ ok: true, users });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل قائمة اللاعبين" });
    }
  });

  // 10b. Dev: Gift bonus budget to a specific user's club(s)
  app.post("/api/gcp/admin/users/:userId/gift", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const userId = String(req.params.userId);
      const amountM = Math.max(5, Math.min(500, Math.round(Number(req.body?.amountM || 50))));
      const uRows: any[] = await prisma.$queryRawUnsafe(`SELECT display_name FROM gcp_users WHERE id = $1 LIMIT 1`, userId);
      if (uRows.length === 0) return res.status(404).json({ error: "المستخدم غير موجود" });
      const updated = await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET budget_m = budget_m + $1 WHERE user_id = $2`,
        amountM,
        userId
      );
      if (!updated) {
        return res.status(400).json({ error: "هذا اللاعب لم يحجز نادياً بعد في أي سيرفر" });
      }
      return res.json({ ok: true, message: `🎁 تم إرسال +€${amountM}M كهدية إلى ${uRows[0].display_name}!` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إرسال الهدية" });
    }
  });

  // 10c. Dev: Adjust a specific user's club budget (+/-)
  app.post("/api/gcp/admin/users/:userId/adjust-budget", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const userId = String(req.params.userId);
      const rawDelta = Math.round(Number(req.body?.deltaM || 0));
      const deltaM = Math.max(-500, Math.min(500, rawDelta));
      if (!deltaM) return res.status(400).json({ error: "أدخل مبلغاً غير صفري" });
      const uRows: any[] = await prisma.$queryRawUnsafe(`SELECT display_name FROM gcp_users WHERE id = $1 LIMIT 1`, userId);
      if (uRows.length === 0) return res.status(404).json({ error: "المستخدم غير موجود" });
      const updated = await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET budget_m = budget_m + $1 WHERE user_id = $2`,
        deltaM,
        userId
      );
      if (!updated) {
        return res.status(400).json({ error: "هذا اللاعب لم يحجز نادياً بعد في أي سيرفر" });
      }
      return res.json({
        ok: true,
        message:
          deltaM > 0
            ? `💰 تم إضافة +€${deltaM}M إلى ميزانية ${uRows[0].display_name}!`
            : `💸 تم خصم €${Math.abs(deltaM)}M من ميزانية ${uRows[0].display_name}.`,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تعديل الميزانية" });
    }
  });

  // 10d. Dev: Release a user's claimed club back to AI (frees club for new players)
  app.post("/api/gcp/admin/users/:userId/release-club", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const userId = String(req.params.userId);
      const uRows: any[] = await prisma.$queryRawUnsafe(`SELECT email, display_name FROM gcp_users WHERE id = $1 LIMIT 1`, userId);
      if (uRows.length === 0) return res.status(404).json({ error: "المستخدم غير موجود" });
      if (uRows[0].email.toLowerCase() === DEV_EMAIL) {
        return res.status(400).json({ error: "لا يمكن تحرير نادي المطور الرئيسي 👑" });
      }
      const clubs: any[] = await prisma.$queryRawUnsafe(
        `SELECT id, world_id, club_name_ar FROM gcp_world_clubs WHERE user_id = $1`,
        userId
      );
      if (clubs.length === 0) {
        return res.status(400).json({ error: "هذا اللاعب لا يملك أي نادٍ محجوز حالياً" });
      }
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_p2p_offers WHERE from_user_id = $1 OR to_user_id = $1`, userId);
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_p2p_listings WHERE seller_user_id = $1`, userId);
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs
         SET user_id = NULL, is_ai = TRUE
         WHERE user_id = $1`,
        userId
      );
      for (const cl of clubs) {
        const fid = `rel_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
        await prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, '👑 إدارة السيرفر', $3, 'admin')`,
          fid,
          cl.world_id,
          `🔓 أصبح نادي ${cl.club_name_ar} متاحاً الآن للحجز من قبل الرؤساء الجدد!`
        );
      }
      return res.json({
        ok: true,
        message: `🔓 تم تحرير نادي ${clubs[0].club_name_ar} من ${uRows[0].display_name} وإتاحته للاعبين الجدد!`,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحرير النادي" });
    }
  });

  // 10e. Dev: Mute or Unmute a user in Global Chat
  app.post("/api/gcp/admin/users/:userId/mute", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const userId = String(req.params.userId);
      const hours = Math.max(0, Math.min(720, Math.round(Number(req.body?.hours ?? 24))));
      const rows: any[] = await prisma.$queryRawUnsafe(`SELECT email, display_name FROM gcp_users WHERE id = $1 LIMIT 1`, userId);
      if (rows.length === 0) return res.status(404).json({ error: "المستخدم غير موجود" });
      if (rows[0].email.toLowerCase() === DEV_EMAIL) {
        return res.status(400).json({ error: "لا يمكن كتم حساب المطور الرئيسي 👑" });
      }
      if (hours === 0) {
        await prisma.$executeRawUnsafe(`UPDATE gcp_users SET chat_muted_until = NULL WHERE id = $1`, userId);
        return res.json({ ok: true, message: `🔊 تم فك كتم الدردشة عن ${rows[0].display_name}!` });
      }
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_users SET chat_muted_until = NOW() + ($1 || ' hours')::INTERVAL WHERE id = $2`,
        String(hours),
        userId
      );
      return res.json({ ok: true, message: `🔇 تم كتم ${rows[0].display_name} من الدردشة العامة لمدة ${hours} ساعة.` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحديث حالة الكتم" });
    }
  });

  // 10f. Dev: Delete an abusive chat message from world feed & resolve related reports
  app.delete("/api/gcp/admin/worlds/:worldId/feed/:feedId", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const feedId = String(req.params.feedId);
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_world_feed WHERE id = $1 AND world_id = $2`, feedId, worldId);
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_chat_reports SET status = 'resolved' WHERE feed_id = $1`,
        feedId
      );
      return res.json({ ok: true, message: "🗑️ تم حذف الرسالة من الدردشة العامة وإغلاق البلاغ!" });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر حذف الرسالة" });
    }
  });

  // 10g. Dev: Server Event Drop — Mass Gift to ALL real human presidents in a world
  app.post("/api/gcp/admin/worlds/:worldId/mass-gift", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const amountM = Math.max(5, Math.min(500, Math.round(Number(req.body?.amountM || 25))));
      const reason = String(req.body?.reason || "").trim().slice(0, 120);
      const updated = await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET budget_m = budget_m + $1 WHERE world_id = $2 AND is_ai = FALSE AND user_id IS NOT NULL`,
        amountM,
        worldId
      );
      const fid = `ev_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      const newsTxt = reason
        ? `🎁 هدية جماعية من المطور! تم توزيع +€${amountM}M لجميع الرؤساء الحقيقيين (${reason})!`
        : `🎁 هدية جماعية من المطور! تم توزيع +€${amountM}M لجميع الرؤساء الحقيقيين في السيرفر!`;
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, '👑 المطور الرسمي', $3, 'admin')`,
        fid,
        worldId,
        newsTxt
      );
      return res.json({
        ok: true,
        count: Number(updated || 0),
        amountM,
        message: `🎁 تم توزيع +€${amountM}M على ${Number(updated || 0)} رئيساً حقيقياً ونشر الإعلان في السيرفر!`,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر توزيع الهدية الجماعية" });
    }
  });

  // 10h. Dev: Live Economy & Auto-Auction Radar for a World
  app.get("/api/gcp/admin/worlds/:worldId/radar", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const [clubs, activeAucs, latestAuto, listings, challenges, freeAgents] = await Promise.all([
        prisma.$queryRawUnsafe<any[]>(
          `SELECT id, club_name_ar, budget_m, is_ai, user_id, squad_json FROM gcp_world_clubs WHERE world_id = $1`,
          worldId
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT COUNT(*)::int AS c FROM gcp_auctions WHERE world_id = $1 AND status = 'active' AND ends_at > NOW()`,
          worldId
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT created_at FROM gcp_auctions WHERE world_id = $1 AND id LIKE 'auto_%' ORDER BY created_at DESC LIMIT 1`,
          worldId
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT COUNT(*)::int AS c FROM gcp_p2p_listings WHERE world_id = $1 AND status = 'active'`,
          worldId
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT COUNT(*)::int AS c FROM gcp_wager_challenges WHERE world_id = $1 AND status = 'pending'`,
          worldId
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT player_json FROM gcp_free_agents WHERE world_id = $1`,
          worldId
        ),
      ]);

      const humanClubs = (clubs as any[]).filter((c: any) => !c.is_ai && c.user_id);
      const budgets: number[] = humanClubs.map((c: any) => Number(c.budget_m || 0));
      const avgBudgetM = budgets.length > 0 ? Math.round((budgets.reduce((s: number, b: number) => s + b, 0) / budgets.length) * 10) / 10 : 0;
      const inDebtCount = budgets.filter((b: number) => b < 0).length;
      let richest = humanClubs[0] || null;
      for (const hc of humanClubs) {
        if (!richest || Number(hc.budget_m || 0) > Number(richest.budget_m || 0)) richest = hc;
      }

      const ownedLegends = new Set<string>();
      for (const c of clubs) {
        if (!c.squad_json) continue;
        try {
          const sq = JSON.parse(c.squad_json);
          if (Array.isArray(sq)) {
            for (const p of sq) {
              if (p?.mythicTrait && p?.name) ownedLegends.add(normalizeLegendName(p.name));
            }
          }
        } catch {}
      }
      for (const fa of freeAgents) {
        try {
          const p = JSON.parse(fa.player_json);
          if (p?.mythicTrait && p?.name) ownedLegends.add(normalizeLegendName(p.name));
        } catch {}
      }

      const lastAutoTs = latestAuto[0]?.created_at ? new Date(latestAuto[0].created_at).getTime() : 0;
      const nextAutoAuctionInMin = lastAutoTs
        ? Math.max(0, Math.ceil((lastAutoTs + 2 * 60 * 60 * 1000 - Date.now()) / 60000))
        : 0;

      return res.json({
        ok: true,
        radar: {
          humanClubsCount: humanClubs.length,
          avgBudgetM,
          maxBudgetM: richest ? Math.round(Number(richest.budget_m || 0)) : 0,
          richestClubName: richest ? richest.club_name_ar : "-",
          inDebtCount,
          ownedLegendsCount: ownedLegends.size,
          totalLegendsPool: AUTO_AUCTION_LEGENDS.length,
          activeAuctionsCount: Number(activeAucs[0]?.c || 0),
          nextAutoAuctionInMin,
          activeListingsCount: Number(listings[0]?.c || 0),
          pendingChallengesCount: Number(challenges[0]?.c || 0),
        },
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل رادار الاقتصاد" });
    }
  });

  // 10i. Public: President Profile, Live Achievement Badges & Head-to-Head (H2H)
  app.get("/api/gcp/worlds/:worldId/presidents/:targetId/profile", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const rawTarget = decodeURIComponent(String(req.params.targetId || "")).trim();
      const cleanedTarget = rawTarget
        .replace(/\s*\([^)]*\)/g, "")
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
        .trim();
      const targetId = cleanedTarget || rawTarget;

      const targetRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT c.*, u.display_name AS owner_name, u.is_dev AS owner_is_dev
         FROM gcp_world_clubs c
         LEFT JOIN gcp_users u ON u.id = c.user_id
         WHERE c.world_id = $1
           AND (
             c.id = $2 OR c.club_id = $2 OR c.user_id = $2
             OR LOWER(COALESCE(u.display_name, '')) = LOWER($2)
             OR LOWER(COALESCE(u.display_name, '')) = LOWER($3)
           )
         LIMIT 1`,
        worldId,
        rawTarget,
        targetId
      );
      if (targetRows.length === 0) {
        return res.status(404).json({ error: "لم يتم العثور على ملف هذا الرئيس في السيرفر" });
      }
      const c = targetRows[0];

      const [leaguePeers, myClubRows, wagerRows, hofRows] = await Promise.all([
        prisma.$queryRawUnsafe<any[]>(
          `SELECT id FROM gcp_world_clubs
           WHERE world_id = $1 AND league_id = $2
           ORDER BY points DESC, (gf - ga) DESC, gf DESC, ovr DESC`,
          worldId,
          c.league_id
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT id FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
          worldId,
          u.id
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT from_club_id, to_club_id, stake_m, home_goals, away_goals, winner_club_id
           FROM gcp_wager_challenges
           WHERE world_id = $1 AND status = 'completed'
             AND (from_club_id = $2 OR to_club_id = $2)`,
          worldId,
          c.id
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT ucl_champion_club, presidents_cup_winner, league_champions_json
           FROM gcp_hall_of_fame WHERE world_id = $1`,
          worldId
        ),
      ]);

      const rankIdx = (leaguePeers as any[]).findIndex((r: any) => r.id === c.id);
      const leagueRank = rankIdx >= 0 ? rankIdx + 1 : 0;

      // Challenge stats
      let chWon = 0;
      let chLost = 0;
      let chNetM = 0;
      for (const w of wagerRows) {
        const stake = Number(w.stake_m || 0);
        if (w.winner_club_id === c.id) {
          chWon++;
          chNetM += stake;
        } else if (w.winner_club_id) {
          chLost++;
          chNetM -= stake;
        }
      }

      // Hall of Fame trophies count
      let hofTitles = 0;
      for (const h of hofRows) {
        if (h.ucl_champion_club === c.club_name_ar) hofTitles++;
        if (h.presidents_cup_winner === c.club_name_ar) hofTitles++;
        if (h.league_champions_json) {
          try {
            const lc = JSON.parse(h.league_champions_json);
            if (Array.isArray(lc) && lc.some((x: any) => x?.club === c.club_name_ar || x?.clubName === c.club_name_ar)) {
              hofTitles++;
            }
          } catch {}
        }
      }
      const totalTrophies = Math.max(Number(c.trophies || 0) + Number(c.ucl_trophies || 0), hofTitles);

      // Head-to-Head vs current user's club
      const myClubId = myClubRows[0]?.id || null;
      let h2h: { myWins: number; draws: number; theirWins: number; total: number } | null = null;
      if (myClubId && myClubId !== c.id) {
        const fxRows: any[] = await prisma.$queryRawUnsafe(
          `SELECT home_club_id, away_club_id, home_goals, away_goals
           FROM gcp_world_fixtures
           WHERE world_id = $1 AND played = TRUE
             AND ((home_club_id = $2 AND away_club_id = $3) OR (home_club_id = $3 AND away_club_id = $2))`,
          worldId,
          myClubId,
          c.id
        );
        let myWins = 0;
        let draws = 0;
        let theirWins = 0;
        for (const f of fxRows) {
          const hg = Number(f.home_goals || 0);
          const ag = Number(f.away_goals || 0);
          if (hg === ag) draws++;
          else if ((f.home_club_id === myClubId && hg > ag) || (f.away_club_id === myClubId && ag > hg)) myWins++;
          else theirWins++;
        }
        for (const w of wagerRows) {
          if ((w.from_club_id === myClubId && w.to_club_id === c.id) || (w.to_club_id === myClubId && w.from_club_id === c.id)) {
            if (!w.winner_club_id) draws++;
            else if (w.winner_club_id === myClubId) myWins++;
            else theirWins++;
          }
        }
        h2h = { myWins, draws, theirWins, total: myWins + draws + theirWins };
      }

      // Squad stars & legends count
      let squad: any[] = [];
      try {
        const parsed = c.squad_json ? JSON.parse(c.squad_json) : [];
        if (Array.isArray(parsed)) squad = parsed;
      } catch {}
      const legendsCount = squad.filter((p) => Boolean(p?.mythicTrait)).length;
      const topPlayers = [...squad]
        .sort((a, b) => Number(b?.ovr || 0) - Number(a?.ovr || 0))
        .slice(0, 3);

      // Compute dynamic Live Achievement Badges
      const koCupRows: any[] = await prisma.$queryRawUnsafe<any[]>(
        `SELECT COUNT(*)::int AS c FROM gcp_knockout_cups WHERE world_id = $1 AND status = 'completed' AND champion_club_id = $2`,
        worldId,
        c.id
      ).catch(() => [{ c: 0 }]);
      const koTitles = Number(koCupRows[0]?.c || 0);

      const badges: { id: string; icon: string; labelAr: string; labelEn: string; color: string }[] = [];
      if (c.owner_is_dev) {
        badges.push({ id: "dev", icon: "👑", labelAr: "المطور الرسمي", labelEn: "Official Dev", color: "#F5C451" });
      }
      if (koTitles >= 1) {
        badges.push({ id: "kocup", icon: "🥇", labelAr: `بطل الكأس السريع (${koTitles})`, labelEn: `Knockout Champ (${koTitles})`, color: "#F43F5E" });
      }
      if (leagueRank === 1 && Number(c.played || 0) >= 1) {
        badges.push({ id: "leader", icon: "⚡", labelAr: "متصدر الدوري", labelEn: "League Leader", color: "#38BDF8" });
      }
      if (totalTrophies >= 3) {
        badges.push({ id: "dynasty", icon: "🏆", labelAr: `إمبراطور البطولات (${totalTrophies})`, labelEn: `Trophy Emperor (${totalTrophies})`, color: "#F59E0B" });
      } else if (totalTrophies >= 1) {
        badges.push({ id: "champ", icon: "🏆", labelAr: `بطل متوّج (${totalTrophies})`, labelEn: `Champion (${totalTrophies})`, color: "#FBBF24" });
      }
      if (legendsCount >= 2) {
        badges.push({ id: "legends", icon: "🌟", labelAr: `صائد الأساطير (${legendsCount})`, labelEn: `Legend Hunter (${legendsCount})`, color: "#A855F7" });
      } else if (legendsCount === 1) {
        badges.push({ id: "legend1", icon: "✨", labelAr: "مالك أسطورة", labelEn: "Legend Owner", color: "#C084FC" });
      }
      if (chWon >= 3) {
        badges.push({ id: "wager", icon: "💸", labelAr: `ملك الرهانات (${chWon})`, labelEn: `Wager King (${chWon})`, color: "#10B981" });
      }
      if (Number(c.gf || 0) >= 20) {
        badges.push({ id: "attack", icon: "🔥", labelAr: "هجوم ناري", labelEn: "Lethal Attack", color: "#F97316" });
      }
      if (Number(c.played || 0) >= 6 && Number(c.ga || 0) <= Math.floor(Number(c.played || 0) * 0.8)) {
        badges.push({ id: "wall", icon: "🛡️", labelAr: "جدار فولاذي", labelEn: "Iron Wall", color: "#60A5FA" });
      }
      if (Number(c.budget_m || 0) >= 250) {
        badges.push({ id: "tycoon", icon: "💰", labelAr: "ملياردير", labelEn: "Tycoon", color: "#34D399" });
      }

      return res.json({
        ok: true,
        profile: {
          rowId: c.id,
          clubId: c.club_id,
          userId: c.user_id || null,
          ownerName: c.is_ai ? "AI" : c.owner_name || "President",
          clubNameAr: c.club_name_ar,
          leagueId: c.league_id,
          ovr: Number(c.ovr || 80),
          budgetM: Math.round(Number(c.budget_m || 0) * 10) / 10,
          formation: c.formation || "4-3-3",
          playStyle: c.play_style || "متوازن",
          isAi: Boolean(c.is_ai),
          isDev: Boolean(c.owner_is_dev),
          lastActiveAt: c.last_active_at,
          seasonStats: {
            rank: leagueRank,
            points: Number(c.points || 0),
            played: Number(c.played || 0),
            won: Number(c.won || 0),
            drawn: Number(c.drawn || 0),
            lost: Number(c.lost || 0),
            gf: Number(c.gf || 0),
            ga: Number(c.ga || 0),
            trophies: totalTrophies,
            uclTrophies: Number(c.ucl_trophies || 0),
          },
          challengeStats: {
            played: wagerRows.length,
            won: chWon,
            lost: chLost,
            netProfitM: Math.round(chNetM * 10) / 10,
          },
          h2h,
          legendsCount,
          topPlayers,
          badges,
        },
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل ملف الرئيس" });
    }
  });

  // 10j. Live Knockout Cup (Humans-only Fast Tournament — 4 real presidents, €15M entry, winner takes all €60M + Trophy!)
  const ensureOpenKnockoutCup = async (worldId: string) => {
    const openRows: any[] = await prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM gcp_knockout_cups WHERE world_id = $1 AND status = 'open' ORDER BY created_at DESC LIMIT 1`,
      worldId
    );
    if (openRows.length > 0) return openRows[0];
    const countRows: any[] = await prisma.$queryRawUnsafe<any[]>(
      `SELECT COALESCE(MAX(cup_number), 0)::int AS mx FROM gcp_knockout_cups WHERE world_id = $1`,
      worldId
    );
    const nextNum = Number(countRows[0]?.mx || 0) + 1;
    const cupId = `kcup_${worldId}_${nextNum}_${Date.now()}`;
    await prisma.$executeRawUnsafe(
      `INSERT INTO gcp_knockout_cups (id, world_id, cup_number, entry_fee_m, max_players, prize_pool_m, status, participants_json, bracket_json)
       VALUES ($1, $2, $3, 15, 4, 0, 'open', '[]', '[]')`,
      cupId,
      worldId,
      nextNum
    );
    const created: any[] = await prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM gcp_knockout_cups WHERE id = $1 LIMIT 1`,
      cupId
    );
    return created[0];
  };

  app.get("/api/gcp/worlds/:worldId/knockout", async (req: Request, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const activeCup = await ensureOpenKnockoutCup(worldId);
      const history: any[] = await prisma.$queryRawUnsafe<any[]>(
        `SELECT * FROM gcp_knockout_cups WHERE world_id = $1 AND status = 'completed' ORDER BY completed_at DESC LIMIT 8`,
        worldId
      );
      return res.json({ ok: true, activeCup, history });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل كأس النخبة السريع" });
    }
  });

  app.post("/api/gcp/worlds/:worldId/knockout/join", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const clubRows: any[] = await prisma.$queryRawUnsafe<any[]>(
        `SELECT id, club_id, club_name_ar, ovr, budget_m, play_style FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
        worldId,
        u.id
      );
      if (clubRows.length === 0) {
        return res.status(400).json({ error: "يجب حجز نادٍ في هذا السيرفر أولاً قبل التسجيل في كأس النخبة!" });
      }
      const myClub = clubRows[0];
      const cup = await ensureOpenKnockoutCup(worldId);
      const entryFee = Number(cup.entry_fee_m || 15);
      const maxPlayers = Number(cup.max_players || 4);

      let participants: any[] = [];
      try {
        const parsed = JSON.parse(cup.participants_json || "[]");
        if (Array.isArray(parsed)) participants = parsed;
      } catch {}

      if (participants.some((p: any) => p.userId === u.id)) {
        return res.status(400).json({ error: "أنت مسجّل بالفعل في هذه النسخة من كأس النخبة السريع!" });
      }
      if (Number(myClub.budget_m || 0) < entryFee) {
        return res.status(400).json({ error: `ميزانية ناديك (€${Math.round(Number(myClub.budget_m || 0))}M) لا تكفي رسوم الدخول (€${entryFee}M)!` });
      }

      // Deduct entry fee and register participant
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET budget_m = budget_m - $1, last_active_at = NOW() WHERE id = $2`,
        entryFee,
        myClub.id
      );
      participants.push({
        userId: u.id,
        ownerName: u.displayName,
        clubRowId: myClub.id,
        clubId: myClub.club_id,
        clubNameAr: myClub.club_name_ar,
        ovr: Number(myClub.ovr || 80),
        playStyle: myClub.play_style || "متوازن",
      });
      const newPool = Math.round((Number(cup.prize_pool_m || 0) + entryFee) * 10) / 10;

      if (participants.length < maxPlayers) {
        await prisma.$executeRawUnsafe(
          `UPDATE gcp_knockout_cups SET participants_json = $1, prize_pool_m = $2 WHERE id = $3`,
          JSON.stringify(participants),
          newPool,
          cup.id
        );
        return res.json({
          ok: true,
          completed: false,
          message: `🎟️ تم تسجيل ${myClub.club_name_ar} في كأس النخبة #${cup.cup_number} (${participants.length}/${maxPlayers})!`,
        });
      }

      // Full bracket reached! Fetch live squads & Starting XI for all 4 participants and simulate Semi-Finals + Final
      const clubRowIds = participants.map((p: any) => String(p.clubRowId));
      const fullClubs: any[] = await prisma.$queryRawUnsafe<any[]>(
        `SELECT id, ovr, play_style, squad_json, starting_xi_json FROM gcp_world_clubs WHERE id = ANY($1::text[])`,
        clubRowIds
      );
      const clubDataMap = new Map<string, any>(fullClubs.map((fc: any) => [String(fc.id), fc]));

      const shuffled = [...participants].sort(() => Math.random() - 0.5);
      const simKoMatch = (stage: string, a: any, b: any) => {
        const clubA = clubDataMap.get(String(a.clubRowId)) || { ovr: a.ovr, play_style: a.playStyle };
        const clubB = clubDataMap.get(String(b.clubRowId)) || { ovr: b.ovr, play_style: b.playStyle };
        const { hg: ga, ag: gb, etNote } = simulateTacticalOnlineScore(clubA, clubB, undefined, {
          neutralVenue: true,
          knockout: true,
        });
        const winner = ga > gb ? a : b;
        return {
          stage,
          homeClub: a.clubNameAr,
          homeOwner: a.ownerName,
          awayClub: b.clubNameAr,
          awayOwner: b.ownerName,
          homeGoals: ga,
          awayGoals: gb,
          winnerClub: winner.clubNameAr,
          winnerOwner: winner.ownerName,
          winnerObj: winner,
          note: etNote ? " (وقت إضافي)" : "",
        };
      };

      const sf1 = simKoMatch("نصف النهائي 1", shuffled[0], shuffled[1]);
      const sf2 = simKoMatch("نصف النهائي 2", shuffled[2], shuffled[3]);
      const fin = simKoMatch("النهائي 🏆", sf1.winnerObj, sf2.winnerObj);
      const champ = fin.winnerObj;

      const bracket = [
        { stage: sf1.stage, homeClub: sf1.homeClub, homeOwner: sf1.homeOwner, awayClub: sf1.awayClub, awayOwner: sf1.awayOwner, homeGoals: sf1.homeGoals, awayGoals: sf1.awayGoals, winnerClub: sf1.winnerClub, note: sf1.note },
        { stage: sf2.stage, homeClub: sf2.homeClub, homeOwner: sf2.homeOwner, awayClub: sf2.awayClub, awayOwner: sf2.awayOwner, homeGoals: sf2.homeGoals, awayGoals: sf2.awayGoals, winnerClub: sf2.winnerClub, note: sf2.note },
        { stage: fin.stage, homeClub: fin.homeClub, homeOwner: fin.homeOwner, awayClub: fin.awayClub, awayOwner: fin.awayOwner, homeGoals: fin.homeGoals, awayGoals: fin.awayGoals, winnerClub: fin.winnerClub, note: fin.note },
      ];

      await prisma.$executeRawUnsafe(
        `UPDATE gcp_knockout_cups
         SET status = 'completed', participants_json = $1, prize_pool_m = $2, bracket_json = $3,
             champion_club_id = $4, champion_user_id = $5, champion_club_name = $6, champion_owner_name = $7,
             completed_at = NOW()
         WHERE id = $8`,
        JSON.stringify(participants),
        newPool,
        JSON.stringify(bracket),
        champ.clubRowId,
        champ.userId,
        champ.clubNameAr,
        champ.ownerName,
        cup.id
      );

      // Award champion prize pool + trophy
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET budget_m = budget_m + $1, trophies = trophies + 1 WHERE id = $2`,
        newPool,
        champ.clubRowId
      );

      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, '🏆 كأس النخبة السريع', $3, 'admin')`,
        `kcup_win_${Date.now()}`,
        worldId,
        `🏆🔥 تُوّج ${champ.ownerName} (${champ.clubNameAr}) بطلاً لكأس النخبة السريع #${cup.cup_number} بعد فوزه في النهائي ${fin.homeGoals}-${fin.awayGoals} وحصد الجائزة الكبرى +€${newPool}M!`
      );

      // Immediately open the next edition
      await ensureOpenKnockoutCup(worldId);

      return res.json({
        ok: true,
        completed: true,
        champion: champ.clubNameAr,
        prizeM: newPool,
        message: `🏆 انطلقت البطولة فوراً! تُوّج ${champ.clubNameAr} (${champ.ownerName}) بطلاً لكأس النخبة #${cup.cup_number} وربح €${newPool}M!`,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر التسجيل في كأس النخبة" });
    }
  });

  app.post("/api/gcp/worlds/:worldId/knockout/leave", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const cup = await ensureOpenKnockoutCup(worldId);
      let participants: any[] = [];
      try {
        const parsed = JSON.parse(cup.participants_json || "[]");
        if (Array.isArray(parsed)) participants = parsed;
      } catch {}
      const me = participants.find((p: any) => p.userId === u.id);
      if (!me) return res.status(400).json({ error: "أنت غير مسجّل في هذه البطولة!" });

      const remaining = participants.filter((p: any) => p.userId !== u.id);
      const entryFee = Number(cup.entry_fee_m || 15);
      const nextPool = Math.max(0, Math.round((Number(cup.prize_pool_m || 0) - entryFee) * 10) / 10);

      await prisma.$executeRawUnsafe(
        `UPDATE gcp_knockout_cups SET participants_json = $1, prize_pool_m = $2 WHERE id = $3`,
        JSON.stringify(remaining),
        nextPool,
        cup.id
      );
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET budget_m = budget_m + $1 WHERE id = $2`,
        entryFee,
        me.clubRowId
      );
      return res.json({ ok: true, message: `↩️ تم الانسحاب من كأس النخبة واسترداد €${entryFee}M إلى ميزانية ناديك.` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر الانسحاب" });
    }
  });

  // 10k. Season Awards Ceremony (Live Current-Season Race + Archived Ceremonies per Season up to Final Season 15)
  app.get("/api/gcp/worlds/:worldId/awards", async (req: Request, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const [wRows, clubs, hofRows] = await Promise.all([
        prisma.$queryRawUnsafe<any[]>(
          `SELECT id, current_season, current_round, max_seasons, status FROM gcp_worlds WHERE id = $1 LIMIT 1`,
          worldId
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT c.id, c.club_name_ar, c.ovr, c.points, c.won, c.played, c.gf, c.ga, c.is_ai, c.user_id, c.squad_json,
                  COALESCE(u.display_name, 'AI') AS owner_name
           FROM gcp_world_clubs c
           LEFT JOIN gcp_users u ON u.id = c.user_id
           WHERE c.world_id = $1`,
          worldId
        ),
        prisma.$queryRawUnsafe<any[]>(
          `SELECT * FROM gcp_hall_of_fame WHERE world_id = $1 ORDER BY season DESC LIMIT 20`,
          worldId
        ),
      ]);
      if (wRows.length === 0) return res.status(404).json({ error: "السيرفر غير موجود" });
      const w = wRows[0];

      // Compute Live Race for the current season
      let bestScorer: { player: string; club: string; goals: number } | null = null;
      let bestAssister: { player: string; club: string; assists: number } | null = null;
      let ballonDor: { player: string; club: string; ovr: number; goals: number; assists: number; score: number } | null = null;

      for (const c of clubs) {
        if (!c.squad_json) continue;
        try {
          const sq = JSON.parse(c.squad_json);
          if (!Array.isArray(sq)) continue;
          const clubBonus = Number(c.points || 0) * 0.4;
          for (const p of sq) {
            if (!p?.name) continue;
            const g = Number(p.goals || 0);
            const a = Number(p.assists || 0);
            const ovr = Number(p.ovr || 75);
            if (g > 0 && (!bestScorer || g > bestScorer.goals)) {
              bestScorer = { player: String(p.name), club: c.club_name_ar, goals: g };
            }
            if (a > 0 && (!bestAssister || a > bestAssister.assists)) {
              bestAssister = { player: String(p.name), club: c.club_name_ar, assists: a };
            }
            const bScore = ovr * 2 + g * 3.5 + a * 2.5 + clubBonus;
            if (!ballonDor || bScore > ballonDor.score) {
              ballonDor = { player: String(p.name), club: c.club_name_ar, ovr, goals: g, assists: a, score: bScore };
            }
          }
        } catch {}
      }

      const humanClubs = clubs.filter((c: any) => !c.is_ai && c.user_id);
      const bestPresPool = humanClubs.length > 0 ? humanClubs : clubs;
      const bestPres = [...bestPresPool].sort(
        (a: any, b: any) => Number(b.points || 0) - Number(a.points || 0) || (Number(b.gf || 0) - Number(b.ga || 0)) - (Number(a.gf || 0) - Number(a.ga || 0))
      )[0];
      const playedClubs = clubs.filter((c: any) => Number(c.played || 0) > 0);
      const goldenGloveClub = [...(playedClubs.length > 0 ? playedClubs : clubs)].sort(
        (a: any, b: any) => Number(a.ga || 999) - Number(b.ga || 999) || Number(b.points || 0) - Number(a.points || 0)
      )[0];
      const surpriseClub = [...(playedClubs.length > 0 ? playedClubs : clubs)].sort(
        (a: any, b: any) =>
          (Number(b.points || 0) - Math.max(0, Number(b.ovr || 78) - 70) * 3) -
          (Number(a.points || 0) - Math.max(0, Number(a.ovr || 78) - 70) * 3)
      )[0];

      const liveAwards = {
        ballonDor: ballonDor
          ? { player: ballonDor.player, club: ballonDor.club, ovr: ballonDor.ovr, goals: ballonDor.goals, assists: ballonDor.assists }
          : null,
        bestPresident: bestPres
          ? { owner: bestPres.owner_name, club: bestPres.club_name_ar, points: Number(bestPres.points || 0), won: Number(bestPres.won || 0) }
          : null,
        goldenBoot: bestScorer,
        goldenPlaymaker: bestAssister,
        goldenGlove: goldenGloveClub
          ? { club: goldenGloveClub.club_name_ar, owner: goldenGloveClub.owner_name, ga: Number(goldenGloveClub.ga || 0) }
          : null,
        biggestSurprise: surpriseClub
          ? { club: surpriseClub.club_name_ar, owner: surpriseClub.owner_name, ovr: Number(surpriseClub.ovr || 78), points: Number(surpriseClub.points || 0) }
          : null,
      };

      const pastSeasons = hofRows.map((h: any) => {
        let parsedAwards: any = null;
        if (h.awards_json) {
          try {
            parsedAwards = JSON.parse(h.awards_json);
          } catch {}
        }
        if (!parsedAwards) {
          parsedAwards = {
            ballonDor: h.ballon_dor_player
              ? {
                  player: h.ballon_dor_player,
                  club: h.ballon_dor_club || "",
                  ovr: Number(h.ballon_dor_ovr || 85),
                  goals: Number(h.ballon_dor_goals || 0),
                  assists: Number(h.ballon_dor_assists || 0),
                }
              : null,
            bestPresident: null,
            goldenBoot: null,
            goldenPlaymaker: null,
            goldenGlove: null,
            biggestSurprise: null,
          };
        }
        return {
          season: Number(h.season),
          uclChampion: h.ucl_champion_club || null,
          presidentsCupWinner: h.presidents_cup_winner || null,
          awards: parsedAwards,
        };
      });

      return res.json({
        ok: true,
        currentSeason: Number(w.current_season || 1),
        currentRound: Number(w.current_round || 1),
        maxSeasons: Number(w.max_seasons || 15),
        worldStatus: w.status || "open",
        liveAwards,
        pastSeasons,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل حفل جوائز الموسم" });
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

  // 14. Dev: Evict / Release an exclusive club in a world (reverts to AI so fixtures stay intact)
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
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET user_id = NULL, is_ai = TRUE WHERE id = $1 AND world_id = $2`,
        clubRowId,
        worldId
      );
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

  // 15. Dev: Multi-round fast-forward (1, 5, 10, or 38 rounds using REAL fixtures)
  app.post("/api/gcp/admin/worlds/:worldId/tick-multi", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const rounds = Math.max(1, Math.min(38, Number(req.body?.rounds || 5)));
      let out = { season: 1, round: 1 };
      for (let r = 0; r < rounds; r++) {
        out = await simulateOneWorldRound(prisma, worldId);
      }
      return res.json({
        ok: true,
        message: `⏩ تمت محاكاة ${rounds} جولات بالمباريات الحقيقية! الآن: موسم ${out.season} · جولة ${out.round}/38`,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تسريع الجولات" });
    }
  });

  // 16. Dev: Reset world standings & season to 1
  app.post("/api/gcp/admin/worlds/:worldId/reset", requireGcpAuth, requireGcpDev, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const wRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT season_days FROM gcp_worlds WHERE id = $1 LIMIT 1`,
        worldId
      );
      const seasonDays = Math.max(1, Number(wRows[0]?.season_days || 3));
      const roundIntervalMin = Math.max(15, Math.round((seasonDays * 24 * 60) / 38));
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_worlds
         SET status = 'open', current_season = 1, current_round = 1, last_tick_at = NOW(),
             next_round_at = NOW() + ($2 * INTERVAL '1 minute'), schema_version = $3
         WHERE id = $1`,
        worldId,
        roundIntervalMin,
        WORLD_SCHEMA_VERSION
      );
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs
         SET played = 0, won = 0, drawn = 0, lost = 0, gf = 0, ga = 0, points = 0, win_streak = 0,
             trophies = 0, ucl_trophies = 0, budget_m = 100, debt_rounds = 0,
             squad_json = NULL, starting_xi_json = NULL
         WHERE world_id = $1`,
        worldId
      );
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_world_fixtures WHERE world_id = $1`, worldId);
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_free_agents WHERE world_id = $1`, worldId);
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_p2p_listings WHERE world_id = $1`, worldId);
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_p2p_offers WHERE world_id = $1`, worldId);
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_wager_challenges WHERE world_id = $1`, worldId);
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_auctions WHERE world_id = $1`, worldId);
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_hall_of_fame WHERE world_id = $1`, worldId);
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_knockout_cups WHERE world_id = $1`, worldId);
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_world_records WHERE world_id = $1`, worldId);
      for (const k of Array.from(seededWorldSeasons)) {
        if (k.startsWith(`${worldId}_s`)) seededWorldSeasons.delete(k);
      }
      nextAuctionExpiryByWorld.delete(worldId);
      await ensureWorldLeagueSeeded(prisma, worldId, 1);
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'المطور 👑', '🔄 قام المطور بتصفير السيرفر بالكامل (الموسم 1 · ميزانية €100M · مسح الأحرار والمزادات)!', 'admin')`,
        `rst_${Date.now()}`,
        worldId
      );
      return res.json({ ok: true, message: "تم تصفير السيرفر بالكامل (الأندية + الأحرار + المزادات + السوق) بنجاح 🔄" });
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
      for (const k of Array.from(seededWorldSeasons)) {
        if (k.startsWith(`${worldId}_s`)) seededWorldSeasons.delete(k);
      }
      nextAuctionExpiryByWorld.delete(worldId);
      return res.json({ ok: true, message: "تم حذف السيرفر بنجاح 🗑️" });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر حذف السيرفر" });
    }
  });

  // Server Records Book (📖 كتاب الأرقام القياسية العالمية للسيرفر)
  app.get("/api/gcp/worlds/:worldId/records", async (req: Request, res: Response) => {
    try {
      const worldId = String(req.params.worldId);
      const rows = await syncWorldRecords(prisma, worldId, false);
      const byKey = new Map<string, any>();
      for (const r of rows) byKey.set(String(r.record_key), r);
      const order = [
        "biggest_win",
        "most_goals_match",
        "longest_win_streak",
        "richest_transfer",
        "season_top_scorer",
        "season_top_assister",
        "highest_season_points",
        "highest_club_ovr",
      ];
      const records = order.map((k) => {
        const meta = WORLD_RECORD_META[k];
        const row = byKey.get(k);
        return {
          key: k,
          emoji: meta.emoji,
          titleAr: meta.titleAr,
          titleEn: meta.titleEn,
          valueNum: row ? Number(row.value_num || 0) : 0,
          valueDisplay: row ? String(row.value_display || "—") : "—",
          holderClub: row ? String(row.holder_club || "") : "",
          holderOwner: row ? String(row.holder_owner || "") : "",
          holderClubRowId: row?.holder_club_row_id || null,
          detailAr: row ? String(row.detail_ar || "") : "",
          detailEn: row ? String(row.detail_en || "") : "",
          season: row ? Number(row.season || 1) : 1,
          round: row ? Number(row.round || 1) : 1,
          updatedAt: row?.updated_at || null,
        };
      });
      return res.json({ ok: true, records, bonusM: 15 });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تحميل كتاب الأرقام القياسية" });
    }
  });

  // Public 24/7 Cron Tick Endpoint (pinged every 10 minutes by GitHub Actions so worlds & 2h auctions advance even with 0 users online!)
  app.get("/api/gcp/cron-tick", async (_req: Request, res: Response) => {
    try {
      await Promise.race([gcpReady, new Promise((r) => setTimeout(r, 10000))]);
      const openWorlds: any[] = await prisma.$queryRawUnsafe(
        `SELECT id FROM gcp_worlds WHERE status = 'open'`
      );
      let totalRoundsSimulated = 0;
      for (const ow of openWorlds) {
        await settleExpiredAuctions(prisma, ow.id);
        totalRoundsSimulated += await maybeAutoTickWorld(prisma, ow.id);
      }
      return res.json({
        ok: true,
        worldsChecked: openWorlds.length,
        roundsSimulated: totalRoundsSimulated,
        ts: new Date().toISOString(),
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "cron-tick error" });
    }
  });

  // Background Auto-Tick & Auction Settlement Scheduler (every 60s)
  setInterval(async () => {
    try {
      await Promise.race([gcpReady, new Promise((r) => setTimeout(r, 10000))]);
      const openWorlds: any[] = await prisma.$queryRawUnsafe(
        `SELECT id FROM gcp_worlds WHERE status = 'open'`
      );
      for (const ow of openWorlds) {
        await settleExpiredAuctions(prisma, ow.id);
        await maybeAutoTickWorld(prisma, ow.id);
      }
    } catch {}
  }, 60 * 1000);
}
