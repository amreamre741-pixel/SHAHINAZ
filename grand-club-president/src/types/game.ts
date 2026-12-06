export type LeagueId = "la_liga" | "premier_league" | "serie_a" | "ligue_1";

export interface LeagueMeta {
  id: LeagueId;
  nameAr: string;
  shortAr: string;
  cupNameAr: string;
  superCupNameAr: string;
  countryAr: string;
  flag: string;
  clubCount: number;
  featuredIds: string[];
}

export type PlayerPosition = "GK" | "DEF" | "MID" | "FWD";

export type CoachStyle = "هجومي" | "استحواذ" | "متوازن" | "مرتدات" | "دفاعي";

export interface Player {
  id: string;
  name: string;
  position: PlayerPosition;
  age: number;
  ovr: number;
  valueM: number; // in millions EUR
  wageK: number; // weekly wage in thousands EUR
  nationality: string;
  goals: number;
  assists: number;
  fitness: number; // 0..100
  injuredDays: number;
}

export interface Coach {
  id: string;
  name: string;
  nationality: string;
  ovr: number;
  style: CoachStyle;
  formation: string;
  feeM: number; // signing fee in millions EUR
  wageK: number; // weekly wage in thousands EUR
}

export interface FacilityLevels {
  stadium: number; // 1..10
  training: number; // 1..10
  youth: number; // 1..10
  medical: number; // 1..10
  marketing: number; // 1..10
}

export interface Club {
  id: string;
  nameAr: string;
  nameEn: string;
  shortName: string;
  cityAr: string;
  stadiumNameAr: string;
  stadiumCapacity: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  budgetM: number; // in millions EUR
  reputation: number; // 1..100
  coach: Coach;
  players: Player[];
  facilities: FacilityLevels;
}

export interface LeagueRow {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export type MatchCompetition =
  | "league"
  | "cup"
  | "ucl"
  | "uel"
  | "super_cup"
  | "euro_super";

export interface MatchFixture {
  id: string;
  competition: MatchCompetition;
  round: number;
  roundLabel?: string;
  groupName?: "A" | "B" | "C" | "D";
  dayOfSeason: number;
  homeId: string;
  awayId: string;
  played: boolean;
  homeGoals?: number;
  awayGoals?: number;
  penaltiesWinnerId?: string;
}

export interface EuropeGroup {
  name: "A" | "B" | "C" | "D";
  rows: LeagueRow[];
}

export interface BallonDorRecord {
  season: number;
  playerName: string;
  clubName: string;
  ovr: number;
  goals: number;
}

export interface NewsItem {
  id: string;
  day: number;
  dateLabel: string;
  title: string;
  body: string;
  type: "match" | "transfer" | "finance" | "facility" | "cup" | "season" | "europe";
}

export interface SponsorContract {
  id: string;
  name: string;
  weeklyIncomeM: number;
  titleBonusM: number;
  seasonsLeft: number;
}

export interface CareerState {
  version: number;
  leagueId: LeagueId;
  season: number; // e.g. 2025
  dayOfSeason: number; // 1..290
  userClubId: string;
  presidentName: string;
  clubs: Club[];
  europeClubs: Club[];
  table: LeagueRow[];
  fixtures: MatchFixture[];
  cupRound: number; // 1=R16, 2=QF, 3=SF, 4=Final, 5=Done
  cupWinnerId: string | null;
  uclGroups: EuropeGroup[];
  uclRound: number; // 0=Groups, 1=QF, 2=SF, 3=Final, 4=Done
  uclWinnerId: string | null;
  uelRound: number; // 1=QF, 2=SF, 3=Final, 4=Done
  uelWinnerId: string | null;
  superCupWinnerId: string | null;
  euroSuperWinnerId: string | null;
  transferMarket: Player[];
  coachMarket: Coach[];
  sponsor: SponsorContract;
  news: NewsItem[];
  totalIncomeM: number;
  totalExpenseM: number;
  trophiesLeague: number;
  trophiesCup: number;
  trophiesUcl: number;
  trophiesUel: number;
  trophiesSuperCup: number;
  trophiesEuroSuper: number;
  ballonDorHistory: BallonDorRecord[];
  seasonFinished: boolean;
}

export type MainTab = "dashboard" | "squad" | "transfers" | "facilities" | "league";
