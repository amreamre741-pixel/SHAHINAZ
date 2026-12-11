import type { BigMatchGoalEvent, Club, ClubTactics, CoachStyle, Player } from "../types/game";
import { computeSquadChemistry, getPlayerMythicTrait, getTeamPlayStyleBonus, hasPlayStyle } from "../utils/playStyles";

export interface ClubLineRatings {
  attack: number;
  midfield: number;
  defense: number;
  goalkeeper: number;
  overall: number;
  fitnessAvg: number;
  moraleAvg: number;
  mythicLabels: string[];
}

export interface TacticalMatchupReport {
  edge: number; // positive = user advantage, negative = opponent advantage
  summaryAr: string;
  tipAr: string;
  color: string;
}

export interface TacticalMatchResult {
  homeGoals: number;
  awayGoals: number;
  penaltiesWinnerId?: string;
  goals: BigMatchGoalEvent[];
  homePossession: number;
  homeShots: number;
  awayShots: number;
  motm: string;
}

function selectActiveXI(club: Club, startingXIIds?: string[]): Player[] {
  const available = club.players.filter((p) => !p.onLoanTo && p.injuredDays <= 0);
  if (startingXIIds && startingXIIds.length >= 7) {
    const xiSet = new Set(startingXIIds);
    const chosen = available.filter((p) => xiSet.has(p.id));
    if (chosen.length >= 7) return chosen;
  }
  return available
    .slice()
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 11);
}

/**
 * Computes realistic fitness- & morale-adjusted Attack, Midfield, Defense, and Goalkeeper ratings,
 * including PlayStyles+, Tactical Chemistry, and rare Mythic GOAT traits.
 */
export function getClubLineRatings(club: Club, startingXIIds?: string[]): ClubLineRatings {
  const xi = selectActiveXI(club, startingXIIds);
  if (xi.length === 0) {
    return {
      attack: 70,
      midfield: 70,
      defense: 70,
      goalkeeper: 70,
      overall: 70,
      fitnessAvg: 95,
      moraleAvg: 75,
      mythicLabels: [],
    };
  }

  const fitnessAvg = Math.round(
    xi.reduce((s, p) => s + (typeof p.fitness === "number" ? p.fitness : 95), 0) / xi.length
  );
  const moraleAvg = Math.round(
    xi.reduce((s, p) => s + (typeof p.morale === "number" ? p.morale : 78), 0) / xi.length
  );

  // Fatigue & morale modifiers (real impact on matchday performance)
  const fitMod = fitnessAvg >= 88 ? 0.6 : fitnessAvg >= 78 ? 0 : fitnessAvg >= 68 ? -1.8 : -3.6;
  const morMod = moraleAvg >= 85 ? 1.1 : moraleAvg >= 70 ? 0 : -1.5;
  const chemBonus = computeSquadChemistry(xi).ovrBonus * 0.45;
  const coachMod = (club.coach.ovr - 78) * 0.12;

  const fwds = xi.filter((p) => p.position === "FWD");
  const mids = xi.filter((p) => p.position === "MID");
  const defs = xi.filter((p) => p.position === "DEF");
  const gks = xi.filter((p) => p.position === "GK");

  const avgOf = (list: Player[], fallback: number) =>
    list.length > 0 ? list.reduce((s, p) => s + p.ovr, 0) / list.length : fallback;

  const baseAll = avgOf(xi, 74);
  let atk = avgOf(fwds, baseAll - 2);
  let mid = avgOf(mids, baseAll - 1);
  let def = avgOf(defs, baseAll - 1);
  let gk = gks.length > 0 ? Math.max(...gks.map((p) => p.ovr)) : baseAll - 5;

  // PlayStyles+ & Mythic GOAT line contributions
  const mythicSeen = new Set<string>();
  const mythicLabels: string[] = [];

  for (const p of xi) {
    // PlayStyle+ bonuses
    if (hasPlayStyle(p, "finesse") === "gold" || hasPlayStyle(p, "rapid") === "gold") atk += 0.55;
    if (hasPlayStyle(p, "maestro") === "gold" || hasPlayStyle(p, "deadball") === "gold") mid += 0.55;
    if (hasPlayStyle(p, "wall") === "gold" || hasPlayStyle(p, "aerial") === "gold") def += 0.55;
    if (p.position === "GK" && hasPlayStyle(p, "cat") === "gold") gk += 2.2;
    else if (p.position === "GK" && hasPlayStyle(p, "cat") === "silver") gk += 1.0;

    // Rare Mythic GOAT impact (capped once per unique trait for team-level balance)
    const mt = getPlayerMythicTrait(p);
    if (mt && !mythicSeen.has(mt.id)) {
      mythicSeen.add(mt.id);
      mythicLabels.push(mt.shortBadge);
      if (mt.id === "goat_pulga") {
        atk += 3.2;
        mid += 1.8;
      } else if (mt.id === "goat_joga") {
        atk += 3.4;
        mid += 2.0;
      } else if (mt.id === "goat_cr7") {
        atk += 3.8;
      } else if (mt.id === "goat_maestro") {
        mid += 4.0;
        atk += 1.4;
      } else if (mt.id === "goat_vieira") {
        mid += 3.2;
        def += 3.0;
      } else if (mt.id === "goat_maldini") {
        def += 4.5;
      } else if (mt.id === "goat_carlos") {
        def += 2.5;
        atk += 2.5;
      } else if (mt.id === "goat_buffon") {
        gk += 5.0;
      }
    }
  }

  const shared = fitMod + morMod + chemBonus + coachMod;
  const clampR = (v: number) => Math.max(55, Math.min(99, Math.round(v)));

  const attack = clampR(atk + shared);
  const midfield = clampR(mid + shared);
  const defense = clampR(def + shared);
  const goalkeeper = clampR(gk + fitMod * 0.4 + morMod * 0.5);
  const psBonus = getTeamPlayStyleBonus(xi).totalOvrBonus * 0.4;
  const overall = clampR((attack + midfield + defense + goalkeeper * 0.65) / 3.65 + psBonus);

  return {
    attack,
    midfield,
    defense,
    goalkeeper,
    overall,
    fitnessAvg,
    moraleAvg,
    mythicLabels,
  };
}

/**
 * Rock-paper-scissors tactical battle between User's tactics and Opponent's coach style.
 */
export function computeTacticalEdge(
  userTactics: ClubTactics | undefined,
  oppStyle: CoachStyle
): TacticalMatchupReport {
  const m = userTactics?.mentality || "balanced";
  const pass = userTactics?.passingStyle || "mixed";
  const line = userTactics?.defensiveLine || "balanced";
  const tempo = userTactics?.tempo || "normal";

  let edge = 0;
  let summaryAr = "⚖️ مواجهة تكتيكية متوازنة";
  let tipAr = "التفاصيل الفردية ومواهبك ستحسم القمة.";
  let color = "#94A3B8";

  if (oppStyle === "استحواذ") {
    if (m === "gegenpress" || tempo === "fast") {
      edge += 2.2;
      summaryAr = "✅ تفوق تكتيكي: ضغطك يخنق استحواذ الخصم!";
      tipAr = "استمر بالضغط العالي لاستخلاص الكرات في نصف ملعبهم.";
      color = "#34D399";
    } else if (m === "defensive" && pass === "short") {
      edge -= 1.4;
      summaryAr = "⚠️ تحذير: الخصم يسيطر على الكرة!";
      tipAr = "نصيحة: جرّب الضغط العالي أو التمرير المباشر لضرب استحواذهم.";
      color = "#F59E0B";
    }
  } else if (oppStyle === "هجومي") {
    if (pass === "direct" || line === "deep" || m === "defensive") {
      edge += 2.1;
      summaryAr = "✅ تفوق تكتيكي: مرتداتك تضرب دفاعهم المتقدم!";
      tipAr = "المساحات خلف دفاع الخصم مفتوحة تماماً لمهاجميك.";
      color = "#34D399";
    } else if (line === "high" && m === "attacking") {
      edge += 0.3;
      summaryAr = "🔥 معركة مفتوحة هجومياً!";
      tipAr = "مباراة مليئة بالأهداف — حسم مهاجميك وحارسك هو المفتاح.";
      color = "#F43F5E";
    }
  } else if (oppStyle === "دفاعي") {
    if (m === "attacking" || pass === "short") {
      edge += 2.0;
      summaryAr = "✅ تفوق تكتيكي: تمريرك القصير يفكك تكتلهم!";
      tipAr = "الاستحواذ الصبور مع مهارات الوسط يفتح الثغرات.";
      color = "#34D399";
    } else if (m === "defensive") {
      edge -= 1.2;
      summaryAr = "⚠️ مباراة مغلقة: كلا الفريقين يدافع!";
      tipAr = "نصيحة: ارفع النزعة الهجومية لكسر دفاعهم المتكتل.";
      color = "#F59E0B";
    }
  } else if (oppStyle === "مرتدات") {
    if (line === "high") {
      edge -= 1.8;
      summaryAr = "⚠️ خطر المرتدات خلف دفاعك المتقدم!";
      tipAr = "نصيحة: أعد خط الدفاع إلى «متوازن» أو «متأخر» لتفادي الانفرادات.";
      color = "#F43F5E";
    } else if (line === "balanced" || m === "balanced") {
      edge += 1.4;
      summaryAr = "✅ تفوق تكتيكي: توازنك يُبطل مرتدات الخصم!";
      tipAr = "دفاعك المنظم يغلق كل مساحات الانطلاق.";
      color = "#34D399";
    }
  } else {
    // متوازن
    if (m === "gegenpress" || m === "attacking") {
      edge += 0.9;
      summaryAr = "✅ مبادرة هجومية إيجابية ضد خصم متوازن";
      tipAr = "حافظ على التركيز الدفاعي أثناء التقدم.";
      color = "#38BDF8";
    }
  }

  return {
    edge: Math.round(edge * 10) / 10,
    summaryAr,
    tipAr,
    color,
  };
}

function pickWeighted(pool: Player[], weights: number[]): Player | undefined {
  const total = weights.reduce((s, w) => s + w, 0);
  if (total <= 0) return pool[0];
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/**
 * Full Line-by-Line Tactical Match Simulation Engine (v13.0):
 * 1. Midfield Battle -> Possession & Chances Created
 * 2. Attack vs (Defense + GK) Duel -> Chance-by-Chance Goal Resolution (up to 12 goals in massive mismatches!)
 * 3. PlayStyles+ & Rare Mythic GOAT traits (Messi / CR7 / De Bruyne) directly drive chance creation, finishing & clutch moments!
 */
export function simulateTacticalMatch(
  home: Club,
  away: Club,
  needsWinner: boolean,
  userClubId?: string,
  userTactics?: ClubTactics,
  userStartingXIIds?: string[]
): TacticalMatchResult {
  const isUserHome = home.id === userClubId;
  const isUserAway = away.id === userClubId;

  const hLines = getClubLineRatings(home, isUserHome ? userStartingXIIds : undefined);
  const aLines = getClubLineRatings(away, isUserAway ? userStartingXIIds : undefined);

  // Tactical rock-paper-scissors edge
  let homeTactEdge = 0;
  let awayTactEdge = 0;
  if (isUserHome) {
    const rep = computeTacticalEdge(userTactics, away.coach.style);
    homeTactEdge = rep.edge;
  } else if (isUserAway) {
    const rep = computeTacticalEdge(userTactics, home.coach.style);
    awayTactEdge = rep.edge;
  }

  const homeCrowd = 1.6 + Math.min(1.4, home.facilities.stadium * 0.11);

  // 1. MIDFIELD BATTLE -> Possession & Attacking Chances
  const midDiff = (hLines.midfield + homeCrowd * 0.5 + homeTactEdge) - (aLines.midfield + awayTactEdge);
  const homePossession = Math.max(
    30,
    Math.min(70, Math.round(50 + midDiff * 1.15 + (Math.random() - 0.5) * 7))
  );

  // Check Mythic tactical specialists (Maestro creates extra chances; Vieira suppresses opponent attacks!)
  const hasActiveMythic = (c: Club, id: string) =>
    c.players.some((p) => p.mythicTrait === id && p.injuredDays === 0 && !p.onLoanTo);
  const homeHasMaestro = hasActiveMythic(home, "goat_maestro");
  const awayHasMaestro = hasActiveMythic(away, "goat_maestro");
  const homeHasVieira = hasActiveMythic(home, "goat_vieira");
  const awayHasVieira = hasActiveMythic(away, "goat_vieira");

  // Check tactical tempo/mentality shot volume modifier (Vieira suppresses opp shots, Maestro counters with extra chances!)
  let homeVolMod = awayHasVieira ? 0.88 : 1.0;
  let awayVolMod = homeHasVieira ? 0.88 : 1.0;
  if (userTactics && (isUserHome || isUserAway)) {
    const m = userTactics.mentality;
    const tempo = userTactics.tempo || "normal";
    const uVol = (m === "attacking" ? 1.18 : m === "gegenpress" ? 1.12 : m === "defensive" ? 0.84 : 1.0) *
      (tempo === "fast" ? 1.08 : tempo === "slow" ? 0.93 : 1.0);
    const oVol = m === "attacking" ? 1.1 : m === "defensive" ? 0.82 : 1.0;
    if (isUserHome) {
      homeVolMod *= uVol;
      awayVolMod *= oVol;
    } else {
      awayVolMod *= uVol;
      homeVolMod *= oVol;
    }
  }

  // 2. ATTACK vs (DEFENSE + GK) BATTLE -> Shot Volume & Conversion Rate per Chance
  const homeAtkVsDef = hLines.attack + homeCrowd * 0.45 + homeTactEdge * 0.65 - (aLines.defense * 0.65 + aLines.goalkeeper * 0.35);
  const awayAtkVsDef = aLines.attack + awayTactEdge * 0.65 - (hLines.defense * 0.65 + hLines.goalkeeper * 0.35);

  const homeShots = Math.max(
    3,
    Math.min(
      23,
      Math.round((10.2 + midDiff * 0.22 + homeAtkVsDef * 0.18 + (homeHasMaestro ? 3 : 0) + (Math.random() - 0.5) * 3.5) * homeVolMod)
    )
  );
  const awayShots = Math.max(
    2,
    Math.min(
      21,
      Math.round((9.0 - midDiff * 0.22 + awayAtkVsDef * 0.18 + (awayHasMaestro ? 3 : 0) + (Math.random() - 0.5) * 3.5) * awayVolMod)
    )
  );

  // 3. CHANCE-BY-CHANCE RESOLUTION (Creator -> Shooter -> Goalkeeper Save/Goal, open up to 12 goals vs very weak teams!)
  const goals: BigMatchGoalEvent[] = [];

  const resolveTeamChances = (
    atkClub: Club,
    defClub: Club,
    shots: number,
    atkVsDefDiff: number,
    oppGkRating: number,
    isHome: boolean
  ): number => {
    const outfield = atkClub.players.filter((p) => p.position !== "GK" && p.injuredDays === 0 && !p.onLoanTo);
    const pool = outfield.length > 0 ? outfield : atkClub.players;
    if (pool.length === 0) return 0;

    const goalWeights = pool.map((p) => {
      const base = Math.pow(Math.max(8, p.ovr - 56), 1.35);
      const posMult = p.position === "FWD" ? 4.2 : p.position === "MID" ? 1.7 : 0.35;
      const mythicMult = getPlayerMythicTrait(p)?.goalMult || 1.0;
      const psMult = hasPlayStyle(p, "finesse") === "gold" ? 1.18 : hasPlayStyle(p, "aerial") === "gold" ? 1.12 : 1.0;
      return base * posMult * mythicMult * psMult;
    });

    const assistWeights = pool.map((p) => {
      const base = Math.pow(Math.max(8, p.ovr - 56), 1.3);
      const posMult = p.position === "MID" ? 3.5 : p.position === "FWD" ? 2.4 : 0.9;
      const mythicMult = getPlayerMythicTrait(p)?.assistMult || 1.0;
      const psMult = hasPlayStyle(p, "maestro") === "gold" ? 1.22 : 1.0;
      return base * posMult * mythicMult * psMult;
    });

    // Real football shot conversion (~9.4% baseline -> ~2.7-3.2 goals/match, up to ~24% vs very weak DEF/GK)
    // Maldini & Buffon form an iron wall vs normal attackers, while Messi & CR7 can pierce the wall in Clash of Titans!
    const oppMaldini = hasActiveMythic(defClub, "goat_maldini") ? 0.88 : 1.0;
    const oppBuffon = hasActiveMythic(defClub, "goat_buffon") ? 0.86 : 1.0;
    const mismatchBoost = atkVsDefDiff > 12 ? (atkVsDefDiff - 12) * 0.0055 : 0;
    const baseShotConv = Math.max(
      0.045,
      Math.min(0.24, (0.095 + atkVsDefDiff * 0.0042 + mismatchBoost - (oppGkRating - 80) * 0.0014) * oppMaldini * oppBuffon)
    );

    let scored = 0;
    for (let i = 0; i < shots; i++) {
      if (scored >= 12) break; // Max 12 goals cap in extreme demolitions
      const shooter = pickWeighted(pool, goalWeights) || pool[0];
      const mt = getPlayerMythicTrait(shooter);
      let conv = baseShotConv;
      // Mythic GOAT clinical finishing & Clash-of-Titans wall piercing!
      if (mt?.id === "goat_pulga") conv *= 1.42;
      if (mt?.id === "goat_joga") conv *= 1.38;
      else if (mt?.id === "goat_cr7") conv *= needsWinner ? 1.52 : 1.45;
      else if (hasPlayStyle(shooter, "finesse") === "gold") conv *= 1.1;
      else if (hasPlayStyle(shooter, "clutch") === "gold" && needsWinner) conv *= 1.14;

      if (Math.random() < Math.min(0.34, conv)) {
        scored += 1;
        shooter.goals += 1;
        let assisterName: string | undefined;
        if (Math.random() < 0.8 && pool.length > 1) {
          const assister = pickWeighted(pool, assistWeights);
          if (assister && assister.id !== shooter.id) {
            assister.assists += 1;
            assisterName = assister.name;
          }
        }
        goals.push({
          minute: 3 + Math.floor(Math.random() * 88),
          playerName: shooter.name,
          assisterName,
          isHome,
        });
      }
    }
    return scored;
  };

  const homeGoals = resolveTeamChances(home, away, homeShots, homeAtkVsDef, aLines.goalkeeper, true);
  const awayGoals = resolveTeamChances(away, home, awayShots, awayAtkVsDef, hLines.goalkeeper, false);
  goals.sort((a, b) => a.minute - b.minute);

  // Penalties if knockout tie (Buffon grants huge +18% penalty shootout edge!)
  let penaltiesWinnerId: string | undefined;
  if (needsWinner && homeGoals === awayGoals) {
    const buffonPen = (hasActiveMythic(home, "goat_buffon") ? 0.18 : 0) - (hasActiveMythic(away, "goat_buffon") ? 0.18 : 0);
    const gkDiff = (hLines.goalkeeper - aLines.goalkeeper) * 0.015 + buffonPen;
    penaltiesWinnerId = Math.random() < Math.max(0.15, Math.min(0.85, 0.5 + gkDiff)) ? home.id : away.id;
  }

  // Pick MOTM: top scorer in this match, else highest-OVR player on winning team
  const goalCounts = new Map<string, number>();
  for (const g of goals) goalCounts.set(g.playerName, (goalCounts.get(g.playerName) || 0) + 1);
  let motm = "";
  let bestG = 0;
  for (const [name, cnt] of goalCounts.entries()) {
    if (cnt > bestG) {
      bestG = cnt;
      motm = name;
    }
  }
  if (!motm) {
    const winPool = homeGoals >= awayGoals ? home.players : away.players;
    motm = winPool.slice().sort((a, b) => b.ovr - a.ovr)[0]?.name || "نجم المباراة";
  }

  return {
    homeGoals,
    awayGoals,
    penaltiesWinnerId,
    goals,
    homePossession,
    homeShots,
    awayShots,
    motm,
  };
}
