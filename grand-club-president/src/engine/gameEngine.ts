import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createInitialCoachMarket,
  createInitialTransferMarket,
} from "../data/laLigaClubs";
import { createClubsForLeague, getLeagueMeta } from "../data/leagues";
import type {
  CareerState,
  Club,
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

  const table: LeagueRow[] = clubs.map((c) => ({
    clubId: c.id,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
    points: 0,
  }));

  // Avoid duplicate players/coaches in markets that already belong to clubs in this league
  const existingPlayerNames = new Set(clubs.flatMap((c) => c.players.map((p) => p.name)));
  const existingCoachNames = new Set(clubs.map((c) => c.coach.name));
  const transferMarket = createInitialTransferMarket().filter((p) => !existingPlayerNames.has(p.name));
  const coachMarket = createInitialCoachMarket().filter((c) => !existingCoachNames.has(c.name));

  const weeklySponsor =
    Math.round((0.8 + userClub.facilities.marketing * 0.35 + userClub.reputation * 0.025) * 10) / 10;

  return {
    version: 2,
    leagueId,
    season: 2025,
    dayOfSeason: 1,
    userClubId: userClub.id,
    presidentName,
    clubs,
    table,
    fixtures: [...leagueFixtures, ...cupFixtures],
    cupRound: 1,
    cupWinnerId: null,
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
        body: `ميزانيتك الافتتاحية ${formatMoneyM(userClub.budgetM)}. قُد النادي نحو لقب ${meta.nameAr} و${meta.cupNameAr}!`,
        type: "season",
      },
    ],
    totalIncomeM: 0,
    totalExpenseM: 0,
    trophiesLeague: 0,
    trophiesCup: 0,
    seasonFinished: false,
  };
}

function simulateSingleMatch(home: Club, away: Club, isCup: boolean) {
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
  if (isCup && homeGoals === awayGoals) {
    penaltiesWinnerId = Math.random() < 0.5 + diff * 0.08 ? home.id : away.id;
  }

  return { homeGoals, awayGoals, penaltiesWinnerId };
}

export function advanceCareerDays(prev: CareerState, days: number): CareerState {
  if (prev.seasonFinished) return prev;
  const state: CareerState = JSON.parse(JSON.stringify(prev));
  const meta = getLeagueMeta(state.leagueId || "la_liga");
  const userClub = state.clubs.find((c) => c.id === state.userClubId)!;
  const clubMap = new Map<string, Club>(state.clubs.map((c) => [c.id, c]));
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
    if (state.news.length > 40) state.news = state.news.slice(0, 40);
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

    const todayMatches = state.fixtures.filter((f) => !f.played && f.dayOfSeason === d);
    let cupJustFinishedRound = false;
    const cupWinnersThisRound: string[] = [];

    for (const fx of todayMatches) {
      const home = clubMap.get(fx.homeId)!;
      const away = clubMap.get(fx.awayId)!;
      const res = simulateSingleMatch(home, away, fx.competition === "cup");
      fx.played = true;
      fx.homeGoals = res.homeGoals;
      fx.awayGoals = res.awayGoals;
      fx.penaltiesWinnerId = res.penaltiesWinnerId;

      if (fx.competition === "league") {
        const rh = rowMap.get(home.id)!;
        const ra = rowMap.get(away.id)!;
        rh.played++; ra.played++;
        rh.gf += res.homeGoals; rh.ga += res.awayGoals;
        ra.gf += res.awayGoals; ra.ga += res.homeGoals;
        if (res.homeGoals > res.awayGoals) {
          rh.won++; rh.points += 3; ra.lost++;
        } else if (res.homeGoals < res.awayGoals) {
          ra.won++; ra.points += 3; rh.lost++;
        } else {
          rh.drawn++; ra.drawn++; rh.points += 1; ra.points += 1;
        }
      } else {
        cupJustFinishedRound = true;
        const winnerId =
          res.homeGoals > res.awayGoals
            ? home.id
            : res.awayGoals > res.homeGoals
            ? away.id
            : res.penaltiesWinnerId || home.id;
        cupWinnersThisRound.push(winnerId);
      }

      if (home.id === userClub.id || away.id === userClub.id) {
        const isHome = home.id === userClub.id;
        const opp = isHome ? away : home;
        const myG = isHome ? res.homeGoals : res.awayGoals;
        const oppG = isHome ? res.awayGoals : res.homeGoals;

        if (isHome) {
          const attendanceRate = Math.min(0.99, 0.72 + userClub.reputation * 0.0025);
          const ticketM =
            Math.round(((userClub.stadiumCapacity * attendanceRate * (42 + userClub.facilities.stadium * 4)) / 1_000_000) * 100) /
            100;
          userClub.budgetM = Math.round((userClub.budgetM + ticketM) * 100) / 100;
          state.totalIncomeM = Math.round((state.totalIncomeM + ticketM) * 100) / 100;
        }

        const badge = myG > oppG ? "✅ فوز" : myG < oppG ? "❌ خسارة" : "🤝 تعادل";
        const compName = fx.competition === "cup" ? (fx.roundLabel || meta.cupNameAr) : `${meta.shortAr} ج${fx.round}`;
        const penTxt = fx.penaltiesWinnerId
          ? fx.penaltiesWinnerId === userClub.id
            ? " (تأهل بركلات الترجيح)"
            : " (خروج بركلات الترجيح)"
          : "";
        pushNews(
          `${badge} ${userClub.nameAr} ${myG} - ${oppG} ${opp.nameAr}`,
          `${compName}${penTxt}`,
          fx.competition === "cup" ? "cup" : "match",
          d
        );

        const injChance = Math.max(0.015, 0.09 - userClub.facilities.medical * 0.008);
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

    if (cupJustFinishedRound && cupWinnersThisRound.length > 0) {
      if (cupWinnersThisRound.length === 1) {
        state.cupWinnerId = cupWinnersThisRound[0];
        state.cupRound = 5;
        const champ = clubMap.get(state.cupWinnerId)!;
        if (champ.id === userClub.id) {
          state.trophiesCup += 1;
          userClub.budgetM = Math.round((userClub.budgetM + 15) * 100) / 100;
          state.totalIncomeM = Math.round((state.totalIncomeM + 15) * 100) / 100;
          pushNews(`🏆 بطل ${meta.cupNameAr}!`, `فاز ${userClub.nameAr} باللقب وحصل على جائزة €15M!`, "cup", d);
        } else {
          pushNews(`🏆 ${champ.nameAr} يتوّج بلقب ${meta.cupNameAr}`, "انتهت منافسات الكأس لهذا الموسم.", "cup", d);
        }
      } else {
        state.cupRound += 1;
        const nextCupDays: Record<number, number> = { 2: 126, 3: 182, 4: 245 };
        const nextDay = nextCupDays[state.cupRound] || d + 35;
        const nextFx = generateCupRoundFixtures(cupWinnersThisRound, state.cupRound, nextDay, meta.cupNameAr);
        state.fixtures.push(...nextFx);
        if (cupWinnersThisRound.includes(userClub.id)) {
          userClub.budgetM = Math.round((userClub.budgetM + 3.5) * 100) / 100;
          state.totalIncomeM = Math.round((state.totalIncomeM + 3.5) * 100) / 100;
        }
      }
    }

    const remainingLeague = state.fixtures.some((f) => f.competition === "league" && !f.played);
    if (!remainingLeague && !state.seasonFinished) {
      state.seasonFinished = true;
      state.table = sortLeagueTable(state.table);
      const pos = state.table.findIndex((r) => r.clubId === userClub.id) + 1;
      const prizeM = pos === 1 ? 65 : pos <= 4 ? 42 : pos <= 10 ? 25 : 14;
      const bonusM = pos === 1 ? state.sponsor.titleBonusM : 0;
      userClub.budgetM = Math.round((userClub.budgetM + prizeM + bonusM) * 100) / 100;
      state.totalIncomeM = Math.round((state.totalIncomeM + prizeM + bonusM) * 100) / 100;
      if (pos === 1) state.trophiesLeague += 1;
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
  state.season += 1;
  state.dayOfSeason = 1;
  state.seasonFinished = false;
  state.cupRound = 1;
  state.cupWinnerId = null;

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

  state.fixtures = [...leagueFixtures, ...cupFixtures];
  state.table = state.clubs.map((c) => ({
    clubId: c.id,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
    points: 0,
  }));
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
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
