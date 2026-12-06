import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createInitialCoachMarket,
  createInitialTransferMarket,
} from "../data/laLigaClubs";
import { createClubsForLeague, getLeagueMeta, LEAGUES } from "../data/leagues";
import type {
  BallonDorRecord,
  CareerState,
  Club,
  EuropeGroup,
  FacilityLevels,
  LeagueId,
  LeagueRow,
  MatchFixture,
  NewsItem,
  Player,
} from "../types/game";

const SAVE_KEY = "GRAND_CLUB_PRESIDENT_SAVE_V1";
const SEASON_TOTAL_DAYS = 290;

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
  const monthIdx = Math.min(9, Math.floor((clamped - 1) / 29));
  const dayInMonth = ((clamped - 1) % 29) + 1;
  const year = monthIdx >= 5 ? season + 1 : season;
  return `${dayInMonth} ${ARABIC_MONTHS[monthIdx]} ${year}`;
}

export function formatMoneyM(amountM: number): string {
  const abs = Math.abs(amountM);
  const sign = amountM < 0 ? "-" : "";
  if (abs >= 100) return `${sign}€${Math.round(abs)}M`;
  return `${sign}€${abs.toFixed(1)}M`;
}

export function getClubOvr(club: Club): number {
  const fit = club.players
    .filter((p) => p.injuredDays <= 0)
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 11);
  if (!fit.length) return 70;
  const avg = fit.reduce((s, p) => s + p.ovr, 0) / fit.length;
  const coachBonus = (club.coach.ovr - 78) * 0.14;
  return Math.round(avg + coachBonus);
}

export function getWeeklyWagesM(club: Club): number {
  const playersK = club.players.reduce((s, p) => s + p.wageK, 0);
  const totalK = playersK + club.coach.wageK;
  return Math.round((totalK / 1000) * 100) / 100;
}

export function getFacilityUpgradeCostM(key: keyof FacilityLevels, currentLevel: number): number {
  const baseMap: Record<keyof FacilityLevels, number> = {
    stadium: 18,
    training: 10,
    youth: 9,
    medical: 8,
    marketing: 11,
  };
  return Math.round(baseMap[key] * Math.pow(1.42, currentLevel - 1) * 10) / 10;
}

export function getAllClubMap(career: CareerState): Map<string, Club> {
  const map = new Map<string, Club>();
  for (const c of career.europeClubs || []) map.set(c.id, c);
  for (const c of career.clubs || []) map.set(c.id, c);
  return map;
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
  competition: "ucl" | "uel",
  pairs: [string, string][],
  round: number,
  dayOfSeason: number
): MatchFixture[] {
  const compTitle = competition === "ucl" ? "دوري أبطال أوروبا 🌟" : "الدوري الأوروبي 🔥";
  const labels: Record<number, string> = {
    1: `ربع نهائي ${compTitle}`,
    2: `نصف نهائي ${compTitle}`,
    3: `نهائي ${compTitle}`,
  };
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

function buildSeasonCompetitions(
  leagueId: LeagueId,
  domesticClubs: Club[],
  prevTableIds?: string[],
  prevCupWinnerId?: string | null
) {
  const meta = getLeagueMeta(leagueId);
  const orderedDomestic = prevTableIds && prevTableIds.length >= 6
    ? prevTableIds
        .map((id) => domesticClubs.find((c) => c.id === id))
        .filter((c): c is Club => Boolean(c))
    : [...domesticClubs].sort((a, b) => b.reputation - a.reputation);

  const domesticUclIds = orderedDomestic.slice(0, 4).map((c) => c.id);
  const domesticUelIds = orderedDomestic.slice(4, 6).map((c) => c.id);

  // Pull foreign clubs from the other 3 European leagues
  const europeClubs: Club[] = [];
  const foreignUclBuckets: string[][] = [];
  const foreignUelIds: string[] = [];

  for (const lg of LEAGUES) {
    if (lg.id === leagueId) continue;
    const fClubs = createClubsForLeague(lg.id).sort((a, b) => b.reputation - a.reputation);
    const top4 = fClubs.slice(0, 4);
    const next2 = fClubs.slice(4, 6);
    europeClubs.push(...top4, ...next2);
    foreignUclBuckets.push(top4.map((c) => c.id));
    foreignUelIds.push(...next2.map((c) => c.id));
  }

  // Build 4 balanced UCL groups (1 club from each of the 4 leagues per group!)
  const pots = [
    [...domesticUclIds].sort(() => Math.random() - 0.5),
    ...foreignUclBuckets.map((b) => [...b].sort(() => Math.random() - 0.5)),
  ];
  const groupNames: ("A" | "B" | "C" | "D")[] = ["A", "B", "C", "D"];
  const uclGroups: EuropeGroup[] = groupNames.map((gName, gIdx) => ({
    name: gName,
    rows: pots.map((pot) => makeEmptyRow(pot[gIdx])),
  }));

  // 6 UCL group matchdays (double round-robin for 4 teams)
  const uclDays = [30, 51, 79, 100, 121, 142];
  const uclGroupFixtures: MatchFixture[] = [];
  let uSeq = 1;
  for (const grp of uclGroups) {
    const ids = grp.rows.map((r) => r.clubId);
    const schedule: [number, number][][] = [
      [[0, 1], [2, 3]],
      [[0, 2], [1, 3]],
      [[0, 3], [1, 2]],
      [[1, 0], [3, 2]],
      [[2, 0], [3, 1]],
      [[3, 0], [2, 1]],
    ];
    schedule.forEach((dayPairs, mdIdx) => {
      for (const [hi, ai] of dayPairs) {
        uclGroupFixtures.push({
          id: `ucl_g_${grp.name}_${uSeq++}`,
          competition: "ucl",
          round: mdIdx + 1,
          groupName: grp.name,
          roundLabel: `دوري الأبطال · المجموعة ${grp.name} (ج${mdIdx + 1})`,
          dayOfSeason: uclDays[mdIdx],
          homeId: ids[hi],
          awayId: ids[ai],
          played: false,
        });
      }
    });
  }

  // 8-club UEL Quarter-Finals (day 107)
  const uelPool = [...domesticUelIds, ...foreignUelIds].sort(() => Math.random() - 0.5);
  const uelPairs: [string, string][] = [];
  for (let i = 0; i + 1 < uelPool.length; i += 2) {
    uelPairs.push([uelPool[i], uelPool[i + 1]]);
  }
  const uelQfFixtures = generateKnockoutFixtures("uel", uelPairs, 1, 107);

  // Domestic Super Cup (Day 3)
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
    chelsea: "شركة الطاقة البريطانية",
    man_utd: "سناب دراغون العالمي",
    psg: "الخطوط القطرية VIP",
    inter: "بيتسون إيطاليا",
    ac_milan: "طيران الإمارات ميلانو",
    juventus: "جيب تورينو",
  };
  if (map[clubId]) return map[clubId];
  if (leagueId === "premier_league") return "بنك لندن الرياضي";
  if (leagueId === "serie_a") return "مجموعة إيطاليا للاتصالات";
  if (leagueId === "ligue_1") return "مجموعة باريس للاستثمار";
  return "بنك إسبانيا الرياضي";
}

export function createNewCareer(
  leagueId: LeagueId,
  userClubId: string,
  presidentName = "الرئيس"
): CareerState {
  const meta = getLeagueMeta(leagueId);
  const clubs = createClubsForLeague(leagueId);
  const userClub = clubs.find((c) => c.id === userClubId) || clubs[0];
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
  const coachMarket = createInitialCoachMarket().filter((c) => !existingCoachNames.has(c.name));

  const weeklySponsor =
    Math.round((0.8 + userClub.facilities.marketing * 0.35 + userClub.reputation * 0.025) * 10) / 10;

  return {
    version: 3,
    leagueId,
    season: 2025,
    dayOfSeason: 1,
    userClubId: userClub.id,
    presidentName,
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
    transferMarket,
    coachMarket,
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
        dateLabel: formatSeasonDate(2025, 1),
        title: `👑 تنصيبك رئيساً لنادي ${userClub.nameAr}!`,
        body: `ميزانيتك ${formatMoneyM(userClub.budgetM)}. نافس على ${meta.nameAr} و${meta.cupNameAr} والبطولات الأوروبية!`,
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
    ballonDorHistory: [],
    seasonFinished: false,
  };
}

function simulateSingleMatch(home: Club, away: Club, needsWinner: boolean) {
  const homeStr = getClubOvr(home) + 2.4 + home.facilities.stadium * 0.15;
  const awayStr = getClubOvr(away);
  const diff = (homeStr - awayStr) / 14;

  const expectedHome = Math.max(0.35, Math.min(3.8, 1.45 + diff + (Math.random() - 0.5) * 0.8));
  const expectedAway = Math.max(0.25, Math.min(3.4, 1.15 - diff + (Math.random() - 0.5) * 0.8));

  const sampleGoals = (lambda: number) => {
    let g = 0;
    for (let i = 0; i < 6; i++) {
      if (Math.random() < lambda / 4.2) g++;
    }
    return g;
  };

  const homeGoals = sampleGoals(expectedHome);
  const awayGoals = sampleGoals(expectedAway);

  const assignGoals = (club: Club, count: number) => {
    const attackers = club.players.filter((p) => p.position === "FWD" || p.position === "MID");
    for (let i = 0; i < count; i++) {
      const scorer = attackers[Math.floor(Math.random() * attackers.length)] || club.players[0];
      if (scorer) scorer.goals += 1;
    }
  };
  assignGoals(home, homeGoals);
  assignGoals(away, awayGoals);

  let penaltiesWinnerId: string | undefined;
  if (needsWinner && homeGoals === awayGoals) {
    penaltiesWinnerId = Math.random() < 0.5 + diff * 0.08 ? home.id : away.id;
  }

  return { homeGoals, awayGoals, penaltiesWinnerId };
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

export function advanceCareerDays(prev: CareerState, days: number): CareerState {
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

    // 1. Recovery
    for (const pl of userClub.players) {
      if (pl.injuredDays > 0) {
        const healStep = userClub.facilities.medical >= 7 ? 2 : 1;
        pl.injuredDays = Math.max(0, pl.injuredDays - healStep);
      } else {
        pl.fitness = Math.min(100, pl.fitness + 2);
      }
    }

    // 2. Weekly finances & training
    if (d % 7 === 0) {
      const wages = getWeeklyWagesM(userClub);
      const facilityUpkeep =
        Math.round(
          (userClub.facilities.stadium +
            userClub.facilities.training +
            userClub.facilities.youth +
            userClub.facilities.medical +
            userClub.facilities.marketing) *
            0.04 *
            100
        ) / 100;
      const merchIncome = Math.round((userClub.facilities.marketing * 0.28 + userClub.reputation * 0.015) * 100) / 100;
      const sponsorIncome = state.sponsor.weeklyIncomeM;

      const net = sponsorIncome + merchIncome - wages - facilityUpkeep;
      userClub.budgetM = Math.round((userClub.budgetM + net) * 100) / 100;
      state.totalIncomeM = Math.round((state.totalIncomeM + sponsorIncome + merchIncome) * 100) / 100;
      state.totalExpenseM = Math.round((state.totalExpenseM + wages + facilityUpkeep) * 100) / 100;

      const growChance = 0.04 + userClub.facilities.training * 0.014;
      for (const pl of userClub.players) {
        if (pl.age <= 24 && pl.ovr < 95 && Math.random() < growChance) {
          pl.ovr += 1;
          pl.valueM = Math.round(pl.valueM * 1.07 * 10) / 10;
        }
      }
    }

    // 3. Play scheduled matches on day d
    const todayMatches = state.fixtures.filter((f) => !f.played && f.dayOfSeason === d);
    const cupWinners: string[] = [];
    const uclKoWinners: string[] = [];
    const uelKoWinners: string[] = [];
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
        (fx.competition === "ucl" && !fx.groupName);

      const res = simulateSingleMatch(home, away, isKnockout);
      fx.played = true;
      fx.homeGoals = res.homeGoals;
      fx.awayGoals = res.awayGoals;
      fx.penaltiesWinnerId = res.penaltiesWinnerId;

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
          awardUserMoney(8);
          pushNews(`⚡ بطل ${meta.superCupNameAr}!`, `تُوّج ${userClub.nameAr} باللقب وحصل على جائزة €8M!`, "cup", d);
        } else {
          pushNews(`⚡ ${champ.nameAr} يتوّج بـ ${meta.superCupNameAr}`, "انتهت مباراة السوبر المحلي.", "cup", d);
        }
      } else if (fx.competition === "euro_super") {
        state.euroSuperWinnerId = winnerId;
        const champ = clubMap.get(winnerId)!;
        if (winnerId === userClub.id) {
          state.trophiesEuroSuper += 1;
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
      }

      // User matchday ticket income & news
      if (home.id === userClub.id || away.id === userClub.id) {
        const isHome = home.id === userClub.id;
        const opp = isHome ? away : home;
        const myG = isHome ? res.homeGoals : res.awayGoals;
        const oppG = isHome ? res.awayGoals : res.homeGoals;

        if (isHome) {
          const attendanceRate = Math.min(0.99, 0.72 + userClub.reputation * 0.0025);
          const mult = fx.competition === "ucl" ? 1.45 : fx.competition === "uel" ? 1.2 : 1.0;
          const ticketM =
            Math.round(((userClub.stadiumCapacity * attendanceRate * (42 + userClub.facilities.stadium * 4) * mult) / 1_000_000) * 100) /
            100;
          awardUserMoney(ticketM);
        }

        const badge = myG > oppG ? "✅ فوز" : myG < oppG ? "❌ خسارة" : "🤝 تعادل";
        const compName =
          fx.roundLabel ||
          (fx.competition === "league" ? `${meta.shortAr} ج${fx.round}` : meta.cupNameAr);
        const penTxt = fx.penaltiesWinnerId
          ? fx.penaltiesWinnerId === userClub.id
            ? " (بركلات الترجيح)"
            : " (خروج بالترجيح)"
          : "";
        pushNews(
          `${badge} ${userClub.nameAr} ${myG} - ${oppG} ${opp.nameAr}`,
          `${compName}${penTxt}`,
          fx.competition === "ucl" || fx.competition === "uel" || fx.competition === "euro_super"
            ? "europe"
            : fx.competition === "cup" || fx.competition === "super_cup"
            ? "cup"
            : "match",
          d
        );

        const injChance = Math.max(0.015, 0.085 - userClub.facilities.medical * 0.008);
        if (Math.random() < injChance) {
          const fitList = userClub.players.filter((p) => p.injuredDays === 0);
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

    // Advance UCL from Group Stage -> QF
    if (uclGroupPlayedToday && state.uclRound === 0) {
      const remainingUclGroups = state.fixtures.some((f) => f.competition === "ucl" && f.groupName && !f.played);
      if (!remainingUclGroups) {
        state.uclRound = 1;
        const gA = sortLeagueTable(state.uclGroups[0].rows);
        const gB = sortLeagueTable(state.uclGroups[1].rows);
        const gC = sortLeagueTable(state.uclGroups[2].rows);
        const gD = sortLeagueTable(state.uclGroups[3].rows);
        const qfPairs: [string, string][] = [
          [gA[0].clubId, gB[1].clubId],
          [gB[0].clubId, gA[1].clubId],
          [gC[0].clubId, gD[1].clubId],
          [gD[0].clubId, gC[1].clubId],
        ];
        state.fixtures.push(...generateKnockoutFixtures("ucl", qfPairs, 1, 177));
        const qualified = qfPairs.flat();
        if (qualified.includes(userClub.id)) {
          awardUserMoney(12);
          pushNews("🌟 تأهل لربع نهائي دوري الأبطال!", `حصل ${userClub.nameAr} على مكافأة تأهل €12M!`, "europe", d);
        }
      }
    }

    // Advance UCL Knockouts (QF -> SF -> Final -> Winner)
    if (uclKoWinners.length > 0) {
      if (uclKoWinners.length === 1) {
        state.uclWinnerId = uclKoWinners[0];
        state.uclRound = 4;
        const champ = clubMap.get(state.uclWinnerId)!;
        if (champ.id === userClub.id) {
          state.trophiesUcl += 1;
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

    // Advance UEL Knockouts (QF -> SF -> Final -> Winner)
    if (uelKoWinners.length > 0) {
      if (uelKoWinners.length === 1) {
        state.uelWinnerId = uelKoWinners[0];
        state.uelRound = 4;
        const champ = clubMap.get(state.uelWinnerId)!;
        if (champ.id === userClub.id) {
          state.trophiesUel += 1;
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

    // Schedule UEFA Super Cup once both European champions are crowned
    if (
      state.uclWinnerId &&
      state.uelWinnerId &&
      !state.fixtures.some((f) => f.competition === "euro_super")
    ) {
      state.fixtures.push({
        id: `euro_super_${state.season}`,
        competition: "euro_super",
        round: 1,
        roundLabel: "كأس السوبر الأوروبي ⚡🏆",
        dayOfSeason: Math.max(d + 5, 276),
        homeId: state.uclWinnerId,
        awayId: state.uelWinnerId,
        played: false,
      });
    }

    // 4. End of season check (all league + euro_super done or day >= 285)
    const remainingLeague = state.fixtures.some((f) => f.competition === "league" && !f.played);
    const remainingEuroSuper = state.fixtures.some((f) => f.competition === "euro_super" && !f.played);
    if (!remainingLeague && !remainingEuroSuper && !state.seasonFinished) {
      state.seasonFinished = true;
      state.table = sortLeagueTable(state.table);
      const pos = state.table.findIndex((r) => r.clubId === userClub.id) + 1;
      const prizeM = pos === 1 ? 65 : pos <= 4 ? 42 : pos <= 10 ? 25 : 14;
      const bonusM = pos === 1 ? state.sponsor.titleBonusM : 0;
      awardUserMoney(prizeM + bonusM);
      if (pos === 1) state.trophiesLeague += 1;

      // Crown Ballon d'Or winner
      let bestPlayer: { pl: Player; clubName: string; score: number } | null = null;
      for (const c of state.clubs) {
        for (const pl of c.players) {
          const sc = pl.ovr * 2 + pl.goals * 1.8;
          if (!bestPlayer || sc > bestPlayer.score) {
            bestPlayer = { pl, clubName: c.nameAr, score: sc };
          }
        }
      }
      if (bestPlayer) {
        const rec: BallonDorRecord = {
          season: state.season,
          playerName: bestPlayer.pl.name,
          clubName: bestPlayer.clubName,
          ovr: bestPlayer.pl.ovr,
          goals: bestPlayer.pl.goals,
        };
        state.ballonDorHistory = [rec, ...(state.ballonDorHistory || [])].slice(0, 10);
        pushNews(
          `🏅 الكرة الذهبية: ${rec.playerName}`,
          `تُوّج نجم ${rec.clubName} بجائزة أفضل لاعب في الموسم (${rec.goals} هدفاً)!`,
          "season",
          d
        );
      }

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

export function startNextSeason(prev: CareerState): CareerState {
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const meta = getLeagueMeta(state.leagueId || "la_liga");
  const prevTableIds = sortLeagueTable(state.table).map((r) => r.clubId);
  const prevCupWinner = state.cupWinnerId;

  state.season += 1;
  state.dayOfSeason = 1;
  state.seasonFinished = false;
  state.cupRound = 1;
  state.cupWinnerId = null;
  state.uclRound = 0;
  state.uclWinnerId = null;
  state.uelRound = 1;
  state.uelWinnerId = null;
  state.superCupWinnerId = null;
  state.euroSuperWinnerId = null;

  for (const club of state.clubs) {
    for (const pl of club.players) {
      pl.age += 1;
      pl.goals = 0;
      pl.assists = 0;
      pl.injuredDays = 0;
      pl.fitness = 98;
      if (pl.age >= 33 && pl.ovr > 70) {
        pl.ovr -= 1;
        pl.valueM = Math.max(2, Math.round(pl.valueM * 0.82 * 10) / 10);
      }
    }
  }

  const userClub = state.clubs.find((c) => c.id === state.userClubId)!;
  const youthOvr = Math.min(84, 68 + userClub.facilities.youth + Math.floor(Math.random() * 5));
  const posList: Player["position"][] = ["DEF", "MID", "FWD"];
  const pos = posList[Math.floor(Math.random() * posList.length)];
  const youthNames = ["أليكس غاريدو", "ليو مارتن", "ماتيو كوستا", "جاك سيلفا", "إيكر فاسكيز"];
  const yName = youthNames[state.season % youthNames.length];
  userClub.players.push({
    id: `y_${state.season}_${Date.now()}`,
    name: yName,
    position: pos,
    age: 17,
    ovr: youthOvr,
    valueM: Math.round((youthOvr - 64) * 1.4),
    wageK: 22,
    nationality: meta.countryAr,
    goals: 0,
    assists: 0,
    fitness: 100,
    injuredDays: 0,
  });

  const clubIds = state.clubs.map((c) => c.id);
  const leagueFixtures = generateLeagueFixtures(clubIds);
  const others = clubIds.filter((id) => id !== userClub.id).sort(() => Math.random() - 0.5).slice(0, 15);
  const cupFixtures = generateCupRoundFixtures([userClub.id, ...others], 1, 74, meta.cupNameAr);

  const { europeClubs, uclGroups, europeFixtures } = buildSeasonCompetitions(
    state.leagueId || "la_liga",
    state.clubs,
    prevTableIds,
    prevCupWinner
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
    body: `تم تصعيد الموهبة الشابة ${yName} (${youthOvr} OVR) من أكاديمية النادي!`,
    type: "season",
  });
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
  club.players.unshift(player);
  state.transferMarket.splice(idx, 1);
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
  if (lvl >= 10) return { state: prev, error: "وصلت المنشأة للحد الأقصى (المستوى 10)!" };
  const cost = getFacilityUpgradeCostM(key, lvl);
  if (club.budgetM < cost) {
    return { state: prev, error: `تحتاج ${formatMoneyM(cost)} لتطوير هذه المنشأة.` };
  }
  club.budgetM = Math.round((club.budgetM - cost) * 100) / 100;
  state.totalExpenseM = Math.round((state.totalExpenseM + cost) * 100) / 100;
  club.facilities[key] = lvl + 1;
  if (key === "stadium") {
    club.stadiumCapacity += 5500;
  }
  if (key === "marketing") {
    state.sponsor.weeklyIncomeM = Math.round((state.sponsor.weeklyIncomeM + 0.4) * 10) / 10;
  }
  state.news.unshift({
    id: `fac_${Date.now()}`,
    day: state.dayOfSeason,
    dateLabel: formatSeasonDate(state.season, state.dayOfSeason),
    title: `🏗️ تطوير منشأة النادي للمستوى ${lvl + 1}`,
    body: `تم استثمار ${formatMoneyM(cost)} لتعزيز البنية التحتية لنادي ${club.nameAr}.`,
    type: "facility",
  });
  return { state };
}

export async function saveCareerToStorage(state: CareerState): Promise<void> {
  try {
    await AsyncStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export async function loadCareerFromStorage(): Promise<CareerState | null> {
  try {
    const raw = await AsyncStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CareerState;
    if (parsed && parsed.userClubId && Array.isArray(parsed.clubs)) {
      if (!parsed.leagueId) parsed.leagueId = "la_liga";
      if (!Array.isArray(parsed.europeClubs)) parsed.europeClubs = [];
      if (!Array.isArray(parsed.uclGroups)) parsed.uclGroups = [];
      if (typeof parsed.uclRound !== "number") parsed.uclRound = 0;
      if (typeof parsed.uelRound !== "number") parsed.uelRound = 1;
      if (typeof parsed.trophiesUcl !== "number") parsed.trophiesUcl = 0;
      if (typeof parsed.trophiesUel !== "number") parsed.trophiesUel = 0;
      if (typeof parsed.trophiesSuperCup !== "number") parsed.trophiesSuperCup = 0;
      if (typeof parsed.trophiesEuroSuper !== "number") parsed.trophiesEuroSuper = 0;
      if (!Array.isArray(parsed.ballonDorHistory)) parsed.ballonDorHistory = [];
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
