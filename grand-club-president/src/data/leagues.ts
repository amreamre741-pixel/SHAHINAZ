import { createInitialLaLigaClubs } from "./laLigaClubs";
import { createPremierLeagueClubs } from "./premierLeagueClubs";
import { createSerieAClubs } from "./serieAClubs";
import { createLigue1Clubs } from "./ligue1Clubs";
import { createBundesligaClubs } from "./bundesligaClubs";
import {
  createBelgianProLeagueClubs,
  createEredivisieClubs,
  createLigaPortugalClubs,
  createSuperLigClubs,
} from "./extraEuropeLeagues";
import { createMLSClubs, createSaudiProLeagueClubs } from "./worldLeagues";
import type { Club, LeagueId, LeagueMeta } from "../types/game";

export const LEAGUES: LeagueMeta[] = [
  {
    id: "la_liga",
    nameAr: "الدوري الإسباني الممتاز",
    shortAr: "الإسباني",
    cupNameAr: "كأس إسبانيا",
    superCupNameAr: "كأس السوبر الإسباني",
    countryAr: "إسبانيا",
    flag: "🇪🇸",
    clubCount: 20,
    featuredIds: ["real_madrid", "barcelona"],
  },
  {
    id: "premier_league",
    nameAr: "الدوري الإنجليزي الممتاز",
    shortAr: "الإنجليزي",
    cupNameAr: "كأس الاتحاد الإنجليزي",
    superCupNameAr: "الدرع الخيرية الإنجليزية",
    countryAr: "إنجلترا",
    flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿",
    clubCount: 20,
    featuredIds: ["man_city", "liverpool", "arsenal"],
  },
  {
    id: "serie_a",
    nameAr: "الدوري الإيطالي الممتاز",
    shortAr: "الإيطالي",
    cupNameAr: "كأس إيطاليا",
    superCupNameAr: "كأس السوبر الإيطالي",
    countryAr: "إيطاليا",
    flag: "🇮🇹",
    clubCount: 20,
    featuredIds: ["inter", "ac_milan", "juventus"],
  },
  {
    id: "ligue_1",
    nameAr: "الدوري الفرنسي الممتاز",
    shortAr: "الفرنسي",
    cupNameAr: "كأس فرنسا",
    superCupNameAr: "كأس السوبر الفرنسي",
    countryAr: "فرنسا",
    flag: "🇫🇷",
    clubCount: 18,
    featuredIds: ["psg", "marseille", "monaco"],
  },
  {
    id: "bundesliga",
    nameAr: "الدوري الألماني (البوندسليغا)",
    shortAr: "الألماني",
    cupNameAr: "كأس ألمانيا",
    superCupNameAr: "كأس السوبر الألماني",
    countryAr: "ألمانيا",
    flag: "🇩🇪",
    clubCount: 18,
    featuredIds: ["bayern", "leverkusen", "dortmund"],
  },
  {
    id: "liga_portugal",
    nameAr: "الدوري البرتغالي الممتاز",
    shortAr: "البرتغالي",
    cupNameAr: "كأس البرتغال",
    superCupNameAr: "كأس السوبر البرتغالي",
    countryAr: "البرتغال",
    flag: "🇵🇹",
    clubCount: 18,
    featuredIds: ["sporting_cp", "benfica", "fc_porto"],
  },
  {
    id: "eredivisie",
    nameAr: "الدوري الهولندي الممتاز",
    shortAr: "الهولندي",
    cupNameAr: "كأس هولندا",
    superCupNameAr: "درع يوهان كرويف",
    countryAr: "هولندا",
    flag: "🇳🇱",
    clubCount: 18,
    featuredIds: ["psv", "ajax", "feyenoord"],
  },
  {
    id: "super_lig",
    nameAr: "الدوري التركي الممتاز",
    shortAr: "التركي",
    cupNameAr: "كأس تركيا",
    superCupNameAr: "كأس السوبر التركي",
    countryAr: "تركيا",
    flag: "🇹🇷",
    clubCount: 18,
    featuredIds: ["galatasaray", "fenerbahce", "besiktas"],
  },
  {
    id: "belgian_pro",
    nameAr: "الدوري البلجيكي الممتاز",
    shortAr: "البلجيكي",
    cupNameAr: "كأس بلجيكا",
    superCupNameAr: "كأس السوبر البلجيكي",
    countryAr: "بلجيكا",
    flag: "🇧🇪",
    clubCount: 16,
    featuredIds: ["club_brugge", "anderlecht", "union_sg"],
  },
  {
    id: "saudi_pro",
    nameAr: "دوري روشن السعودي للمحترفين",
    shortAr: "السعودي",
    cupNameAr: "كأس خادم الحرمين الشريفين",
    superCupNameAr: "كأس السوبر السعودي",
    countryAr: "السعودية",
    flag: "🇸🇦",
    clubCount: 18,
    featuredIds: ["al_hilal", "al_nassr", "al_ittihad", "al_ahli_sa"],
  },
  {
    id: "mls",
    nameAr: "الدوري الأمريكي الممتاز (MLS)",
    shortAr: "الأمريكي",
    cupNameAr: "كأس أمريكا المفتوحة",
    superCupNameAr: "كأس الدوريات (Leagues Cup)",
    countryAr: "أمريكا",
    flag: "🇺🇸",
    clubCount: 18,
    featuredIds: ["inter_miami", "lafc", "la_galaxy"],
  },
];

export function getLeagueMeta(leagueId: LeagueId): LeagueMeta {
  return LEAGUES.find((l) => l.id === leagueId) || LEAGUES[0];
}

export function createClubsForLeague(leagueId: LeagueId): Club[] {
  switch (leagueId) {
    case "premier_league":
      return createPremierLeagueClubs();
    case "serie_a":
      return createSerieAClubs();
    case "ligue_1":
      return createLigue1Clubs();
    case "bundesliga":
      return createBundesligaClubs();
    case "liga_portugal":
      return createLigaPortugalClubs();
    case "eredivisie":
      return createEredivisieClubs();
    case "super_lig":
      return createSuperLigClubs();
    case "belgian_pro":
      return createBelgianProLeagueClubs();
    case "saudi_pro":
      return createSaudiProLeagueClubs();
    case "mls":
      return createMLSClubs();
    case "la_liga":
    default:
      return createInitialLaLigaClubs();
  }
}

export function getAllWorldClubsSnapshot(): { club: Club; league: LeagueMeta }[] {
  const out: { club: Club; league: LeagueMeta }[] = [];
  for (const lg of LEAGUES) {
    for (const club of createClubsForLeague(lg.id)) {
      out.push({ club, league: lg });
    }
  }
  return out;
}
