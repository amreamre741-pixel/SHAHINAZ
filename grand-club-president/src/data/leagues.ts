import { createInitialLaLigaClubs } from "./laLigaClubs";
import { createPremierLeagueClubs } from "./premierLeagueClubs";
import { createSerieAClubs } from "./serieAClubs";
import { createLigue1Clubs } from "./ligue1Clubs";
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
    case "la_liga":
    default:
      return createInitialLaLigaClubs();
  }
}
