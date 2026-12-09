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
    CREATE TABLE IF NOT EXISTS gcp_worlds (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      max_players INT NOT NULL DEFAULT 100,
      max_seasons INT NOT NULL DEFAULT 30,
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
      budget_m DOUBLE PRECISION NOT NULL DEFAULT 120,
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
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS idx_gcp_fixtures_world_sr ON gcp_world_fixtures(world_id, season, round);
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS idx_gcp_fixtures_world_comp ON gcp_world_fixtures(world_id, season, competition, league_id, round);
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
      `INSERT INTO gcp_worlds (id, name, max_players, max_seasons, season_days, current_season, current_round, status, schema_version)
       VALUES ($1, $2, 96, 30, 3, 1, 1, 'open', $3)`,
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

function pickScorer(club: any, clubId: string, clubNameAr: string, parsedSquads: Map<string, any[]>): string {
  if (club && parsedSquads.has(club.id)) {
    const sq = parsedSquads.get(club.id)!;
    const attackers = sq.filter((p) => p && p.position !== "GK");
    if (attackers.length > 0) {
      const weights = attackers.map((p) =>
        (p.position === "FWD" ? 5 : p.position === "MID" ? 2.2 : 0.4) * Math.max(1, (Number(p.ovr) || 75) - 60)
      );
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
      return String(picked.name || "مهاجم الفريق");
    }
  }
  const list = STAR_SCORERS[clubId];
  if (list && list.length > 0) return list[Math.floor(Math.random() * list.length)];
  const generic = ["مهاجم الفريق", "صانع الألعاب", "الجناح السريع", "قائد الوسط"];
  return `${generic[Math.floor(Math.random() * generic.length)]} (${clubNameAr})`;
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

async function seedUclRound16(prisma: PrismaClient, worldId: string, season: number): Promise<void> {
  const existing: any[] = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*)::int AS c FROM gcp_world_fixtures WHERE world_id = $1 AND season = $2 AND competition LIKE 'ucl_%'`,
    worldId,
    season
  );
  if ((existing[0]?.c || 0) > 0) return;

  const quotas: Record<string, number> = {
    la_liga: 4,
    premier_league: 4,
    serie_a: 3,
    bundesliga: 3,
    ligue_1: 2,
  };
  const qualified: { club_id: string; club_name_ar: string }[] = [];
  for (const lg of EUROPE_BIG5_LEAGUES) {
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT club_id, club_name_ar FROM gcp_world_clubs
       WHERE world_id = $1 AND league_id = $2
       ORDER BY is_ai ASC, points DESC, ovr DESC
       LIMIT $3`,
      worldId,
      lg,
      quotas[lg]
    );
    qualified.push(...rows);
  }
  if (qualified.length < 16) return;
  const shuffled = [...qualified.slice(0, 16)].sort(() => Math.random() - 0.5);
  const vals: string[] = [];
  for (let i = 0; i < 8; i++) {
    const h = shuffled[i * 2];
    const a = shuffled[i * 2 + 1];
    const id = `ucl_${worldId}_s${season}_r16_${i}`;
    vals.push(
      `('${sqlEsc(id)}','${sqlEsc(worldId)}',${season},10,'ucl','ucl_r16','${sqlEsc(h.club_id)}','${sqlEsc(h.club_name_ar)}','${sqlEsc(a.club_id)}','${sqlEsc(a.club_name_ar)}',FALSE)`
    );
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
      `('ai_${sqlEsc(worldId)}_${sqlEsc(c.clubId)}','${sqlEsc(worldId)}',NULL,'${sqlEsc(c.clubId)}','${sqlEsc(c.nameAr)}','${sqlEsc(c.leagueId)}',${c.budgetM},${c.ovr},TRUE)`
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

  // Seed UEFA Champions League Round of 16 for this season
  await seedUclRound16(prisma, worldId, season);
  seededWorldSeasons.add(cacheKey);
}

async function settleExpiredAuctions(prisma: PrismaClient, worldId: string): Promise<void> {
  const settled: any[] = await prisma.$queryRawUnsafe(
    `UPDATE gcp_auctions
     SET status = CASE WHEN highest_bidder_id IS NOT NULL THEN 'sold' ELSE 'expired' END
     WHERE world_id = $1 AND status = 'active' AND ends_at <= NOW()
     RETURNING id, player_name, position, ovr, age, mythic_trait, current_bid_m, highest_bidder_id, highest_bidder_name`,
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
            row.position === "GK" ? "GK" : row.position === "DEF" ? "CB" : row.position === "MID" ? "CAM" : "CF";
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
    const maxSeasons = Math.max(1, Number(w.max_seasons || 30));
    const seasonDays = Math.max(1, Number(w.season_days || 3));
    const roundIntervalMin = Math.max(15, Math.round((seasonDays * 24 * 60) / 38));

    const clubs: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM gcp_world_clubs WHERE world_id = $1`, worldId);
    const clubById = new Map<string, any>();
    const parsedSquads = new Map<string, any[]>();
    const dirtySquadClubIds = new Set<string>();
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
      const isUcl = String(fx.competition || "league").startsWith("ucl_");
      const hOvr = Number(home?.ovr || 80) + 1.5 + getStyleBonus(home?.play_style || "متوازن", away?.play_style || "متوازن");
      const aOvr = Number(away?.ovr || 80) + getStyleBonus(away?.play_style || "متوازن", home?.play_style || "متوازن");
      const diff = (hOvr - aOvr) * 0.08;
      const hLambda = Math.max(0.35, Math.min(3.8, 1.45 + diff + (Math.random() - 0.5) * 1.1));
      const aLambda = Math.max(0.25, Math.min(3.5, 1.25 - diff + (Math.random() - 0.5) * 1.1));
      let hg = Math.max(0, Math.min(6, Math.round(hLambda + (Math.random() - 0.45))));
      let ag = Math.max(0, Math.min(6, Math.round(aLambda + (Math.random() - 0.45))));

      let etNote = "";
      if (isUcl && hg === ag) {
        const homeWinsEt = Math.random() < Math.max(0.25, Math.min(0.75, 0.5 + (hOvr - aOvr) * 0.02));
        if (homeWinsEt) {
          hg += 1;
          etNote = " · ⏱️ وقت إضافي";
        } else {
          ag += 1;
          etNote = " · ⏱️ وقت إضافي";
        }
      }

      const scorers: string[] = [];
      for (let i = 0; i < hg; i++) {
        scorers.push(`${pickScorer(home, fx.home_club_id, fx.home_club_name, parsedSquads)} (${10 + Math.floor(Math.random() * 79)}')`);
        if (home && parsedSquads.has(home.id)) dirtySquadClubIds.add(home.id);
      }
      for (let i = 0; i < ag; i++) {
        scorers.push(`${pickScorer(away, fx.away_club_id, fx.away_club_name, parsedSquads)} (${10 + Math.floor(Math.random() * 79)}')`);
        if (away && parsedSquads.has(away.id)) dirtySquadClubIds.add(away.id);
      }
      const summary =
        scorers.length > 0 ? `⚽ ${scorers.slice(0, 5).join(" · ")}${etNote}` : "⚔️ تعادل سلبي تكتيكي";

      const claimed: number = await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_fixtures SET home_goals = $1, away_goals = $2, played = TRUE, summary = $3, played_at = NOW() WHERE id = $4 AND played = FALSE`,
        hg,
        ag,
        summary,
        fx.id
      );
      if (!claimed) continue;

      if (isUcl) {
        const hCash = hg > ag ? 8 : 3;
        const aCash = ag > hg ? 8 : 3;
        if (home) {
          await prisma.$executeRawUnsafe(`UPDATE gcp_world_clubs SET budget_m = budget_m + $1 WHERE id = $2`, hCash, home.id);
        }
        if (away) {
          await prisma.$executeRawUnsafe(`UPDATE gcp_world_clubs SET budget_m = budget_m + $1 WHERE id = $2`, aCash, away.id);
        }
        if (fx.competition === "ucl_final") {
          const champ = hg > ag ? home : away;
          if (champ) {
            await prisma.$executeRawUnsafe(
              `UPDATE gcp_world_clubs SET ucl_trophies = ucl_trophies + 1, trophies = trophies + 1, budget_m = budget_m + 40 WHERE id = $1`,
              champ.id
            );
            await prisma.$executeRawUnsafe(
              `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'دوري أبطال أوروبا 🏆⭐', $3, 'admin')`,
              `ucl_champ_${Date.now()}`,
              worldId,
              `👑🏆 تُوّج ${champ.club_name_ar} بطلاً لدوري أبطال أوروبا (موسم #${curSeason}) بعد فوزه ${fx.home_club_name} ${hg} - ${ag} ${fx.away_club_name}! (+€40M)`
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
        const hCash = hg > ag ? 5 : hg === ag ? 2.5 : 1.5;
        const aCash = ag > hg ? 5 : hg === ag ? 2.5 : 1.5;

        if (home) {
          await prisma.$executeRawUnsafe(
            `UPDATE gcp_world_clubs SET played = played + 1, won = won + $1, drawn = drawn + $2, lost = lost + $3,
             gf = gf + $4, ga = ga + $5, points = points + $6, budget_m = budget_m + $7 WHERE id = $8`,
            hg > ag ? 1 : 0, hg === ag ? 1 : 0, hg < ag ? 1 : 0, hg, ag, hPts, hCash, home.id
          );
        }
        if (away) {
          await prisma.$executeRawUnsafe(
            `UPDATE gcp_world_clubs SET played = played + 1, won = won + $1, drawn = drawn + $2, lost = lost + $3,
             gf = gf + $4, ga = ga + $5, points = points + $6, budget_m = budget_m + $7 WHERE id = $8`,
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

    // Persist updated player goal counts for human clubs
    for (const cid of dirtySquadClubIds) {
      const sq = parsedSquads.get(cid);
      if (sq) {
        await prisma.$executeRawUnsafe(
          `UPDATE gcp_world_clubs SET squad_json = $1 WHERE id = $2`,
          JSON.stringify(sq),
          cid
        );
      }
    }

    // Advance UEFA Champions League knockout bracket on milestone rounds
    if (curRound === 10) await advanceUclBracket(prisma, worldId, curSeason, "ucl_r16", "ucl_qf", 20);
    if (curRound === 20) await advanceUclBracket(prisma, worldId, curSeason, "ucl_qf", "ucl_sf", 28);
    if (curRound === 28) await advanceUclBracket(prisma, worldId, curSeason, "ucl_sf", "ucl_final", 36);

    let nextRound = curRound + 1;
    let nextSeason = curSeason;
    if (nextRound > 38) {
      const champNames: string[] = [];
      for (const lg of EUROPE_BIG5_LEAGUES) {
        const top: any[] = await prisma.$queryRawUnsafe(
          `SELECT id, club_name_ar FROM gcp_world_clubs WHERE world_id = $1 AND league_id = $2 ORDER BY points DESC, (gf - ga) DESC LIMIT 1`,
          worldId,
          lg
        );
        if (top.length > 0) {
          await prisma.$executeRawUnsafe(`UPDATE gcp_world_clubs SET trophies = trophies + 1, budget_m = budget_m + 30 WHERE id = $1`, top[0].id);
          champNames.push(`${LEAGUE_NAMES_AR[lg]}: ${top[0].club_name_ar}`);
        }
      }
      if (champNames.length > 0) {
        await prisma.$executeRawUnsafe(
          `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind) VALUES ($1, $2, 'أبطال الموسم 🏆', $3, 'admin')`,
          `feed_champ_${Date.now()}`,
          worldId,
          `👑 أبطال الدوريات الأوروبية (موسم #${curSeason}): ${champNames.join(" · ")}`
        );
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
      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET played = 0, won = 0, drawn = 0, lost = 0, gf = 0, ga = 0, points = 0, budget_m = budget_m + 45 WHERE world_id = $1`,
        worldId
      );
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

    if (nextRound === 1) {
      await ensureWorldLeagueSeeded(prisma, worldId, nextSeason);
    }
    return { season: nextSeason, round: nextRound };
  } finally {
    tickingWorlds.delete(worldId);
  }
}

async function maybeAutoTickWorld(prisma: PrismaClient, worldId: string): Promise<void> {
  const rows: any[] = await prisma.$queryRawUnsafe(
    `SELECT next_round_at, season_days, status FROM gcp_worlds WHERE id = $1 LIMIT 1`,
    worldId
  );
  if (rows.length === 0 || rows[0].status !== "open") return;
  if (!rows[0].next_round_at) {
    const seasonDays = Math.max(1, Number(rows[0].season_days || 3));
    const roundIntervalMin = Math.max(15, Math.round((seasonDays * 24 * 60) / 38));
    await prisma.$executeRawUnsafe(
      `UPDATE gcp_worlds SET next_round_at = NOW() + ($1 * INTERVAL '1 minute') WHERE id = $2`,
      roundIntervalMin,
      worldId
    );
    return;
  }
  const nextAt = new Date(rows[0].next_round_at).getTime();
  if (nextAt > 0 && Date.now() >= nextAt) {
    await simulateOneWorldRound(prisma, worldId);
  }
}

function makeToken(u: GcpAuthUser): string {
  return jwt.sign({ id: u.id, email: u.email, displayName: u.displayName, isDev: u.isDev }, GCP_JWT_SECRET, {
    expiresIn: "30d",
  });
}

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
        if (!world.next_round_at) {
          const seasonDays = Math.max(1, Number(world.season_days || 3));
          const roundIntervalMin = Math.max(15, Math.round((seasonDays * 24 * 60) / 38));
          await prisma.$executeRawUnsafe(
            `UPDATE gcp_worlds SET next_round_at = NOW() + ($1 * INTERVAL '1 minute') WHERE id = $2`,
            roundIntervalMin,
            worldId
          );
          const refreshed: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM gcp_worlds WHERE id = $1 LIMIT 1`, worldId);
          if (refreshed[0]) world = refreshed[0];
        } else if (Date.now() >= new Date(world.next_round_at).getTime()) {
          await simulateOneWorldRound(prisma, worldId);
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
      const myClub = myClubRows[0] || null;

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
                COALESCE(u.display_name, 'ذكاء اصطناعي 🤖') AS owner_name,
                COALESCE(u.is_dev, FALSE) AS owner_is_dev
         FROM gcp_world_clubs wc
         LEFT JOIN gcp_users u ON u.id = wc.user_id
         WHERE wc.world_id = $1 AND wc.league_id = $2
         ORDER BY wc.points DESC, (wc.gf - wc.ga) DESC, wc.ovr DESC`,
        worldId,
        activeLeague
      );

      const allClaimedPromise = prisma.$queryRawUnsafe<any[]>(
        `SELECT wc.club_id, wc.league_id, wc.club_name_ar,
                COALESCE(u.display_name, '') AS owner_name,
                COALESCE(u.is_dev, FALSE) AS owner_is_dev
         FROM gcp_world_clubs wc
         JOIN gcp_users u ON u.id = wc.user_id
         WHERE wc.world_id = $1 AND wc.is_ai = FALSE`,
        worldId
      );

      const myClubId = myClub?.club_id || "";
      const fixturesPromise = wantFull
        ? prisma.$queryRawUnsafe<any[]>(
            `SELECT id, world_id, season, round, league_id, competition, home_club_id, home_club_name, away_club_id, away_club_name, home_goals, away_goals, played, summary
             FROM gcp_world_fixtures
             WHERE world_id = $1 AND season = $2::int AND competition = 'league' AND league_id = $3
             ORDER BY round ASC, id ASC`,
            worldId,
            seasonNum,
            activeLeague
          )
        : myClubId
        ? prisma.$queryRawUnsafe<any[]>(
            `SELECT id, world_id, season, round, league_id, competition, home_club_id, home_club_name, away_club_id, away_club_name, home_goals, away_goals, played, summary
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
            `SELECT id, world_id, season, round, league_id, competition, home_club_id, home_club_name, away_club_id, away_club_name, home_goals, away_goals, played, summary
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
        `SELECT id, world_id, season, round, league_id, competition, home_club_id, home_club_name, away_club_id, away_club_name, home_goals, away_goals, played, summary
         FROM gcp_world_fixtures
         WHERE world_id = $1 AND season = $2::int AND competition LIKE 'ucl_%'
         ORDER BY round ASC, id ASC`,
        worldId,
        seasonNum
      );

      const auctionsPromise = prisma.$queryRawUnsafe<any[]>(
        `SELECT * FROM gcp_auctions WHERE world_id = $1 AND status = 'active' ORDER BY ends_at ASC LIMIT 12`,
        worldId
      );
      const feedPromise = prisma.$queryRawUnsafe<any[]>(
        `SELECT * FROM gcp_world_feed WHERE world_id = $1 ORDER BY created_at DESC LIMIT 30`,
        worldId
      );

      const [clubs, allClaimed, fixtures, uclFixtures, auctions, feed] = await Promise.all([
        clubsPromise,
        allClaimedPromise,
        fixturesPromise,
        uclFixturesPromise,
        auctionsPromise,
        feedPromise,
      ]);

      if (auctions.length > 0) {
        nextAuctionExpiryByWorld.set(
          worldId,
          Math.min(...auctions.map((a) => new Date(a.ends_at).getTime()))
        );
      } else {
        nextAuctionExpiryByWorld.set(worldId, Date.now() + 5 * 60_000);
      }

      return res.json({
        ok: true,
        world,
        myClub,
        activeLeague,
        clubs,
        allClaimed,
        fixtures,
        uclFixtures,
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
      const budgetM = Math.max(20, Math.min(350, Number(req.body?.budgetM || 120)));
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
               squad_json = COALESCE($2, squad_json),
               starting_xi_json = COALESCE($3, starting_xi_json),
               last_active_at = NOW()
           WHERE id = $4`,
          u.id,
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
      await prisma.$executeRawUnsafe(
        `INSERT INTO gcp_world_feed (id, world_id, author_name, message, kind)
         VALUES ($1, $2, $3, $4, 'system')`,
        `feed_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        worldId,
        u.displayName,
        `✍️ تولّى ${u.displayName}${u.isDev ? " 👑" : ""} رئاسة نادي ${clubNameAr} في ${lgLabel}!`
      );

      return res.json({ ok: true, message: `مبروك! أصبحت الرئيس الرسمي لنادي ${clubNameAr} في ${lgLabel}! 🎉` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر حجز النادي" });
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

  // 7b-3. Train a specific player in the online squad (+1 OVR for €15M)
  app.post("/api/gcp/worlds/:worldId/train-player", requireGcpAuth, async (req: GcpAuthedRequest, res: Response) => {
    try {
      const u = req.gcpUser!;
      const worldId = String(req.params.worldId);
      const playerId = String(req.body?.playerId || "").trim();
      const costM = 15;
      if (!playerId) return res.status(400).json({ error: "اختر لاعباً لتدريبه" });

      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT * FROM gcp_world_clubs WHERE world_id = $1 AND user_id = $2 LIMIT 1`,
        worldId,
        u.id
      );
      if (rows.length === 0) return res.status(404).json({ error: "لم تحجز نادياً في هذا السيرفر بعد" });
      const club = rows[0];
      if (Number(club.budget_m) < costM) {
        return res.status(400).json({ error: `تحتاج €${costM}M وميزانيتك الحالية €${Math.round(club.budget_m)}M` });
      }
      if (!club.squad_json) {
        return res.status(400).json({ error: "افتح تبويب التشكيلة أولاً لمزامنة قائمة اللاعبين" });
      }

      const squad: any[] = JSON.parse(club.squad_json);
      const target = squad.find((p) => p && p.id === playerId);
      if (!target) return res.status(404).json({ error: "اللاعب غير موجود في تشكيلتك" });
      if (Number(target.ovr) >= 99) {
        return res.status(400).json({ error: `${target.name} وصل بالفعل إلى أقصى تقييم (99 OVR) 👑` });
      }

      target.ovr = Math.min(99, Number(target.ovr || 75) + 1);
      if (typeof target.potential === "number" && target.potential < target.ovr) {
        target.potential = target.ovr;
      }

      const top11 = [...squad].sort((a, b) => Number(b.ovr || 0) - Number(a.ovr || 0)).slice(0, 11);
      const avgOvr =
        top11.length > 0
          ? Math.round(top11.reduce((s, p) => s + Number(p.ovr || 75), 0) / top11.length)
          : Number(club.ovr || 80);
      const nextSquadJson = JSON.stringify(squad);
      const nextBudgetM = Number(club.budget_m) - costM;

      await prisma.$executeRawUnsafe(
        `UPDATE gcp_world_clubs SET squad_json = $1, ovr = $2, budget_m = $3, last_active_at = NOW() WHERE id = $4`,
        nextSquadJson,
        avgOvr,
        nextBudgetM,
        club.id
      );

      return res.json({
        ok: true,
        message: `🏋️ تطوّر ${target.name} إلى ${target.ovr} OVR! (تقييم الفريق: ${avgOvr})`,
        squadJson: nextSquadJson,
        ovr: avgOvr,
        budgetM: nextBudgetM,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر تدريب اللاعب" });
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
      if (bidM < minNext) return res.status(400).json({ error: `أقل مزايدة مسموحة هي €${minNext}M` });
      if (bidM > Number(myClub.budget_m)) {
        return res.status(400).json({ error: `ميزانية ناديك (€${myClub.budget_m}M) لا تكفي!` });
      }

      const msRemaining = new Date(auc.ends_at).getTime() - Date.now();
      if (msRemaining < 60_000) {
        await prisma.$executeRawUnsafe(
          `UPDATE gcp_auctions
           SET current_bid_m = $1, highest_bidder_id = $2, highest_bidder_name = $3,
               ends_at = GREATEST(ends_at, NOW() + INTERVAL '2 minutes')
           WHERE id = $4`,
          bidM,
          u.id,
          `${u.displayName} (${myClub.club_name_ar})`,
          auctionId
        );
      } else {
        await prisma.$executeRawUnsafe(
          `UPDATE gcp_auctions SET current_bid_m = $1, highest_bidder_id = $2, highest_bidder_name = $3 WHERE id = $4`,
          bidM,
          u.id,
          `${u.displayName} (${myClub.club_name_ar})`,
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
      const clubsCount: any[] = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS c FROM gcp_world_clubs WHERE is_ai = FALSE`);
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
      nextAuctionExpiryByWorld.delete(worldId);
      return res.json({ ok: true, message: `تم إطلاق مزاد ${playerName} بنجاح! 🔨👑` });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر إطلاق المزاد" });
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
        `UPDATE gcp_world_clubs SET played = 0, won = 0, drawn = 0, lost = 0, gf = 0, ga = 0, points = 0, trophies = 0, ucl_trophies = 0 WHERE world_id = $1`,
        worldId
      );
      await prisma.$executeRawUnsafe(`DELETE FROM gcp_world_fixtures WHERE world_id = $1`, worldId);
      for (const k of Array.from(seededWorldSeasons)) {
        if (k.startsWith(`${worldId}_s`)) seededWorldSeasons.delete(k);
      }
      nextAuctionExpiryByWorld.delete(worldId);
      await ensureWorldLeagueSeeded(prisma, worldId, 1);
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
      for (const k of Array.from(seededWorldSeasons)) {
        if (k.startsWith(`${worldId}_s`)) seededWorldSeasons.delete(k);
      }
      nextAuctionExpiryByWorld.delete(worldId);
      return res.json({ ok: true, message: "تم حذف السيرفر بنجاح 🗑️" });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "تعذر حذف السيرفر" });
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
      }
      const due: any[] = await prisma.$queryRawUnsafe(
        `SELECT id FROM gcp_worlds WHERE status = 'open' AND next_round_at <= NOW()`
      );
      for (const w of due) {
        await simulateOneWorldRound(prisma, w.id);
      }
    } catch {}
  }, 60 * 1000);
}
