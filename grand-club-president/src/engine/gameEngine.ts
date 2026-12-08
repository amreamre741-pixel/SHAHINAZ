import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createInitialCoachMarket,
  createInitialTransferMarket,
} from "../data/laLigaClubs";
import { createWorldCupGuestClubs } from "../data/bundesligaClubs";
import { createClubsForLeague, getLeagueMeta, LEAGUES } from "../data/leagues";
import {
  generateInitialYouthAcademy,
  generateYouthProspect,
  getMaxScoutSlots,
  getScoutRegion,
  SCOUT_REGIONS,
} from "../data/scoutingRegions";
import { getExactRole, getFormationRowRoles, ROLE_AR_LABELS } from "../utils/playerRoles";
import { computeSquadChemistry, getPlayerMythicTrait, getTeamPlayStyleBonus } from "../utils/playStyles";
import type {
  BallonDorRecord,
  BigMatchGoalEvent,
  BigMatchReport,
  BiggestWinRecord,
  CareerState,
  Club,
  ClubLegendRecord,
  ClubTactics,
  EuropeGroup,
  FacilityLevels,
  IncomingOffer,
  JobOffer,
  LeagueId,
  LeagueRow,
  MatchFixture,
  NewsItem,
  Player,
  PlayerRole,
  PresidentDecision,
  PressConference,
  ScoutMission,
  ScoutRegionId,
  SeasonAwardsRecord,
  SeasonHistoryRecord,
  TacticalFormation,
  TeamOfSeasonSlot,
  WorldCupRecord,
  YouthProspect,
} from "../types/game";

const SAVE_KEY = "GRAND_CLUB_PRESIDENT_SAVE_V1";
const SEASON_TOTAL_DAYS = 292;

const ARABIC_MONTHS = [
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
];

export function formatSeasonDate(season: number, dayOfSeason: number): string {
  const clamped = Math.max(1, Math.min(SEASON_TOTAL_DAYS, dayOfSeason));
  const monthIdx = Math.min(9, Math.floor((clamped - 1) / 30));
  const dayInMonth = ((clamped - 1) % 30) + 1;
  const year = monthIdx >= 5 ? season + 1 : season;
  return `${dayInMonth} ${ARABIC_MONTHS[monthIdx]} ${year}`;
}

export function formatMoneyM(amountM: number): string {
  const abs = Math.abs(amountM);
  const sign = amountM < 0 ? "-" : "";
  if (abs >= 100) return `${sign}€${Math.round(abs)}M`;
  return `${sign}€${abs.toFixed(1)}M`;
}

export function getFormationCounts(formation: TacticalFormation): {
  DEF: number;
  MID: number;
  FWD: number;
} {
  switch (formation) {
    case "4-2-3-1":
      return { DEF: 4, MID: 5, FWD: 1 };
    case "3-5-2":
      return { DEF: 3, MID: 5, FWD: 2 };
    case "4-4-2":
      return { DEF: 4, MID: 4, FWD: 2 };
    case "5-3-2":
      return { DEF: 5, MID: 3, FWD: 2 };
    case "4-3-3":
    default:
      return { DEF: 4, MID: 3, FWD: 3 };
  }
}

export function autoPickStartingXI(club: Club, formation: TacticalFormation): string[] {
  const available = club.players.filter((p) => !p.onLoanTo);
  const rowRoles = getFormationRowRoles(formation);
  const picked = new Set<string>();

  const sortBest = (list: Player[]) =>
    [...list].sort((a, b) => {
      const fitA = a.injuredDays <= 0 ? 1 : 0;
      const fitB = b.injuredDays <= 0 ? 1 : 0;
      if (fitB !== fitA) return fitB - fitA;
      return b.ovr - a.ovr;
    });

  // Build ordered slots with their expected exact role and fallback coarse position
  const slots: { role: ReturnType<typeof getExactRole>; fallbackPos: Player["position"] }[] = [
    ...rowRoles.GK.map((role) => ({ role, fallbackPos: "GK" as const })),
    ...rowRoles.DEF.map((role) => ({ role, fallbackPos: "DEF" as const })),
    ...rowRoles.MID.map((role) => ({ role, fallbackPos: "MID" as const })),
    ...rowRoles.FWD.map((role) => ({ role, fallbackPos: "FWD" as const })),
  ];

  const assigned: (string | null)[] = slots.map(() => null);

  // Pass 1: Strict exact role match (e.g. CF gets best CF, LW gets best LW, RW gets best RW)
  for (let i = 0; i < slots.length; i++) {
    const targetRole = slots[i].role;
    const candidates = sortBest(
      available.filter((p) => !picked.has(p.id) && getExactRole(p) === targetRole)
    );
    if (candidates.length > 0) {
      assigned[i] = candidates[0].id;
      picked.add(candidates[0].id);
    }
  }

  // Pass 2: Fallback to same coarse line only if no exact-role player exists for that slot
  for (let i = 0; i < slots.length; i++) {
    if (assigned[i]) continue;
    const fallbackPos = slots[i].fallbackPos;
    const candidates = sortBest(
      available.filter((p) => !picked.has(p.id) && p.position === fallbackPos)
    );
    if (candidates.length > 0) {
      assigned[i] = candidates[0].id;
      picked.add(candidates[0].id);
    }
  }

  // Pass 3: Emergency fill any remaining empty slot with best available player
  const rest = sortBest(available.filter((p) => !picked.has(p.id)));
  let restIdx = 0;
  for (let i = 0; i < slots.length; i++) {
    if (!assigned[i] && restIdx < rest.length) {
      assigned[i] = rest[restIdx].id;
      picked.add(rest[restIdx].id);
      restIdx++;
    }
  }

  return assigned.filter((id): id is string => Boolean(id));
}

export function getClubOvr(club: Club, startingXIIds?: string[]): number {
  const active = club.players.filter((p) => !p.onLoanTo);
  let fit: Player[] = [];
  if (startingXIIds && startingXIIds.length > 0) {
    const xiSet = new Set(startingXIIds);
    fit = active.filter((p) => xiSet.has(p.id) && p.injuredDays <= 0);
  }
  if (fit.length < 7) {
    fit = active
      .filter((p) => p.injuredDays <= 0)
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, 11);
  }
  if (!fit.length) return 70;
  const avg = fit.reduce((s, p) => s + p.ovr, 0) / fit.length;
  const coachBonus = (club.coach.ovr - 78) * 0.14;
  const psBonus = getTeamPlayStyleBonus(fit).totalOvrBonus;
  const chemBonus = computeSquadChemistry(fit).ovrBonus * 0.5;
  const mythicAura = Math.min(
    3.0,
    fit.reduce((s, p) => s + (getPlayerMythicTrait(p)?.teamOvrAura || 0), 0)
  );
  return Math.round(avg + coachBonus + psBonus * 0.55 + chemBonus + mythicAura);
}

export function getWeeklyWagesM(club: Club): number {
  const playersK = club.players
    .filter((p) => !p.onLoanTo)
    .reduce((s, p) => s + p.wageK, 0);
  const totalK = playersK + club.coach.wageK;
  return Math.round((totalK / 1000) * 100) / 100;
}

export const MAX_FACILITY_LEVEL = 15;

export function getFacilityUpgradeCostM(key: keyof FacilityLevels, currentLevel: number): number {
  const baseMap: Record<keyof FacilityLevels, number> = {
    stadium: 18,
    training: 10,
    youth: 9,
    medical: 8,
    marketing: 11,
  };
  if (currentLevel >= 10) {
    // Legendary Mega-Project tiers (11..15)
    const legBase = key === "stadium" ? 75 : 52;
    const step = currentLevel - 10; // 0..4
    return Math.round(legBase * Math.pow(1.38, step) * 10) / 10;
  }
  return Math.round(baseMap[key] * Math.pow(1.42, currentLevel - 1) * 10) / 10;
}

export function getAllClubMap(career: CareerState): Map<string, Club> {
  const map = new Map<string, Club>();
  for (const c of career.europeClubs || []) map.set(c.id, c);
  for (const c of career.clubs || []) map.set(c.id, c);
  return map;
}

function clampFans(v: number) {
  return Math.max(10, Math.min(100, Math.round(v)));
}

function makeEmptyRow(clubId: string): LeagueRow {
  return { clubId, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 };
}

export function sortLeagueTable(rows: LeagueRow[]): LeagueRow[] {
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.clubId.localeCompare(b.clubId);
  });
}

function generateLeagueFixtures(clubIds: string[]): MatchFixture[] {
  const list = [...clubIds];
  const n = list.length;
  const rounds = n - 1;
  const half = n / 2;
  const fixtures: MatchFixture[] = [];
  let fSeq = 1;

  for (let r = 0; r < rounds; r++) {
    const dayFirst = 6 + r * 7;
    const daySecond = 6 + (r + rounds) * 7;
    for (let i = 0; i < half; i++) {
      const t1 = list[i];
      const t2 = list[n - 1 - i];
      const flip = (r + i) % 2 === 1;
      const home = flip ? t2 : t1;
      const away = flip ? t1 : t2;
      fixtures.push({
        id: `lg_${fSeq++}`,
        competition: "league",
        round: r + 1,
        dayOfSeason: dayFirst,
        homeId: home,
        awayId: away,
        played: false,
      });
      fixtures.push({
        id: `lg_${fSeq++}`,
        competition: "league",
        round: r + 1 + rounds,
        dayOfSeason: daySecond,
        homeId: away,
        awayId: home,
        played: false,
      });
    }
    const last = list.pop()!;
    list.splice(1, 0, last);
  }
  return fixtures;
}

function generateCupRoundFixtures(
  clubIds: string[],
  cupRound: number,
  dayOfSeason: number,
  cupNameAr: string
): MatchFixture[] {
  const shuffled = [...clubIds].sort(() => Math.random() - 0.5);
  const labels: Record<number, string> = {
    1: `دور الـ 16 - ${cupNameAr}`,
    2: `ربع نهائي ${cupNameAr}`,
    3: `نصف نهائي ${cupNameAr}`,
    4: `نهائي ${cupNameAr} 🏆`,
  };
  const out: MatchFixture[] = [];
  for (let i = 0; i + 1 < shuffled.length; i += 2) {
    out.push({
      id: `cup_r${cupRound}_${i / 2 + 1}_${dayOfSeason}`,
      competition: "cup",
      round: cupRound,
      roundLabel: labels[cupRound] || cupNameAr,
      dayOfSeason,
      homeId: shuffled[i],
      awayId: shuffled[i + 1],
      played: false,
    });
  }
  return out;
}

function generateKnockoutFixtures(
  competition: "ucl" | "uel" | "cwc",
  pairs: [string, string][],
  round: number,
  dayOfSeason: number
): MatchFixture[] {
  const compTitle =
    competition === "ucl"
      ? "دوري أبطال أوروبا 🌟"
      : competition === "uel"
      ? "الدوري الأوروبي 🔥"
      : "كأس العالم للأندية 🌍";
  const labels: Record<number, string> =
    competition === "cwc"
      ? { 1: `نصف نهائي ${compTitle}`, 2: `نهائي ${compTitle}` }
      : { 1: `ربع نهائي ${compTitle}`, 2: `نصف نهائي ${compTitle}`, 3: `نهائي ${compTitle}` };
  return pairs.map(([homeId, awayId], idx) => ({
    id: `${competition}_ko_r${round}_${idx + 1}_${dayOfSeason}`,
    competition,
    round,
    roundLabel: labels[round] || compTitle,
    dayOfSeason,
    homeId,
    awayId,
    played: false,
  }));
}

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Deterministically ages a foreign club's roster to `season`, retiring old 2026 stars
 * and replacing them with consistent world-class regens so UCL, CWC, Ballon d'Or,
 * World Cup, and the Global Transfer Market ALWAYS share the exact same live players.
 */
export function ageForeignClubForSeason(club: Club, season: number): Club {
  const yearsPassed = Math.max(0, (season || 2026) - 2026);
  if (yearsPassed <= 0) return club;

  const used = new Set<string>();
  const nextPlayers: Player[] = club.players.map((pl, idx) => {
    const maxAge = pl.position === "GK" ? 41 : 38;
    const rawAge = pl.age + yearsPassed;
    if (rawAge <= maxAge) {
      const adjOvr =
        rawAge >= 34
          ? Math.max(66, pl.ovr - (rawAge - 33) * 2)
          : rawAge <= 24
          ? Math.min(93, pl.ovr + Math.min(5, yearsPassed))
          : pl.ovr;
      const adjVal = Math.max(
        1.5,
        Math.round(pl.valueM * (rawAge >= 34 ? Math.max(0.25, 1 - (rawAge - 33) * 0.16) : 1) * 10) / 10
      );
      used.add(pl.name);
      return {
        ...pl,
        id: pl.id.startsWith("fag_") ? pl.id : `fag_${season}_${club.id}_${idx}`,
        age: rawAge,
        ovr: adjOvr,
        valueM: adjVal,
      };
    }

    // Player retired -> generate deterministic replacement for this club & era
    const careerSpan = pl.position === "GK" ? 19 : 16;
    const overflow = rawAge - maxAge;
    const gen = Math.floor((overflow - 1) / careerSpan) + 1;
    const regenAge = 19 + ((overflow - 1) % careerSpan);
    const seedKey = `${club.id}_${pl.id}_gen${gen}`;
    const h = deterministicHash(seedKey);

    let name = pl.name;
    let nationality = pl.nationality;
    for (let attempt = 0; attempt < 20; attempt++) {
      const ah = deterministicHash(`${seedKey}_${attempt}`);
      const reg = SCOUT_REGIONS[ah % SCOUT_REGIONS.length];
      const fn = reg.firstNames[Math.floor(ah / 13) % reg.firstNames.length];
      const ln = reg.lastNames[Math.floor(ah / 31) % reg.lastNames.length];
      const cand = `${fn} ${ln}`;
      if (!used.has(cand)) {
        name = cand;
        nationality = reg.nationalityAr;
        used.add(cand);
        break;
      }
    }

    // Preserve star slot quality scaled by club reputation & age curve
    const starTier = Math.max(
      70,
      Math.min(92, Math.round(pl.ovr * 0.65 + club.reputation * 0.35 + ((h % 5) - 2)))
    );
    const ageFactor =
      regenAge <= 21 ? -4 + (regenAge - 19) : regenAge >= 33 ? -(regenAge - 32) * 2 : 0;
    const ovr = Math.max(68, Math.min(93, starTier + ageFactor));
    const potential = Math.max(ovr, Math.min(94, starTier + (h % 3)));
    const valueM = Math.max(
      2,
      Math.round(((ovr - 62) * 2.3 + Math.max(0, 28 - regenAge) * 1.4) * 10) / 10
    );
    const wageK = Math.max(20, Math.round(valueM * 2.5));

    return {
      ...pl,
      id: `fag_${season}_${club.id}_${idx}_g${gen}`,
      name,
      nationality,
      role: getExactRole(pl),
      age: regenAge,
      ovr,
      potential,
      valueM,
      wageK,
      goals: 0,
      assists: 0,
      fitness: 98,
      injuredDays: 0,
      contractYears: 3,
      onLoanTo: undefined,
    };
  });

  return {
    ...club,
    players: nextPlayers,
  };
}

function buildSeasonCompetitions(
  leagueId: LeagueId,
  domesticClubs: Club[],
  prevTableIds?: string[],
  prevCupWinnerId?: string | null,
  season = 2026
) {
  const meta = getLeagueMeta(leagueId);
  const orderedDomestic =
    prevTableIds && prevTableIds.length >= 6
      ? prevTableIds
          .map((id) => domesticClubs.find((c) => c.id === id))
          .filter((c): c is Club => Boolean(c))
      : [...domesticClubs].sort((a, b) => b.reputation - a.reputation);

  const domesticUclIds = orderedDomestic.slice(0, 4).map((c) => c.id);
  const domesticUelIds = orderedDomestic.slice(4, 6).map((c) => c.id);

  // Pull top clubs from the other 4 European leagues (aged deterministically to `season`!)
  const europeClubs: Club[] = createWorldCupGuestClubs().map((c) => ageForeignClubForSeason(c, season));
  const foreignUclIds: string[] = [];
  const foreignUelIds: string[] = [];

  for (const lg of LEAGUES) {
    if (lg.id === leagueId) continue;
    const fClubs = createClubsForLeague(lg.id)
      .map((c) => ageForeignClubForSeason(c, season))
      .sort((a, b) => b.reputation - a.reputation);
    const uclQuota =
      lg.id === "liga_portugal" ||
      lg.id === "eredivisie" ||
      lg.id === "super_lig" ||
      lg.id === "belgian_pro"
        ? 2
        : 3;
    const topUcl = fClubs.slice(0, uclQuota);
    const nextUel = fClubs.slice(uclQuota, uclQuota + 2);
    europeClubs.push(...topUcl, ...nextUel);
    foreignUclIds.push(...topUcl.map((c) => c.id));
    foreignUelIds.push(...nextUel.map((c) => c.id));
  }

  // Modern UEFA Champions League Format: Unified 16-club League Phase (8 matchdays, 4H + 4A)
  const uclPool = [
    ...domesticUclIds,
    ...foreignUclIds.sort(() => Math.random() - 0.5).slice(0, 12),
  ].sort(() => Math.random() - 0.5);

  const uclGroups: EuropeGroup[] = [
    {
      name: "LEAGUE",
      rows: uclPool.map((id) => makeEmptyRow(id)),
    },
  ];

  // Circle-method pairing for 16 clubs across 8 distinct matchdays (every team plays 8 different opponents)
  const uclDays = [23, 44, 65, 86, 100, 114, 128, 142];
  const uclGroupFixtures: MatchFixture[] = [];
  let uSeq = 1;
  const fixedTeam = uclPool[0];
  const rotating = uclPool.slice(1); // 15 teams
  for (let md = 0; md < 8; md++) {
    const order = [fixedTeam, ...rotating];
    for (let i = 0; i < 8; i++) {
      const t1 = order[i];
      const t2 = order[15 - i];
      const flip = (md + i) % 2 === 1;
      uclGroupFixtures.push({
        id: `ucl_lp_${uSeq++}`,
        competition: "ucl",
        round: md + 1,
        groupName: "LEAGUE",
        roundLabel: `دوري الأبطال · دور الدوري (ج${md + 1})`,
        dayOfSeason: uclDays[md],
        homeId: flip ? t2 : t1,
        awayId: flip ? t1 : t2,
        played: false,
      });
    }
    // Rotate clockwise
    rotating.unshift(rotating.pop()!);
  }

  // 8-club UEL Quarter-Finals (day 107)
  const uelPool = [
    ...domesticUelIds,
    ...foreignUelIds.sort(() => Math.random() - 0.5).slice(0, 6),
  ].sort(() => Math.random() - 0.5);
  const uelPairs: [string, string][] = [];
  for (let i = 0; i + 1 < uelPool.length; i += 2) {
    uelPairs.push([uelPool[i], uelPool[i + 1]]);
  }
  const uelQfFixtures = generateKnockoutFixtures("uel", uelPairs, 1, 107);

  const superHome = orderedDomestic[0].id;
  const superAway =
    prevCupWinnerId && prevCupWinnerId !== superHome
      ? prevCupWinnerId
      : orderedDomestic[1].id;
  const superCupFixture: MatchFixture = {
    id: `super_cup_${Date.now()}`,
    competition: "super_cup",
    round: 1,
    roundLabel: `${meta.superCupNameAr} ⚡`,
    dayOfSeason: 3,
    homeId: superHome,
    awayId: superAway,
    played: false,
  };

  return {
    europeClubs,
    uclGroups,
    europeFixtures: [superCupFixture, ...uclGroupFixtures, ...uelQfFixtures],
  };
}

function getSponsorName(clubId: string, leagueId: LeagueId): string {
  const map: Record<string, string> = {
    real_madrid: "طيران الإمارات VIP",
    barcelona: "سبوتيفاي العالمي",
    man_city: "طيران الاتحاد VIP",
    liverpool: "ستاندرد تشارترد",
    arsenal: "طيران الإمارات لندن",
    psg: "الخطوط القطرية VIP",
    bayern: "دويتشه تيليكوم ألمانيا",
    dortmund: "فودافون دورتموند",
    inter: "بيتسون إيطاليا",
    juventus: "جيب تورينو",
    benfica: "طيران الإمارات لشبونة",
    sporting_cp: "بيتانو البرتغال",
    fc_porto: "بيتانو بورتو",
    ajax: "زيغو أمستردام",
    psv: "برينبورت آيندهوفن",
    galatasaray: "سيكست إسطنبول",
    fenerbahce: "أوتوكوتش تركيا",
    club_brugge: "يونيبت بلجيكا",
    anderlecht: "نابوليون بروكسل",
  };
  if (map[clubId]) return map[clubId];
  if (leagueId === "premier_league") return "بنك لندن الرياضي";
  if (leagueId === "serie_a") return "مجموعة إيطاليا للاتصالات";
  if (leagueId === "ligue_1") return "مجموعة باريس للاستثمار";
  if (leagueId === "bundesliga") return "أليانز ألمانيا الرياضي";
  if (leagueId === "liga_portugal") return "مجموعة لشبونة المالية";
  if (leagueId === "eredivisie") return "فيليبس هولندا الرياضي";
  if (leagueId === "super_lig") return "الخطوط التركية الرياضية";
  if (leagueId === "belgian_pro") return "بنك بروكسل الرياضي";
  return "بنك إسبانيا الرياضي";
}

function buildRandomDecision(club: Club, day: number): PresidentDecision {
  const star = club.players.slice().sort((a, b) => b.ovr - a.ovr)[0];
  const templates: PresidentDecision[] = [
    {
      id: `dec_spon_${day}`,
      title: "🤝 عرض رعاية عالمي جديد!",
      description: "تقدمت 3 شركات كبرى لرعاية قميص النادي. اختر العرض الأنسب لميزانيتك وجماهيرك:",
      options: [
        {
          id: "opt_a",
          label: "💎 شركة طيران عالمية (+€12M فوري)",
          budgetDeltaM: 12,
          fanDelta: 4,
          sponsorName: "طيران العالم VIP",
          sponsorWeeklyM: Math.round((2.6 + club.facilities.marketing * 0.25) * 10) / 10,
          resultText: "تم توقيع عقد الرعاية الذهبي ودخلت €12M فوراً لخزينة النادي!",
        },
        {
          id: "opt_b",
          label: "📱 شركة تقنية كبرى (+€4.5M/أسبوع)",
          budgetDeltaM: 4,
          fanDelta: 6,
          sponsorName: "تيك سبورت العالمي",
          sponsorWeeklyM: Math.round((3.4 + club.facilities.marketing * 0.3) * 10) / 10,
          resultText: "صفقة رعاية طويلة الأمد رفعت الدخل الأسبوعي وأسعدت الجماهير!",
        },
      ],
    },
    {
      id: `dec_fan_${day}`,
      title: "🎟️ حملة تذاكر الجماهير",
      description: "رابطة المشجعين تطلب تخفيض أسعار تذاكر الجولة القادمة لملء المدرجات بالكامل:",
      options: [
        {
          id: "opt_a",
          label: "❤️ تخفيض التذاكر (-€2M · +12% جماهير)",
          budgetDeltaM: -2,
          fanDelta: 12,
          resultText: "الجماهير هتفت باسمك في المدرجات وارتفعت شعبيتك بقوة!",
        },
        {
          id: "opt_b",
          label: "💰 رفع أسعار مقاعد VIP (+€5M · -6% جماهير)",
          budgetDeltaM: 5,
          fanDelta: -6,
          resultText: "حققت أرباحاً فورية بقيمة €5M لكن الجماهير عبّرت عن غضبها.",
        },
      ],
    },
    {
      id: `dec_wage_${day}`,
      title: `💼 وكيل ${star?.name || "نجم الفريق"} يطلب تحسين العقد`,
      description: "نجم النادي يطالب بزيادة في راتبه الأسبوعي بعد تألقه مؤخراً:",
      options: [
        {
          id: "opt_a",
          label: "✅ الموافقة (+€25K راتب · +7% جماهير)",
          budgetDeltaM: -1.5,
          fanDelta: 7,
          wageBoostPlayerId: star?.id,
          wageBoostK: 25,
          resultText: `سعد ${star?.name || "اللاعب"} بالتجديد وارتفعت الروح المعنوية في النادي!`,
        },
        {
          id: "opt_b",
          label: "🛡️ رفض الطلب (الحفاظ على الميزانية · -5% جماهير)",
          budgetDeltaM: 0,
          fanDelta: -5,
          resultText: "فرضت سياسة صارمة للرواتب وحافظت على استقرار الميزانية.",
        },
      ],
    },
    {
      id: `dec_tv_${day}`,
      title: "📺 فيلم وثائقي عن كواليس النادي",
      description: "منصة عالمية تعرض تصوير موسم النادي من الداخل مقابل مبلغ فوري:",
      options: [
        {
          id: "opt_a",
          label: "🎬 قبول التصوير (+€9M · +5% جماهير)",
          budgetDeltaM: 9,
          fanDelta: 5,
          resultText: "انتشر الوثائقي عالمياً وجلب €9M وشهرة ضخمة للنادي!",
        },
        {
          id: "opt_b",
          label: "🔒 الحفاظ على سرية الفريق (+€0 · +2% جماهير)",
          budgetDeltaM: 0,
          fanDelta: 2,
          resultText: "أثنى المدرب على قرارك لحماية تركيز اللاعبين.",
        },
      ],
    },
  ];
  return templates[Math.floor(Math.random() * templates.length)];
}

function clampMorale(v: number): number {
  return Math.max(20, Math.min(100, Math.round(v)));
}

export function getSquadMorale(club: Club): number {
  const active = club.players.filter((p) => !p.onLoanTo);
  if (!active.length) return 78;
  const sum = active.reduce((s, p) => s + (typeof p.morale === "number" ? p.morale : 78), 0);
  return Math.round(sum / active.length);
}

function assignInitialContracts(players: Player[]) {
  players.forEach((p, idx) => {
    if (typeof p.contractYears !== "number") {
      // Give a realistic spread (1..4 yrs) so a few contracts need renewal soon
      p.contractYears = (idx % 4) + 1;
    }
    if (typeof p.morale !== "number") {
      p.morale = 76 + (idx % 12);
    }
  });
}

function buildPressConference(club: Club, day: number): PressConference {
  const templates: PressConference[] = [
    {
      id: `pc_${day}_1`,
      contextAr: "🎙️ المؤتمر الصحفي قبل الجولة القادمة",
      questionAr: `الصحفي: "سيادة الرئيس، هل ${club.nameAr} قادر فعلاً على اكتساح جميع البطولات هذا الموسم أم أن الضغوط بدأت تؤثر؟"`,
      options: [
        {
          id: "fiery",
          tone: "fiery",
          label: "🔥 تصريح ناري: سنكتسح الجميع ولا نخشى أحداً!",
          moraleDelta: 6,
          fansDelta: 4,
          boardDelta: 1,
          responseAr: "أشعل تصريحك حماس الجماهير وغرفة الملابس!",
        },
        {
          id: "calm",
          tone: "calm",
          label: "🧠 هادئ: نركز على كل مباراة خطوة بخطوة",
          moraleDelta: 3,
          fansDelta: 1,
          boardDelta: 3,
          responseAr: "أثنى مجلس الإدارة على اتزانك وحكمتك الإعلامية.",
        },
        {
          id: "humble",
          tone: "humble",
          label: "🤝 متواضع: الفضل للاعبين والجهاز الفني",
          moraleDelta: 7,
          fansDelta: 2,
          boardDelta: 2,
          responseAr: "شعر اللاعبون بتقدير كبير وارتفعت الروح المعنوية!",
        },
      ],
    },
    {
      id: `pc_${day}_2`,
      contextAr: "🎙️ سؤال ساخن حول سوق الانتقالات",
      questionAr: `الصحفي: "الجماهير تتساءل عن صفقات جديدة في ${club.nameAr}.. هل ستفجرون الميركاتو قريباً؟"`,
      options: [
        {
          id: "fiery",
          tone: "fiery",
          label: "🔥 نراقب أفضل نجوم العالم ولن نبخل على النادي!",
          moraleDelta: 2,
          fansDelta: 5,
          boardDelta: 0,
          responseAr: "اشتعلت منصات التواصل بتفاؤل الجماهير بصفقات كبرى!",
        },
        {
          id: "calm",
          tone: "calm",
          label: "🧠 لدينا قائمة رائعة وثقتنا كاملة بنجومنا الحاليين",
          moraleDelta: 8,
          fansDelta: 1,
          boardDelta: 3,
          responseAr: "ازدادت ثقة اللاعبين بأنفسهم وارتفعت معنويات غرفة الملابس!",
        },
        {
          id: "humble",
          tone: "humble",
          label: "🌱 نراهن على أكاديميتنا والمواهب الشابة",
          moraleDelta: 4,
          fansDelta: 2,
          boardDelta: 4,
          responseAr: "أشاد مجلس الإدارة برؤيتك المستدامة للمستقبل.",
        },
      ],
    },
    {
      id: `pc_${day}_3`,
      contextAr: "🎙️ حديث الإعلام عن المنافسين",
      questionAr: `الصحفي: "بعض المنافسين صرّحوا أنهم سيتفوقون على ${club.nameAr} هذا الموسم.. ما ردك؟"`,
      options: [
        {
          id: "fiery",
          tone: "fiery",
          label: "🔥 الرد سيكون في أرض الملعب وبالأهداف!",
          moraleDelta: 7,
          fansDelta: 4,
          boardDelta: 2,
          responseAr: "تصفيق حار في القاعة وحماس ناري بين اللاعبين!",
        },
        {
          id: "calm",
          tone: "calm",
          label: "🧠 نحترم جميع الأندية ونترك الكلام للنتائج",
          moraleDelta: 4,
          fansDelta: 2,
          boardDelta: 3,
          responseAr: "رد دبلوماسي راقٍ نال إعجاب الإدارة والجماهير.",
        },
        {
          id: "humble",
          tone: "humble",
          label: "🤝 المنافسة القوية تجعلنا أقوى وأكثر تركيزاً",
          moraleDelta: 5,
          fansDelta: 1,
          boardDelta: 3,
          responseAr: "زاد تركيز الفريق قبل المواجهات الحاسمة.",
        },
      ],
    },
  ];
  return templates[Math.floor(Math.random() * templates.length)];
}

function buildGiantJobOffer(currentLeagueId: LeagueId, currentClubId: string, season: number): JobOffer | null {
  const allCandidates: { leagueId: LeagueId; clubId: string }[] = [
    { leagueId: "premier_league", clubId: "man_city" },
    { leagueId: "premier_league", clubId: "arsenal" },
    { leagueId: "premier_league", clubId: "liverpool" },
    { leagueId: "la_liga", clubId: "real_madrid" },
    { leagueId: "la_liga", clubId: "barcelona" },
    { leagueId: "bundesliga", clubId: "bayern" },
    { leagueId: "ligue_1", clubId: "psg" },
    { leagueId: "serie_a", clubId: "inter" },
    { leagueId: "serie_a", clubId: "ac_milan" },
  ];
  const candidates = allCandidates.filter((x) => x.clubId !== currentClubId && x.leagueId !== currentLeagueId);

  if (!candidates.length) return null;
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  const meta = getLeagueMeta(pick.leagueId);
  const leagueClubs = createClubsForLeague(pick.leagueId);
  const target = leagueClubs.find((c) => c.id === pick.clubId);
  if (!target) return null;

  return {
    id: `job_${season}_${target.id}`,
    leagueId: pick.leagueId,
    clubId: target.id,
    clubNameAr: target.nameAr,
    leagueNameAr: meta.nameAr,
    flag: meta.flag,
    budgetM: target.budgetM,
    reputation: target.reputation,
    messageAr: `مجلس إدارة ${target.nameAr} منبهر بنجاحاتك ويعرض عليك رئاسة النادي في ${meta.nameAr} بميزانية ${formatMoneyM(target.budgetM)}! (ستحتفظ بكل ألقابك وتاريخك الرئاسي)`,
  };
}

function generateFreeAgents(
  season: number,
  usedNames: Set<string>,
  count = 8
): Player[] {
  const result: Player[] = [];
  const positions: Player["position"][] = ["FWD", "MID", "DEF", "GK", "MID", "FWD", "DEF", "MID"];
  for (let i = 0; i < count; i++) {
    const pos = positions[i % positions.length];
    const isVeteran = i % 2 === 0;
    const p = createUniqueRegen(pos, isVeteran ? 88 : 80, season, usedNames, true);
    if (isVeteran) {
      p.age = 29 + Math.floor(Math.random() * 5);
      p.ovr = Math.max(78, Math.min(85, p.ovr + 2));
      p.potential = p.ovr;
      p.wageK = Math.max(55, Math.round((p.ovr - 65) * 7.5));
      p.valueM = Math.max(4, Math.round((p.ovr - 70) * 1.4 * 10) / 10);
    } else {
      p.age = 21 + Math.floor(Math.random() * 5);
      p.ovr = Math.max(73, Math.min(80, p.ovr));
      p.wageK = Math.max(25, Math.round((p.ovr - 62) * 3.2));
    }
    p.id = `fa_${season}_${i}_${Math.random().toString(36).slice(2, 6)}`;
    p.contractYears = 0;
    p.morale = 82;
    result.push(p);
  }
  return result.sort((a, b) => b.ovr - a.ovr);
}

export interface AchievementDef {
  id: string;
  icon: string;
  titleAr: string;
  descAr: string;
}

export const ACHIEVEMENT_CATALOG: AchievementDef[] = [
  { id: "first_trophy", icon: "🏆", titleAr: "أول بطولة", descAr: "التتويج بأول لقب في مسيرتك" },
  { id: "league_champ", icon: "👑", titleAr: "بطل الدوري", descAr: "الفوز بلقب الدوري المحلي" },
  { id: "ucl_king", icon: "🌟", titleAr: "ملك أوروبا", descAr: "التتويج بدوري أبطال أوروبا" },
  { id: "treble", icon: "🔥", titleAr: "الثلاثية التاريخية", descAr: "الدوري + الكأس + دوري الأبطال في موسم واحد" },
  { id: "invincibles", icon: "🛡️", titleAr: "موسم اللاهزيمة", descAr: "إنهاء الدوري بدون أي خسارة" },
  { id: "cwc_champ", icon: "🌍", titleAr: "بطل العالم للأندية", descAr: "التتويج بكأس العالم للأندية" },
  { id: "academy_star", icon: "🌱", titleAr: "صانع النجوم", descAr: "وصول موهبة أكاديمية إلى 88+ OVR" },
  { id: "galactico", icon: "💎", titleAr: "غالاكتيكوس", descAr: "امتلاك لاعب بتقييم 92+ OVR في فريقك" },
  { id: "billionaire", icon: "💰", titleAr: "إمبراطورية مالية", descAr: "وصول ميزانية النادي إلى €500M+" },
  { id: "century_wins", icon: "⚡", titleAr: "نادي المئة", descAr: "تحقيق 100 انتصار في مسيرتك" },
  { id: "journeyman", icon: "✈️", titleAr: "الرئيس المتنقل", descAr: "قبول عرض رئاسة نادٍ عملاق آخر" },
  { id: "world_cup_star", icon: "🌐", titleAr: "بطل المونديال", descAr: "تتويج نجم من ناديك بكأس العالم للمنتخبات" },
];

const NATIONAL_TEAMS: { nameAr: string; flag: string; str: number }[] = [
  { nameAr: "الأرجنتين", flag: "🇦🇷", str: 90 },
  { nameAr: "فرنسا", flag: "🇫🇷", str: 91 },
  { nameAr: "إسبانيا", flag: "🇪🇸", str: 90 },
  { nameAr: "البرازيل", flag: "🇧🇷", str: 88 },
  { nameAr: "إنجلترا", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", str: 89 },
  { nameAr: "ألمانيا", flag: "🇩🇪", str: 87 },
  { nameAr: "البرتغال", flag: "🇵🇹", str: 87 },
  { nameAr: "هولندا", flag: "🇳🇱", str: 85 },
  { nameAr: "إيطاليا", flag: "🇮🇹", str: 85 },
  { nameAr: "المغرب", flag: "🇲🇦", str: 83 },
  { nameAr: "كرواتيا", flag: "🇭🇷", str: 82 },
  { nameAr: "بلجيكا", flag: "🇧🇪", str: 83 },
  { nameAr: "الأوروغواي", flag: "🇺🇾", str: 84 },
  { nameAr: "كولومبيا", flag: "🇨🇴", str: 82 },
  { nameAr: "اليابان", flag: "🇯🇵", str: 81 },
  { nameAr: "مصر", flag: "🇪🇬", str: 80 },
];

function evaluateAchievements(
  state: CareerState,
  userClub: Club,
  opts?: { invincible?: boolean; treble?: boolean; wcBoosted?: boolean; journeyman?: boolean }
) {
  if (!Array.isArray(state.unlockedAchievements)) state.unlockedAchievements = [];
  const set = new Set(state.unlockedAchievements);
  const newlyUnlocked: AchievementDef[] = [];

  const grant = (id: string) => {
    if (set.has(id)) return;
    const def = ACHIEVEMENT_CATALOG.find((a) => a.id === id);
    if (!def) return;
    set.add(id);
    state.unlockedAchievements.push(id);
    newlyUnlocked.push(def);
  };

  const totalTrophies =
    (state.trophiesLeague || 0) +
    (state.trophiesCup || 0) +
    (state.trophiesUcl || 0) +
    (state.trophiesUel || 0) +
    (state.trophiesSuperCup || 0) +
    (state.trophiesEuroSuper || 0) +
    (state.trophiesCwc || 0);

  if (totalTrophies >= 1) grant("first_trophy");
  if ((state.trophiesLeague || 0) >= 1) grant("league_champ");
  if ((state.trophiesUcl || 0) >= 1) grant("ucl_king");
  if (opts?.treble) grant("treble");
  if (opts?.invincible) grant("invincibles");
  if ((state.trophiesCwc || 0) >= 1) grant("cwc_champ");
  if (userClub.players.some((p) => p.isYouthProduct && p.ovr >= 88)) grant("academy_star");
  if (userClub.players.some((p) => p.ovr >= 92)) grant("galactico");
  if (userClub.budgetM >= 500) grant("billionaire");
  if ((state.careerWins || 0) >= 100) grant("century_wins");
  if (opts?.journeyman) grant("journeyman");
  if (opts?.wcBoosted) grant("world_cup_star");

  for (const def of newlyUnlocked) {
    state.news.unshift({
      id: `ach_${def.id}_${Date.now()}`,
      day: state.dayOfSeason,
      dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
      title: `🏅 وسام إنجاز جديد: ${def.icon} ${def.titleAr}!`,
      body: def.descAr,
      type: "season",
    });
  }
}

function buildSeasonAwards(
  state: CareerState,
  bdRecord: BallonDorRecord | null
): SeasonAwardsRecord {
  const leagueEntries: { pl: Player; club: Club; score: number }[] = [];
  for (const c of state.clubs) {
    for (const pl of c.players) {
      if (pl.onLoanTo) continue;
      const sc = pl.goals * 2.5 + pl.assists * 1.6 + pl.ovr * 1.1;
      leagueEntries.push({ pl, club: c, score: sc });
    }
  }

  const topBoot = leagueEntries
    .slice()
    .sort((a, b) => b.pl.goals - a.pl.goals || b.pl.ovr - a.pl.ovr)[0];
  const topPlaymaker = leagueEntries
    .slice()
    .sort((a, b) => b.pl.assists - a.pl.assists || b.pl.ovr - a.pl.ovr)[0];
  const youngPool = leagueEntries.filter((x) => x.pl.age <= 21);
  const topYoung = (youngPool.length ? youngPool : leagueEntries)
    .slice()
    .sort((a, b) => b.pl.ovr * 2 + b.pl.goals + b.pl.assists - (a.pl.ovr * 2 + a.pl.goals + a.pl.assists))[0];

  const pickBestByPos = (pos: Player["position"], count: number): TeamOfSeasonSlot[] =>
    leagueEntries
      .filter((x) => x.pl.position === pos)
      .sort((a, b) => b.score - a.score)
      .slice(0, count)
      .map((x) => ({
        playerName: x.pl.name,
        clubName: x.club.shortName || x.club.nameAr,
        position: pos,
        ovr: x.pl.ovr,
        goals: x.pl.goals,
        assists: x.pl.assists,
        isUserClub: x.club.id === state.userClubId,
      }));

  const teamOfTheSeason: TeamOfSeasonSlot[] = [
    ...pickBestByPos("GK", 1),
    ...pickBestByPos("DEF", 4),
    ...pickBestByPos("MID", 3),
    ...pickBestByPos("FWD", 3),
  ];

  return {
    season: state.season,
    ballonDor: bdRecord
      ? {
          playerName: bdRecord.playerName,
          clubName: bdRecord.clubName,
          ovr: bdRecord.ovr,
          goals: bdRecord.goals,
        }
      : {
          playerName: topBoot?.pl.name || "-",
          clubName: topBoot?.club.nameAr || "-",
          ovr: topBoot?.pl.ovr || 85,
          goals: topBoot?.pl.goals || 0,
        },
    goldenBoot: {
      playerName: topBoot?.pl.name || "-",
      clubName: topBoot?.club.nameAr || "-",
      goals: topBoot?.pl.goals || 0,
    },
    playmaker: {
      playerName: topPlaymaker?.pl.name || "-",
      clubName: topPlaymaker?.club.nameAr || "-",
      assists: topPlaymaker?.pl.assists || 0,
    },
    goldenBoy: {
      playerName: topYoung?.pl.name || "-",
      clubName: topYoung?.club.nameAr || "-",
      age: topYoung?.pl.age || 20,
      ovr: topYoung?.pl.ovr || 82,
    },
    teamOfTheSeason,
  };
}

function simulateNationalWorldCup(state: CareerState, userClub: Club): WorldCupRecord {
  const pool = [...NATIONAL_TEAMS].sort(() => Math.random() - 0.5);
  const playKnockout = (a: (typeof NATIONAL_TEAMS)[0], b: (typeof NATIONAL_TEAMS)[0]) => {
    const scoreA = a.str + (Math.random() * 14 - 7);
    const scoreB = b.str + (Math.random() * 14 - 7);
    return scoreA >= scoreB ? a : b;
  };
  // R16 -> QF -> SF -> Final
  let round = pool;
  while (round.length > 2) {
    const next: typeof round = [];
    for (let i = 0; i < round.length; i += 2) {
      next.push(playKnockout(round[i], round[i + 1]));
    }
    round = next;
  }
  const winner = playKnockout(round[0], round[1]);
  const runnerUp = winner.nameAr === round[0].nameAr ? round[1] : round[0];
  const g1 = 1 + Math.floor(Math.random() * 3);
  const g2 = Math.floor(Math.random() * g1);
  const finalScore = `${g1}-${g2}`;

  // Pick tournament MVP from players of winner country across all clubs
  const allPlayers = [...state.clubs, ...(state.europeClubs || [])].flatMap((c) => c.players);
  const nationStars = allPlayers
    .filter((p) => p.nationality === winner.nameAr)
    .sort((a, b) => b.ovr - a.ovr);
  const mvpName = nationStars[0]?.name || `نجم ${winner.nameAr}`;

  // Boost user players who won the World Cup (+2 OVR, +18% value, 100 morale)
  const boosted: string[] = [];
  for (const pl of userClub.players) {
    if (pl.nationality === winner.nameAr) {
      pl.ovr = Math.min(96, pl.ovr + 2);
      pl.valueM = Math.round(pl.valueM * 1.18 * 10) / 10;
      pl.morale = 100;
      boosted.push(`${pl.name} (${pl.ovr})`);
    }
  }

  return {
    year: state.season,
    winnerAr: winner.nameAr,
    winnerFlag: winner.flag,
    runnerUpAr: runnerUp.nameAr,
    runnerUpFlag: runnerUp.flag,
    finalScore,
    mvpName,
    mvpCountryAr: winner.nameAr,
    userClubStarsBoosted: boosted,
  };
}

export function createNewCareer(
  leagueId: LeagueId,
  userClubId: string,
  presidentName = "الرئيس"
): CareerState {
  const meta = getLeagueMeta(leagueId);
  const clubs = createClubsForLeague(leagueId);
  const userClub = clubs.find((c) => c.id === userClubId) || clubs[0];
  assignInitialContracts(userClub.players);
  const clubIds = clubs.map((c) => c.id);
  const leagueFixtures = generateLeagueFixtures(clubIds);

  const others = clubIds
    .filter((id) => id !== userClub.id)
    .sort(() => Math.random() - 0.5)
    .slice(0, 15);
  const cupFixtures = generateCupRoundFixtures([userClub.id, ...others], 1, 74, meta.cupNameAr);

  const { europeClubs, uclGroups, europeFixtures } = buildSeasonCompetitions(leagueId, clubs);

  const table: LeagueRow[] = clubs.map((c) => makeEmptyRow(c.id));

  const existingPlayerNames = new Set(clubs.flatMap((c) => c.players.map((p) => p.name)));
  const existingCoachNames = new Set(clubs.map((c) => c.coach.name));
  const transferMarket = createInitialTransferMarket().filter((p) => !existingPlayerNames.has(p.name));
  transferMarket.forEach((p) => existingPlayerNames.add(p.name));
  const coachMarket = createInitialCoachMarket().filter((c) => !existingCoachNames.has(c.name));
  const freeAgents = generateFreeAgents(2026, existingPlayerNames, 8);
  const initialTactics: ClubTactics = { formation: "4-3-3", mentality: "balanced" };
  const startingXIIds = autoPickStartingXI(userClub, initialTactics.formation);

  const weeklySponsor =
    Math.round((0.5 + userClub.facilities.marketing * 0.22 + userClub.reputation * 0.015) * 10) / 10;

  return {
    version: 4,
    leagueId,
    season: 2026,
    dayOfSeason: 1,
    userClubId: userClub.id,
    presidentName,
    fanHappiness: 78,
    boardConfidence: 78,
    lastTeamTalkDay: -20,
    tactics: initialTactics,
    startingXIIds,
    clubs,
    europeClubs,
    table,
    fixtures: [...leagueFixtures, ...cupFixtures, ...europeFixtures],
    cupRound: 1,
    cupWinnerId: null,
    uclGroups,
    uclRound: 0,
    uclWinnerId: null,
    uelRound: 1,
    uelWinnerId: null,
    superCupWinnerId: null,
    euroSuperWinnerId: null,
    cwcRound: 1,
    cwcWinnerId: null,
    transferMarket,
    freeAgents,
    coachMarket,
    incomingOffers: [],
    pendingDecision: null,
    pendingPressConference: null,
    pendingJobOffer: null,
    lastBigMatch: null,
    lastSeasonAwards: null,
    lastWorldCup: null,
    worldCupHistory: [],
    unlockedAchievements: [],
    sponsor: {
      id: "sp_main",
      name: getSponsorName(userClub.id, leagueId),
      weeklyIncomeM: weeklySponsor,
      titleBonusM: 25,
      seasonsLeft: 2,
    },
    news: [
      {
        id: "n_init",
        day: 1,
        dateLabel: formatSeasonDate(2026, 1),
        title: `👑 تنصيبك رئيساً لنادي ${userClub.nameAr}!`,
        body: `ميزانيتك ${formatMoneyM(userClub.budgetM)}. نافس على ${meta.nameAr} و${meta.cupNameAr} ودوري الأبطال وكأس العالم للأندية!`,
        type: "season",
      },
    ],
    totalIncomeM: 0,
    totalExpenseM: 0,
    trophiesLeague: 0,
    trophiesCup: 0,
    trophiesUcl: 0,
    trophiesUel: 0,
    trophiesSuperCup: 0,
    trophiesEuroSuper: 0,
    trophiesCwc: 0,
    ballonDorHistory: [],
    youthAcademy: generateInitialYouthAcademy(userClub.facilities.youth),
    activeScoutMissions: [],
    seasonHistory: [],
    clubLegends: [],
    biggestWin: null,
    careerWins: 0,
    careerDraws: 0,
    careerLosses: 0,
    careerGoalsFor: 0,
    seasonFinished: false,
  };
}

function simulateSingleMatch(
  home: Club,
  away: Club,
  needsWinner: boolean,
  userClubId?: string,
  userTactics?: ClubTactics
) {
  const homeStr = getClubOvr(home) + 2.4 + home.facilities.stadium * 0.15;
  const awayStr = getClubOvr(away);
  const diff = (homeStr - awayStr) / 14;

  let homeMod = 1.0;
  let awayMod = 1.0;
  if (userTactics && userClubId && (home.id === userClubId || away.id === userClubId)) {
    const isH = home.id === userClubId;
    if (userTactics.mentality === "attacking") {
      if (isH) { homeMod = 1.18; awayMod = 1.10; } else { awayMod = 1.18; homeMod = 1.10; }
    } else if (userTactics.mentality === "defensive") {
      if (isH) { homeMod = 0.86; awayMod = 0.80; } else { awayMod = 0.86; homeMod = 0.80; }
    } else if (userTactics.mentality === "gegenpress") {
      if (isH) { homeMod = 1.14; awayMod = 0.96; } else { awayMod = 1.14; homeMod = 0.96; }
    }
  }

  const uniqueMythicCount = (c: Club) =>
    new Set(
      c.players
        .filter((p) => p.mythicTrait && p.injuredDays === 0 && !p.onLoanTo)
        .map((p) => p.mythicTrait!)
    ).size;
  const homeMythicBoost = Math.min(0.55, uniqueMythicCount(home) * 0.2);
  const awayMythicBoost = Math.min(0.55, uniqueMythicCount(away) * 0.2);

  // Huge mismatch amplifier: allows realistic 7-0..12-0 demolitions ONLY vs much weaker opponents,
  // while keeping clashes between top rivals (Real Madrid, Chelsea, etc.) fierce and realistic!
  const homeMismatch = diff > 0.85 ? (diff - 0.85) * 1.9 : 0;
  const awayMismatch = diff < -0.85 ? (-diff - 0.85) * 1.9 : 0;

  const expectedHome = Math.max(
    0.25,
    Math.min(7.5, (1.42 + diff * 0.95 + homeMismatch + homeMythicBoost + (Math.random() - 0.5) * 0.55) * homeMod)
  );
  const expectedAway = Math.max(
    0.2,
    Math.min(7.0, (1.12 - diff * 0.95 + awayMismatch + awayMythicBoost + (Math.random() - 0.5) * 0.55) * awayMod)
  );

  // True Knuth Poisson sampler — realistic 0..5 scores in normal games, open up to 12 goals in massive mismatches!
  const samplePoisson = (lambda: number, maxGoals = 12): number => {
    const safeLambda = Math.max(0.05, lambda);
    const L = Math.exp(-safeLambda);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= Math.random();
    } while (p > L && k <= maxGoals);
    return Math.min(maxGoals, k - 1);
  };

  const homeGoals = samplePoisson(expectedHome, 12);
  const awayGoals = samplePoisson(expectedAway, 12);

  const goals: BigMatchGoalEvent[] = [];
  const pickWeighted = (pool: Player[], weights: number[]): Player | undefined => {
    const total = weights.reduce((s, w) => s + w, 0);
    if (total <= 0) return pool[0];
    let r = Math.random() * total;
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i];
      if (r <= 0) return pool[i];
    }
    return pool[pool.length - 1];
  };
  const assignGoals = (club: Club, count: number, isHome: boolean) => {
    const outfield = club.players.filter((p) => p.position !== "GK" && p.injuredDays === 0 && !p.onLoanTo);
    const pool = outfield.length > 0 ? outfield : club.players;
    const goalWeights = pool.map((p) => {
      const base = Math.pow(Math.max(8, p.ovr - 56), 1.35);
      const posMult = p.position === "FWD" ? 4.2 : p.position === "MID" ? 1.7 : 0.35;
      const mythicMult = getPlayerMythicTrait(p)?.goalMult || 1.0;
      return base * posMult * mythicMult;
    });
    const assistWeights = pool.map((p) => {
      const base = Math.pow(Math.max(8, p.ovr - 56), 1.3);
      const posMult = p.position === "MID" ? 3.5 : p.position === "FWD" ? 2.4 : 0.9;
      const mythicMult = getPlayerMythicTrait(p)?.assistMult || 1.0;
      return base * posMult * mythicMult;
    });

    for (let i = 0; i < count; i++) {
      const scorer = pickWeighted(pool, goalWeights) || club.players[0];
      if (scorer) {
        scorer.goals += 1;
        let assisterName: string | undefined;
        if (Math.random() < 0.78 && pool.length > 1) {
          const assister = pickWeighted(pool, assistWeights);
          if (assister && assister.id !== scorer.id) {
            assister.assists += 1;
            assisterName = assister.name;
          }
        }
        goals.push({
          minute: 4 + Math.floor(Math.random() * 86),
          playerName: scorer.name,
          assisterName,
          isHome,
        });
      }
    }
  };
  assignGoals(home, homeGoals, true);
  assignGoals(away, awayGoals, false);
  goals.sort((a, b) => a.minute - b.minute);

  let penaltiesWinnerId: string | undefined;
  if (needsWinner && homeGoals === awayGoals) {
    penaltiesWinnerId = Math.random() < 0.5 + diff * 0.08 ? home.id : away.id;
  }

  const homePossession = Math.max(34, Math.min(68, Math.round(50 + diff * 6 + (Math.random() - 0.5) * 8)));
  const homeShots = Math.max(homeGoals + 2, Math.round(9 + diff * 2.5 + Math.random() * 6));
  const awayShots = Math.max(awayGoals + 2, Math.round(8 - diff * 2.0 + Math.random() * 6));
  const motmPool = homeGoals >= awayGoals ? home.players : away.players;
  const motm =
    goals.length > 0
      ? goals[0].playerName
      : motmPool.slice().sort((a, b) => b.ovr - a.ovr)[0]?.name || "نجم المباراة";

  return { homeGoals, awayGoals, penaltiesWinnerId, goals, homePossession, homeShots, awayShots, motm };
}

function updateRowWithResult(row: LeagueRow, gf: number, ga: number) {
  row.played += 1;
  row.gf += gf;
  row.ga += ga;
  if (gf > ga) {
    row.won += 1;
    row.points += 3;
  } else if (gf < ga) {
    row.lost += 1;
  } else {
    row.drawn += 1;
    row.points += 1;
  }
}

export interface LiveMatchOverride {
  fixtureId: string;
  homeGoals: number;
  awayGoals: number;
  goals: BigMatchGoalEvent[];
  penaltiesWinnerId?: string;
  homePossession: number;
  homeShots: number;
  awayShots: number;
}

export function advanceCareerDays(
  prev: CareerState,
  days: number,
  liveOverride?: LiveMatchOverride
): CareerState {
  if (prev.seasonFinished) return prev;
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const meta = getLeagueMeta(state.leagueId || "la_liga");
  const userClub = state.clubs.find((c) => c.id === state.userClubId)!;
  const clubMap = getAllClubMap(state);
  const rowMap = new Map<string, LeagueRow>(state.table.map((r) => [r.clubId, r]));

  const pushNews = (title: string, body: string, type: NewsItem["type"], day: number) => {
    state.news.unshift({
      id: `n_${day}_${Math.random().toString(36).slice(2, 7)}`,
      day,
      dateLabel: formatSeasonDate(state.season, day),
      title,
      body,
      type,
    });
    if (state.news.length > 50) state.news = state.news.slice(0, 50);
  };

  const awardUserMoney = (amountM: number) => {
    userClub.budgetM = Math.round((userClub.budgetM + amountM) * 100) / 100;
    state.totalIncomeM = Math.round((state.totalIncomeM + amountM) * 100) / 100;
  };

  for (let step = 0; step < days; step++) {
    if (state.dayOfSeason >= SEASON_TOTAL_DAYS) break;
    state.dayOfSeason += 1;
    const d = state.dayOfSeason;

    for (const pl of userClub.players) {
      if (pl.injuredDays > 0) {
        const healStep = userClub.facilities.medical >= 7 ? 2 : 1;
        pl.injuredDays = Math.max(0, pl.injuredDays - healStep);
      } else {
        pl.fitness = Math.min(100, pl.fitness + 2);
      }
    }

    // Daily fitness recovery scaled by Medical Center level
    const dailyRec = Math.round(4 + userClub.facilities.medical * 0.45);
    for (const pl of userClub.players) {
      if (pl.injuredDays <= 0 && !pl.onLoanTo) {
        pl.fitness = Math.min(100, (typeof pl.fitness === "number" ? pl.fitness : 96) + dailyRec);
      }
    }

    // Expire old incoming offers
    state.incomingOffers = (state.incomingOffers || []).filter((o) => o.expiresDay >= d);

    // Weekly economy, training, incoming offers & president decisions
    if (d % 7 === 0) {
      const wages = getWeeklyWagesM(userClub);
      const facilityUpkeep =
        Math.round(
          (userClub.facilities.stadium +
            userClub.facilities.training +
            userClub.facilities.youth +
            userClub.facilities.medical +
            userClub.facilities.marketing) *
            0.095 *
            100
        ) / 100;
      const fanBoost = 0.8 + ((state.fanHappiness ?? 78) / 100) * 0.35;
      const merchIncome =
        Math.round((userClub.facilities.marketing * 0.16 + userClub.reputation * 0.01) * fanBoost * 100) / 100;
      const sponsorIncome = state.sponsor.weeklyIncomeM;

      const net = sponsorIncome + merchIncome - wages - facilityUpkeep;
      userClub.budgetM = Math.round((userClub.budgetM + net) * 100) / 100;
      state.totalIncomeM = Math.round((state.totalIncomeM + sponsorIncome + merchIncome) * 100) / 100;
      state.totalExpenseM = Math.round((state.totalExpenseM + wages + facilityUpkeep) * 100) / 100;

      const growChance = 0.018 + userClub.facilities.training * 0.006;
      for (const pl of userClub.players) {
        const cap = pl.potential ?? 92;
        if (pl.age <= 23 && pl.ovr < cap && Math.random() < growChance) {
          pl.ovr += 1;
          pl.valueM = Math.round(pl.valueM * 1.06 * 10) / 10;
        }
      }

      // Generate incoming transfer offer for one of user's players (~28% weekly chance if < 2 active)
      if (state.incomingOffers.length < 2 && userClub.players.length > 13 && Math.random() < 0.28) {
        const candidates = userClub.players.filter(
          (p) => !state.incomingOffers.some((o) => o.playerId === p.id)
        );
        const target = candidates[Math.floor(Math.random() * Math.min(candidates.length, 10))];
        if (target) {
          const buyers = ["باريس سان جيرمان", "مانشستر سيتي", "بايرن ميونخ", "ريال مدريد", "تشيلسي", "الهلال السعودي", "ليفربول", "إنتر ميلان"].filter(
            (b) => b !== userClub.nameAr
          );
          const buyer = buyers[Math.floor(Math.random() * buyers.length)];
          const mult = 0.96 + Math.random() * 0.28;
          const offerM = Math.max(3, Math.round(target.valueM * mult * 10) / 10);
          state.incomingOffers.push({
            id: `off_${d}_${target.id}`,
            playerId: target.id,
            playerName: target.name,
            playerOvr: target.ovr,
            buyerClubName: buyer,
            offerM,
            negotiated: false,
            expiresDay: d + 14,
          });
          pushNews(`💰 عرض رسمي لضم ${target.name}`, `${buyer} يعرض ${formatMoneyM(offerM)} — راجع مكتب الرئيس!`, "transfer", d);
        }
      }

      // Generate President Decision periodically (~24% weekly chance if none pending)
      if (!state.pendingDecision && d >= 14 && Math.random() < 0.24) {
        state.pendingDecision = buildRandomDecision(userClub, d);
      }

      // Generate Press Conference periodically (~38% weekly chance if none pending)
      if (!state.pendingPressConference && d >= 10 && Math.random() < 0.38) {
        state.pendingPressConference = buildPressConference(userClub, d);
      }
    }

    // Tick active Global Scouting Missions daily
    if (!Array.isArray(state.youthAcademy)) state.youthAcademy = [];
    if (!Array.isArray(state.activeScoutMissions)) state.activeScoutMissions = [];
    if (state.activeScoutMissions.length > 0) {
      const getExistingMythicSet = () =>
        new Set<string>([
          ...userClub.players.map((p) => p.mythicTrait).filter((x): x is NonNullable<typeof x> => Boolean(x)),
          ...(state.youthAcademy || []).map((y) => y.mythicTrait).filter((x): x is NonNullable<typeof x> => Boolean(x)),
        ]);
      const remainingMissions: ScoutMission[] = [];
      for (const m of state.activeScoutMissions) {
        m.daysRemaining -= 1;
        if (m.daysRemaining <= 0) {
          const count = userClub.facilities.youth >= 6 && Math.random() < 0.5 ? 2 : 1;
          const found: YouthProspect[] = [];
          for (let k = 0; k < count; k++) {
            const p = generateYouthProspect(
              m.region,
              userClub.facilities.youth,
              d,
              k + 1,
              m.targetRole,
              getExistingMythicSet()
            );
            found.push(p);
            if (state.youthAcademy.length < 10) {
              state.youthAcademy.unshift(p);
            }
          }
          const best = found.slice().sort((a, b) => b.potential - a.potential)[0];
          const bestRoleLabel = best.role ? `${best.role} (${ROLE_AR_LABELS[best.role]})` : best.position;
          pushNews(
            `🌱 تقرير الكشافين من ${m.flag} ${m.regionNameAr}`,
            `تم اكتشاف ${best.name} (${bestRoleLabel} · ${best.age} سنة · تقييم ${best.ovr} / إمكانية ⭐${best.potential})! راجع الأكاديمية.`,
            "transfer",
            d
          );
        } else {
          remainingMissions.push(m);
        }
      }
      state.activeScoutMissions = remainingMissions;
    }

    // Passive homegrown academy intake every 45 days
    if (d % 45 === 0 && state.youthAcademy.length < 8) {
      const homeRegion: ScoutRegionId =
        state.leagueId === "la_liga"
          ? "spain"
          : state.leagueId === "premier_league"
          ? "england"
          : state.leagueId === "ligue_1"
          ? "france"
          : state.leagueId === "bundesliga"
          ? "germany"
          : "spain";
      const ownedMythics = new Set<string>([
        ...userClub.players.map((p) => p.mythicTrait).filter((x): x is NonNullable<typeof x> => Boolean(x)),
        ...(state.youthAcademy || []).map((y) => y.mythicTrait).filter((x): x is NonNullable<typeof x> => Boolean(x)),
      ]);
      const localKid = generateYouthProspect(homeRegion, userClub.facilities.youth, d, 9, undefined, ownedMythics);
      state.youthAcademy.unshift(localKid);
      pushNews(
        `🎓 موهبة جديدة من أكاديمية ${userClub.nameAr}`,
        `انضم ${localKid.name} (${localKid.position} · ${localKid.age} سنة · إمكانية ⭐${localKid.potential}) إلى فريق الشباب.`,
        "facility",
        d
      );
    }

    // Mid-season Winter AI Transfer Window (January)
    if (d === 150) {
      runAiTransfers(state, "الميركاتو الشتوي", 4, d);
    }

    // Play scheduled matches on day d
    const todayMatches = state.fixtures.filter((f) => !f.played && f.dayOfSeason === d);
    const cupWinners: string[] = [];
    const uclKoWinners: string[] = [];
    const uelKoWinners: string[] = [];
    const cwcWinners: string[] = [];
    let uclGroupPlayedToday = false;

    for (const fx of todayMatches) {
      const home = clubMap.get(fx.homeId);
      const away = clubMap.get(fx.awayId);
      if (!home || !away) continue;

      const isKnockout =
        fx.competition === "cup" ||
        fx.competition === "super_cup" ||
        fx.competition === "euro_super" ||
        fx.competition === "uel" ||
        fx.competition === "cwc" ||
        (fx.competition === "ucl" && !fx.groupName);

      let res: ReturnType<typeof simulateSingleMatch>;
      if (liveOverride && fx.id === liveOverride.fixtureId) {
        // Credit live scorers' goals to their season totals
        for (const g of liveOverride.goals) {
          const targetClub = g.isHome ? home : away;
          const scorer = targetClub.players.find((p) => p.name === g.playerName);
          if (scorer) scorer.goals += 1;
        }
        res = {
          homeGoals: liveOverride.homeGoals,
          awayGoals: liveOverride.awayGoals,
          penaltiesWinnerId: liveOverride.penaltiesWinnerId,
          goals: liveOverride.goals,
          homePossession: liveOverride.homePossession,
          homeShots: liveOverride.homeShots,
          awayShots: liveOverride.awayShots,
          motm: liveOverride.goals[0]?.playerName || home.players[0]?.name || "نجم المباراة",
        };
      } else {
        res = simulateSingleMatch(home, away, isKnockout, state.userClubId, state.tactics);
      }
      fx.played = true;
      fx.homeGoals = res.homeGoals;
      fx.awayGoals = res.awayGoals;
      fx.penaltiesWinnerId = res.penaltiesWinnerId;

      // Track per-competition top scorers & top playmakers (League, UCL, Cup, UEL, CWC, Super Cups)
      if (!state.compScorers) state.compScorers = {};
      if (!state.compScorers[fx.competition]) state.compScorers[fx.competition] = {};
      const compBucket = state.compScorers[fx.competition]!;
      for (const g of res.goals) {
        const scorerClub = g.isHome ? home : away;
        const key = `${scorerClub.id}__${g.playerName}`;
        if (!compBucket[key]) {
          compBucket[key] = {
            playerName: g.playerName,
            clubId: scorerClub.id,
            clubName: scorerClub.nameAr,
            goals: 0,
            assists: 0,
          };
        }
        compBucket[key].goals += 1;
        if (g.assisterName) {
          const aKey = `${scorerClub.id}__${g.assisterName}`;
          if (!compBucket[aKey]) {
            compBucket[aKey] = {
              playerName: g.assisterName,
              clubId: scorerClub.id,
              clubName: scorerClub.nameAr,
              goals: 0,
              assists: 0,
            };
          }
          compBucket[aKey].assists = (compBucket[aKey].assists || 0) + 1;
        }
      }

      const winnerId =
        res.homeGoals > res.awayGoals
          ? home.id
          : res.awayGoals > res.homeGoals
          ? away.id
          : res.penaltiesWinnerId || home.id;

      if (fx.competition === "league") {
        updateRowWithResult(rowMap.get(home.id)!, res.homeGoals, res.awayGoals);
        updateRowWithResult(rowMap.get(away.id)!, res.awayGoals, res.homeGoals);
      } else if (fx.competition === "cup") {
        cupWinners.push(winnerId);
      } else if (fx.competition === "super_cup") {
        state.superCupWinnerId = winnerId;
        const champ = clubMap.get(winnerId)!;
        if (winnerId === userClub.id) {
          state.trophiesSuperCup += 1;
          state.fanHappiness = clampFans(state.fanHappiness + 5);
          awardUserMoney(8);
          pushNews(`⚡ بطل ${meta.superCupNameAr}!`, `تُوّج ${userClub.nameAr} باللقب وحصل على €8M!`, "cup", d);
        } else {
          pushNews(`⚡ ${champ.nameAr} يتوّج بـ ${meta.superCupNameAr}`, "انتهت مباراة السوبر المحلي.", "cup", d);
        }
      } else if (fx.competition === "euro_super") {
        state.euroSuperWinnerId = winnerId;
        const champ = clubMap.get(winnerId)!;
        if (winnerId === userClub.id) {
          state.trophiesEuroSuper += 1;
          state.fanHappiness = clampFans(state.fanHappiness + 7);
          awardUserMoney(12);
          pushNews("⚡🏆 بطل كأس السوبر الأوروبي!", `حصد ${userClub.nameAr} السوبر الأوروبي وجائزة €12M!`, "europe", d);
        } else {
          pushNews(`⚡ ${champ.nameAr} يتوّج بكأس السوبر الأوروبي`, "قمة أبطال أوروبا حُسمت بنجاح.", "europe", d);
        }
      } else if (fx.competition === "ucl" && fx.groupName) {
        uclGroupPlayedToday = true;
        const grp = state.uclGroups.find((g) => g.name === fx.groupName);
        if (grp) {
          const rh = grp.rows.find((r) => r.clubId === home.id);
          const ra = grp.rows.find((r) => r.clubId === away.id);
          if (rh) updateRowWithResult(rh, res.homeGoals, res.awayGoals);
          if (ra) updateRowWithResult(ra, res.awayGoals, res.homeGoals);
          grp.rows = sortLeagueTable(grp.rows);
        }
        if ((home.id === userClub.id && res.homeGoals > res.awayGoals) || (away.id === userClub.id && res.awayGoals > res.homeGoals)) {
          awardUserMoney(2.5);
        }
      } else if (fx.competition === "ucl" && !fx.groupName) {
        uclKoWinners.push(winnerId);
      } else if (fx.competition === "uel") {
        uelKoWinners.push(winnerId);
      } else if (fx.competition === "cwc") {
        cwcWinners.push(winnerId);
      }

      // User matchday ticket income, fan happiness, Big Match Report & news
      if (home.id === userClub.id || away.id === userClub.id) {
        const isHome = home.id === userClub.id;
        const opp = isHome ? away : home;
        const myG = isHome ? res.homeGoals : res.awayGoals;
        const oppG = isHome ? res.awayGoals : res.homeGoals;

        const xiSet = new Set(state.startingXIIds || []);
        if (myG > oppG) {
          const fanGain = myG - oppG >= 3 ? 2 : 1;
          state.fanHappiness = clampFans(state.fanHappiness + fanGain);
          state.boardConfidence = clampFans((state.boardConfidence ?? 78) + (myG - oppG >= 3 ? 3 : 2));
          state.careerWins = (state.careerWins || 0) + 1;
          for (const pl of userClub.players) {
            if (pl.onLoanTo) continue;
            const curM = typeof pl.morale === "number" ? pl.morale : 78;
            if (xiSet.has(pl.id)) {
              pl.morale = clampMorale(curM + 3);
            } else if (pl.ovr >= 80 && pl.injuredDays <= 0) {
              pl.morale = clampMorale(curM - 2);
            }
          }
        } else if (myG < oppG) {
          const fanDrop = oppG - myG >= 3 ? 4 : 2;
          state.fanHappiness = clampFans(state.fanHappiness - fanDrop);
          state.boardConfidence = clampFans((state.boardConfidence ?? 78) - (oppG - myG >= 3 ? 4 : 2));
          state.careerLosses = (state.careerLosses || 0) + 1;
          for (const pl of userClub.players) {
            if (pl.onLoanTo) continue;
            const curM = typeof pl.morale === "number" ? pl.morale : 78;
            pl.morale = clampMorale(curM - (xiSet.has(pl.id) ? 3 : 2));
          }
        } else {
          state.careerDraws = (state.careerDraws || 0) + 1;
          for (const pl of userClub.players) {
            if (pl.onLoanTo) continue;
            if (!xiSet.has(pl.id) && pl.ovr >= 81 && pl.injuredDays <= 0) {
              pl.morale = clampMorale((typeof pl.morale === "number" ? pl.morale : 78) - 2);
            }
          }
        }
        state.careerGoalsFor = (state.careerGoalsFor || 0) + myG;

        // Post-match fatigue for starters (high-press drains slightly more; medical center reduces fatigue)
        const baseDrain = state.tactics?.mentality === "gegenpress" ? 11 : 8;
        const netDrain = Math.max(4, Math.round(baseDrain - userClub.facilities.medical * 0.25));
        for (const pl of userClub.players) {
          if (pl.onLoanTo || pl.injuredDays > 0) continue;
          if (xiSet.has(pl.id)) {
            pl.fitness = Math.max(54, (typeof pl.fitness === "number" ? pl.fitness : 96) - netDrain);
          }
        }

        if (isHome) {
          const attendanceRate = Math.min(0.99, 0.65 + (state.fanHappiness / 100) * 0.34);
          const mult = fx.competition === "ucl" || fx.competition === "cwc" ? 1.35 : fx.competition === "uel" ? 1.15 : 1.0;
          const ticketM =
            Math.round(((userClub.stadiumCapacity * attendanceRate * (24 + userClub.facilities.stadium * 2.1) * mult) / 1_000_000) * 100) /
            100;
          awardUserMoney(ticketM);
        }

        const compName =
          fx.roundLabel ||
          (fx.competition === "league" ? `${meta.shortAr} ج${fx.round}` : meta.cupNameAr);

        if (myG > oppG) {
          const margin = myG - oppG;
          const prevBest = state.biggestWin;
          const prevMargin = prevBest ? prevBest.userGoals - prevBest.opponentGoals : -1;
          if (!prevBest || margin > prevMargin || (margin === prevMargin && myG > prevBest.userGoals)) {
            const bw: BiggestWinRecord = {
              season: state.season,
              competitionLabel: compName,
              opponentName: opp.nameAr,
              userGoals: myG,
              opponentGoals: oppG,
            };
            state.biggestWin = bw;
          }
        }

        // Save Big Match Report for European, Super Cup, CWC, Cup SF/Final, or top-reputation clashes
        const isBigMatch =
          fx.competition !== "league" || opp.reputation >= 86;
        if (isBigMatch) {
          const report: BigMatchReport = {
            id: fx.id,
            competitionLabel: compName,
            homeId: home.id,
            awayId: away.id,
            homeGoals: res.homeGoals,
            awayGoals: res.awayGoals,
            penaltiesWinnerId: res.penaltiesWinnerId,
            homePossession: res.homePossession,
            homeShots: res.homeShots,
            awayShots: res.awayShots,
            manOfTheMatch: res.motm,
            goals: res.goals,
          };
          state.lastBigMatch = report;
        }

        const badge = myG > oppG ? "✅ فوز" : myG < oppG ? "❌ خسارة" : "🤝 تعادل";
        const penTxt = fx.penaltiesWinnerId
          ? fx.penaltiesWinnerId === userClub.id
            ? " (بركلات الترجيح)"
            : " (خروج بالترجيح)"
          : "";
        pushNews(
          `${badge} ${userClub.nameAr} ${myG} - ${oppG} ${opp.nameAr}`,
          `${compName}${penTxt}`,
          fx.competition === "ucl" || fx.competition === "uel" || fx.competition === "euro_super" || fx.competition === "cwc"
            ? "europe"
            : fx.competition === "cup" || fx.competition === "super_cup"
            ? "cup"
            : "match",
          d
        );

        const injChance = Math.max(0.015, 0.08 - userClub.facilities.medical * 0.008);
        if (Math.random() < injChance) {
          const fitList = userClub.players.filter((p) => p.injuredDays === 0 && !p.onLoanTo);
          const victim = fitList[Math.floor(Math.random() * fitList.length)];
          if (victim) {
            victim.injuredDays = 7 + Math.floor(Math.random() * 14);
            pushNews(`🏥 إصابة ${victim.name}`, `سيغيب عن الملاعب قرابة ${victim.injuredDays} يوماً.`, "match", d);
          }
        }
      }
    }

    // Advance Domestic Cup
    if (cupWinners.length > 0) {
      if (cupWinners.length === 1) {
        state.cupWinnerId = cupWinners[0];
        state.cupRound = 5;
        const champ = clubMap.get(state.cupWinnerId)!;
        if (champ.id === userClub.id) {
          state.trophiesCup += 1;
          state.fanHappiness = clampFans(state.fanHappiness + 8);
          awardUserMoney(15);
          pushNews(`🏆 بطل ${meta.cupNameAr}!`, `فاز ${userClub.nameAr} بالكأس وجائزة €15M!`, "cup", d);
        } else {
          pushNews(`🏆 ${champ.nameAr} يتوّج بلقب ${meta.cupNameAr}`, "انتهت منافسات الكأس المحلية.", "cup", d);
        }
      } else {
        state.cupRound += 1;
        const nextCupDays: Record<number, number> = { 2: 126, 3: 182, 4: 245 };
        state.fixtures.push(...generateCupRoundFixtures(cupWinners, state.cupRound, nextCupDays[state.cupRound] || d + 35, meta.cupNameAr));
        if (cupWinners.includes(userClub.id)) awardUserMoney(3.5);
      }
    }

    // Advance UCL League Phase (or legacy Groups) -> QF
    if (uclGroupPlayedToday && state.uclRound === 0) {
      const remainingUclGroups = state.fixtures.some((f) => f.competition === "ucl" && f.groupName && !f.played);
      if (!remainingUclGroups) {
        state.uclRound = 1;
        let qfPairs: [string, string][] = [];
        if (state.uclGroups.length === 1) {
          // Modern UEFA League Phase: Top 8 qualify (#1 vs #8, #2 vs #7, #3 vs #6, #4 vs #5)
          const ranked = sortLeagueTable(state.uclGroups[0].rows);
          state.uclGroups[0].rows = ranked;
          qfPairs = [
            [ranked[0].clubId, ranked[7].clubId],
            [ranked[1].clubId, ranked[6].clubId],
            [ranked[2].clubId, ranked[5].clubId],
            [ranked[3].clubId, ranked[4].clubId],
          ];
        } else {
          const gA = sortLeagueTable(state.uclGroups[0].rows);
          const gB = sortLeagueTable(state.uclGroups[1].rows);
          const gC = sortLeagueTable(state.uclGroups[2].rows);
          const gD = sortLeagueTable(state.uclGroups[3].rows);
          qfPairs = [
            [gA[0].clubId, gB[1].clubId],
            [gB[0].clubId, gA[1].clubId],
            [gC[0].clubId, gD[1].clubId],
            [gD[0].clubId, gC[1].clubId],
          ];
        }
        state.fixtures.push(...generateKnockoutFixtures("ucl", qfPairs, 1, 177));
        if (qfPairs.flat().includes(userClub.id)) {
          awardUserMoney(12);
          pushNews("🌟 تأهل لربع نهائي دوري الأبطال!", `حصل ${userClub.nameAr} على مكافأة تأهل €12M!`, "europe", d);
        }
      }
    }

    // Advance UCL Knockouts
    if (uclKoWinners.length > 0) {
      if (uclKoWinners.length === 1) {
        state.uclWinnerId = uclKoWinners[0];
        state.uclRound = 4;
        const champ = clubMap.get(state.uclWinnerId)!;
        if (champ.id === userClub.id) {
          state.trophiesUcl += 1;
          state.fanHappiness = clampFans(state.fanHappiness + 15);
          awardUserMoney(85);
          pushNews("👑🌟 بطل دوري أبطال أوروبا!", `إنجاز تاريخي لـ ${userClub.nameAr}! جائزة €85M!`, "europe", d);
        } else {
          pushNews(`🌟 ${champ.nameAr} يتوّج بدوري أبطال أوروبا`, "نهائي أوروبي مثير!", "europe", d);
        }
      } else {
        state.uclRound += 1;
        const pairs: [string, string][] = [];
        for (let i = 0; i + 1 < uclKoWinners.length; i += 2) pairs.push([uclKoWinners[i], uclKoWinners[i + 1]]);
        const nextDay = state.uclRound === 2 ? 212 : 262;
        state.fixtures.push(...generateKnockoutFixtures("ucl", pairs, state.uclRound, nextDay));
        if (uclKoWinners.includes(userClub.id)) awardUserMoney(18);
      }
    }

    // Advance UEL Knockouts
    if (uelKoWinners.length > 0) {
      if (uelKoWinners.length === 1) {
        state.uelWinnerId = uelKoWinners[0];
        state.uelRound = 4;
        const champ = clubMap.get(state.uelWinnerId)!;
        if (champ.id === userClub.id) {
          state.trophiesUel += 1;
          state.fanHappiness = clampFans(state.fanHappiness + 10);
          awardUserMoney(35);
          pushNews("🔥🏆 بطل الدوري الأوروبي!", `تُوّج ${userClub.nameAr} باللقب وجائزة €35M!`, "europe", d);
        } else {
          pushNews(`🔥 ${champ.nameAr} يتوّج بالدوري الأوروبي`, "انتهى نهائي اليوروبا ليغ.", "europe", d);
        }
      } else {
        state.uelRound += 1;
        const pairs: [string, string][] = [];
        for (let i = 0; i + 1 < uelKoWinners.length; i += 2) pairs.push([uelKoWinners[i], uelKoWinners[i + 1]]);
        const nextDay = state.uelRound === 2 ? 163 : 254;
        state.fixtures.push(...generateKnockoutFixtures("uel", pairs, state.uelRound, nextDay));
        if (uelKoWinners.includes(userClub.id)) awardUserMoney(6);
      }
    }

    // Schedule UEFA Super Cup & FIFA Club World Cup once UCL & UEL champions are crowned
    if (state.uclWinnerId && state.uelWinnerId) {
      if (!state.fixtures.some((f) => f.competition === "euro_super")) {
        state.fixtures.push({
          id: `euro_super_${state.season}`,
          competition: "euro_super",
          round: 1,
          roundLabel: "كأس السوبر الأوروبي ⚡🏆",
          dayOfSeason: Math.max(d + 5, 274),
          homeId: state.uclWinnerId,
          awayId: state.uelWinnerId,
          played: false,
        });
      }
      if (!state.fixtures.some((f) => f.competition === "cwc")) {
        state.cwcRound = 1;
        state.fixtures.push(
          ...generateKnockoutFixtures(
            "cwc",
            [
              [state.uclWinnerId, "al_hilal"],
              [state.uelWinnerId, "flamengo"],
            ],
            1,
            Math.max(d + 10, 281)
          )
        );
      }
    }

    // Advance FIFA Club World Cup (SF -> Final -> Champion)
    if (cwcWinners.length > 0) {
      if (cwcWinners.length === 1) {
        state.cwcWinnerId = cwcWinners[0];
        state.cwcRound = 3;
        const champ = clubMap.get(state.cwcWinnerId)!;
        if (champ.id === userClub.id) {
          state.trophiesCwc += 1;
          state.fanHappiness = clampFans(state.fanHappiness + 14);
          awardUserMoney(50);
          pushNews("🌍👑 بطل كأس العالم للأندية!", `تُوّج ${userClub.nameAr} زعيماً للعالم وجائزة €50M!`, "europe", d);
        } else {
          pushNews(`🌍 ${champ.nameAr} بطل كأس العالم للأندية`, "انتهت البطولة العالمية.", "europe", d);
        }
      } else {
        state.cwcRound = 2;
        state.fixtures.push(
          ...generateKnockoutFixtures("cwc", [[cwcWinners[0], cwcWinners[1]]], 2, Math.max(d + 5, 287))
        );
      }
    }

    // End of season check — wait for league, cup, UCL, UEL, UEFA Super Cup AND FIFA Club World Cup
    const remainingMajor =
      state.fixtures.some(
        (f) =>
          (f.competition === "league" ||
            f.competition === "cup" ||
            f.competition === "ucl" ||
            f.competition === "uel" ||
            f.competition === "euro_super" ||
            f.competition === "cwc") &&
          !f.played
      ) ||
      (!state.cwcWinnerId && d < SEASON_TOTAL_DAYS);
    if (!remainingMajor && !state.seasonFinished) {
      state.seasonFinished = true;
      state.table = sortLeagueTable(state.table);
      const pos = state.table.findIndex((r) => r.clubId === userClub.id) + 1;
      const prizeM = pos === 1 ? 65 : pos <= 4 ? 42 : pos <= 10 ? 25 : 14;
      const bonusM = pos === 1 ? state.sponsor.titleBonusM : 0;
      awardUserMoney(prizeM + bonusM);
      if (pos === 1) {
        state.trophiesLeague += 1;
        state.fanHappiness = clampFans(state.fanHappiness + 12);
      }

      const leagueChampId = state.table[0]?.clubId;
      const seenClubs = new Set<string>();
      const allBallonClubs: Club[] = [];
      for (const c of [...state.clubs, ...(state.europeClubs || [])]) {
        if (!seenClubs.has(c.id)) {
          seenClubs.add(c.id);
          allBallonClubs.push(c);
        }
      }

      const domesticIds = new Set(state.clubs.map((c) => c.id));
      let bestPlayer: { pl: Player; clubName: string; score: number; displayGoals: number } | null = null;
      for (const c of allBallonClubs) {
        const isForeign = !domesticIds.has(c.id);
        const trophyBonus =
          (c.id === leagueChampId ? 16 : 0) +
          (c.id === state.uclWinnerId ? 28 : 0) +
          (c.id === state.cwcWinnerId ? 14 : 0) +
          (c.id === state.cupWinnerId ? 7 : 0);
        for (const pl of c.players) {
          if (pl.onLoanTo) continue;
          if (pl.position === "GK" && pl.ovr < 88) continue;
          const estGoals = isForeign
            ? Math.round(pl.goals * 1.6 + Math.max(0, pl.ovr - 78) * (pl.position === "FWD" ? 1.15 : pl.position === "MID" ? 0.55 : 0.15))
            : pl.goals;
          const estAssists = isForeign ? Math.round(pl.assists * 1.6 + (pl.position === "MID" ? 6 : 4)) : pl.assists;
          const sc = estGoals * 2.7 + estAssists * 1.3 + pl.ovr * 1.35 + trophyBonus;
          if (!bestPlayer || sc > bestPlayer.score) {
            bestPlayer = { pl, clubName: c.nameAr, score: sc, displayGoals: estGoals };
          }
        }
      }
      let bdRecord: BallonDorRecord | null = null;
      if (bestPlayer) {
        const rec: BallonDorRecord = {
          season: state.season,
          playerName: bestPlayer.pl.name,
          clubName: bestPlayer.clubName,
          ovr: bestPlayer.pl.ovr,
          goals: bestPlayer.displayGoals,
        };
        bdRecord = rec;
        state.ballonDorHistory = [rec, ...(state.ballonDorHistory || [])].slice(0, 10);
        pushNews(
          `🏅 الكرة الذهبية: ${rec.playerName}`,
          `تُوّج نجم ${rec.clubName} (${rec.ovr} OVR) بجائزة أفضل لاعب في العالم (${rec.goals} هدفاً)!`,
          "season",
          d
        );
      }

      // Build Season Awards Ceremony (Golden Boot, Playmaker, Golden Boy, Team of the Season 11)
      state.lastSeasonAwards = buildSeasonAwards(state, bdRecord);

      // Every 4 years (2026, 2030, 2034...), host the National Teams World Cup!
      let wcBoosted = false;
      if (state.season % 4 === 2) {
        const wc = simulateNationalWorldCup(state, userClub);
        state.lastWorldCup = wc;
        state.worldCupHistory = [wc, ...(state.worldCupHistory || [])].slice(0, 15);
        wcBoosted = wc.userClubStarsBoosted.length > 0;
        pushNews(
          `🌍 كأس العالم ${wc.year}: ${wc.winnerFlag} ${wc.winnerAr} بطل العالم!`,
          `فاز ${wc.winnerAr} على ${wc.runnerUpAr} (${wc.finalScore}) — أفضل لاعب: ${wc.mvpName}${
            wcBoosted ? ` · تطور نجومك (+2 OVR): ${wc.userClubStarsBoosted.join("، ")}` : ""
          }`,
          "season",
          d
        );
      }

      // Record Season History & merge Club Legends
      const userRow = state.table.find((r) => r.clubId === userClub.id);
      const trophiesWon: string[] = [];
      if (pos === 1) trophiesWon.push("🏆 الدوري");
      if (state.cupWinnerId === userClub.id) trophiesWon.push("🏅 الكأس");
      if (state.uclWinnerId === userClub.id) trophiesWon.push("🌟 الأبطال");
      if (state.uelWinnerId === userClub.id) trophiesWon.push("🟠 الأوروبي");
      if (state.superCupWinnerId === userClub.id) trophiesWon.push("⚡ السوبر");
      if (state.euroSuperWinnerId === userClub.id) trophiesWon.push("⚡ السوبر الأوروبي");
      if (state.cwcWinnerId === userClub.id) trophiesWon.push("🌍 المونديال");

      const seasonTreble =
        pos === 1 && state.cupWinnerId === userClub.id && state.uclWinnerId === userClub.id;
      const seasonInvincible = Boolean(userRow && userRow.played >= 30 && userRow.lost === 0);
      evaluateAchievements(state, userClub, {
        invincible: seasonInvincible,
        treble: seasonTreble,
        wcBoosted,
      });

      const topClubScorer = userClub.players.slice().sort((a, b) => b.goals - a.goals || b.ovr - a.ovr)[0];
      const histRec: SeasonHistoryRecord = {
        season: state.season,
        leaguePos: pos,
        points: userRow?.points ?? 0,
        won: userRow?.won ?? 0,
        drawn: userRow?.drawn ?? 0,
        lost: userRow?.lost ?? 0,
        gf: userRow?.gf ?? 0,
        ga: userRow?.ga ?? 0,
        trophiesWon,
        topScorerName: topClubScorer?.name ?? "-",
        topScorerGoals: topClubScorer?.goals ?? 0,
      };
      state.seasonHistory = [histRec, ...(state.seasonHistory || [])].slice(0, 20);

      const legMap = new Map<string, ClubLegendRecord>();
      for (const l of state.clubLegends || []) legMap.set(l.playerName, { ...l });
      for (const pl of userClub.players) {
        if (pl.goals === 0 && pl.assists === 0) continue;
        const ex = legMap.get(pl.name);
        if (ex) {
          ex.careerGoals += pl.goals;
          ex.careerAssists += pl.assists;
          ex.peakOvr = Math.max(ex.peakOvr, pl.ovr);
          ex.seasonsPlayed += 1;
        } else {
          legMap.set(pl.name, {
            playerName: pl.name,
            position: pl.position,
            nationality: pl.nationality,
            careerGoals: pl.goals,
            careerAssists: pl.assists,
            peakOvr: pl.ovr,
            seasonsPlayed: 1,
          });
        }
      }
      state.clubLegends = Array.from(legMap.values())
        .sort((a, b) => (b.careerGoals + b.careerAssists) - (a.careerGoals + a.careerAssists) || b.peakOvr - a.peakOvr)
        .slice(0, 30);

      pushNews(
        pos === 1 ? `👑 ${userClub.nameAr} بطل ${meta.nameAr}!` : `🏁 نهاية موسم ${state.season}/${state.season + 1}`,
        `أنهيت الدوري في المركز #${pos} وحصلت على جوائز بقيمة ${formatMoneyM(prizeM + bonusM)}.`,
        "season",
        d
      );
      break;
    }
  }

  state.table = sortLeagueTable(state.table);
  return state;
}

export function respondToIncomingOffer(
  prev: CareerState,
  offerId: string,
  action: "accept" | "counter" | "reject"
): { state: CareerState; message: string } {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId)!;
  const idx = (state.incomingOffers || []).findIndex((o) => o.id === offerId);
  if (idx === -1) return { state: prev, message: "انتهى العرض بالفعل." };
  const offer = state.incomingOffers[idx];

  if (action === "reject") {
    state.incomingOffers.splice(idx, 1);
    return { state, message: `تم رفض عرض ${offer.buyerClubName} لضم ${offer.playerName}.` };
  }

  if (action === "counter") {
    if (offer.negotiated) {
      state.incomingOffers.splice(idx, 1);
      return { state, message: `انسحب ${offer.buyerClubName} من المفاوضات!` };
    }
    const raised = Math.round(offer.offerM * 1.15 * 10) / 10;
    if (Math.random() < 0.65) {
      offer.offerM = raised;
      offer.negotiated = true;
      return { state, message: `🔥 وافق ${offer.buyerClubName} على رفع العرض إلى ${formatMoneyM(raised)}!` };
    }
    state.incomingOffers.splice(idx, 1);
    return { state, message: `❌ رفض ${offer.buyerClubName} الزيادة وانسحب من الصفقة.` };
  }

  // Accept sale
  if (club.players.length <= 13) {
    return { state: prev, message: "لا يمكنك البيع؛ يجب الحفاظ على 13 لاعباً على الأقل." };
  }
  const pIdx = club.players.findIndex((p) => p.id === offer.playerId);
  if (pIdx !== -1) {
    const sold = club.players.splice(pIdx, 1)[0];
    state.transferMarket.unshift(sold);
    if (Array.isArray(state.startingXIIds) && state.startingXIIds.includes(offer.playerId)) {
      state.startingXIIds = autoPickStartingXI(club, state.tactics?.formation || "4-3-3");
    }
  }
  club.budgetM = Math.round((club.budgetM + offer.offerM) * 100) / 100;
  state.totalIncomeM = Math.round((state.totalIncomeM + offer.offerM) * 100) / 100;
  state.incomingOffers.splice(idx, 1);
  state.news.unshift({
    id: `sell_off_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `💰 صفقة بيع كبرى: ${offer.playerName}`,
    body: `انتقل إلى ${offer.buyerClubName} مقابل ${formatMoneyM(offer.offerM)}!`,
    type: "transfer",
  });
  return { state, message: `✅ تم بيع ${offer.playerName} مقابل ${formatMoneyM(offer.offerM)}!` };
}

export function resolvePresidentDecision(
  prev: CareerState,
  optionId: string
): { state: CareerState; message: string } {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  if (!state.pendingDecision) return { state: prev, message: "" };
  const opt = state.pendingDecision.options.find((o) => o.id === optionId);
  if (!opt) return { state: prev, message: "" };
  const club = state.clubs.find((c) => c.id === state.userClubId)!;

  club.budgetM = Math.round((club.budgetM + opt.budgetDeltaM) * 100) / 100;
  if (opt.budgetDeltaM > 0) state.totalIncomeM = Math.round((state.totalIncomeM + opt.budgetDeltaM) * 100) / 100;
  else if (opt.budgetDeltaM < 0) state.totalExpenseM = Math.round((state.totalExpenseM - opt.budgetDeltaM) * 100) / 100;

  state.fanHappiness = clampFans((state.fanHappiness ?? 78) + opt.fanDelta);

  if (opt.sponsorWeeklyM && opt.sponsorName) {
    state.sponsor.name = opt.sponsorName;
    state.sponsor.weeklyIncomeM = opt.sponsorWeeklyM;
  }
  if (opt.wageBoostPlayerId && opt.wageBoostK) {
    const pl = club.players.find((p) => p.id === opt.wageBoostPlayerId);
    if (pl) pl.wageK += opt.wageBoostK;
  }

  state.news.unshift({
    id: `dec_res_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `👑 قرار رئاسي: ${state.pendingDecision.title}`,
    body: opt.resultText,
    type: "finance",
  });
  state.pendingDecision = null;
  return { state, message: opt.resultText };
}

export function negotiateGlobalPlayer(
  prev: CareerState,
  player: Player,
  fromClubName: string,
  offerM: number
): { state: CareerState; status: "accepted" | "counter" | "rejected"; counterM?: number; message: string } {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId)!;
  if (club.players.some((p) => p.name === player.name)) {
    return { state: prev, status: "rejected", message: "هذا اللاعب موجود في فريقك بالفعل!" };
  }
  if (club.budgetM < offerM) {
    return { state: prev, status: "rejected", message: `ميزانيتك لا تكفي لتقديم ${formatMoneyM(offerM)}.` };
  }

  const ratio = offerM / Math.max(1, player.valueM);
  const acceptThreshold = player.ovr >= 88 ? 1.12 : 1.02;

  if (ratio >= acceptThreshold || (ratio >= 0.96 && Math.random() < 0.45)) {
    club.budgetM = Math.round((club.budgetM - offerM) * 100) / 100;
    state.totalExpenseM = Math.round((state.totalExpenseM + offerM) * 100) / 100;
    const signed: Player = {
      ...player,
      id: `signed_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      goals: 0,
      assists: 0,
      injuredDays: 0,
      contractYears: 4,
      onLoanTo: undefined,
    };
    club.players.unshift(signed);
    state.fanHappiness = clampFans((state.fanHappiness ?? 78) + (player.ovr >= 86 ? 6 : 2));
    // Remove from domestic rival or European/CWC club so player isn't duplicated
    for (const c of state.clubs) {
      if (c.id !== club.id) {
        c.players = c.players.filter((p) => p.name !== player.name);
      }
    }
    if (Array.isArray(state.europeClubs)) {
      for (const ec of state.europeClubs) {
        if (ec.id !== club.id) {
          ec.players = ec.players.filter((p) => p.name !== player.name);
        }
      }
    }
    state.news.unshift({
      id: `neg_ok_${Date.now()}`,
      day: state.dayOfSeason,
      dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
      title: `✍️ صفقة عالمية: ${player.name}`,
      body: `تعاقد ${club.nameAr} مع نجم ${fromClubName} مقابل ${formatMoneyM(offerM)}!`,
      type: "transfer",
    });
    return {
      state,
      status: "accepted",
      message: `🎉 مبروك! وافق ${fromClubName} وانضم ${player.name} مقابل ${formatMoneyM(offerM)}!`,
    };
  }

  if (ratio >= 0.85) {
    const counterM = Math.round(player.valueM * (player.ovr >= 88 ? 1.18 : 1.08) * 10) / 10;
    return {
      state: prev,
      status: "counter",
      counterM,
      message: `💬 ${fromClubName} يطلب ${formatMoneyM(counterM)} للموافقة على بيع ${player.name}.`,
    };
  }

  return {
    state: prev,
    status: "rejected",
    message: `❌ رفض ${fromClubName} العرض لكونه أقل بكثير من القيمة السوقية (${formatMoneyM(player.valueM)}).`,
  };
}

function shouldRetire(pl: Player): boolean {
  if (pl.position === "GK") {
    if (pl.age >= 46) return true;
    if (pl.ovr >= 82) {
      // Elite keepers (Buffon / Neuer type) can play until 43-45
      if (pl.age === 45) return Math.random() < 0.85;
      if (pl.age === 44) return Math.random() < 0.65;
      if (pl.age === 43) return Math.random() < 0.4;
      if (pl.age === 42) return Math.random() < 0.2;
      return false;
    }
    if (pl.ovr >= 76) {
      if (pl.age >= 42) return true;
      if (pl.age === 41) return Math.random() < 0.75;
      if (pl.age === 40) return Math.random() < 0.5;
      if (pl.age === 39) return Math.random() < 0.25;
      return false;
    }
    if (pl.age >= 39) return true;
    if (pl.age === 38) return Math.random() < 0.75;
    if (pl.age === 37) return Math.random() < 0.5;
    if (pl.age === 36) return Math.random() < 0.3;
    return false;
  }

  // Outfield players: retirement depends on remaining ability (OVR)
  if (pl.age >= 44) return true;
  if (pl.ovr >= 84) {
    // Superhuman legends (Ronaldo, Messi, Modric) can play up to 41-43 while still elite
    if (pl.age === 43) return Math.random() < 0.85;
    if (pl.age === 42) return Math.random() < 0.6;
    if (pl.age === 41) return Math.random() < 0.35;
    if (pl.age === 40) return Math.random() < 0.18;
    return false;
  }
  if (pl.ovr >= 78) {
    if (pl.age >= 40) return true;
    if (pl.age === 39) return Math.random() < 0.72;
    if (pl.age === 38) return Math.random() < 0.45;
    if (pl.age === 37) return Math.random() < 0.22;
    return false;
  }
  // Declined / average players (< 78 OVR) retire naturally at 34-37
  if (pl.age >= 37) return true;
  if (pl.age === 36) return Math.random() < 0.75;
  if (pl.age === 35) return Math.random() < 0.45;
  if (pl.age === 34) return Math.random() < 0.2;
  return false;
}

function createUniqueRegen(
  position: Player["position"],
  clubRep: number,
  season: number,
  usedNames: Set<string>,
  primeReady = false
): Player {
  let name = "موهبة صاعدة";
  let nationality = "إسبانيا";
  for (let attempt = 0; attempt < 25; attempt++) {
    const reg = SCOUT_REGIONS[Math.floor(Math.random() * SCOUT_REGIONS.length)];
    const fn = reg.firstNames[Math.floor(Math.random() * reg.firstNames.length)];
    const ln = reg.lastNames[Math.floor(Math.random() * reg.lastNames.length)];
    const cand = `${fn} ${ln}`;
    if (!usedNames.has(cand)) {
      name = cand;
      nationality = reg.nationalityAr;
      usedNames.add(cand);
      break;
    }
  }
  const age = primeReady ? 20 + Math.floor(Math.random() * 5) : 17 + Math.floor(Math.random() * 4);
  const repScale = Math.max(0, Math.min(1, (clubRep - 70) / 28));
  const isGenerational = clubRep >= 86 && Math.random() < 0.08;
  const baseOvr = primeReady
    ? Math.round(70 + repScale * 13 + (Math.random() * 4 - 2))
    : Math.round(66 + repScale * 10 + Math.random() * 3);
  const ovr = Math.max(65, Math.min(87, baseOvr));
  const potential = isGenerational
    ? Math.min(93, Math.max(ovr + 3, 90 + Math.floor(Math.random() * 4)))
    : Math.min(90, Math.max(ovr + 2, Math.round(74 + repScale * 14 + (Math.random() * 3 - 1))));
  const valueM = Math.max(2, Math.round(((ovr - 62) * 2.1 + (potential - ovr) * 0.9) * 10) / 10);
  const wageK = Math.max(18, Math.round(valueM * 2.6));
  return {
    id: `rg_${season}_${Math.random().toString(36).slice(2, 8)}`,
    name,
    position,
    age,
    ovr,
    potential,
    valueM,
    wageK,
    nationality,
    goals: 0,
    assists: 0,
    fitness: 98,
    injuredDays: 0,
  };
}

function runAiTransfers(
  state: CareerState,
  windowTitle: string,
  maxDeals: number,
  day: number
): void {
  const aiClubs = state.clubs.filter((c) => c.id !== state.userClubId);
  if (aiClubs.length < 4) return;
  const topBuyers = aiClubs.slice().sort((a, b) => b.reputation - a.reputation).slice(0, 8);
  const sellers = aiClubs.slice().sort(() => Math.random() - 0.5);
  let deals = 0;

  for (const buyer of topBuyers) {
    if (deals >= maxDeals) break;
    if (Math.random() > 0.65) continue;
    const seller = sellers.find((s) => s.id !== buyer.id && s.players.length >= 15);
    if (!seller) continue;

    // Buyer looks for a star player from seller
    const target = seller.players
      .filter((p) => p.age <= 30 && p.ovr >= Math.max(76, getClubOvr(buyer) - 4))
      .sort((a, b) => b.ovr - a.ovr)[0];
    if (!target) continue;

    const feeM = Math.max(8, Math.round(target.valueM * (0.95 + Math.random() * 0.25) * 10) / 10);
    const sIdx = seller.players.findIndex((p) => p.id === target.id);
    if (sIdx === -1) continue;

    seller.players.splice(sIdx, 1);
    buyer.players.push(target);

    // Replace seller's departed star with a fresh regen so seller stays healthy
    const usedNames = new Set(state.clubs.flatMap((c) => c.players.map((p) => p.name)));
    seller.players.push(createUniqueRegen(target.position, seller.reputation, state.season, usedNames, false));

    // Trim buyer if bloated (>24 players)
    if (buyer.players.length > 24) {
      const oldestLow = buyer.players
        .slice()
        .sort((a, b) => a.ovr - b.ovr || b.age - a.age)[0];
      if (oldestLow && oldestLow.id !== target.id) {
        buyer.players = buyer.players.filter((p) => p.id !== oldestLow.id);
      }
    }

    deals++;
    if (deals <= 3) {
      state.news.unshift({
        id: `ai_tr_${state.season}_${day}_${deals}`,
        day,
        dateLabel: formatSeasonDate(state.season, day),
        title: `🔄 ${windowTitle}: ${buyer.nameAr} يضم ${target.name}`,
        body: `انتقل (${target.position} · ${target.ovr} OVR) من ${seller.nameAr} مقابل ${formatMoneyM(feeM)}!`,
        type: "transfer",
      });
    }
  }
}

export function startNextSeason(prev: CareerState): CareerState {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const meta = getLeagueMeta(state.leagueId || "la_liga");
  const prevTableIds = sortLeagueTable(state.table).map((r) => r.clubId);
  const prevCupWinner = state.cupWinnerId;

  state.season += 1;
  state.dayOfSeason = 1;
  state.seasonFinished = false;
  state.compScorers = {};
  state.cupRound = 1;
  state.cupWinnerId = null;
  state.uclRound = 0;
  state.uclWinnerId = null;
  state.uelRound = 1;
  state.uelWinnerId = null;
  state.superCupWinnerId = null;
  state.euroSuperWinnerId = null;
  state.cwcRound = 1;
  state.cwcWinnerId = null;
  state.incomingOffers = [];
  state.pendingDecision = null;
  state.pendingPressConference = null;
  state.lastTeamTalkDay = -20;
  state.lastBigMatch = null;
  if ((state.boardConfidence ?? 78) >= 70) {
    state.pendingJobOffer = buildGiantJobOffer(state.leagueId || "la_liga", state.userClubId, state.season);
  } else {
    state.pendingJobOffer = null;
  }

  const usedNames = new Set(state.clubs.flatMap((c) => c.players.map((p) => p.name)));
  const retiredUserNames: string[] = [];
  const returnedLoanNames: string[] = [];
  const autoRenewedNames: string[] = [];
  let totalAutoRenewCostM = 0;
  if (!Array.isArray(state.freeAgents)) state.freeAgents = [];

  const startingXISet = new Set(state.startingXIIds || []);
  const awakenedMythics: string[] = [];

  // Record All-Time Single-Season Goals & Assists Records before resetting stats
  for (const club of state.clubs) {
    for (const pl of club.players) {
      if (pl.goals > (state.recordSeasonGoals?.value || 0)) {
        state.recordSeasonGoals = {
          playerName: pl.name,
          clubName: club.nameAr,
          season: state.season,
          value: pl.goals,
          isMythic: Boolean(pl.mythicTrait),
        };
      }
      if (pl.assists > (state.recordSeasonAssists?.value || 0)) {
        state.recordSeasonAssists = {
          playerName: pl.name,
          clubName: club.nameAr,
          season: state.season,
          value: pl.assists,
          isMythic: Boolean(pl.mythicTrait),
        };
      }
    }
  }

  for (const club of state.clubs) {
    const isUser = club.id === state.userClubId;
    const trainingBoost = club.facilities.training >= 8 ? 1 : 0;
    const kept: Player[] = [];
    const retiredPositions: Player["position"][] = [];
    const clubMythicSet = new Set<string>(
      club.players.map((p) => p.mythicTrait).filter((x): x is NonNullable<typeof x> => Boolean(x))
    );

    for (let pi = 0; pi < club.players.length; pi++) {
      const pl = club.players[pi];
      const prevGoals = pl.goals || 0;
      const prevAssists = pl.assists || 0;
      const contrib = prevGoals + prevAssists;
      const wasStarter = isUser ? startingXISet.has(pl.id) : pl.ovr >= 78;
      const prevOvr = pl.ovr;

      // Rare Prime Awakening (الانفجار التاريخي): max 1 Messi + 1 CR7 + 1 De Bruyne per club naturally!
      if (
        !pl.mythicTrait &&
        clubMythicSet.size < 3 &&
        (pl.position === "FWD" || pl.position === "MID") &&
        pl.age <= 26 &&
        pl.ovr >= 84
      ) {
        const explosive = prevGoals >= 24 || prevAssists >= 15;
        const chance = explosive ? (isUser ? 0.1 : 0.03) : isUser ? 0.015 : 0.004;
        if (Math.random() < chance) {
          const preferred: NonNullable<Player["mythicTrait"]>[] =
            pl.position === "MID"
              ? ["goat_maestro"]
              : prevGoals >= 25 && prevAssists < 14
              ? ["goat_cr7", "goat_pulga"]
              : ["goat_pulga", "goat_cr7"];
          const chosen = preferred.find((t) => !clubMythicSet.has(t));
          if (chosen) {
            pl.mythicTrait = chosen;
            pl.potential = 99;
            clubMythicSet.add(chosen);
            if (isUser) {
              const mt = getPlayerMythicTrait(pl);
              awakenedMythics.push(`${pl.name} (${mt?.shortBadge || "👑 GOAT"})`);
            }
          }
        }
      }

      pl.age += 1;
      pl.goals = 0;
      pl.assists = 0;
      pl.injuredDays = 0;
      pl.fitness = 98;

      if (shouldRetire(pl) && !(pl.mythicTrait && pl.age <= 38)) {
        retiredPositions.push(pl.position);
        if (isUser) retiredUserNames.push(`${pl.name} (${pl.age} سنة)`);
        continue;
      }

      const wasLoaned = Boolean(isUser && pl.onLoanTo);
      if (wasLoaned) {
        const fromClub = pl.onLoanTo!;
        pl.onLoanTo = undefined;
        const boost = 3 + Math.floor(Math.random() * 3);
        const cap = Math.max(pl.ovr, pl.potential ?? (pl.mythicTrait ? 99 : 91));
        const actualGain = Math.max(1, Math.min(cap - pl.ovr, boost));
        pl.ovr = Math.min(pl.mythicTrait ? 99 : 93, pl.ovr + actualGain);
        returnedLoanNames.push(`${pl.name} (+${actualGain} OVR من ${fromClub})`);
      } else if (pl.mythicTrait && pl.age <= 29 && pl.ovr < (pl.potential ?? 99)) {
        const cap = Math.min(99, pl.potential ?? 99);
        const gain = Math.min(cap - pl.ovr, 2 + Math.floor(Math.random() * 3) + trainingBoost);
        pl.ovr += gain;
      } else if (pl.potential && pl.ovr < pl.potential && pl.age <= 24) {
        const gain = Math.min(pl.potential - pl.ovr, 2 + Math.floor(Math.random() * 2) + trainingBoost);
        pl.ovr += gain;
      } else if (pl.age <= 22 && pl.ovr < 88) {
        const gain = 1 + (Math.random() < 0.45 ? 1 : 0);
        pl.ovr += gain;
      } else if (pl.age >= (pl.mythicTrait ? 36 : 32)) {
        const drop = pl.age >= (pl.mythicTrait ? 38 : 35) ? 2 : 1;
        pl.ovr = Math.max(58, pl.ovr - drop);
      }

      // Dynamic Market Value: rises with OVR growth & strong on-pitch season, drops gradually if poor/benched or aging
      const ovrDelta = pl.ovr - prevOvr;
      let perfMult = 1.0;
      if (wasLoaned) {
        perfMult = 1.18;
      } else if (pl.position === "FWD") {
        if (contrib >= 22) perfMult = 1.22;
        else if (contrib >= 12) perfMult = 1.1;
        else if (contrib >= 5) perfMult = 1.02;
        else if (contrib <= 2) perfMult = 0.86;
      } else if (pl.position === "MID") {
        if (contrib >= 15) perfMult = 1.2;
        else if (contrib >= 8) perfMult = 1.1;
        else if (contrib >= 3) perfMult = 1.02;
        else if (contrib <= 1) perfMult = 0.88;
      } else {
        // DEF & GK: rewarded for starting & OVR growth, depreciate if unused on bench
        if (wasStarter && (ovrDelta > 0 || pl.ovr >= 82)) perfMult = 1.1;
        else if (wasStarter) perfMult = 1.02;
        else if (ovrDelta <= 0) perfMult = 0.88;
      }

      const agePrimeMult =
        pl.age <= 21
          ? 1.12
          : pl.age <= 27
          ? 1.05
          : pl.age <= 30
          ? 0.92
          : pl.age <= 33
          ? 0.68
          : 0.42;
      const baseTargetM = Math.max(
        0.8,
        Math.pow(Math.max(1, pl.ovr - 62), 1.48) * 0.48 * agePrimeMult
      );
      const blendedM = pl.valueM * 0.55 + baseTargetM * 0.45;
      pl.valueM = Math.max(0.5, Math.min(180, Math.round(blendedM * perfMult * 10) / 10));

      // Automatic contract renewal for user club if player's contract expires (never lose a forgotten player)
      if (isUser) {
        if (typeof pl.contractYears !== "number") pl.contractYears = 2;
        pl.contractYears -= 1;
        if (pl.contractYears <= 0) {
          if (wasLoaned) {
            pl.contractYears = 2;
          } else {
            const signingBonusM = Math.max(0.8, Math.round(pl.valueM * 0.08 * 10) / 10);
            const paidM = club.budgetM > 0 ? Math.min(club.budgetM, signingBonusM) : 0;
            if (paidM > 0) {
              club.budgetM = Math.round((club.budgetM - paidM) * 100) / 100;
              state.totalExpenseM = Math.round((state.totalExpenseM + paidM) * 100) / 100;
              totalAutoRenewCostM = Math.round((totalAutoRenewCostM + paidM) * 100) / 100;
            }
            pl.contractYears = 3;
            pl.wageK = Math.round(pl.wageK * 1.08);
            autoRenewedNames.push(`${pl.name} (${pl.ovr})`);
          }
        }
      }

      kept.push(pl);
    }

    // Replace retired players at AI clubs with fresh regens matching club reputation
    if (!isUser) {
      for (const pos of retiredPositions) {
        kept.push(createUniqueRegen(pos, club.reputation, state.season, usedNames, true));
      }
      // Guarantee minimum 15 players + 2 GKs for AI clubs
      while (kept.filter((p) => p.position === "GK").length < 2) {
        kept.push(createUniqueRegen("GK", club.reputation, state.season, usedNames, true));
      }
      while (kept.length < 15) {
        const posPool: Player["position"][] = ["DEF", "MID", "FWD"];
        kept.push(createUniqueRegen(posPool[kept.length % 3], club.reputation, state.season, usedNames, true));
      }
    } else {
      // For user club, only auto-add academy backup if squad drops dangerously low (< 14) or 0 GK
      if (kept.filter((p) => p.position === "GK").length === 0) {
        const gk = createUniqueRegen("GK", club.reputation - 6, state.season, usedNames, false);
        gk.contractYears = 3;
        kept.push(gk);
      }
      while (kept.length < 14) {
        const posPool: Player["position"][] = ["DEF", "MID", "FWD"];
        const regen = createUniqueRegen(posPool[kept.length % 3], club.reputation - 6, state.season, usedNames, false);
        regen.contractYears = 3;
        kept.push(regen);
      }
    }
    club.players = kept;
  }

  if (awakenedMythics.length > 0) {
    state.news.unshift({
      id: `mythic_awake_${state.season}`,
      day: 1,
      dateLabel: formatSeasonDate(state.season, 1),
      title: `👑 صحوة أسطورية! وُلدت ظاهرة كروية في ناديك!`,
      body: `تحوّل إلى مستوى أسطوري نادر (GOAT): ${awakenedMythics.join(" · ")} — استعد لموسم من كوكب آخر! 🔥`,
      type: "season",
    });
  }
  if (retiredUserNames.length > 0) {
    state.news.unshift({
      id: `ret_${state.season}`,
      day: 1,
      dateLabel: formatSeasonDate(state.season, 1),
      title: `👋 اعتزال نجوم الفريق`,
      body: `أعلن اعتزال كرة القدم رسمياً: ${retiredUserNames.join(" · ")}. شكراً لأساطيرنا!`,
      type: "season",
    });
  }

  if (returnedLoanNames.length > 0) {
    state.news.unshift({
      id: `loan_ret_${state.season}`,
      day: 1,
      dateLabel: formatSeasonDate(state.season, 1),
      title: `✈️ عودة اللاعبين المعارين بتطور رائع!`,
      body: `عاد للفريق بعد انتهاء الإعارة: ${returnedLoanNames.join(" · ")}.`,
      type: "season",
    });
  }

  if (autoRenewedNames.length > 0) {
    state.news.unshift({
      id: `auto_renew_${state.season}`,
      day: 1,
      dateLabel: formatSeasonDate(state.season, 1),
      title: `📝 تجديد تلقائي لعقود ${autoRenewedNames.length} لاعبين!`,
      body: `جدّدت الإدارة تلقائياً عقود (+3 سنوات): ${autoRenewedNames.join(" · ")}${
        totalAutoRenewCostM > 0 ? ` بتكلفة إجمالية ${formatMoneyM(totalAutoRenewCostM)}` : ""
      }.`,
      type: "transfer",
    });
  }

  // Refresh Transfer Market: age/retire old market players & inject fresh world stars
  state.transferMarket = (state.transferMarket || [])
    .map((p) => ({ ...p, age: p.age + 1 }))
    .filter((p) => !shouldRetire(p));
  const marketTarget = 20;
  const posCycle: Player["position"][] = ["FWD", "MID", "DEF", "GK", "FWD", "MID"];
  let mIdx = 0;
  while (state.transferMarket.length < marketTarget) {
    state.transferMarket.push(
      createUniqueRegen(posCycle[mIdx % posCycle.length], 84 + Math.floor(Math.random() * 14), state.season, usedNames, true)
    );
    mIdx++;
  }

  // Refresh Free Agents pool (keep up to 10, top up to 8)
  state.freeAgents = (state.freeAgents || [])
    .map((p) => ({ ...p, age: p.age + 1 }))
    .filter((p) => !shouldRetire(p))
    .slice(0, 10);
  if (state.freeAgents.length < 8) {
    const extra = generateFreeAgents(state.season, usedNames, 8 - state.freeAgents.length);
    state.freeAgents.push(...extra);
  }
  state.freeAgents.sort((a, b) => b.ovr - a.ovr);

  // Run Summer AI-to-AI Transfers across the league!
  runAiTransfers(state, "الميركاتو الصيفي", 7, 1);

  const userClub = state.clubs.find((c) => c.id === state.userClubId)!;
  state.startingXIIds = autoPickStartingXI(userClub, state.tactics?.formation || "4-3-3");
  state.totalIncomeM = 0;
  state.totalExpenseM = 0;
  if (!Array.isArray(state.youthAcademy)) state.youthAcademy = [];
  const homeRegion: ScoutRegionId =
    state.leagueId === "la_liga"
      ? "spain"
      : state.leagueId === "premier_league"
      ? "england"
      : state.leagueId === "ligue_1"
      ? "france"
      : state.leagueId === "bundesliga"
      ? "germany"
      : "brazil";
  const goldenKid = generateYouthProspect(homeRegion, Math.min(10, userClub.facilities.youth + 1), 1, state.season);
  if (state.youthAcademy.length < 10) {
    state.youthAcademy.unshift(goldenKid);
  }

  const clubIds = state.clubs.map((c) => c.id);
  const leagueFixtures = generateLeagueFixtures(clubIds);
  const others = clubIds.filter((id) => id !== userClub.id).sort(() => Math.random() - 0.5).slice(0, 15);
  const cupFixtures = generateCupRoundFixtures([userClub.id, ...others], 1, 74, meta.cupNameAr);

  const { europeClubs, uclGroups, europeFixtures } = buildSeasonCompetitions(
    state.leagueId || "la_liga",
    state.clubs,
    prevTableIds,
    prevCupWinner,
    state.season
  );

  state.europeClubs = europeClubs;
  state.uclGroups = uclGroups;
  state.fixtures = [...leagueFixtures, ...cupFixtures, ...europeFixtures];
  state.table = state.clubs.map((c) => makeEmptyRow(c.id));
  state.news.unshift({
    id: `n_new_${state.season}`,
    day: 1,
    dateLabel: formatSeasonDate(state.season, 1),
    title: `⚽ انطلاق موسم ${state.season}/${state.season + 1}`,
    body: `انضمت موهبة الموسم الجديد ${goldenKid.name} (${goldenKid.ovr} OVR / ⭐${goldenKid.potential}) إلى الأكاديمية!`,
    type: "season",
  });
  if (state.news.length > 50) state.news = state.news.slice(0, 50);
  return state;
}

export function buyPlayerFromMarket(prev: CareerState, playerId: string): { state: CareerState; error?: string } {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId)!;
  const idx = state.transferMarket.findIndex((p) => p.id === playerId);
  if (idx === -1) return { state: prev, error: "اللاعب غير متاح في السوق" };
  const player = state.transferMarket[idx];
  if (club.budgetM < player.valueM) {
    return { state: prev, error: `الميزانية لا تكفي! تحتاج ${formatMoneyM(player.valueM)}` };
  }
  club.budgetM = Math.round((club.budgetM - player.valueM) * 100) / 100;
  state.totalExpenseM = Math.round((state.totalExpenseM + player.valueM) * 100) / 100;
  player.contractYears = 4;
  player.onLoanTo = undefined;
  club.players.unshift(player);
  state.transferMarket.splice(idx, 1);
  state.fanHappiness = clampFans((state.fanHappiness ?? 78) + (player.ovr >= 86 ? 5 : 2));
  state.news.unshift({
    id: `tr_buy_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `✍️ صفقة رسمية: ${player.name}`,
    body: `انضم إلى ${club.nameAr} مقابل ${formatMoneyM(player.valueM)} (OVR ${player.ovr}).`,
    type: "transfer",
  });
  return { state };
}

export function sellPlayerFromSquad(prev: CareerState, playerId: string): { state: CareerState; error?: string } {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId)!;
  if (club.players.length <= 13) {
    return { state: prev, error: "لا يمكنك بيع المزيد؛ يجب الحفاظ على 13 لاعباً على الأقل." };
  }
  const idx = club.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return { state: prev, error: "اللاعب غير موجود" };
  const player = club.players[idx];
  const sellPrice = Math.round(player.valueM * 0.92 * 10) / 10;
  club.budgetM = Math.round((club.budgetM + sellPrice) * 100) / 100;
  state.totalIncomeM = Math.round((state.totalIncomeM + sellPrice) * 100) / 100;
  club.players.splice(idx, 1);
  if (Array.isArray(state.startingXIIds) && state.startingXIIds.includes(playerId)) {
    state.startingXIIds = autoPickStartingXI(club, state.tactics?.formation || "4-3-3");
  }
  state.transferMarket.unshift(player);
  state.news.unshift({
    id: `tr_sell_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `💰 بيع اللاعب: ${player.name}`,
    body: `انتعشت خزينة ${club.nameAr} بمبلغ ${formatMoneyM(sellPrice)}.`,
    type: "transfer",
  });
  return { state };
}

export function hireCoachFromMarket(prev: CareerState, coachId: string): { state: CareerState; error?: string } {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId)!;
  const idx = state.coachMarket.findIndex((c) => c.id === coachId);
  if (idx === -1) return { state: prev, error: "المدرب غير متاح" };
  const nextCoach = state.coachMarket[idx];
  if (club.budgetM < nextCoach.feeM) {
    return { state: prev, error: `الميزانية لا تكفي! رسوم التعاقد ${formatMoneyM(nextCoach.feeM)}` };
  }
  const oldCoach = club.coach;
  club.budgetM = Math.round((club.budgetM - nextCoach.feeM) * 100) / 100;
  state.totalExpenseM = Math.round((state.totalExpenseM + nextCoach.feeM) * 100) / 100;
  club.coach = nextCoach;
  state.coachMarket.splice(idx, 1, oldCoach);
  state.fanHappiness = clampFans((state.fanHappiness ?? 78) + 3);
  state.news.unshift({
    id: `co_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `👔 مدرب جديد: ${nextCoach.name}`,
    body: `تولى تدريب ${club.nameAr} بأسلوب (${nextCoach.style} · ${nextCoach.formation}).`,
    type: "transfer",
  });
  return { state };
}

export function upgradeFacility(
  prev: CareerState,
  key: keyof FacilityLevels
): { state: CareerState; error?: string } {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId)!;
  const lvl = club.facilities[key];
  if (lvl >= MAX_FACILITY_LEVEL) {
    return { state: prev, error: `وصلت المنشأة للحد الأسطوري الأقصى (المستوى ${MAX_FACILITY_LEVEL})!` };
  }
  const cost = getFacilityUpgradeCostM(key, lvl);
  if (club.budgetM < cost) {
    return { state: prev, error: `تحتاج ${formatMoneyM(cost)} لتطوير هذه المنشأة.` };
  }
  club.budgetM = Math.round((club.budgetM - cost) * 100) / 100;
  state.totalExpenseM = Math.round((state.totalExpenseM + cost) * 100) / 100;
  club.facilities[key] = lvl + 1;
  state.fanHappiness = clampFans((state.fanHappiness ?? 78) + (lvl >= 10 ? 5 : 3));
  if (key === "stadium") {
    const addedSeats = lvl >= 10 ? 11500 : 5500;
    club.stadiumCapacity = Math.min(120000, club.stadiumCapacity + addedSeats);
  }
  if (key === "marketing") {
    state.sponsor.weeklyIncomeM = Math.round((state.sponsor.weeklyIncomeM + (lvl >= 10 ? 0.9 : 0.4)) * 10) / 10;
  }
  state.news.unshift({
    id: `fac_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title:
      lvl >= 10
        ? `👑 مشروع أسطوري! تطوير المنشأة للمستوى ${lvl + 1}`
        : `🏗️ تطوير منشأة النادي للمستوى ${lvl + 1}`,
    body: `تم استثمار ${formatMoneyM(cost)} لتعزيز البنية التحتية لنادي ${club.nameAr}.`,
    type: "facility",
  });
  return { state };
}

export function startScoutMission(
  prev: CareerState,
  regionId: ScoutRegionId,
  targetRole?: PlayerRole
): { state: CareerState; error?: string } {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId)!;
  if (!Array.isArray(state.activeScoutMissions)) state.activeScoutMissions = [];
  if (!Array.isArray(state.youthAcademy)) state.youthAcademy = [];

  const maxSlots = getMaxScoutSlots(club.facilities.youth);
  if (state.activeScoutMissions.length >= maxSlots) {
    return {
      state: prev,
      error: `لديك ${maxSlots} بعثات كشافين نشطة حالياً (طوّر الأكاديمية لزيادة العدد).`,
    };
  }
  if (state.activeScoutMissions.some((m) => m.region === regionId)) {
    return { state: prev, error: "يوجد كشاف يعمل بالفعل في هذه الدولة!" };
  }
  const region = getScoutRegion(regionId);
  if (club.budgetM < region.costM) {
    return { state: prev, error: `تحتاج ${formatMoneyM(region.costM)} لإرسال بعثة الكشافين.` };
  }

  club.budgetM = Math.round((club.budgetM - region.costM) * 100) / 100;
  state.totalExpenseM = Math.round((state.totalExpenseM + region.costM) * 100) / 100;
  state.activeScoutMissions.push({
    id: `sm_${regionId}_${Date.now()}`,
    region: region.id,
    regionNameAr: region.nameAr,
    flag: region.flag,
    daysRemaining: region.days,
    totalDays: region.days,
    costM: region.costM,
    ...(targetRole ? { targetRole } : {}),
  });
  const roleNote = targetRole
    ? `للبحث عن ${targetRole} (${ROLE_AR_LABELS[targetRole]})`
    : `للبحث عن أبرز المواهب (${region.specialtyAr})`;
  state.news.unshift({
    id: `sc_go_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `🔭 إرسال كشاف إلى ${region.flag} ${region.nameAr}`,
    body: `ستعود البعثة خلال ${region.days} يوماً ${roleNote}.`,
    type: "facility",
  });
  return { state };
}

export function promoteYouthProspect(
  prev: CareerState,
  prospectId: string
): { state: CareerState; error?: string; message?: string } {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId)!;
  if (!Array.isArray(state.youthAcademy)) return { state: prev, error: "الموهبة غير موجودة." };
  const idx = state.youthAcademy.findIndex((p) => p.id === prospectId);
  if (idx === -1) return { state: prev, error: "الموهبة غير موجودة." };
  if (club.players.length >= 28) {
    return { state: prev, error: "قائمة الفريق الأول ممتلئة (28 لاعباً). بِع لاعباً أولاً." };
  }

  const prospect = state.youthAcademy.splice(idx, 1)[0];
  const promoted: Player = {
    id: `pro_${prospect.id}`,
    name: prospect.name,
    position: prospect.position,
    ...(prospect.role ? { role: prospect.role } : {}),
    age: prospect.age,
    ovr: prospect.ovr,
    potential: prospect.potential,
    isYouthProduct: true,
    ...(prospect.mythicTrait ? { mythicTrait: prospect.mythicTrait } : {}),
    valueM: prospect.valueM,
    wageK: prospect.wageK,
    nationality: prospect.nationality,
    goals: 0,
    assists: 0,
    fitness: 100,
    injuredDays: 0,
    contractYears: 5,
  };
  club.players.push(promoted);
  const mythicMeta = getPlayerMythicTrait(promoted);
  state.fanHappiness = clampFans((state.fanHappiness ?? 78) + (mythicMeta ? 8 : 2));
  state.news.unshift({
    id: `yp_pro_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: mythicMeta
      ? `👑 ظاهرة كروية نادرة تصعد للفريق الأول: ${promoted.name}!`
      : `⬆️ تصعيد نجم الأكاديمية: ${promoted.name}`,
    body: mythicMeta
      ? `الجماهير في جنون! موهبة من كوكب آخر (${mythicMeta.nameAr} · إمكانية ⭐${promoted.potential}) انضمت للفريق الأول!`
      : `تم تصعيد الموهبة الشابة (${promoted.role || promoted.position} · ${promoted.ovr} OVR · إمكانية ⭐${promoted.potential}) للفريق الأول مجاناً!`,
    type: "transfer",
  });
  return {
    state,
    message: `🎉 تم تصعيد ${promoted.name} (${promoted.ovr} OVR / ⭐${promoted.potential}) إلى الفريق الأول!`,
  };
}

export function sellYouthProspect(
  prev: CareerState,
  prospectId: string
): { state: CareerState; error?: string; message?: string } {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId)!;
  if (!Array.isArray(state.youthAcademy)) return { state: prev, error: "الموهبة غير موجودة." };
  const idx = state.youthAcademy.findIndex((p) => p.id === prospectId);
  if (idx === -1) return { state: prev, error: "الموهبة غير موجودة." };

  const prospect = state.youthAcademy.splice(idx, 1)[0];
  const priceM = Math.max(0.5, Math.round(prospect.valueM * 0.95 * 10) / 10);
  club.budgetM = Math.round((club.budgetM + priceM) * 100) / 100;
  state.totalIncomeM = Math.round((state.totalIncomeM + priceM) * 100) / 100;
  state.news.unshift({
    id: `yp_sell_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `💰 بيع موهبة الأكاديمية: ${prospect.name}`,
    body: `أرباح بقيمة ${formatMoneyM(priceM)} من بيع الشاب ${prospect.name} (⭐${prospect.potential}).`,
    type: "finance",
  });
  return { state, message: `💰 تم بيع ${prospect.name} مقابل ${formatMoneyM(priceM)}!` };
}

export async function saveCareerToStorage(state: CareerState): Promise<void> {
  try {
    await AsyncStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {}
}

export interface PresidentRankInfo {
  score: number;
  level: number;
  titleAr: string;
  nextTitleAr: string | null;
  progressPct: number;
  badgeColor: string;
  totalTrophies: number;
}

const PRESIDENT_TIERS = [
  { min: 0, title: "رئيس صاعد 🌱", color: "#94A3B8" },
  { min: 60, title: "رئيس طموح ⭐", color: "#38BDF8" },
  { min: 160, title: "رئيس ناجح 🔥", color: "#34D399" },
  { min: 320, title: "رئيس ذهبي 🏅", color: "#F5C451" },
  { min: 550, title: "رئيس تاريخي 👑", color: "#FB923C" },
  { min: 850, title: "أسطورة كرة القدم 🐐", color: "#F43F5E" },
];

export function getPresidentRank(state: CareerState): PresidentRankInfo {
  const totalTrophies =
    (state.trophiesLeague || 0) +
    (state.trophiesCup || 0) +
    (state.trophiesUcl || 0) +
    (state.trophiesUel || 0) +
    (state.trophiesSuperCup || 0) +
    (state.trophiesEuroSuper || 0) +
    (state.trophiesCwc || 0);

  const score =
    (state.trophiesUcl || 0) * 140 +
    (state.trophiesCwc || 0) * 130 +
    (state.trophiesLeague || 0) * 95 +
    (state.trophiesUel || 0) * 80 +
    (state.trophiesCup || 0) * 55 +
    (state.trophiesEuroSuper || 0) * 45 +
    (state.trophiesSuperCup || 0) * 35 +
    (state.careerWins || 0) * 3 +
    Math.floor((state.careerGoalsFor || 0) * 0.4);

  let tierIdx = 0;
  for (let i = PRESIDENT_TIERS.length - 1; i >= 0; i--) {
    if (score >= PRESIDENT_TIERS[i].min) {
      tierIdx = i;
      break;
    }
  }
  const cur = PRESIDENT_TIERS[tierIdx];
  const next = PRESIDENT_TIERS[tierIdx + 1] || null;
  const progressPct = next
    ? Math.min(100, Math.max(4, Math.round(((score - cur.min) / (next.min - cur.min)) * 100)))
    : 100;

  return {
    score,
    level: tierIdx + 1,
    titleAr: cur.title,
    nextTitleAr: next ? next.title : null,
    progressPct,
    badgeColor: cur.color,
    totalTrophies,
  };
}

export function getMergedClubLegends(
  state: CareerState,
  sortBy: "goals" | "assists" | "ga" = "goals"
): ClubLegendRecord[] {
  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const legMap = new Map<string, ClubLegendRecord>();
  for (const l of state.clubLegends || []) legMap.set(l.playerName, { ...l });

  // Merge ongoing season goals/assists if season hasn't been archived yet
  if (userClub && !state.seasonFinished) {
    for (const pl of userClub.players) {
      if (pl.goals === 0 && pl.assists === 0) continue;
      const ex = legMap.get(pl.name);
      if (ex) {
        ex.careerGoals += pl.goals;
        ex.careerAssists += pl.assists;
        ex.peakOvr = Math.max(ex.peakOvr, pl.ovr);
      } else {
        legMap.set(pl.name, {
          playerName: pl.name,
          position: pl.position,
          nationality: pl.nationality,
          careerGoals: pl.goals,
          careerAssists: pl.assists,
          peakOvr: pl.ovr,
          seasonsPlayed: 1,
        });
      }
    }
  }

  return Array.from(legMap.values())
    .filter((l) => (sortBy === "assists" ? l.careerAssists > 0 : sortBy === "goals" ? l.careerGoals > 0 : l.careerGoals + l.careerAssists > 0))
    .sort((a, b) => {
      if (sortBy === "assists") {
        return b.careerAssists - a.careerAssists || b.careerGoals - a.careerGoals || b.peakOvr - a.peakOvr;
      }
      if (sortBy === "ga") {
        return (
          b.careerGoals + b.careerAssists - (a.careerGoals + a.careerAssists) ||
          b.careerGoals - a.careerGoals ||
          b.peakOvr - a.peakOvr
        );
      }
      return b.careerGoals - a.careerGoals || b.careerAssists - a.careerAssists || b.peakOvr - a.peakOvr;
    })
    .slice(0, 12);
}

export function updateClubTactics(prev: CareerState, tactics: ClubTactics): CareerState {
  const userClub = prev.clubs.find((c) => c.id === prev.userClubId);
  const formationChanged = prev.tactics?.formation !== tactics.formation;
  const startingXIIds =
    formationChanged && userClub
      ? autoPickStartingXI(userClub, tactics.formation)
      : prev.startingXIIds || (userClub ? autoPickStartingXI(userClub, tactics.formation) : []);
  return {
    ...prev,
    tactics: { ...tactics },
    startingXIIds,
  };
}

export function swapStartingXIPlayer(
  prev: CareerState,
  outId: string,
  inId: string
): CareerState {
  const userClub = prev.clubs.find((c) => c.id === prev.userClubId);
  if (!userClub) return prev;
  const inPlayer = userClub.players.find((p) => p.id === inId && !p.onLoanTo);
  if (!inPlayer) return prev;
  const current =
    Array.isArray(prev.startingXIIds) && prev.startingXIIds.length > 0
      ? [...prev.startingXIIds]
      : autoPickStartingXI(userClub, prev.tactics?.formation || "4-3-3");
  const outIdx = current.indexOf(outId);
  if (outIdx === -1) return prev;
  const inIdx = current.indexOf(inId);
  if (inIdx !== -1) {
    // Swap positions between two starters
    current[outIdx] = inId;
    current[inIdx] = outId;
  } else {
    current[outIdx] = inId;
  }
  return {
    ...prev,
    startingXIIds: current,
  };
}

export function autoPickUserStartingXI(prev: CareerState): CareerState {
  const userClub = prev.clubs.find((c) => c.id === prev.userClubId);
  if (!userClub) return prev;
  return {
    ...prev,
    startingXIIds: autoPickStartingXI(userClub, prev.tactics?.formation || "4-3-3"),
  };
}

export function renewPlayerContract(
  prev: CareerState,
  playerId: string
): { state: CareerState; error?: string; message?: string } {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return { state: prev, error: "النادي غير موجود" };
  const pl = club.players.find((p) => p.id === playerId);
  if (!pl) return { state: prev, error: "اللاعب غير موجود" };
  if (pl.onLoanTo) return { state: prev, error: "لا يمكن تجديد عقد لاعب معار حالياً" };

  const signingBonusM = Math.max(0.8, Math.round(pl.valueM * 0.08 * 10) / 10);
  if (club.budgetM < signingBonusM) {
    return {
      state: prev,
      error: `الميزانية لا تكفي لمكافأة التجديد (${formatMoneyM(signingBonusM)})`,
    };
  }
  club.budgetM = Math.round((club.budgetM - signingBonusM) * 100) / 100;
  state.totalExpenseM = Math.round((state.totalExpenseM + signingBonusM) * 100) / 100;
  pl.contractYears = (typeof pl.contractYears === "number" ? pl.contractYears : 1) + 3;
  pl.wageK = Math.round(pl.wageK * 1.1);
  state.fanHappiness = clampFans((state.fanHappiness ?? 78) + 1);
  state.news.unshift({
    id: `renew_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `📝 تجديد عقد: ${pl.name}`,
    body: `وقّع ${pl.name} على عقد جديد (+3 سنوات) مقابل مكافأة ${formatMoneyM(signingBonusM)}.`,
    type: "transfer",
  });
  return {
    state,
    message: `تم تجديد عقد ${pl.name} لمدة ${pl.contractYears} سنوات مقابل ${formatMoneyM(signingBonusM)}!`,
  };
}

const LOAN_PARTNER_CLUBS = [
  "أياكس أمستردام",
  "بورتو",
  "بنفيكا",
  "سبورتينغ لشبونة",
  "آيندهوفن",
  "سالزبورغ",
  "ليل",
  "جيرونا",
  "فيورنتينا",
  "برايتون",
];

export function loanOutPlayer(
  prev: CareerState,
  playerId: string
): { state: CareerState; error?: string; message?: string } {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return { state: prev, error: "النادي غير موجود" };
  const pl = club.players.find((p) => p.id === playerId);
  if (!pl) return { state: prev, error: "اللاعب غير موجود" };
  if (pl.onLoanTo) return { state: prev, error: "اللاعب معار بالفعل!" };
  if (pl.age > 23) return { state: prev, error: "الإعارة للتطوير متاحة فقط للاعبين تحت 24 سنة." };
  const availableCount = club.players.filter((p) => !p.onLoanTo).length;
  if (availableCount <= 14) {
    return { state: prev, error: "يجب الإبقاء على 14 لاعباً متاحاً في الفريق الأول على الأقل." };
  }
  const dest = LOAN_PARTNER_CLUBS[Math.floor(Math.random() * LOAN_PARTNER_CLUBS.length)];
  pl.onLoanTo = dest;
  if (typeof pl.contractYears !== "number" || pl.contractYears < 2) {
    pl.contractYears = 2;
  }
  if (Array.isArray(state.startingXIIds) && state.startingXIIds.includes(playerId)) {
    state.startingXIIds = autoPickStartingXI(club, state.tactics?.formation || "4-3-3");
  }
  state.news.unshift({
    id: `loan_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `✈️ إعارة موهبة: ${pl.name} → ${dest}`,
    body: `انتقل ${pl.name} (${pl.age} سنة) معاراً لموسم واحد لاكتساب الخبرة وسيعود الموسم القادم بتطور +3 إلى +5 OVR!`,
    type: "transfer",
  });
  return {
    state,
    message: `تمت إعارة ${pl.name} إلى ${dest} لموسم واحد (النادي المستعير يدفع راتبه وسيعود بتطور +3 إلى +5 OVR)!`,
  };
}

export function signFreeAgent(
  prev: CareerState,
  playerId: string
): { state: CareerState; error?: string; message?: string } {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return { state: prev, error: "النادي غير موجود" };
  if (!Array.isArray(state.freeAgents)) state.freeAgents = [];
  const idx = state.freeAgents.findIndex((p) => p.id === playerId);
  if (idx === -1) return { state: prev, error: "اللاعب الحر غير متاح" };
  const pl = state.freeAgents[idx];
  pl.contractYears = 3;
  pl.onLoanTo = undefined;
  club.players.unshift(pl);
  state.freeAgents.splice(idx, 1);
  state.fanHappiness = clampFans((state.fanHappiness ?? 78) + (pl.ovr >= 82 ? 3 : 1));
  state.news.unshift({
    id: `fa_sign_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `🆓 صفقة مجانية: ${pl.name}`,
    body: `تعاقد ${club.nameAr} مع ${pl.name} (${pl.ovr} OVR) في صفقة انتقال حر (€0) لمدة 3 سنوات!`,
    type: "transfer",
  });
  return {
    state,
    message: `تم التعاقد مع ${pl.name} مجاناً (€0) لمدة 3 سنوات!`,
  };
}

export function resolvePressConference(
  prev: CareerState,
  optionId: string
): { state: CareerState; message: string } {
  if (!prev.pendingPressConference) return { state: prev, message: "" };
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId);
  const opt = state.pendingPressConference?.options.find((o) => o.id === optionId);
  if (!opt || !club) return { state: prev, message: "" };

  state.fanHappiness = clampFans((state.fanHappiness ?? 78) + opt.fansDelta);
  state.boardConfidence = clampFans((state.boardConfidence ?? 78) + opt.boardDelta);
  for (const pl of club.players) {
    if (!pl.onLoanTo) {
      pl.morale = clampMorale((typeof pl.morale === "number" ? pl.morale : 78) + opt.moraleDelta);
    }
  }
  state.news.unshift({
    id: `pc_res_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `🎙️ تصريح الرئيس في المؤتمر الصحفي`,
    body: opt.responseAr,
    type: "season",
  });
  state.pendingPressConference = null;
  return { state, message: opt.responseAr };
}

export function acceptJobOffer(prev: CareerState): { state: CareerState; message: string } {
  if (!prev.pendingJobOffer) return { state: prev, message: "" };
  const offer = prev.pendingJobOffer;
  const fresh = createNewCareer(offer.leagueId, offer.clubId, prev.presidentName);
  // Carry over president's legacy, trophies, and history!
  fresh.season = prev.season;
  if (prev.season > 2026) {
    fresh.clubs = fresh.clubs.map((c) => ageForeignClubForSeason(c, prev.season));
    fresh.europeClubs = (fresh.europeClubs || []).map((c) => ageForeignClubForSeason(c, prev.season));
    const agedUserClub = fresh.clubs.find((c) => c.id === fresh.userClubId);
    if (agedUserClub) {
      assignInitialContracts(agedUserClub.players);
      fresh.startingXIIds = autoPickStartingXI(agedUserClub, fresh.tactics.formation);
    }
  }
  fresh.trophiesLeague = prev.trophiesLeague;
  fresh.trophiesCup = prev.trophiesCup;
  fresh.trophiesUcl = prev.trophiesUcl;
  fresh.trophiesUel = prev.trophiesUel;
  fresh.trophiesSuperCup = prev.trophiesSuperCup;
  fresh.trophiesEuroSuper = prev.trophiesEuroSuper;
  fresh.trophiesCwc = prev.trophiesCwc;
  fresh.ballonDorHistory = [...(prev.ballonDorHistory || [])];
  fresh.seasonHistory = [...(prev.seasonHistory || [])];
  fresh.clubLegends = [...(prev.clubLegends || [])];
  fresh.worldCupHistory = [...(prev.worldCupHistory || [])];
  fresh.lastWorldCup = prev.lastWorldCup ?? null;
  fresh.lastSeasonAwards = prev.lastSeasonAwards ?? null;
  fresh.unlockedAchievements = [...(prev.unlockedAchievements || [])];
  fresh.biggestWin = prev.biggestWin;
  fresh.careerWins = prev.careerWins;
  fresh.careerDraws = prev.careerDraws;
  fresh.careerLosses = prev.careerLosses;
  fresh.careerGoalsFor = prev.careerGoalsFor;
  fresh.boardConfidence = 84;
  fresh.fanHappiness = 85;
  const newClubObj = fresh.clubs.find((c) => c.id === fresh.userClubId);
  if (newClubObj) {
    evaluateAchievements(fresh, newClubObj, { journeyman: true });
  }
  fresh.news.unshift({
    id: `job_acc_${Date.now()}`,
    day: 1,
    dateLabel: formatSeasonDate(fresh.season, 1),
    title: `👑 انتقال تاريخي! أنت الآن رئيس ${offer.clubNameAr}`,
    body: `قبلت عرض ${offer.clubNameAr} في ${offer.leagueNameAr} مع الاحتفاظ بجميع ألقابك وتاريخك الرئاسي!`,
    type: "season",
  });
  return {
    state: fresh,
    message: `🎉 مبروك! تولّيت رئاسة ${offer.clubNameAr} (${offer.leagueNameAr}) مع الحفاظ على سجل ألقابك الكامل!`,
  };
}

export function declineJobOffer(prev: CareerState): { state: CareerState; message: string } {
  if (!prev.pendingJobOffer) return { state: prev, message: "" };
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId);
  const declinedName = state.pendingJobOffer!.clubNameAr;
  state.pendingJobOffer = null;
  state.fanHappiness = clampFans((state.fanHappiness ?? 78) + 5);
  state.boardConfidence = clampFans((state.boardConfidence ?? 78) + 5);
  state.news.unshift({
    id: `job_dec_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `❤️ وفاء تاريخي لنادي ${club?.nameAr || ""}`,
    body: `رفضت عرض ${declinedName} وقررت البقاء؛ الجماهير ومجلس الإدارة يحتفلون بولائك!`,
    type: "season",
  });
  return {
    state,
    message: `❤️ رفضت عرض ${declinedName}! ارتفعت سعادة الجماهير وثقة المجلس +5%.`,
  };
}

export function holdTeamTalk(
  prev: CareerState,
  style: "pep" | "bonus"
): { state: CareerState; error?: string; message?: string } {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return { state: prev, error: "النادي غير موجود" };

  if (style === "pep") {
    const lastDay = typeof state.lastTeamTalkDay === "number" ? state.lastTeamTalkDay : -20;
    const diff = state.dayOfSeason - lastDay;
    if (diff >= 0 && diff < 14) {
      return {
        state: prev,
        error: `الخطاب التحفيزي متاح مرة كل 14 يوماً (متبقي ${14 - diff} يوم).`,
      };
    }
    state.lastTeamTalkDay = state.dayOfSeason;
    for (const pl of club.players) {
      if (!pl.onLoanTo) {
        pl.morale = clampMorale((typeof pl.morale === "number" ? pl.morale : 78) + 8);
      }
    }
    state.news.unshift({
      id: `talk_${Date.now()}`,
      day: state.dayOfSeason,
      dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
      title: `🗣️ خطاب ناري في غرفة الملابس`,
      body: `أشعل الرئيس حماس لاعبي ${club.nameAr} قبل المواجهات القادمة (+8% معنويات)!`,
      type: "season",
    });
    return { state, message: "🗣️ خطاب رائع! ارتفعت معنويات جميع اللاعبين +8%!" };
  }

  // Bonus €2M
  if (club.budgetM < 2) {
    return { state: prev, error: "الميزانية لا تكفي لمكافأة €2M!" };
  }
  club.budgetM = Math.round((club.budgetM - 2) * 100) / 100;
  state.totalExpenseM = Math.round((state.totalExpenseM + 2) * 100) / 100;
  for (const pl of club.players) {
    if (!pl.onLoanTo) {
      pl.morale = clampMorale((typeof pl.morale === "number" ? pl.morale : 78) + 16);
    }
  }
  state.fanHappiness = clampFans((state.fanHappiness ?? 78) + 2);
  state.news.unshift({
    id: `bonus_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `💰 مكافأة تحفيزية للفريق (€2M)`,
    body: `صرفت إدارة ${club.nameAr} مكافأة خاصة للاعبين وقفزت المعنويات إلى القمة (+16%)!`,
    type: "finance",
  });
  return { state, message: "💰 تم صرف مكافأة €2M! قفزت معنويات الفريق +16%!" };
}

export function praisePlayer(
  prev: CareerState,
  playerId: string
): { state: CareerState; message: string } {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId);
  const pl = club?.players.find((p) => p.id === playerId);
  if (!pl) return { state: prev, message: "" };
  pl.morale = clampMorale((typeof pl.morale === "number" ? pl.morale : 78) + 12);
  return {
    state,
    message: `💬 أشاد الرئيس بـ ${pl.name}! ارتفعت معنوياته إلى ${pl.morale}%.`,
  };
}

export function commitLiveMatchResult(
  prev: CareerState,
  override: LiveMatchOverride
): CareerState {
  const fx = prev.fixtures.find((f) => f.id === override.fixtureId);
  if (!fx || fx.played) return prev;
  const daysToAdvance = Math.max(1, fx.dayOfSeason - prev.dayOfSeason);
  return advanceCareerDays(prev, daysToAdvance, override);
}

export async function loadCareerFromStorage(): Promise<CareerState | null> {
  try {
    const raw = await AsyncStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CareerState;
    if (parsed && parsed.userClubId && Array.isArray(parsed.clubs)) {
      if (!parsed.leagueId) parsed.leagueId = "la_liga";
      if (typeof parsed.fanHappiness !== "number") parsed.fanHappiness = 78;
      if (typeof parsed.boardConfidence !== "number") parsed.boardConfidence = 78;
      if (typeof parsed.lastTeamTalkDay !== "number") parsed.lastTeamTalkDay = -20;
      if (!parsed.tactics) parsed.tactics = { formation: "4-3-3", mentality: "balanced" };
      if (!Array.isArray(parsed.europeClubs)) parsed.europeClubs = [];
      if (!Array.isArray(parsed.uclGroups)) parsed.uclGroups = [];
      if (typeof parsed.uclRound !== "number") parsed.uclRound = 0;
      if (typeof parsed.uelRound !== "number") parsed.uelRound = 1;
      if (typeof parsed.cwcRound !== "number") parsed.cwcRound = 1;
      if (!Array.isArray(parsed.incomingOffers)) parsed.incomingOffers = [];
      if (parsed.pendingDecision === undefined) parsed.pendingDecision = null;
      if (parsed.pendingPressConference === undefined) parsed.pendingPressConference = null;
      if (parsed.pendingJobOffer === undefined) parsed.pendingJobOffer = null;
      // Auto-heal clubs: fix misaligned mythic positions (MID=Maestro only, FWD=Messi/CR7 only) & dedupe 4+ mythic saves
      for (const c of parsed.clubs) {
        for (const p of c.players) {
          if (!p.mythicTrait) continue;
          if (p.position === "MID" && (p.mythicTrait === "goat_pulga" || p.mythicTrait === "goat_cr7")) {
            const hasMaestro = c.players.some((o) => o.id !== p.id && o.mythicTrait === "goat_maestro");
            p.mythicTrait = hasMaestro ? undefined : "goat_maestro";
          } else if (p.position === "FWD" && p.mythicTrait === "goat_maestro") {
            const hasPulga = c.players.some((o) => o.id !== p.id && o.mythicTrait === "goat_pulga");
            p.mythicTrait = hasPulga ? undefined : "goat_pulga";
          } else if (p.position === "DEF" || p.position === "GK") {
            p.mythicTrait = undefined;
          }
        }
        const mythics = c.players.filter((p) => p.mythicTrait);
        if (mythics.length >= 4) {
          const seen = new Set<string>();
          for (const mp of mythics.sort((a, b) => b.ovr - a.ovr)) {
            if (seen.has(mp.mythicTrait!)) {
              mp.mythicTrait = undefined;
            } else {
              seen.add(mp.mythicTrait!);
            }
          }
        }
      }
      if (parsed.lastBigMatch === undefined) parsed.lastBigMatch = null;
      if (parsed.lastSeasonAwards === undefined) parsed.lastSeasonAwards = null;
      if (parsed.lastWorldCup === undefined) parsed.lastWorldCup = null;
      if (!Array.isArray(parsed.worldCupHistory)) parsed.worldCupHistory = [];
      if (!Array.isArray(parsed.unlockedAchievements)) parsed.unlockedAchievements = [];
      if (typeof parsed.trophiesUcl !== "number") parsed.trophiesUcl = 0;
      if (typeof parsed.trophiesUel !== "number") parsed.trophiesUel = 0;
      if (typeof parsed.trophiesSuperCup !== "number") parsed.trophiesSuperCup = 0;
      if (typeof parsed.trophiesEuroSuper !== "number") parsed.trophiesEuroSuper = 0;
      if (typeof parsed.trophiesCwc !== "number") parsed.trophiesCwc = 0;
      if (!Array.isArray(parsed.ballonDorHistory)) parsed.ballonDorHistory = [];
      const uClub = parsed.clubs.find((c) => c.id === parsed.userClubId);
      if (uClub) {
        assignInitialContracts(uClub.players);
      }
      if (!Array.isArray(parsed.startingXIIds) || parsed.startingXIIds.length === 0) {
        parsed.startingXIIds = uClub
          ? autoPickStartingXI(uClub, parsed.tactics.formation)
          : [];
      }
      if (!Array.isArray(parsed.freeAgents)) {
        const usedNames = new Set(parsed.clubs.flatMap((c) => c.players.map((p) => p.name)));
        parsed.freeAgents = generateFreeAgents(parsed.season || 2026, usedNames, 8);
      }
      if (!Array.isArray(parsed.youthAcademy)) {
        parsed.youthAcademy = generateInitialYouthAcademy(uClub?.facilities.youth ?? 5);
      }
      if (!Array.isArray(parsed.activeScoutMissions)) parsed.activeScoutMissions = [];
      if (!Array.isArray(parsed.seasonHistory)) parsed.seasonHistory = [];
      if (!Array.isArray(parsed.clubLegends)) parsed.clubLegends = [];
      if (parsed.biggestWin === undefined) parsed.biggestWin = null;
      if (typeof parsed.careerWins !== "number") parsed.careerWins = 0;
      if (typeof parsed.careerDraws !== "number") parsed.careerDraws = 0;
      if (typeof parsed.careerLosses !== "number") parsed.careerLosses = 0;
      if (typeof parsed.careerGoalsFor !== "number") parsed.careerGoalsFor = 0;

      // Auto-heal legacy saves that had unretired 44+/50+ year-old players
      const isOveraged = (p: Player) =>
        p.position === "GK"
          ? p.age >= 46 || (p.age >= 42 && p.ovr < 78)
          : p.age >= 44 || (p.age >= 39 && p.ovr < 78);
      const hasOveraged = parsed.clubs.some((c) => c.players.some(isOveraged));
      if (hasOveraged) {
        const usedNames = new Set(parsed.clubs.flatMap((c) => c.players.map((p) => p.name)));
        for (const c of parsed.clubs) {
          const kept: Player[] = [];
          const retiredPos: Player["position"][] = [];
          for (const p of c.players) {
            if (isOveraged(p)) {
              retiredPos.push(p.position);
            } else {
              kept.push(p);
            }
          }
          for (const pos of retiredPos) {
            kept.push(createUniqueRegen(pos, c.reputation, parsed.season || 2026, usedNames, true));
          }
          c.players = kept;
        }
        if (uClub) {
          assignInitialContracts(uClub.players);
          parsed.startingXIIds = autoPickStartingXI(uClub, parsed.tactics.formation);
        }
      }

      // Auto-heal un-aged 2026 foreign clubs in saves past season 2026
      if (
        (parsed.season || 2026) > 2026 &&
        Array.isArray(parsed.europeClubs) &&
        parsed.europeClubs.length > 0
      ) {
        const needsEuropeAge = parsed.europeClubs.some(
          (ec) => ec.players.length > 0 && !ec.players[0].id.startsWith("fag_")
        );
        if (needsEuropeAge) {
          parsed.europeClubs = parsed.europeClubs.map((ec) =>
            ageForeignClubForSeason(ec, parsed.season)
          );
        }
      }

      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export interface ClubMatchAnalytics {
  recentForm: ("W" | "D" | "L")[];
  winStreak: number;
  unbeatenStreak: number;
  bestWinStreak: number;
  playedCount: number;
  wins: number;
  draws: number;
  losses: number;
  winRatePct: number;
  goalsFor: number;
  goalsAgainst: number;
  cleanSheets: number;
  upcomingFixtures: MatchFixture[];
  pastFixtures: MatchFixture[];
  lineRatings: { atk: number; mid: number; def: number; gk: number };
}

export function getClubMatchAnalytics(career: CareerState): ClubMatchAnalytics {
  const club = career.clubs.find((c) => c.id === career.userClubId);
  const myFixtures = (career.fixtures || []).filter(
    (f) => f.homeId === career.userClubId || f.awayId === career.userClubId
  );

  const playedChrono = myFixtures
    .filter((f) => f.played)
    .sort((a, b) => a.dayOfSeason - b.dayOfSeason);

  const upcomingFixtures = myFixtures
    .filter((f) => !f.played)
    .sort((a, b) => a.dayOfSeason - b.dayOfSeason);

  const pastFixtures = playedChrono.slice().reverse();

  const results: ("W" | "D" | "L")[] = [];
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let goalsFor = 0;
  let goalsAgainst = 0;
  let cleanSheets = 0;
  let bestWinStreak = 0;
  let curBest = 0;

  for (const fx of playedChrono) {
    const isHome = fx.homeId === career.userClubId;
    const myG = isHome ? (fx.homeGoals ?? 0) : (fx.awayGoals ?? 0);
    const oppG = isHome ? (fx.awayGoals ?? 0) : (fx.homeGoals ?? 0);
    goalsFor += myG;
    goalsAgainst += oppG;
    if (oppG === 0) cleanSheets += 1;

    let res: "W" | "D" | "L" = "D";
    if (myG > oppG) res = "W";
    else if (myG < oppG) res = "L";
    else if (fx.penaltiesWinnerId) {
      res = fx.penaltiesWinnerId === career.userClubId ? "W" : "L";
    }

    results.push(res);
    if (res === "W") {
      wins += 1;
      curBest += 1;
      if (curBest > bestWinStreak) bestWinStreak = curBest;
    } else {
      curBest = 0;
      if (res === "D") draws += 1;
      else losses += 1;
    }
  }

  let winStreak = 0;
  for (let i = results.length - 1; i >= 0; i--) {
    if (results[i] === "W") winStreak += 1;
    else break;
  }

  let unbeatenStreak = 0;
  for (let i = results.length - 1; i >= 0; i--) {
    if (results[i] !== "L") unbeatenStreak += 1;
    else break;
  }

  const playedCount = playedChrono.length;
  const winRatePct = playedCount > 0 ? Math.round((wins / playedCount) * 100) : 0;

  const avgTop = (pos: Player["position"], count: number): number => {
    if (!club) return 75;
    const list = club.players
      .filter((p) => !p.onLoanTo && p.position === pos)
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, count);
    if (!list.length) return 70;
    return Math.round(list.reduce((s, p) => s + p.ovr, 0) / list.length);
  };

  return {
    recentForm: results.slice(-5),
    winStreak,
    unbeatenStreak,
    bestWinStreak,
    playedCount,
    wins,
    draws,
    losses,
    winRatePct,
    goalsFor,
    goalsAgainst,
    cleanSheets,
    upcomingFixtures,
    pastFixtures,
    lineRatings: {
      atk: avgTop("FWD", 3),
      mid: avgTop("MID", 3),
      def: avgTop("DEF", 4),
      gk: avgTop("GK", 1),
    },
  };
}

export function renameUserStadium(
  prev: CareerState,
  newName: string
): { state: CareerState; error?: string; message?: string } {
  const clean = newName.trim();
  if (clean.length < 3 || clean.length > 36) {
    return { state: prev, error: "يرجى إدخال اسم ملعب بين 3 و 36 حرفاً." };
  }
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return { state: prev, error: "النادي غير موجود" };
  club.stadiumNameAr = clean;
  state.fanHappiness = clampFans((state.fanHappiness ?? 78) + 2);
  state.news.unshift({
    id: `stad_name_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `🏟️ افتتاح الاسم الجديد للملعب: ${clean}`,
    body: `أعلن رئيس ${club.nameAr} اعتماد اسم "${clean}" رسمياً لمعقل النادي!`,
    type: "facility",
  });
  return { state, message: `🏟️ تم تغيير اسم ملعبك إلى "${clean}" بنجاح!` };
}

export interface SponsorOfferOption {
  id: string;
  name: string;
  tagAr: string;
  weeklyIncomeM: number;
  titleBonusM: number;
  signingBonusM: number;
}

export function getAvailableSponsorOffers(career: CareerState): SponsorOfferOption[] {
  const club = career.clubs.find((c) => c.id === career.userClubId);
  const mkt = club?.facilities.marketing ?? 5;
  const rep = club?.reputation ?? 80;
  const baseWeekly = Math.round((0.8 + mkt * 0.38 + (rep - 70) * 0.04) * 10) / 10;

  return [
    {
      id: "sp_steady",
      name: "طيران الإمارات العالمي VIP",
      tagAr: "💎 أعلى دخل أسبوعي ثابت",
      weeklyIncomeM: Math.round(baseWeekly * 1.25 * 10) / 10,
      titleBonusM: 22,
      signingBonusM: 6,
    },
    {
      id: "sp_champions",
      name: "تكنولوجيا المستقبل AI",
      tagAr: "🏆 مكافأة بطولات ضخمة",
      weeklyIncomeM: Math.round(baseWeekly * 0.92 * 10) / 10,
      titleBonusM: 65,
      signingBonusM: 4,
    },
    {
      id: "sp_balanced",
      name: "بنك القمة الرياضي",
      tagAr: "⚖️ عقد متوازن + مكافأة توقيع",
      weeklyIncomeM: Math.round(baseWeekly * 1.08 * 10) / 10,
      titleBonusM: 38,
      signingBonusM: 12,
    },
  ];
}

export function signSponsorOffer(
  prev: CareerState,
  offerId: string
): { state: CareerState; error?: string; message?: string } {
  const offers = getAvailableSponsorOffers(prev);
  const pick = offers.find((o) => o.id === offerId);
  if (!pick) return { state: prev, error: "العرض غير متاح" };
  if (prev.sponsor?.name === pick.name) {
    return { state: prev, error: "أنت متعاقد مع هذا الراعي حالياً!" };
  }
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const club = state.clubs.find((c) => c.id === state.userClubId)!;
  club.budgetM = Math.round((club.budgetM + pick.signingBonusM) * 100) / 100;
  state.totalIncomeM = Math.round((state.totalIncomeM + pick.signingBonusM) * 100) / 100;
  state.sponsor = {
    id: pick.id,
    name: pick.name,
    weeklyIncomeM: pick.weeklyIncomeM,
    titleBonusM: pick.titleBonusM,
    seasonsLeft: 2,
  };
  state.news.unshift({
    id: `sp_new_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `🤝 عقد رعاية جديد: ${pick.name}`,
    body: `دخل أسبوعي ${formatMoneyM(pick.weeklyIncomeM)} + مكافأة الدوري ${formatMoneyM(pick.titleBonusM)} + مكافأة توقيع ${formatMoneyM(pick.signingBonusM)}!`,
    type: "finance",
  });
  return {
    state,
    message: `🤝 تم توقيع عقد الرعاية مع ${pick.name} وحصلت على مكافأة توقيع ${formatMoneyM(pick.signingBonusM)}!`,
  };
}

export interface CustomClubOptions {
  leagueId: LeagueId;
  nameAr: string;
  shortName: string;
  stadiumNameAr: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  tier: "underdog" | "contender" | "billionaire";
}

export function createCustomClubCareer(opts: CustomClubOptions): CareerState {
  const base = createNewCareer(opts.leagueId, createClubsForLeague(opts.leagueId)[0].id, "الرئيس");
  // Replace the lowest-reputation club in the chosen league with the user's custom club
  const sortedByRep = base.clubs.slice().sort((a, b) => a.reputation - b.reputation);
  const replaceId = sortedByRep[0].id;
  const targetClub = base.clubs.find((c) => c.id === replaceId)!;

  const rep = opts.tier === "billionaire" ? 90 : opts.tier === "contender" ? 83 : 75;
  const budgetM = opts.tier === "billionaire" ? 220 : opts.tier === "contender" ? 95 : 38;
  const facLvl = opts.tier === "billionaire" ? 7 : opts.tier === "contender" ? 5 : 3;
  const cap = opts.tier === "billionaire" ? 65000 : opts.tier === "contender" ? 45000 : 28000;

  targetClub.nameAr = opts.nameAr.trim() || "نادي المجد";
  targetClub.nameEn = targetClub.nameAr;
  targetClub.shortName = (opts.shortName.trim().toUpperCase() || "MJD").slice(0, 3);
  targetClub.stadiumNameAr = opts.stadiumNameAr.trim() || "أرينا المجد";
  targetClub.stadiumCapacity = cap;
  targetClub.primaryColor = opts.primaryColor;
  targetClub.secondaryColor = opts.secondaryColor;
  targetClub.accentColor = opts.accentColor;
  targetClub.budgetM = budgetM;
  targetClub.reputation = rep;
  targetClub.facilities = {
    stadium: facLvl,
    training: facLvl,
    youth: facLvl,
    medical: facLvl,
    marketing: facLvl,
  };
  targetClub.coach = {
    id: `coach_custom_${Date.now()}`,
    name: "مدرب المشروع الخاص",
    nationality: "إسبانيا",
    ovr: opts.tier === "billionaire" ? 87 : opts.tier === "contender" ? 81 : 76,
    style: "هجومي",
    formation: "4-3-3",
    feeM: 0,
    wageK: 90,
  };

  // Generate 18 unique custom club players matching the chosen tier
  const usedNames = new Set(base.clubs.flatMap((c) => c.players.map((p) => p.name)));
  const blueprint: Player["position"][] = [
    "GK", "GK",
    "DEF", "DEF", "DEF", "DEF", "DEF", "DEF",
    "MID", "MID", "MID", "MID", "MID",
    "FWD", "FWD", "FWD", "FWD", "FWD",
  ];
  targetClub.players = blueprint.map((pos, idx) => {
    const p = createUniqueRegen(pos, rep + (idx % 3 === 0 ? 3 : 0), 2026, usedNames, true);
    p.contractYears = (idx % 4) + 1;
    p.morale = 84;
    return p;
  });

  // Re-wire userClubId, startingXI, sponsor, youth academy & welcome news
  base.userClubId = targetClub.id;
  base.startingXIIds = autoPickStartingXI(targetClub, base.tactics.formation);
  base.youthAcademy = generateInitialYouthAcademy(targetClub.facilities.youth);
  base.sponsor.weeklyIncomeM =
    Math.round((0.6 + targetClub.facilities.marketing * 0.25 + targetClub.reputation * 0.015) * 10) / 10;
  base.news = [
    {
      id: "n_custom_init",
      day: 1,
      dateLabel: formatSeasonDate(2026, 1),
      title: `🏗️ تأسيس ناديك الخاص: ${targetClub.nameAr}!`,
      body: `انطلقت رحلتك في ملعب ${targetClub.stadiumNameAr} بميزانية ${formatMoneyM(budgetM)}. اصنع التاريخ من الصفر!`,
      type: "season",
    },
  ];

  // Ensure user's custom club is in cup round 1
  const userInCup = base.fixtures.some(
    (f) => f.competition === "cup" && (f.homeId === targetClub.id || f.awayId === targetClub.id)
  );
  if (!userInCup) {
    const firstCup = base.fixtures.find((f) => f.competition === "cup");
    if (firstCup) firstCup.homeId = targetClub.id;
  }

  return base;
}
