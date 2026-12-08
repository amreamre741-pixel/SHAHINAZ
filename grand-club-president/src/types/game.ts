export type LeagueId =
  | "la_liga"
  | "premier_league"
  | "serie_a"
  | "ligue_1"
  | "bundesliga"
  | "liga_portugal"
  | "eredivisie"
  | "super_lig"
  | "belgian_pro"
  | "saudi_pro"
  | "mls";

export type SupportedLocale = "ar" | "en" | "fr";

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
export type PlayerRole = "GK" | "LB" | "CB" | "RB" | "CDM" | "CM" | "CAM" | "LW" | "CF" | "RW";

export type CoachStyle = "هجومي" | "استحواذ" | "متوازن" | "مرتدات" | "دفاعي";

export type MythicTraitId =
  | "goat_pulga"
  | "goat_cr7"
  | "goat_maestro"
  | "goat_vieira"
  | "goat_maldini"
  | "goat_carlos"
  | "goat_buffon";

export interface SingleSeasonRecord {
  playerName: string;
  clubName: string;
  season: number;
  value: number;
  isMythic?: boolean;
}

export interface Player {
  id: string;
  name: string;
  position: PlayerPosition;
  role?: PlayerRole;
  age: number;
  ovr: number;
  valueM: number; // in millions EUR
  wageK: number; // weekly wage in thousands EUR
  nationality: string;
  goals: number;
  assists: number;
  fitness: number; // 0..100
  injuredDays: number;
  potential?: number; // max OVR potential for young/academy players
  isYouthProduct?: boolean;
  mythicTrait?: MythicTraitId;
  contractYears?: number; // remaining seasons on contract (1..5)
  onLoanTo?: string; // club name if currently loaned out
  morale?: number; // 0..100 dressing room morale
}

export type ScoutRegionId =
  | "brazil"
  | "argentina"
  | "spain"
  | "france"
  | "morocco"
  | "egypt"
  | "germany"
  | "england"
  | "japan";

export interface YouthProspect {
  id: string;
  name: string;
  position: PlayerPosition;
  role?: PlayerRole;
  age: number; // 16..18
  ovr: number; // 63..83
  potential: number; // 78..99
  nationality: string;
  flag: string;
  region: ScoutRegionId;
  valueM: number;
  wageK: number;
  trait: "wonderkid" | "clinical" | "playmaker" | "speedster" | "wall";
  mythicTrait?: MythicTraitId;
  discoveredDay: number;
}

export interface ScoutMission {
  id: string;
  region: ScoutRegionId;
  regionNameAr: string;
  flag: string;
  daysRemaining: number;
  totalDays: number;
  costM: number;
  targetRole?: PlayerRole;
}

export interface Coach {
  id: string;
  name: string;
  nationality: string;
  ovr: number;
  style: CoachStyle;
  formation: string;
  feeM: number;
  wageK: number;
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
  budgetM: number;
  reputation: number;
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
  | "euro_super"
  | "cwc";

export interface MatchFixture {
  id: string;
  competition: MatchCompetition;
  round: number;
  roundLabel?: string;
  groupName?: "LEAGUE" | "A" | "B" | "C" | "D";
  dayOfSeason: number;
  homeId: string;
  awayId: string;
  played: boolean;
  homeGoals?: number;
  awayGoals?: number;
  penaltiesWinnerId?: string;
}

export interface EuropeGroup {
  name: "LEAGUE" | "A" | "B" | "C" | "D";
  rows: LeagueRow[];
}

export interface CompScorerEntry {
  playerName: string;
  clubId: string;
  clubName: string;
  goals: number;
  assists?: number;
}

export interface BallonDorRecord {
  season: number;
  playerName: string;
  clubName: string;
  ovr: number;
  goals: number;
}

export interface IncomingOffer {
  id: string;
  playerId: string;
  playerName: string;
  playerOvr: number;
  buyerClubName: string;
  offerM: number;
  negotiated: boolean;
  expiresDay: number;
}

export interface DecisionOption {
  id: string;
  label: string;
  budgetDeltaM: number;
  fanDelta: number;
  sponsorWeeklyM?: number;
  sponsorName?: string;
  wageBoostPlayerId?: string;
  wageBoostK?: number;
  resultText: string;
}

export interface PresidentDecision {
  id: string;
  title: string;
  description: string;
  options: DecisionOption[];
}

export interface BigMatchGoalEvent {
  minute: number;
  playerName: string;
  assisterName?: string;
  isHome: boolean;
}

export interface BigMatchReport {
  id: string;
  competitionLabel: string;
  homeId: string;
  awayId: string;
  homeGoals: number;
  awayGoals: number;
  penaltiesWinnerId?: string;
  homePossession: number;
  homeShots: number;
  awayShots: number;
  manOfTheMatch: string;
  goals: BigMatchGoalEvent[];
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

export interface SeasonHistoryRecord {
  season: number;
  leaguePos: number;
  points: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  trophiesWon: string[];
  topScorerName: string;
  topScorerGoals: number;
}

export interface ClubLegendRecord {
  playerName: string;
  position: PlayerPosition;
  nationality: string;
  careerGoals: number;
  careerAssists: number;
  peakOvr: number;
  seasonsPlayed: number;
}

export interface BiggestWinRecord {
  season: number;
  competitionLabel: string;
  opponentName: string;
  userGoals: number;
  opponentGoals: number;
}

export type TacticalFormation = "4-3-3" | "4-2-3-1" | "3-5-2" | "4-4-2" | "5-3-2";
export type TacticalMentality = "attacking" | "balanced" | "defensive" | "gegenpress";

export interface ClubTactics {
  formation: TacticalFormation;
  mentality: TacticalMentality;
  passingStyle?: "short" | "mixed" | "direct";
  defensiveLine?: "high" | "balanced" | "deep";
  tempo?: "fast" | "normal" | "slow";
}

export interface LiveMatchEvent {
  minute: number;
  type: "goal" | "chance" | "save" | "card" | "sub" | "whistle";
  text: string;
  isUser?: boolean;
}

export interface PressConferenceOption {
  id: string;
  label: string;
  tone: "fiery" | "calm" | "humble";
  moraleDelta: number;
  fansDelta: number;
  boardDelta: number;
  responseAr: string;
}

export interface PressConference {
  id: string;
  questionAr: string;
  contextAr: string;
  options: PressConferenceOption[];
}

export interface JobOffer {
  id: string;
  leagueId: LeagueId;
  clubId: string;
  clubNameAr: string;
  leagueNameAr: string;
  flag: string;
  budgetM: number;
  reputation: number;
  messageAr: string;
}

export interface TeamOfSeasonSlot {
  playerName: string;
  clubName: string;
  position: PlayerPosition;
  ovr: number;
  goals: number;
  assists: number;
  isUserClub: boolean;
}

export interface SeasonAwardsRecord {
  season: number;
  ballonDor: { playerName: string; clubName: string; ovr: number; goals: number };
  goldenBoot: { playerName: string; clubName: string; goals: number };
  playmaker: { playerName: string; clubName: string; assists: number };
  goldenBoy: { playerName: string; clubName: string; age: number; ovr: number };
  teamOfTheSeason: TeamOfSeasonSlot[];
}

export interface WorldCupRecord {
  year: number;
  winnerAr: string;
  winnerFlag: string;
  runnerUpAr: string;
  runnerUpFlag: string;
  finalScore: string;
  mvpName: string;
  mvpCountryAr: string;
  userClubStarsBoosted: string[];
}

export interface CareerState {
  version: number;
  leagueId: LeagueId;
  season: number;
  dayOfSeason: number;
  userClubId: string;
  presidentName: string;
  fanHappiness: number; // 0..100
  boardConfidence: number; // 0..100
  lastTeamTalkDay?: number;
  tactics: ClubTactics;
  startingXIIds: string[];
  freeAgents: Player[];
  clubs: Club[];
  europeClubs: Club[];
  table: LeagueRow[];
  fixtures: MatchFixture[];
  cupRound: number;
  cupWinnerId: string | null;
  uclGroups: EuropeGroup[];
  uclRound: number;
  uclWinnerId: string | null;
  uelRound: number;
  uelWinnerId: string | null;
  superCupWinnerId: string | null;
  euroSuperWinnerId: string | null;
  cwcRound: number; // 1=SF, 2=Final, 3=Done
  cwcWinnerId: string | null;
  transferMarket: Player[];
  coachMarket: Coach[];
  incomingOffers: IncomingOffer[];
  pendingDecision: PresidentDecision | null;
  pendingPressConference: PressConference | null;
  pendingJobOffer: JobOffer | null;
  lastBigMatch: BigMatchReport | null;
  lastSeasonAwards: SeasonAwardsRecord | null;
  lastWorldCup: WorldCupRecord | null;
  worldCupHistory: WorldCupRecord[];
  unlockedAchievements: string[];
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
  trophiesCwc: number;
  ballonDorHistory: BallonDorRecord[];
  youthAcademy: YouthProspect[];
  activeScoutMissions: ScoutMission[];
  seasonHistory: SeasonHistoryRecord[];
  clubLegends: ClubLegendRecord[];
  biggestWin: BiggestWinRecord | null;
  careerWins: number;
  careerDraws: number;
  careerLosses: number;
  careerGoalsFor: number;
  compScorers?: Partial<Record<MatchCompetition, Record<string, CompScorerEntry>>>;
  recordSeasonGoals?: SingleSeasonRecord;
  recordSeasonAssists?: SingleSeasonRecord;
  seasonFinished: boolean;
}

export type MainTab = "dashboard" | "squad" | "transfers" | "facilities" | "league";
