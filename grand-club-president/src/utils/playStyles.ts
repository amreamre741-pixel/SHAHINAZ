import type { MythicTraitId, Player } from "../types/game";
import { getExactRole } from "./playerRoles";

export interface MythicTraitMeta {
  id: MythicTraitId;
  nameAr: string;
  nameEn: string;
  shortBadge: string;
  emoji: string;
  color: string;
  effectAr: string;
  goalMult: number;
  assistMult: number;
  teamOvrAura: number;
}

export const MYTHIC_TRAITS: Record<MythicTraitId, MythicTraitMeta> = {
  goat_pulga: {
    id: "goat_pulga",
    nameAr: "ظاهرة القرن (نسخة ميسي)",
    nameEn: "La Pulga Phenomenon",
    shortBadge: "👑 GOAT",
    emoji: "👑",
    color: "#E879F9",
    effectAr: "تأثير تهديفي وصناعة أسطوري (55–75+ هدفاً) · سقف 99 OVR · قمة حتى عمر 35",
    goalMult: 1.85,
    assistMult: 1.75,
    teamOvrAura: 1.5,
  },
  goat_joga: {
    id: "goat_joga",
    nameAr: "ساحر المراوغة (Joga Bonito)",
    nameEn: "Joga Bonito Dribbler",
    shortBadge: "🎭 JOGA",
    emoji: "🎭",
    color: "#EC4899",
    effectAr: "يشتّت دفاع الخصم (-2.5 دفاع للخصم) ويفتح المساحات للمهاجمين + فرصة كسب ركلات جزاء · سقف 99 OVR",
    goalMult: 1.55,
    assistMult: 1.9,
    teamOvrAura: 1.6,
  },
  goat_cr7: {
    id: "goat_cr7",
    nameAr: "آلة الأهداف (نسخة كريستيانو)",
    nameEn: "Goal Machine CR7",
    shortBadge: "☄️ GOAT",
    emoji: "☄️",
    color: "#F5C451",
    effectAr: "حسم تهديفي كاسح في الدوري ودوري الأبطال · سقف 99 OVR · قمة حتى عمر 35",
    goalMult: 2.0,
    assistMult: 1.25,
    teamOvrAura: 1.5,
  },
  goat_maestro: {
    id: "goat_maestro",
    nameAr: "العبقري الساحر (نسخة زيدان/دي بروين)",
    nameEn: "Mythic Maestro",
    shortBadge: "🧙‍♂️ GOAT",
    emoji: "🧙‍♂️",
    color: "#38BDF8",
    effectAr: "صناعة فرص وتمريرات حاسمة خارقة (30–45+ أسيست) + يرفع الوسط · سقف 99 OVR",
    goalMult: 1.2,
    assistMult: 2.15,
    teamOvrAura: 2.0,
  },
  goat_vieira: {
    id: "goat_vieira",
    nameAr: "الأسد باتريك فييرا (CDM)",
    nameEn: "Patrick Vieira Invincible",
    shortBadge: "🦁 GOAT",
    emoji: "🦁",
    color: "#F97316",
    effectAr: "+3.2 وسط + 3.0 دفاع · يقطع 22% من هجمات الخصم · قمة حتى عمر 35 · سقف 99 OVR",
    goalMult: 1.35,
    assistMult: 1.45,
    teamOvrAura: 1.8,
  },
  goat_maldini: {
    id: "goat_maldini",
    nameAr: "القيصر باولو مالديني (CB)",
    nameEn: "Paolo Maldini Wall",
    shortBadge: "🛡️ GOAT",
    emoji: "🛡️",
    color: "#34D399",
    effectAr: "+4.5 دفاع · يخفض خطورة تسديدات الخصم -18% · قمة حتى عمر 37 · سقف 99 OVR",
    goalMult: 1.15,
    assistMult: 1.1,
    teamOvrAura: 1.8,
  },
  goat_carlos: {
    id: "goat_carlos",
    nameAr: "صاروخ الرواق روبيرتو كارلوس (LB/RB)",
    nameEn: "Roberto Carlos Rocket",
    shortBadge: "⚡ GOAT",
    emoji: "⚡",
    color: "#FACC15",
    effectAr: "+2.5 دفاع + 2.5 هجوم · مضاعف 2.2x أسيست وأهداف صاروخية كظهير · سقف 99 OVR",
    goalMult: 1.5,
    assistMult: 2.2,
    teamOvrAura: 1.6,
  },
  goat_buffon: {
    id: "goat_buffon",
    nameAr: "الأسطورة بوفون (GK)",
    nameEn: "Gianluigi Buffon Wall",
    shortBadge: "🧤 GOAT",
    emoji: "🧤",
    color: "#60A5FA",
    effectAr: "+5.0 حراسة · يمنع 25% من الأهداف المحققة + تفوق الترجيح · قمة حتى عمر 40",
    goalMult: 1.0,
    assistMult: 1.0,
    teamOvrAura: 1.8,
  },
};

export function getPlayerMythicTrait(player?: { mythicTrait?: MythicTraitId } | null): MythicTraitMeta | null {
  if (!player?.mythicTrait) return null;
  return MYTHIC_TRAITS[player.mythicTrait] || null;
}

export type PlayStyleId =
  | "finesse"
  | "rapid"
  | "maestro"
  | "deadball"
  | "wall"
  | "cat"
  | "clutch"
  | "engine"
  | "aerial"
  | "flair";

export type PlayStyleTier = "gold" | "silver";

export interface PlayStyleMeta {
  id: PlayStyleId;
  nameEn: string;
  nameAr: string;
  emoji: string;
  color: string;
  effectAr: string;
}

export interface PlayerPlayStyle {
  meta: PlayStyleMeta;
  tier: PlayStyleTier;
}

export const PLAYSTYLES: Record<PlayStyleId, PlayStyleMeta> = {
  finesse: {
    id: "finesse",
    nameEn: "Finesse Shot",
    nameAr: "تسديد مقوّس",
    emoji: "🎯",
    color: "#F43F5E",
    effectAr: "+12% دقة إنهاء الهجمات داخل وخارج المنطقة",
  },
  rapid: {
    id: "rapid",
    nameEn: "Rapid",
    nameAr: "سرعة خارقة",
    emoji: "⚡",
    color: "#38BDF8",
    effectAr: "+10% خطورة المرتدات والانطلاقات على الأطراف",
  },
  maestro: {
    id: "maestro",
    nameEn: "Maestro",
    nameAr: "مايسترو الوسط",
    emoji: "🎩",
    color: "#A78BFA",
    effectAr: "+14% استحواذ وصناعة فرص محققة",
  },
  deadball: {
    id: "deadball",
    nameEn: "Dead Ball",
    nameAr: "كرات ثابتة",
    emoji: "☄️",
    color: "#FB923C",
    effectAr: "خطورة مضاعفة في الركلات الحرة والركنيات",
  },
  wall: {
    id: "wall",
    nameEn: "Brick Wall",
    nameAr: "صخرة الدفاع",
    emoji: "🛡️",
    color: "#34D399",
    effectAr: "-12% من خطورة تسديدات الخصم",
  },
  cat: {
    id: "cat",
    nameEn: "Acrobatic GK",
    nameAr: "أخطبوط المرمى",
    emoji: "🧤",
    color: "#F59E0B",
    effectAr: "+15% نسبة التصديات الحاسمة والانفرادات",
  },
  clutch: {
    id: "clutch",
    nameEn: "Clutch",
    nameAr: "لاعب الحسم",
    emoji: "❄️",
    color: "#60A5FA",
    effectAr: "+18% تأثير في الأبطال والنهائيات والدقائق الأخيرة",
  },
  engine: {
    id: "engine",
    nameEn: "Relentless",
    nameAr: "رئة لا تهدأ",
    emoji: "🔋",
    color: "#22C55E",
    effectAr: "-35% إرهاق بدني بعد المباريات المتتالية",
  },
  aerial: {
    id: "aerial",
    nameEn: "Aerial King",
    nameAr: "ملك الهوائيات",
    emoji: "🦅",
    color: "#EAB308",
    effectAr: "تفوق كاسح في الضربات الرأسية والكرات العرضية",
  },
  flair: {
    id: "flair",
    nameEn: "Trickster",
    nameAr: "مهاري استعراضي",
    emoji: "✨",
    color: "#EC4899",
    effectAr: "مراوغات حاسمة ترفع حماس الجماهير وخطورة الهجوم",
  },
};

// Curated signature PlayStyles for iconic real footballers (keyed by internal Arabic name)
const SIGNATURE_PLAYSTYLES: Record<string, PlayStyleId[]> = {
  "كيليان مبابي": ["rapid", "finesse"],
  "لامين يامال": ["flair", "finesse"],
  "بيدري": ["maestro", "engine"],
  "رافينيا": ["rapid", "clutch"],
  "روبرت ليفاندوفسكي": ["finesse", "aerial"],
  "فينيسيوس جونيور": ["flair", "rapid"],
  "جود بيلينغهام": ["clutch", "engine"],
  "فيديريكو فالفيردي": ["engine", "deadball"],
  "رودريغو": ["finesse", "clutch"],
  "تيبو كورتوا": ["cat", "aerial"],
  "أنطونيو روديغر": ["wall", "aerial"],
  "إيرلينغ هالاند": ["aerial", "finesse"],
  "رودري": ["maestro", "wall"],
  "فيل فودين": ["finesse", "flair"],
  "كيفن دي بروين": ["maestro", "deadball"],
  "برناردو سيلفا": ["engine", "maestro"],
  "محمد صلاح": ["finesse", "rapid"],
  "فيرجيل فان دايك": ["wall", "aerial"],
  "أليسون بيكر": ["cat", "wall"],
  "بوكايو ساكا": ["finesse", "rapid"],
  "مارتن أوديغارد": ["maestro", "deadball"],
  "ديكلان رايس": ["engine", "wall"],
  "ويليام ساليبا": ["wall", "rapid"],
  "ديفيد رايا": ["cat"],
  "كول بالمر": ["clutch", "finesse"],
  "مويسيس كايسيدو": ["engine", "wall"],
  "إنزو فرنانديز": ["maestro", "deadball"],
  "برونو فرنانديز": ["maestro", "deadball"],
  "ألكسندر إيزاك": ["finesse", "rapid"],
  "فيكتور غيوكيريس": ["rapid", "aerial"],
  "هاري كين": ["finesse", "deadball"],
  "جمال موسيالا": ["flair", "finesse"],
  "فلوريان فيرتز": ["maestro", "flair"],
  "لاوتارو مارتينيز": ["clutch", "finesse"],
  "هاكان تشالهان أوغلو": ["deadball", "maestro"],
  "أليساندرو باستوني": ["wall", "maestro"],
  "عثمان ديمبيلي": ["rapid", "flair"],
  "برادلي باركولا": ["rapid", "flair"],
  "أشرف حكيمي": ["rapid", "engine"],
  "فيتينيا": ["maestro", "engine"],
  "ماركينيوس": ["wall", "clutch"],
  "جانلويجي دوناروما": ["cat", "clutch"],
  "خفيتشا كفاراتسخيليا": ["flair", "finesse"],
  "ثيو هيرنانديز": ["rapid", "aerial"],
  "رافاييل لياو": ["rapid", "flair"],
  "فيكتور أوسيمين": ["aerial", "rapid"],
  "نيكو ويليامز": ["rapid", "flair"],
  "جوليان ألفاريز": ["clutch", "engine"],
  "أنطوان غريزمان": ["maestro", "finesse"],
  "يان أوبلاك": ["cat", "wall"],
  "مارك أندريه تير شتيغن": ["cat", "maestro"],
  "ألفونسو ديفيز": ["rapid", "engine"],
  "جوشوا كيميش": ["maestro", "engine"],
  "أليكس غارسيا": ["maestro", "deadball"],
};

function hashName(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/**
 * Returns 0..2 PlayStyles for any player.
 * - OVR >= 86: Primary PlayStyle is GOLD (PlayStyle+), optional secondary SILVER
 * - OVR 79..85: 1 SILVER PlayStyle (or 2 if signature star)
 * - OVR < 79: 0 PlayStyles (keeps stars special!)
 */
export function getPlayerPlayStyles(player: Player): PlayerPlayStyle[] {
  if (player.ovr < 79) return [];

  const sig = SIGNATURE_PLAYSTYLES[player.name];
  const isGold = player.ovr >= 86;

  if (sig && sig.length > 0) {
    const out: PlayerPlayStyle[] = [{ meta: PLAYSTYLES[sig[0]], tier: isGold ? "gold" : "silver" }];
    if (sig[1] && player.ovr >= 83) {
      out.push({ meta: PLAYSTYLES[sig[1]], tier: player.ovr >= 90 ? "gold" : "silver" });
    }
    return out;
  }

  const role = getExactRole(player);
  const h = hashName(player.name);

  let pool: PlayStyleId[] = ["engine", "clutch"];
  if (role === "GK") pool = ["cat", "aerial", "clutch"];
  else if (role === "CB") pool = ["wall", "aerial", "clutch"];
  else if (role === "LB" || role === "RB") pool = ["rapid", "engine", "wall"];
  else if (role === "CDM") pool = ["wall", "engine", "maestro"];
  else if (role === "CM") pool = ["maestro", "engine", "deadball", "clutch"];
  else if (role === "CAM") pool = ["maestro", "finesse", "flair", "deadball"];
  else if (role === "LW" || role === "RW") pool = ["rapid", "flair", "finesse"];
  else if (role === "CF") pool = ["finesse", "aerial", "clutch", "rapid"];

  const primary = pool[h % pool.length];
  const result: PlayerPlayStyle[] = [{ meta: PLAYSTYLES[primary], tier: isGold ? "gold" : "silver" }];

  if (player.ovr >= 85 && pool.length > 1) {
    const secondary = pool[(h + 1 + (h % (pool.length - 1))) % pool.length];
    if (secondary !== primary) {
      result.push({ meta: PLAYSTYLES[secondary], tier: player.ovr >= 91 ? "gold" : "silver" });
    }
  }

  return result;
}

export function hasPlayStyle(player: Player, id: PlayStyleId): PlayStyleTier | null {
  const found = getPlayerPlayStyles(player).find((ps) => ps.meta.id === id);
  return found ? found.tier : null;
}

export interface PlayStyleTeamBonus {
  attackBoost: number;
  defenseBoost: number;
  gkBoost: number;
  clutchBoost: number;
  goldCount: number;
  totalOvrBonus: number;
}

export function getTeamPlayStyleBonus(starters: Player[]): PlayStyleTeamBonus {
  let attackBoost = 0;
  let defenseBoost = 0;
  let gkBoost = 0;
  let clutchBoost = 0;
  let goldCount = 0;

  for (const p of starters) {
    const styles = getPlayerPlayStyles(p);
    for (const ps of styles) {
      const w = ps.tier === "gold" ? 1.0 : 0.45;
      if (ps.tier === "gold") goldCount++;
      switch (ps.meta.id) {
        case "finesse":
        case "rapid":
        case "flair":
        case "deadball":
          attackBoost += 0.22 * w;
          break;
        case "maestro":
          attackBoost += 0.16 * w;
          defenseBoost += 0.1 * w;
          break;
        case "wall":
        case "aerial":
          defenseBoost += 0.22 * w;
          break;
        case "cat":
          gkBoost += 0.35 * w;
          break;
        case "clutch":
          clutchBoost += 0.25 * w;
          break;
        case "engine":
          attackBoost += 0.08 * w;
          defenseBoost += 0.08 * w;
          break;
      }
    }
  }

  const raw = Math.min(2.2, (attackBoost + defenseBoost + gkBoost + clutchBoost * 0.5) * 0.45);
  return {
    attackBoost: Math.round(attackBoost * 100) / 100,
    defenseBoost: Math.round(defenseBoost * 100) / 100,
    gkBoost: Math.round(gkBoost * 100) / 100,
    clutchBoost: Math.round(clutchBoost * 100) / 100,
    goldCount,
    totalOvrBonus: Math.round(raw * 10) / 10,
  };
}

export type ChemLinkStrength = "gold" | "green" | "none";

export interface SquadChemistrySummary {
  score: number; // 0..100
  ovrBonus: number; // 0..2
  goldLinks: number;
  greenLinks: number;
}

export function getPairChemistry(a: Player, b: Player): ChemLinkStrength {
  const sameNat = Boolean(a.nationality && b.nationality && a.nationality === b.nationality);
  const psA = getPlayerPlayStyles(a);
  const psB = getPlayerPlayStyles(b);
  const idsA = new Set(psA.map((x) => x.meta.id));
  const idsB = new Set(psB.map((x) => x.meta.id));

  // Complementary PlayStyle synergy pairs
  const synergy =
    (idsA.has("maestro") && (idsB.has("finesse") || idsB.has("rapid") || idsB.has("aerial"))) ||
    (idsB.has("maestro") && (idsA.has("finesse") || idsA.has("rapid") || idsA.has("aerial"))) ||
    (idsA.has("wall") && (idsB.has("cat") || idsB.has("wall") || idsB.has("engine"))) ||
    (idsB.has("wall") && (idsA.has("cat") || idsA.has("wall") || idsA.has("engine"))) ||
    (idsA.has("flair") && idsB.has("rapid")) ||
    (idsB.has("flair") && idsA.has("rapid"));

  if (sameNat && (synergy || (a.ovr >= 84 && b.ovr >= 84))) return "gold";
  if (sameNat || synergy) return "green";
  return "none";
}

export function computeSquadChemistry(starters: Player[]): SquadChemistrySummary {
  if (starters.length < 2) {
    return { score: 60, ovrBonus: 0, goldLinks: 0, greenLinks: 0 };
  }
  let goldLinks = 0;
  let greenLinks = 0;

  // Check tactical adjacent pairs across the XI
  for (let i = 0; i < starters.length; i++) {
    for (let j = i + 1; j < starters.length; j++) {
      // Only count tactical neighbors (within 3 indices in formation order)
      if (j - i > 3) continue;
      const strength = getPairChemistry(starters[i], starters[j]);
      if (strength === "gold") goldLinks++;
      else if (strength === "green") greenLinks++;
    }
  }

  const base = 58 + goldLinks * 7 + greenLinks * 3;
  const score = Math.max(50, Math.min(100, base));
  const ovrBonus = score >= 90 ? 2 : score >= 76 ? 1 : 0;

  return { score, ovrBonus, goldLinks, greenLinks };
}
