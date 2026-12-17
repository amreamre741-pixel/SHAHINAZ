import AsyncStorage from "@react-native-async-storage/async-storage";
import type { CareerState } from "../types/game";

export const GCP_API_BASE = "https://shahinaz.onrender.com/api/gcp";
export const GCP_PRIVACY_URL = `${GCP_API_BASE}/privacy`;
export const GCP_DELETE_ACCOUNT_URL = `${GCP_API_BASE}/delete-account`;
const AUTH_STORAGE_KEY = "GCP_ONLINE_AUTH_V1";

export interface GcpOnlineUser {
  id: string;
  email: string;
  displayName: string;
  isDev: boolean;
}

export interface StoredAuth {
  token: string;
  user: GcpOnlineUser;
}

export interface OnlineWorldSummary {
  id: string;
  name: string;
  max_players: number;
  max_seasons: number;
  season_days: number;
  current_season: number;
  current_round: number;
  status: string;
  player_count: number;
  next_round_at?: string;
}

export interface PresidentRank {
  emoji: string;
  title: string;
  color: string;
}

export interface HallOfFameEntry {
  id: string;
  world_id: string;
  season: number;
  ballon_dor_player?: string | null;
  ballon_dor_club?: string | null;
  ballon_dor_ovr?: number | null;
  ballon_dor_goals?: number | null;
  ballon_dor_assists?: number | null;
  ucl_champion_club?: string | null;
  presidents_cup_winner?: string | null;
  league_champions_json?: string | null;
  created_at: string;
}

export interface OnlineWorldClub {
  id: string;
  world_id: string;
  user_id: string | null;
  club_id: string;
  club_name_ar: string;
  league_id: string;
  budget_m: number;
  ovr: number;
  formation?: string;
  play_style?: string;
  is_ai?: boolean;
  points: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  trophies: number;
  ucl_trophies?: number;
  squad_json?: string | null;
  starting_xi_json?: string | null;
  stadium_level?: number;
  marketing_level?: number;
  training_level?: number;
  medical_level?: number;
  debt_rounds?: number;
  sponsor_id?: "safe" | "ambitious" | "champions" | string | null;
  sponsor_season?: number;
  scout_uses_season?: number;
  scout_season?: number;
  round_wages_m?: number;
  round_maintenance_m?: number;
  last_round_finance_parsed?: {
    round: number;
    incomeM: number;
    wagesM: number;
    maintenanceM: number;
    netM: number;
  } | null;
  president_rank?: PresidentRank | null;
  form?: ("W" | "D" | "L")[];
  owner_name: string;
  owner_is_dev: boolean;
}

export interface P2PListing {
  id: string;
  world_id: string;
  seller_club_id: string;
  seller_user_id: string;
  seller_club_name: string;
  seller_owner_name: string;
  player_id: string;
  player_json: string;
  min_value_m: number;
  asking_price_m: number;
  status: string;
  created_at: string;
}

export interface P2POffer {
  id: string;
  world_id: string;
  listing_id?: string | null;
  from_club_id: string;
  from_user_id: string;
  from_club_name: string;
  from_owner_name: string;
  to_club_id: string;
  to_user_id: string;
  to_club_name: string;
  target_player_id: string;
  target_player_json: string;
  offered_player_id?: string | null;
  offered_player_json?: string | null;
  cash_m: number;
  status: string;
  created_at: string;
}

export interface FreeAgentRow {
  id: string;
  world_id: string;
  player_id: string;
  player_json: string;
  true_value_m: number;
  price_m: number;
  released_by_club: string;
  status: string;
  created_at: string;
}

export interface OnlineMarketResponse {
  listings: P2PListing[];
  incomingOffers: P2POffer[];
  outgoingOffers: P2POffer[];
  freeAgents?: FreeAgentRow[];
}

export interface OnlineClaimedClubSummary {
  id?: string;
  user_id?: string;
  club_id: string;
  league_id: string;
  club_name_ar: string;
  budget_m?: number;
  points?: number;
  ovr?: number;
  owner_name: string;
  owner_is_dev: boolean;
}

export interface OnlineFixture {
  id: string;
  world_id: string;
  season: number;
  round: number;
  league_id?: string;
  competition?: string;
  home_club_id: string;
  home_club_name: string;
  away_club_id: string;
  away_club_name: string;
  home_goals: number | null;
  away_goals: number | null;
  played: boolean;
  summary?: string | null;
  report_json?: string | null;
  played_at?: string | null;
}

export interface OnlineAuction {
  id: string;
  world_id: string;
  player_name: string;
  position: string;
  exact_role?: string | null;
  ovr: number;
  age: number;
  mythic_trait?: string | null;
  current_bid_m: number;
  highest_bidder_id?: string | null;
  highest_bidder_name?: string | null;
  ends_at: string;
  status: string;
}

export interface OnlineFeedEntry {
  id: string;
  world_id: string;
  author_name: string;
  message: string;
  kind: string;
  created_at: string;
}

export interface OnlineUclStandingRow {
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

export interface WorldDetailsResponse {
  world: OnlineWorldSummary;
  myClub?: OnlineWorldClub | null;
  activeLeague?: string;
  clubs: OnlineWorldClub[];
  allClaimed?: OnlineClaimedClubSummary[];
  totalClubsCount?: number;
  totalAiCount?: number;
  fixtures: OnlineFixture[];
  uclFixtures?: OnlineFixture[];
  uclStandings?: OnlineUclStandingRow[];
  pcupFixtures?: OnlineFixture[];
  hallOfFame?: HallOfFameEntry[];
  auctions: OnlineAuction[];
  feed: OnlineFeedEntry[];
}

export interface AdminStatsResponse {
  users: number;
  activeToday?: number;
  worlds: number;
  claimedClubs: number;
  recentUsers: { email: string; display_name: string; last_seen_at: string }[];
}

async function apiFetch<T = any>(
  path: string,
  options: { method?: string; body?: any; token?: string } = {}
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const maxAttempts = 3;
  let lastErr: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(`${GCP_API_BASE}${path}`, {
        method: options.method || "GET",
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });

      // Render cold-start returns 502/503/504 or HTML while waking up — retry automatically
      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, attempt * 2500));
        continue;
      }

      let data: any = null;
      try {
        data = await res.json();
      } catch {
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, attempt * 2500));
          continue;
        }
        throw new Error("السيرفر يستيقظ الآن — حاول مرة أخرى بعد ثوانٍ ⏳");
      }

      if (!res.ok) {
        throw new Error(data?.error || `خطأ في السيرفر (${res.status})`);
      }
      return data as T;
    } catch (e: any) {
      lastErr = e instanceof Error ? e : new Error(String(e || "تعذر الاتصال بالسيرفر"));
      const msg = lastErr.message || "";
      const isNetworkOrWake =
        msg.includes("Network request failed") ||
        msg.includes("Failed to fetch") ||
        msg.includes("Aborted") ||
        msg.includes("يستيقظ");
      if (isNetworkOrWake && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, attempt * 2500));
        continue;
      }
      throw lastErr;
    }
  }
  throw lastErr || new Error("تعذر الاتصال بالسيرفر، حاول مجدداً");
}

export async function getStoredAuth(): Promise<StoredAuth | null> {
  try {
    const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAuth;
    if (!parsed?.token || !parsed?.user?.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveStoredAuth(auth: StoredAuth): Promise<void> {
  await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
}

export async function logoutGcp(): Promise<void> {
  await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
}

export async function registerGcp(
  email: string,
  password: string,
  displayName: string
): Promise<StoredAuth> {
  const data = await apiFetch<{ ok: boolean; token: string; user: GcpOnlineUser }>("/auth/register", {
    method: "POST",
    body: { email, password, displayName },
  });
  const auth: StoredAuth = { token: data.token, user: data.user };
  await saveStoredAuth(auth);
  return auth;
}

export async function loginGcp(email: string, password: string): Promise<StoredAuth> {
  const data = await apiFetch<{ ok: boolean; token: string; user: GcpOnlineUser }>("/auth/login", {
    method: "POST",
    body: { email, password },
  });
  const auth: StoredAuth = { token: data.token, user: data.user };
  await saveStoredAuth(auth);
  return auth;
}

export async function refreshMe(token: string): Promise<GcpOnlineUser> {
  const data = await apiFetch<{ ok: boolean; user: GcpOnlineUser }>("/auth/me", { token });
  return data.user;
}

export async function uploadCloudSave(token: string, career: CareerState): Promise<string> {
  const uClub = career.clubs.find((c) => c.id === career.userClubId);
  const totalTrophies =
    (career.trophiesLeague || 0) +
    (career.trophiesCup || 0) +
    (career.trophiesUcl || 0) +
    (career.trophiesUel || 0) +
    (career.trophiesSuperCup || 0) +
    (career.trophiesEuroSuper || 0) +
    (career.trophiesCwc || 0);
  const data = await apiFetch<{ ok: boolean; message: string }>("/cloud-save", {
    method: "POST",
    token,
    body: {
      saveJson: JSON.stringify(career),
      clubName: uClub?.nameAr || "",
      season: career.season,
      trophies: totalTrophies,
    },
  });
  return data.message;
}

export async function downloadCloudSave(
  token: string
): Promise<{ career: CareerState; clubName: string; season: number; trophies: number; updatedAt: string } | null> {
  const data = await apiFetch<{ ok: boolean; save: any }>("/cloud-save", { token });
  if (!data.save?.save_json) return null;
  const parsed = JSON.parse(data.save.save_json) as CareerState;
  return {
    career: parsed,
    clubName: data.save.club_name || "",
    season: Number(data.save.season || 2026),
    trophies: Number(data.save.trophies || 0),
    updatedAt: data.save.updated_at || "",
  };
}

export function warmUpOnlineServer(): void {
  fetch("https://shahinaz.onrender.com/api/health").catch(() => {});
}

export async function listWorlds(): Promise<OnlineWorldSummary[]> {
  const data = await apiFetch<{ ok: boolean; worlds: OnlineWorldSummary[] }>("/worlds");
  return data.worlds || [];
}

export async function getWorldDetails(
  worldId: string,
  token?: string,
  leagueId?: string
): Promise<WorldDetailsResponse> {
  const qs = leagueId ? `?league=${encodeURIComponent(leagueId)}` : "";
  const data = await apiFetch<{ ok: boolean } & WorldDetailsResponse>(
    `/worlds/${encodeURIComponent(worldId)}${qs}`,
    token ? { token } : {}
  );
  return {
    world: data.world,
    myClub: data.myClub ?? null,
    activeLeague: data.activeLeague,
    clubs: data.clubs || [],
    allClaimed: data.allClaimed || [],
    totalClubsCount: data.totalClubsCount,
    totalAiCount: data.totalAiCount,
    fixtures: data.fixtures || [],
    uclFixtures: data.uclFixtures || [],
    uclStandings: data.uclStandings || [],
    pcupFixtures: data.pcupFixtures || [],
    hallOfFame: data.hallOfFame || [],
    auctions: data.auctions || [],
    feed: data.feed || [],
  };
}

export async function updateOnlineClubTactics(
  token: string,
  worldId: string,
  formation: string,
  playStyle: string
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/tactics`,
    { method: "POST", token, body: { formation, playStyle } }
  );
  return data.message;
}

export async function saveOnlineSquad(
  token: string,
  worldId: string,
  payload: {
    squadJson?: string;
    startingXiJson?: string;
    formation?: string;
    playStyle?: string;
    ovr?: number;
  }
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/squad`,
    { method: "POST", token, body: payload }
  );
  return data.message;
}

export async function trainOnlinePlayer(
  token: string,
  worldId: string,
  playerId: string
): Promise<{ message: string; squadJson: string; ovr: number; budgetM: number }> {
  const data = await apiFetch<{
    ok: boolean;
    message: string;
    squadJson: string;
    ovr: number;
    budgetM: number;
  }>(`/worlds/${encodeURIComponent(worldId)}/train-player`, {
    method: "POST",
    token,
    body: { playerId },
  });
  return {
    message: data.message,
    squadJson: data.squadJson,
    ovr: data.ovr,
    budgetM: data.budgetM,
  };
}

export async function upgradeOnlineClubOvr(
  token: string,
  worldId: string,
  boost: 1 | 3
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/upgrade`,
    { method: "POST", token, body: { boost } }
  );
  return data.message;
}

export async function upgradeOnlineFacility(
  token: string,
  worldId: string,
  facility: "stadium" | "marketing" | "training" | "medical"
): Promise<{ message: string; level: number; budgetM: number }> {
  const data = await apiFetch<{ ok: boolean; message: string; level: number; budgetM: number }>(
    `/worlds/${encodeURIComponent(worldId)}/upgrade-facility`,
    { method: "POST", token, body: { facility } }
  );
  return { message: data.message, level: data.level, budgetM: data.budgetM };
}

export async function healOnlinePlayer(
  token: string,
  worldId: string,
  playerId: string
): Promise<{ message: string; budgetM: number; squad: any[] }> {
  const data = await apiFetch<{ ok: boolean; message: string; budgetM: number; squad: any[] }>(
    `/worlds/${encodeURIComponent(worldId)}/squad/heal`,
    { method: "POST", token, body: { playerId } }
  );
  return { message: data.message, budgetM: data.budgetM, squad: data.squad || [] };
}

export async function signOnlineSponsor(
  token: string,
  worldId: string,
  sponsorId: "safe" | "ambitious" | "champions"
): Promise<{ message: string; sponsorId: string; budgetM: number }> {
  const data = await apiFetch<{ ok: boolean; message: string; sponsorId: string; budgetM: number }>(
    `/worlds/${encodeURIComponent(worldId)}/sponsor`,
    { method: "POST", token, body: { sponsorId } }
  );
  return { message: data.message, sponsorId: data.sponsorId, budgetM: data.budgetM };
}

export async function scoutOnlinePlayer(
  token: string,
  worldId: string,
  role: string,
  tier: "standard" | "elite"
): Promise<{ message: string; player: any; budgetM: number; ovr: number; remainingUses: number }> {
  const data = await apiFetch<{
    ok: boolean;
    message: string;
    player: any;
    budgetM: number;
    ovr: number;
    remainingUses: number;
  }>(`/worlds/${encodeURIComponent(worldId)}/scout`, {
    method: "POST",
    token,
    body: { role, tier },
  });
  return {
    message: data.message,
    player: data.player,
    budgetM: data.budgetM,
    ovr: data.ovr,
    remainingUses: data.remainingUses,
  };
}

export async function getOnlineMarket(
  token: string,
  worldId: string
): Promise<OnlineMarketResponse> {
  return apiFetch<OnlineMarketResponse>(
    `/worlds/${encodeURIComponent(worldId)}/market`,
    { token }
  );
}

export async function listPlayerForSale(
  token: string,
  worldId: string,
  playerId: string,
  askingPriceM: number
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/market/list`,
    { method: "POST", token, body: { playerId, askingPriceM } }
  );
  return data.message;
}

export async function cancelPlayerListing(
  token: string,
  worldId: string,
  listingId: string
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/market/list/${encodeURIComponent(listingId)}`,
    { method: "DELETE", token }
  );
  return data.message;
}

export async function buyListedPlayer(
  token: string,
  worldId: string,
  listingId: string
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/market/buy/${encodeURIComponent(listingId)}`,
    { method: "POST", token }
  );
  return data.message;
}

export async function sendTradeOffer(
  token: string,
  worldId: string,
  payload: { listingId: string; cashM: number; offeredPlayerId?: string | null }
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/market/offer`,
    { method: "POST", token, body: payload }
  );
  return data.message;
}

export async function respondToTradeOffer(
  token: string,
  worldId: string,
  offerId: string,
  action: "accept" | "reject"
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/market/offers/${encodeURIComponent(offerId)}/respond`,
    { method: "POST", token, body: { action } }
  );
  return data.message;
}

export async function quickSellOnlinePlayer(
  token: string,
  worldId: string,
  playerId: string
): Promise<{ message: string; squadJson: string; budgetM: number; ovr: number }> {
  const data = await apiFetch<{
    ok: boolean;
    message: string;
    squadJson: string;
    budgetM: number;
    ovr: number;
  }>(`/worlds/${encodeURIComponent(worldId)}/market/quick-sell`, {
    method: "POST",
    token,
    body: { playerId },
  });
  return {
    message: data.message,
    squadJson: data.squadJson,
    budgetM: data.budgetM,
    ovr: data.ovr,
  };
}

export async function signFreeAgent(
  token: string,
  worldId: string,
  freeAgentId: string
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/market/free-agents/${encodeURIComponent(freeAgentId)}/sign`,
    { method: "POST", token }
  );
  return data.message;
}

export interface InspectOnlineClubResponse {
  club: OnlineWorldClub;
  squad: any[];
}

export async function inspectOnlineClub(
  worldId: string,
  clubRowId: string
): Promise<InspectOnlineClubResponse> {
  return apiFetch<InspectOnlineClubResponse>(
    `/worlds/${encodeURIComponent(worldId)}/clubs/${encodeURIComponent(clubRowId)}`
  );
}

export interface OnlineLeaderPresident {
  clubRowId: string;
  club_id: string;
  club_name_ar: string;
  league_id: string;
  owner_name: string;
  owner_is_dev: boolean;
  ovr: number;
  budget_m: number;
  points: number;
  played: number;
  won: number;
  winRate: number;
  trophies: number;
  ucl_trophies: number;
  score: number;
  badges: string[];
}

export interface OnlineLeaderPlayer {
  id: string;
  name: string;
  ovr: number;
  position: string;
  goals: number;
  assists: number;
  mythicTrait?: string | null;
  club_name_ar: string;
  owner_name: string;
  is_ai: boolean;
}

export interface OnlineLeadersResponse {
  topPresidents: OnlineLeaderPresident[];
  topScorers: OnlineLeaderPlayer[];
  topAssisters: OnlineLeaderPlayer[];
}

export async function getWorldLeaders(worldId: string): Promise<OnlineLeadersResponse> {
  return apiFetch<OnlineLeadersResponse>(
    `/worlds/${encodeURIComponent(worldId)}/leaders`
  );
}

export interface OnlineWagerChallenge {
  id: string;
  world_id: string;
  from_club_id: string;
  from_user_id: string;
  from_club_name: string;
  from_owner_name: string;
  to_club_id: string;
  to_user_id: string;
  to_club_name: string;
  to_owner_name: string;
  stake_m: number;
  status: string;
  home_goals?: number | null;
  away_goals?: number | null;
  winner_club_id?: string | null;
  summary?: string | null;
  created_at: string;
}

export interface OnlineChallengeRival {
  id: string;
  club_id: string;
  club_name_ar: string;
  league_id: string;
  ovr: number;
  budget_m: number;
  user_id: string;
  owner_name: string;
  owner_is_dev: boolean;
}

export interface OnlineChallengesResponse {
  incoming: OnlineWagerChallenge[];
  outgoing: OnlineWagerChallenge[];
  recent: OnlineWagerChallenge[];
  rivals: OnlineChallengeRival[];
}

export async function getWorldChallenges(
  token: string,
  worldId: string
): Promise<OnlineChallengesResponse> {
  return apiFetch<OnlineChallengesResponse>(
    `/worlds/${encodeURIComponent(worldId)}/challenges`,
    { token }
  );
}

export async function sendWagerChallenge(
  token: string,
  worldId: string,
  targetClubRowId: string,
  stakeM: number
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/challenges`,
    { method: "POST", token, body: { targetClubRowId, stakeM } }
  );
  return data.message;
}

export async function respondToWagerChallenge(
  token: string,
  worldId: string,
  challengeId: string,
  action: "accept" | "reject"
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/challenges/${encodeURIComponent(challengeId)}/respond`,
    { method: "POST", token, body: { action } }
  );
  return data.message;
}

export async function claimClubInWorld(
  token: string,
  worldId: string,
  payload: {
    clubId: string;
    clubNameAr: string;
    leagueId: string;
    budgetM: number;
    ovr: number;
    squadJson?: string;
    startingXiJson?: string;
  }
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/claim`,
    { method: "POST", token, body: payload }
  );
  return data.message;
}

export async function placeAuctionBid(
  token: string,
  worldId: string,
  auctionId: string,
  bidM: number
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/bid`,
    { method: "POST", token, body: { auctionId, bidM } }
  );
  return data.message;
}

export async function cancelAuctionBid(
  token: string,
  worldId: string,
  auctionId: string
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/bid/cancel`,
    { method: "POST", token, body: { auctionId } }
  );
  return data.message;
}

export async function getWorldChatMessages(worldId: string): Promise<OnlineFeedEntry[]> {
  const data = await apiFetch<{ messages: OnlineFeedEntry[] }>(
    `/worlds/${encodeURIComponent(worldId)}/chat`
  );
  return data.messages || [];
}

export async function sendWorldChat(
  token: string,
  worldId: string,
  message: string
): Promise<OnlineFeedEntry | null> {
  const data = await apiFetch<{ ok: boolean; entry?: OnlineFeedEntry }>(
    `/worlds/${encodeURIComponent(worldId)}/chat`,
    {
      method: "POST",
      token,
      body: { message },
    }
  );
  return data.entry || null;
}

export async function reportChatMessage(
  token: string,
  worldId: string,
  feedId: string,
  authorName: string,
  messageText: string
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/chat/report`,
    {
      method: "POST",
      token,
      body: { feedId, authorName, messageText },
    }
  );
  return data.message;
}

export async function deleteMyAccount(token: string): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/auth/delete-account`,
    { method: "POST", token }
  );
  await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
  return data.message;
}

// ==================== DEVELOPER ADMIN API (amreamre741@gmail.com ONLY) ====================

export async function getAdminStats(token: string): Promise<AdminStatsResponse> {
  const data = await apiFetch<{ ok: boolean; stats: AdminStatsResponse }>("/admin/stats", { token });
  return data.stats;
}

export async function createOnlineWorld(
  token: string,
  payload: { name: string; maxPlayers: number; maxSeasons: number; seasonDays: number }
): Promise<{ id: string; message: string }> {
  return apiFetch<{ ok: boolean; id: string; message: string }>("/admin/worlds", {
    method: "POST",
    token,
    body: payload,
  });
}

export async function launchFlashAuction(
  token: string,
  worldId: string,
  payload: {
    playerName: string;
    position: string;
    role?: string;
    ovr: number;
    age: number;
    mythicTrait?: string | null;
    startBidM: number;
    durationMin: number;
  }
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/worlds/${encodeURIComponent(worldId)}/auction`,
    { method: "POST", token, body: payload }
  );
  return data.message;
}

export async function sendWorldAnnouncement(
  token: string,
  worldId: string,
  message: string
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/worlds/${encodeURIComponent(worldId)}/announce`,
    { method: "POST", token, body: { message } }
  );
  return data.message;
}

export async function giftAllPresidents(
  token: string,
  worldId: string,
  amountM: number
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/worlds/${encodeURIComponent(worldId)}/gift-all`,
    { method: "POST", token, body: { amountM } }
  );
  return data.message;
}

export async function tickWorldRound(token: string, worldId: string): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/worlds/${encodeURIComponent(worldId)}/tick`,
    { method: "POST", token }
  );
  return data.message;
}

export interface AdminUserRow {
  id: string;
  email: string;
  display_name: string;
  is_dev: boolean;
  is_banned: boolean;
  chat_muted_until?: string | null;
  clubs_count: number;
  club_name_ar?: string | null;
  club_ovr?: number | null;
  club_budget_m?: number | null;
  last_seen_at: string;
}

export async function getAdminUsers(token: string): Promise<AdminUserRow[]> {
  const data = await apiFetch<{ ok: boolean; users: AdminUserRow[] }>("/admin/users", { token });
  return data.users || [];
}

export async function giftUserBudget(token: string, userId: string, amountM: number): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/users/${encodeURIComponent(userId)}/gift`,
    { method: "POST", token, body: { amountM } }
  );
  return data.message;
}

export async function setAdminUserBan(token: string, userId: string, banned: boolean): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/users/${encodeURIComponent(userId)}/ban`,
    { method: "POST", token, body: { banned } }
  );
  return data.message;
}

export async function broadcastDevAnnouncement(
  token: string,
  worldId: string,
  message: string
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/worlds/${encodeURIComponent(worldId)}/broadcast`,
    { method: "POST", token, body: { message } }
  );
  return data.message;
}

export async function giftWorldBudget(
  token: string,
  worldId: string,
  amountM: number,
  clubRowId?: string
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/worlds/${encodeURIComponent(worldId)}/gift-budget`,
    { method: "POST", token, body: { amountM, clubRowId } }
  );
  return data.message;
}

export async function evictWorldClub(token: string, worldId: string, clubRowId: string): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/worlds/${encodeURIComponent(worldId)}/clubs/${encodeURIComponent(clubRowId)}`,
    { method: "DELETE", token }
  );
  return data.message;
}

export async function tickWorldMultiRounds(token: string, worldId: string, rounds: number): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/worlds/${encodeURIComponent(worldId)}/tick-multi`,
    { method: "POST", token, body: { rounds } }
  );
  return data.message;
}

export async function resetOnlineWorld(token: string, worldId: string): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/worlds/${encodeURIComponent(worldId)}/reset`,
    { method: "POST", token }
  );
  return data.message;
}

export async function deleteOnlineAuction(
  token: string,
  worldId: string,
  auctionId: string
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/worlds/${encodeURIComponent(worldId)}/auctions/${encodeURIComponent(auctionId)}`,
    { method: "DELETE", token }
  );
  return data.message;
}

export async function clearWorldAuctions(token: string, worldId: string): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/worlds/${encodeURIComponent(worldId)}/auctions`,
    { method: "DELETE", token }
  );
  return data.message;
}

export async function deleteOnlineWorld(token: string, worldId: string): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/worlds/${encodeURIComponent(worldId)}`,
    { method: "DELETE", token }
  );
  return data.message;
}

export interface FeedbackRow {
  id: string;
  user_id?: string | null;
  user_email?: string | null;
  user_name: string;
  category: "bug" | "suggestion" | "complaint" | "other" | string;
  message: string;
  status: "open" | "resolved" | string;
  created_at: string;
}

export interface ChatReportRow {
  id: string;
  world_id: string;
  feed_id: string;
  reporter_user_id: string;
  reported_author: string;
  message_text: string;
  reason: string;
  created_at: string;
}

export interface AdminFeedbackResponse {
  feedback: FeedbackRow[];
  chatReports: ChatReportRow[];
}

export async function submitGameFeedback(
  token: string | null,
  category: "bug" | "suggestion" | "complaint" | "other",
  message: string,
  userName?: string
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(`/feedback`, {
    method: "POST",
    token: token || undefined,
    body: { category, message, userName },
  });
  return data.message;
}

export async function getAdminFeedback(token: string): Promise<AdminFeedbackResponse> {
  const data = await apiFetch<{ ok: boolean; feedback: FeedbackRow[]; chatReports: ChatReportRow[] }>(
    `/admin/feedback`,
    { token }
  );
  return { feedback: data.feedback || [], chatReports: data.chatReports || [] };
}

export async function manageAdminFeedback(
  token: string,
  feedbackId: string,
  action: "resolve" | "delete"
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/feedback/${encodeURIComponent(feedbackId)}`,
    { method: "POST", token, body: { action } }
  );
  return data.message;
}

export async function adjustUserBudget(
  token: string,
  userId: string,
  deltaM: number
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/users/${encodeURIComponent(userId)}/adjust-budget`,
    { method: "POST", token, body: { deltaM } }
  );
  return data.message;
}

export async function releaseUserClub(token: string, userId: string): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/users/${encodeURIComponent(userId)}/release-club`,
    { method: "POST", token }
  );
  return data.message;
}

export async function muteOnlineUser(
  token: string,
  userId: string,
  hours: number
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/users/${encodeURIComponent(userId)}/mute`,
    { method: "POST", token, body: { hours } }
  );
  return data.message;
}

export async function deleteWorldFeedMessage(
  token: string,
  worldId: string,
  feedId: string
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/worlds/${encodeURIComponent(worldId)}/feed/${encodeURIComponent(feedId)}`,
    { method: "DELETE", token }
  );
  return data.message;
}

export async function sendWorldMassGift(
  token: string,
  worldId: string,
  amountM: number,
  reason?: string
): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/admin/worlds/${encodeURIComponent(worldId)}/mass-gift`,
    { method: "POST", token, body: { amountM, reason } }
  );
  return data.message;
}

export interface WorldEconomyRadar {
  humanClubsCount: number;
  avgBudgetM: number;
  maxBudgetM: number;
  richestClubName: string;
  inDebtCount: number;
  ownedLegendsCount: number;
  totalLegendsPool: number;
  activeAuctionsCount: number;
  nextAutoAuctionInMin: number;
  activeListingsCount: number;
  pendingChallengesCount: number;
}

export async function getWorldEconomyRadar(
  token: string,
  worldId: string
): Promise<WorldEconomyRadar> {
  const data = await apiFetch<{ ok: boolean; radar: WorldEconomyRadar }>(
    `/admin/worlds/${encodeURIComponent(worldId)}/radar`,
    { token }
  );
  return data.radar;
}

export interface PresidentProfileBadge {
  id: string;
  icon: string;
  labelAr: string;
  labelEn: string;
  color: string;
}

export interface PresidentProfile {
  rowId: string;
  clubId: string;
  userId?: string | null;
  ownerName: string;
  clubNameAr: string;
  leagueId: string;
  ovr: number;
  budgetM: number;
  formation: string;
  playStyle: string;
  isAi: boolean;
  isDev: boolean;
  lastActiveAt?: string | null;
  seasonStats: {
    rank: number;
    points: number;
    played: number;
    won: number;
    drawn: number;
    lost: number;
    gf: number;
    ga: number;
    trophies: number;
    uclTrophies: number;
  };
  challengeStats: {
    played: number;
    won: number;
    lost: number;
    netProfitM: number;
  };
  h2h: {
    myWins: number;
    draws: number;
    theirWins: number;
    total: number;
  } | null;
  legendsCount: number;
  topPlayers: any[];
  badges: PresidentProfileBadge[];
}

export async function getPresidentProfile(
  token: string,
  worldId: string,
  targetId: string
): Promise<PresidentProfile> {
  const data = await apiFetch<{ ok: boolean; profile: PresidentProfile }>(
    `/worlds/${encodeURIComponent(worldId)}/presidents/${encodeURIComponent(targetId)}/profile`,
    { token }
  );
  return data.profile;
}

export interface OnlineMatchReport {
  possessionHome: number;
  possessionAway: number;
  shotsHome: number;
  shotsAway: number;
  shotsOnTargetHome: number;
  shotsOnTargetAway: number;
  events: { minute: number; team: "home" | "away"; scorer: string; assister?: string }[];
  motm: { name: string; clubName: string; rating: number; goals: number; assists: number };
  homeRatings: { name: string; pos: string; ovr: number; rating: number; goals: number; assists: number }[];
  awayRatings: { name: string; pos: string; ovr: number; rating: number; goals: number; assists: number }[];
}

export interface KnockoutParticipant {
  userId: string;
  ownerName: string;
  clubRowId: string;
  clubId: string;
  clubNameAr: string;
  ovr: number;
}

export interface KnockoutBracketMatch {
  stage: string;
  homeClub: string;
  homeOwner: string;
  awayClub: string;
  awayOwner: string;
  homeGoals: number;
  awayGoals: number;
  winnerClub: string;
  note?: string;
}

export interface KnockoutCupRow {
  id: string;
  world_id: string;
  cup_number: number;
  entry_fee_m: number;
  max_players: number;
  prize_pool_m: number;
  status: "open" | "completed" | string;
  participants_json: string;
  bracket_json: string;
  champion_club_id?: string | null;
  champion_user_id?: string | null;
  champion_club_name?: string | null;
  champion_owner_name?: string | null;
  created_at: string;
  completed_at?: string | null;
}

export interface KnockoutCupsResponse {
  activeCup: KnockoutCupRow;
  history: KnockoutCupRow[];
}

export async function getKnockoutCups(worldId: string): Promise<KnockoutCupsResponse> {
  const data = await apiFetch<{ ok: boolean; activeCup: KnockoutCupRow; history: KnockoutCupRow[] }>(
    `/worlds/${encodeURIComponent(worldId)}/knockout`
  );
  return { activeCup: data.activeCup, history: data.history || [] };
}

export async function joinKnockoutCup(token: string, worldId: string): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/knockout/join`,
    { method: "POST", token }
  );
  return data.message;
}

export async function leaveKnockoutCup(token: string, worldId: string): Promise<string> {
  const data = await apiFetch<{ ok: boolean; message: string }>(
    `/worlds/${encodeURIComponent(worldId)}/knockout/leave`,
    { method: "POST", token }
  );
  return data.message;
}

export interface SeasonAwardsBundle {
  ballonDor: { player: string; club: string; ovr: number; goals: number; assists: number } | null;
  bestPresident: { owner: string; club: string; points: number; won: number } | null;
  goldenBoot: { player: string; club: string; goals: number } | null;
  goldenPlaymaker: { player: string; club: string; assists: number } | null;
  goldenGlove: { club: string; owner: string; ga: number } | null;
  biggestSurprise: { club: string; owner: string; ovr: number; points: number } | null;
}

export interface ArchivedSeasonAwards {
  season: number;
  uclChampion?: string | null;
  presidentsCupWinner?: string | null;
  awards: SeasonAwardsBundle;
}

export interface WorldAwardsResponse {
  currentSeason: number;
  currentRound: number;
  maxSeasons: number;
  worldStatus: string;
  liveAwards: SeasonAwardsBundle;
  pastSeasons: ArchivedSeasonAwards[];
}

export async function getWorldAwards(worldId: string): Promise<WorldAwardsResponse> {
  return await apiFetch<WorldAwardsResponse>(`/worlds/${encodeURIComponent(worldId)}/awards`);
}

export interface WorldRecordEntry {
  key: string;
  emoji: string;
  titleAr: string;
  titleEn: string;
  valueNum: number;
  valueDisplay: string;
  holderClub: string;
  holderOwner: string;
  holderClubRowId: string | null;
  detailAr: string;
  detailEn: string;
  season: number;
  round: number;
  updatedAt: string | null;
}

export interface WorldRecordsResponse {
  records: WorldRecordEntry[];
  bonusM: number;
}

export async function getWorldRecords(worldId: string): Promise<WorldRecordsResponse> {
  return await apiFetch<WorldRecordsResponse>(`/worlds/${encodeURIComponent(worldId)}/records`);
}





